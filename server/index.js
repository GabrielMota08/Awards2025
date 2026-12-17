require('dotenv').config();
const express = require("express");
const cors = require("cors");
const mysql = require('mysql2');
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const { v4: uuidv4 } = require('uuid');

const app = express();
const normalizeCategoryLabel = (value) => String(value || "").trim().normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase("pt-BR");
const isHonorsCategory = (value) => {
    const label = normalizeCategoryLabel(value);
    // Accept the proper spelling and common mojibake variants already stored in older rows.
    return label.startsWith("men") && label.includes("honrosa");
};
const saltRounds = 10;
const SECRET_KEY = process.env.SECRET_KEY || "chave_secreta_dev"; 
const PORT = process.env.PORT;
// --- CONFIGURAÇÃO DO DOCKER ---
// Se estiver rodando via Docker Compose use: host: "mysql_db"
// Se estiver rodando o Node localmente e o banco no Docker use: host: "localhost"

const db = mysql.createPool({
    host: process.env.DB_HOST,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
    port: process.env.DB_PORT,
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0,
    // CONFIGURAÇÃO IMPORTANTE PARA O TIDB CLOUD (SSL)
    ssl: {
        minVersion: 'TLSv1.2',
        rejectUnauthorized: true 
        // Se der erro de certificado, troque 'true' por 'false' temporariamente
    }
});

// const db = mysql.createPool({
//     host: "localhost", 
//     user: "root",
//     password: "root", // Senha definida no docker-compose
//     database: "awards_database",
//     multipleStatements: true
// });

db.getConnection((err, connection) => {
    if (err) {
        console.error('Erro ao conectar no TiDB:', err);
    } else {
        console.log('Conectado com sucesso ao TiDB Cloud!');
        connection.release();
    }
});

const manualWinnerSchemaReady = new Promise((resolve) => db.query(`
    CREATE TABLE IF NOT EXISTS manual_category_winners (
        category_id INT NOT NULL PRIMARY KEY,
        group_id INT NOT NULL,
        nominee_id INT NOT NULL,
        set_by INT NOT NULL,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        INDEX idx_manual_winner_group (group_id)
    )
`, (err) => {
    if (err) console.error("Erro ao preparar vencedores manuais:", err);
    resolve();
}));

app.use(express.json());
app.use(cors({
    origin: [
        "http://localhost:5173",                
        "http://localhost:3000",                
        "https://awards2025-kappa.vercel.app/"
    ],
    methods: ["GET", "POST", "PUT", "DELETE"],
    credentials: true
}));

// --- MIDDLEWARE DE AUTENTICAÇÃO ---
function authenticateToken(req, res, next) {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];

    if (!token) return res.status(401).send({ msg: "Acesso negado" });

    jwt.verify(token, SECRET_KEY, (err, decoded) => {
        if (err) return res.status(403).send({ msg: "Token inválido" });
        req.userId = decoded.id;
        next();
    });
}

// ==========================================
// 1. AUTENTICAÇÃO
// ==========================================

app.post("/api/register", (req, res) => {
    const { email, password, name } = req.body;

    // 1. Verifica se o email já existe
    db.query("SELECT * FROM users WHERE email = ?", [email], (err, result) => {
        if (err) return res.status(500).send({ msg: err.sqlMessage || err.code });
        if (result.length > 0) return res.status(400).send({ msg: "Usuário já cadastrado" });

        // 2. Busca o maior ID existente para calcular o próximo (Manual Auto Increment)
        // COALESCE(MAX(id), 0) garante que se a tabela estiver vazia, retorna 0
        db.query("SELECT COALESCE(MAX(id), 0) + 1 AS nextId FROM users", (err, resultId) => {
            if (err) return res.status(500).send({ msg: "Erro ao gerar ID de usuário" });

            const nextId = resultId[0].nextId;

            // 3. Criptografa a senha
            bcrypt.hash(password, saltRounds, (error, hash) => {
                if (error) return res.status(500).send({ msg: error.message });

                // 4. Insere o usuário forçando o ID calculado
                const sql = "INSERT INTO users (id, email, password, name, role) VALUES (?, ?, ?, ?, ?)";
                db.query(sql, [nextId, email, hash, name, 'creator'], (err, result) => {
                    if (err) {
                        // Tratamento para caso dois usuários tentem registrar no mesmo milissegundo (Concorrência)
                        if (err.code === 'ER_DUP_ENTRY') {
                            return res.status(409).send({ msg: "Erro de concorrência, tente novamente." });
                        }
                        return res.status(500).send({ msg: err.sqlMessage || err.code });
                    }
                    res.send({ msg: "Cadastrado com sucesso" });
                });
            });
        });
    });
});

app.post("/api/login", (req, res) => {
    const { email, password } = req.body;

    db.query("SELECT * FROM users WHERE email = ?", [email], (err, result) => {
        if (err) return res.send({ msg: err });
        
        if (result.length > 0) {
            bcrypt.compare(password, result[0].password, (error, isMatch) => {
                if (isMatch) {
                    const token = jwt.sign({ id: result[0].id }, SECRET_KEY, { expiresIn: "24h" });
                    res.send({ msg: "Logado com sucesso", token, user: { name: result[0].name, id: result[0].id } });
                } else {
                    res.send({ msg: "Senha incorreta" });
                }
            });
        } else {
            res.send({ msg: "Conta não encontrada" });
        }
    });
});

app.get("/api/user", authenticateToken, (req, res) => {
    const userId = req.userId;

    db.query(
        "SELECT id, name, email, role FROM users WHERE id = ?",
        [userId],
        (err, result) => {

            if (err) {
                console.error(err);
                return res.status(500).send({ msg: "Erro ao buscar usuário" });
            }

            if (!result || result.length === 0) {
                return res.status(404).send({ msg: "Usuário não encontrado" });
            }

            return res.send(result[0]);
        }
    );
});

app.put("/api/user", authenticateToken, (req, res) => {
    const { name, email, password } = req.body;
    const userId = req.userId;

    if (password) {
        bcrypt.hash(password, saltRounds, (error, hash) => {
            if (error) return res.status(500).send(err);
            
            const sql = "UPDATE users SET name = ?, email = ?, password = ? WHERE id = ?";
            db.query(sql, [name, email, hash, userId], (err, result) => {
                if (err) return res.status(500).send(err);
                res.send({ msg: "Dados atualizados com sucesso!" });
            });
        });
    } else {
        const sql = "UPDATE users SET name = ?, email = ? WHERE id = ?";
        db.query(sql, [name, email, userId], (err, result) => {
            if (err) return res.status(500).send(err);
            res.send({ msg: "Dados atualizados com sucesso!" });
        });
    }
});

// ==========================================
// VALIDAR LOGIN
// ==========================================

app.get("/api/validate-token", authenticateToken, (req, res) => {
    res.send({ valid: true, userId: req.userId });
});

// ==========================================
// 2. GESTÃO DE GRUPOS E CATEGORIAS
// ==========================================

app.post("/api/groups", authenticateToken, (req, res) => {
    const { title, description, start_date, end_date, theme } = req.body;
    const token = uuidv4();

    const sql = "INSERT INTO award_groups (creator_id, title, description, start_date, end_date, access_token, theme) VALUES (?, ?, ?, ?, ?, ?, ?)";
    
    db.query(sql, [req.userId, title, description, start_date, end_date, token, theme], (err, result) => {
        if (err) return res.status(500).send(err);
        res.send({ msg: "Grupo criado!", groupId: result.insertId, linkToken: token });
    });
});

app.put("/api/groups/:id", authenticateToken, (req, res) => {
    const { title, description, start_date, end_date, theme } = req.body;
    const groupId = req.params.id;
    const userId = req.userId;

    // Verifica se o grupo pertence ao usuário antes de editar
    const checkSql = "SELECT * FROM award_groups WHERE id = ? AND creator_id = ?";
    db.query(checkSql, [groupId, userId], (err, result) => {
        if (err) return res.status(500).send(err);
        if (result.length === 0) return res.status(403).send({ msg: "Permissão negada ou grupo não encontrado" });

        const updateSql = "UPDATE award_groups SET title = ?, description = ?, start_date = ?, end_date = ?, theme = ? WHERE id = ?";
        db.query(updateSql, [title, description, start_date, end_date, theme, groupId], (err, result) => {
            if (err) return res.status(500).send(err);
            res.send({ msg: "Grupo atualizado com sucesso!" });
        });
    });
});

app.get("/api/my-groups", authenticateToken, (req, res) => {
    const sql = "SELECT * FROM award_groups WHERE creator_id = ? ORDER BY created_at DESC";
    db.query(sql, [req.userId], (err, result) => {
        if (err) return res.status(500).send(err);
        res.send(result);
    });
});

app.post("/api/categories", authenticateToken, (req, res) => {
    const { groupId } = req.body;
    const name = String(req.body.name || "").trim().toLocaleUpperCase("pt-BR");
    const description = String(req.body.description || "").trim();
    if (!name) return res.status(400).send({ msg: "O título da categoria é obrigatório." });
    db.query("SELECT COALESCE(MAX(order_index), -1) + 1 AS nextOrder FROM categories WHERE group_id = ?", [groupId], (err, rows) => {
        if (err) return res.status(500).send(err);
        const sql = "INSERT INTO categories (group_id, name, description, order_index) VALUES (?, ?, ?, ?)";
        db.query(sql, [groupId, name, description, rows[0].nextOrder], (err, result) => {
            if (err) return res.status(500).send(err);
            res.send({ msg: "Categoria adicionada!", categoryId: result.insertId });
        });
    });
});

app.put("/api/categories/:id", authenticateToken, (req, res) => {
    const name = String(req.body.name || "").trim().toLocaleUpperCase("pt-BR");
    const description = String(req.body.description || "").trim();
    if (!name) return res.status(400).send({ msg: "O título da categoria é obrigatório." });
    const sql = "UPDATE categories SET name = ?, description = ? WHERE id = ?";
    db.query(sql, [name, description, req.params.id], (err, result) => {
        if (err) return res.status(500).send(err);
        res.send({ msg: "Categoria atualizada!" })
    })
})

app.delete("/api/categories/:id", authenticateToken, (req, res) => {
    db.query("DELETE FROM manual_category_winners WHERE category_id = ?", [req.params.id], (err) => {
        if (err) return res.status(500).send(err);
        db.query("DELETE FROM categories WHERE id = ?", [req.params.id], (err, result) => {
            if (err) return res.status(500).send(err);
            res.send({ msg: "Categoria removida!" });
        });
    });
});

app.put("/api/groups/:groupId/categories/order", authenticateToken, (req, res) => {
    const groupId = Number(req.params.groupId);
    const { categoryIds } = req.body;
    if (!Array.isArray(categoryIds) || categoryIds.some(id => !Number.isInteger(Number(id)))) {
        return res.status(400).send({ msg: "Lista de categorias inválida." });
    }

    db.query("SELECT id FROM award_groups WHERE id = ? AND creator_id = ?", [groupId, req.userId], (err, groups) => {
        if (err) return res.status(500).send(err);
        if (!groups.length) return res.status(403).send({ msg: "Permissão negada ou grupo não encontrado." });

        db.query("SELECT id, name FROM categories WHERE group_id = ?", [groupId], (err, rows) => {
            if (err) return res.status(500).send(err);
            const sortableRows = rows.filter(row => !isHonorsCategory(row.name));
            const existingIds = sortableRows.map(row => String(row.id)).sort();
            const requestedIds = categoryIds.map(id => String(Number(id))).sort();
            if (existingIds.length !== requestedIds.length || existingIds.some((id, index) => id !== requestedIds[index])) {
                return res.status(400).send({ msg: "A ordem precisa incluir todas as categorias comuns do grupo." });
            }

            if (categoryIds.length === 0) return res.send({ msg: "Ordem atualizada." });
            const cases = categoryIds.map(() => "WHEN ? THEN ?").join(" ");
            const values = categoryIds.flatMap((id, index) => [Number(id), index]);
            const ids = categoryIds.map(Number);
            db.query(
                `UPDATE categories SET order_index = CASE id ${cases} END WHERE group_id = ? AND id IN (${ids.map(() => "?").join(",")})`,
                [...values, groupId, ...ids],
                (err) => {
                    if (err) return res.status(500).send(err);
                    res.send({ msg: "Ordem das categorias atualizada." });
                }
            );
        });
    });
});

app.get("/api/groups/:groupId/winners/manual", authenticateToken, (req, res) => {
    const groupId = Number(req.params.groupId);
    db.query("SELECT id FROM award_groups WHERE id = ? AND creator_id = ?", [groupId, req.userId], (err, groups) => {
        if (err) return res.status(500).send(err);
        if (!groups.length) return res.status(403).send({ msg: "Permissão negada ou grupo não encontrado." });

        db.query("SELECT category_id, nominee_id FROM manual_category_winners WHERE group_id = ?", [groupId], (err, rows) => {
            if (err) return res.status(500).send(err);
            const winners = {};
            rows.forEach(row => { winners[row.category_id] = row.nominee_id; });
            res.send(winners);
        });
    });
});

app.put("/api/groups/:groupId/winners/manual", authenticateToken, (req, res) => {
    const groupId = Number(req.params.groupId);
    const categoryId = Number(req.body.categoryId);
    const nomineeId = req.body.nomineeId === null ? null : Number(req.body.nomineeId);
    if (!Number.isInteger(categoryId) || (nomineeId !== null && !Number.isInteger(nomineeId))) {
        return res.status(400).send({ msg: "Categoria ou indicado inválido." });
    }

    db.query(
        "SELECT c.id FROM categories c JOIN award_groups g ON g.id = c.group_id WHERE c.id = ? AND g.id = ? AND g.creator_id = ?",
        [categoryId, groupId, req.userId],
        (err, categories) => {
            if (err) return res.status(500).send(err);
            if (!categories.length) return res.status(403).send({ msg: "Permissão negada ou categoria não encontrada." });

            const saveWinner = () => {
                if (nomineeId === null) {
                    return db.query("DELETE FROM manual_category_winners WHERE category_id = ? AND group_id = ?", [categoryId, groupId], (err) => {
                        if (err) return res.status(500).send(err);
                        res.send({ msg: "Resultado automático restaurado." });
                    });
                }

                db.query(
                    `INSERT INTO manual_category_winners (category_id, group_id, nominee_id, set_by)
                     VALUES (?, ?, ?, ?)
                     ON DUPLICATE KEY UPDATE nominee_id = VALUES(nominee_id), set_by = VALUES(set_by), group_id = VALUES(group_id)`,
                    [categoryId, groupId, nomineeId, req.userId],
                    (err) => {
                        if (err) return res.status(500).send(err);
                        res.send({ msg: "Vencedor definido manualmente." });
                    }
                );
            };

            if (nomineeId === null) return saveWinner();
            db.query("SELECT id FROM nominees WHERE id = ? AND category_id = ?", [nomineeId, categoryId], (err, nominees) => {
                if (err) return res.status(500).send(err);
                if (!nominees.length) return res.status(400).send({ msg: "O indicado não pertence a esta categoria." });
                saveWinner();
            });
        }
    );
});

app.post("/api/nominees", authenticateToken, (req, res) => {
    const { categoryId, imageUrl } = req.body;
    const name = String(req.body.name || "").trim().toLocaleUpperCase("pt-BR");
    const description = String(req.body.description || "").trim();
    if (!name) return res.status(400).send({ msg: "O nome do indicado é obrigatório." });
    
    const sql = "INSERT INTO nominees (category_id, name, description, image_url) VALUES (?, ?, ?, ?)";
    db.query(sql, [categoryId, name, description, imageUrl], (err, result) => {
        if (err) return res.status(500).send(err);
        res.send({ msg: "Indicado adicionado!" });
    });
});

app.put("/api/nominees/order/:categoryId", authenticateToken, (req, res) => {
    const categoryId = Number(req.params.categoryId);
    const nomineeIds = req.body.nomineeIds;
    if (!Number.isInteger(categoryId) || !Array.isArray(nomineeIds) || nomineeIds.some(id => !Number.isInteger(Number(id)))) {
        return res.status(400).send({ msg: "Lista de indicados inválida." });
    }
    db.query("SELECT c.id FROM categories c JOIN award_groups g ON g.id = c.group_id WHERE c.id = ? AND g.creator_id = ?", [categoryId, req.userId], (err, rows) => {
        if (err) return res.status(500).send(err);
        if (!rows.length) return res.status(403).send({ msg: "Categoria não encontrada ou sem permissão." });
        db.query("SELECT id FROM nominees WHERE category_id = ?", [categoryId], (err, current) => {
            if (err) return res.status(500).send(err);
            const existing = current.map(row => String(row.id)).sort();
            const requested = nomineeIds.map(Number).map(String).sort();
            if (existing.length !== requested.length || existing.some((id, i) => id !== requested[i])) return res.status(400).send({ msg: "A ordem precisa incluir todos os indicados da categoria." });
            if (!nomineeIds.length) return res.send({ msg: "Ordem atualizada." });
            const cases = nomineeIds.map(() => "WHEN ? THEN ?").join(" ");
            const values = nomineeIds.flatMap((id, index) => [Number(id), index]);
            db.query(`UPDATE nominees SET order_index = CASE id ${cases} END WHERE category_id = ?`, [...values, categoryId], err => {
                if (err) return res.status(500).send(err);
                res.send({ msg: "Ordem dos indicados atualizada." });
            });
        });
    });
});

app.put("/api/nominees/:id", authenticateToken, (req, res) => {
    const { image_url } = req.body;
    const name = String(req.body.name || "").trim().toLocaleUpperCase("pt-BR");
    const description = String(req.body.description || "").trim();
    if (!name) return res.status(400).send({ msg: "O nome do indicado é obrigatório." });
    const sql = "UPDATE nominees SET name = ?, description = ?, image_url = ? WHERE id = ?";
    db.query(sql, [name, description, image_url, req.params.id], (err, result) => {
        if (err) return res.status(500).send(err);
        res.send({ msg: "Indicado atualizado!" });
    });
});

app.delete("/api/nominees/:id", authenticateToken, (req, res) => {
    db.query("DELETE FROM manual_category_winners WHERE nominee_id = ?", [req.params.id], (err) => {
        if (err) return res.status(500).send(err);
        db.query("DELETE FROM nominees WHERE id = ?", [req.params.id], (err, result) => {
            if (err) return res.status(500).send(err);
            res.send({ msg: "Indicado removido!" });
        });
    });
});

// ==========================================
// 3. VOTAÇÃO (PÚBLICO)
// ==========================================

const getAuthenticatedUserId = (req) => {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];
    if (!token) return null;

    try {
        const decoded = jwt.verify(token, SECRET_KEY);
        return decoded?.id ?? null;
    } catch {
        return null;
    }
};

app.get("/api/vote-data/:token", (req, res) => {
    const token = req.params.token;

    db.query("SELECT * FROM award_groups WHERE access_token = ?", [token], (err, groups) => {
        if (err || groups.length === 0) return res.status(404).send({ msg: "Votação não encontrada" });
        
        const group = groups[0];
        const now = new Date();
        const startDate = group.start_date ? new Date(group.start_date) : null;
        const isBeforeStart = Boolean(startDate && !Number.isNaN(startDate.getTime()) && now < startDate);
        const authenticatedUserId = getAuthenticatedUserId(req);
        const isCreator = Boolean(authenticatedUserId && Number(authenticatedUserId) === Number(group.creator_id));

        const groupPayload = {
            id: group.id,
            title: group.title,
            description: group.description,
            start_date: group.start_date,
            end_date: group.end_date,
            theme: group.theme
        };

        if (isBeforeStart && !isCreator) {
            return res.send({
                group: groupPayload,
                categories: [],
                honors: null,
                votingNotStarted: true
            });
        }

        // SQL atualizado para buscar n.description e n.video_url (com fallback caso a coluna ainda não exista)
        const buildVoteDataSql = (includeVideoUrl) => `
            SELECT 
                c.id as cat_id,
                c.name as cat_name,
                c.description as cat_desc,
                c.order_index as cat_order,
                c.reveal_animation as cat_reveal_animation,
                n.id as nom_id,
                n.name as nom_name,
                n.description as nom_desc,
                n.image_url as nom_img,
                ${includeVideoUrl ? "n.video_url as nom_video," : "NULL as nom_video,"}
                n.order_index as nom_order
            FROM categories c
            LEFT JOIN nominees n ON c.id = n.category_id
            WHERE c.group_id = ?
            ORDER BY c.order_index ASC, c.id ASC, n.order_index ASC, n.id ASC
        `;

        const handleVoteDataRows = (err, rows) => {
            if (err) return res.status(500).send(err);

            const categoriesMap = new Map();
            
            rows.forEach(row => {
                if (!categoriesMap.has(row.cat_id)) {
                    categoriesMap.set(row.cat_id, {
                        id: row.cat_id,
                        name: row.cat_name,
                        description: row.cat_desc,
                        order_index: row.cat_order,
                        reveal_animation: Boolean(Number(row.cat_reveal_animation)),
                        nominees: []
                    });
                }

                if (row.nom_id) {
                    categoriesMap.get(row.cat_id).nominees.push({
                        id: row.nom_id,
                        name: row.nom_name,
                        description: row.nom_desc,
                        image: row.nom_img,
                        video_url: row.nom_video || null,
                        order_index: row.nom_order
                    });
                }
            });

            const allCategories = Array.from(categoriesMap.values());
            const honorsCategory = allCategories.find(category => isHonorsCategory(category.name)) || null;
            res.send({
                group: groupPayload,
                categories: allCategories.filter(category => category !== honorsCategory),
                honors: honorsCategory,
                votingNotStarted: isBeforeStart
            });
        };

        db.query(buildVoteDataSql(true), [group.id], (err, rows) => {
            if (err && err.code === 'ER_BAD_FIELD_ERROR') {
                return db.query(buildVoteDataSql(false), [group.id], handleVoteDataRows);
            }
            handleVoteDataRows(err, rows);
        });
    });
});

const getOpenVotingGroup = (groupId, res, onOpen) => {
    const parsedGroupId = Number(groupId);
    if (!Number.isInteger(parsedGroupId) || parsedGroupId <= 0) {
        return res.status(400).send({ msg: "Votação inválida." });
    }

    db.query("SELECT id, start_date, end_date FROM award_groups WHERE id = ?", [parsedGroupId], (err, groups) => {
        if (err) {
            return res.status(500).send({ msg: "Erro ao validar o período de votação." });
        }
        if (!groups.length) {
            return res.status(404).send({ msg: "Votação não encontrada." });
        }

        const group = groups[0];
        const now = new Date();
        const startDate = group.start_date ? new Date(group.start_date) : null;
        const endDate = group.end_date ? new Date(group.end_date) : null;

        if (startDate && !Number.isNaN(startDate.getTime()) && now < startDate) {
            return res.status(400).send({ msg: "A votação ainda não foi aberta." });
        }

        if (endDate && !Number.isNaN(endDate.getTime()) && now > endDate) {
            return res.status(400).send({ msg: "A votação já foi encerrada." });
        }

        onOpen(group);
    });
};

app.post("/api/vote", authenticateToken, (req, res) => {
    const { groupId, categoryId, nomineeId } = req.body;
    const userId = req.userId;
    const parsedCategoryId = Number(categoryId);
    const parsedNomineeId = Number(nomineeId);

    if (!Number.isInteger(parsedCategoryId) || parsedCategoryId <= 0 || !Number.isInteger(parsedNomineeId) || parsedNomineeId <= 0) {
        return res.status(400).send({ msg: "Categoria ou indicado inválido." });
    }

    getOpenVotingGroup(groupId, res, (group) => {
        const validateSql = `
            SELECT c.id, c.name
            FROM categories c
            JOIN nominees n ON n.category_id = c.id
            WHERE c.id = ? AND c.group_id = ? AND n.id = ?
        `;

        db.query(validateSql, [parsedCategoryId, group.id, parsedNomineeId], (err, rows) => {
            if (err) {
                return res.status(500).send({ msg: "Erro ao validar indicado." });
            }
            if (!rows.length || isHonorsCategory(rows[0].name)) {
                return res.status(400).send({ msg: "Categoria ou indicado inválido para esta votação." });
            }

            const sql = "INSERT INTO votes (user_id, group_id, category_id, nominee_id) VALUES (?, ?, ?, ?)";
            db.query(sql, [userId, group.id, parsedCategoryId, parsedNomineeId], (err) => {
                if (err) {
                    if (err.code === 'ER_DUP_ENTRY') {
                        return res.status(400).send({ msg: "Você já votou nesta categoria!" });
                    }
                    return res.status(500).send({ msg: "Erro ao registrar voto" });
                }
                res.send({ msg: "Voto confirmado!" });
            });
        });
    });
});

app.delete("/api/vote", authenticateToken, (req, res) => {
    const { groupId, categoryId } = req.body;
    const userId = req.userId;
    const parsedCategoryId = Number(categoryId);

    if (!Number.isInteger(parsedCategoryId) || parsedCategoryId <= 0) {
        return res.status(400).send({ msg: "Categoria inválida." });
    }

    getOpenVotingGroup(groupId, res, (group) => {
        const sql = "DELETE FROM votes WHERE user_id = ? AND group_id = ? AND category_id = ?";

        db.query(sql, [userId, group.id, parsedCategoryId], (err, result) => {
            if (err) {
                return res.status(500).send({ msg: "Erro ao deletar o voto" });
            }

            if (result.affectedRows === 0) {
                return res.status(404).send({ msg: "Voto não encontrado" });
            }

            res.send({ msg: "Voto deletado!" });
        });
    });
});

app.get("/api/my-votes/:groupId", authenticateToken, (req, res) => {
    const { groupId } = req.params;
    const userId = req.userId;

    const sql = `
        SELECT v.category_id, n.name as nominee_name
        FROM votes v
        JOIN nominees n ON v.nominee_id = n.id
        WHERE v.user_id = ? AND v.group_id = ?
    `;

    db.query(sql, [userId, groupId], (err, rows) => {
        if (err) return res.status(500).send(err);

        const votesMap = {};
        rows.forEach(row => {
            votesMap[row.category_id] = row.nominee_name;
        });

        res.send(votesMap);
    });
});

app.get("/api/results/:groupId", authenticateToken, (req, res) => {
    const groupId = req.params.groupId;
    const sql = `
        SELECT c.name as category, n.name as nominee, COUNT(v.id) as votes
        FROM categories c
        JOIN nominees n ON n.category_id = c.id
        LEFT JOIN votes v ON v.nominee_id = n.id
        WHERE c.group_id = ?
        GROUP BY n.id
        ORDER BY c.id, votes DESC
    `;
    db.query(sql, [groupId], (err, result) => {
        if (err) return res.status(500).send(err);
        res.send(result);
    });
});

app.get("/api/winners/:token", (req, res) => {
    const { token } = req.params;

    // 1. Validar Grupo e Data
    db.query("SELECT * FROM award_groups WHERE access_token = ?", [token], (err, groups) => {
        if (err || groups.length === 0) return res.status(404).send({ msg: "Votação não encontrada" });

        const group = groups[0];
        const now = new Date();
        const endDate = new Date(group.end_date);

        // Se a votação ainda não acabou, bloqueia
        if (now <= endDate) {
            return res.status(403).send({ msg: "A votação ainda está em andamento." });
        }

        // 2. Query para descobrir quem ganhou em cada categoria
        // Retorna: category_id e o nominee_id do vencedor (quem tem mais votos)
        const sql = `
            SELECT 
                c.id as category_id,
                n.id as winner_id,
                COUNT(v.id) as vote_count
            FROM categories c
            JOIN nominees n ON c.id = n.category_id
            LEFT JOIN votes v ON n.id = v.nominee_id
            WHERE c.group_id = ?
            GROUP BY c.id, n.id
            ORDER BY c.id, vote_count DESC
        `;

        db.query(sql, [group.id], (err, rows) => {
            if (err) return res.status(500).send(err);

            // 3. Processamento: Cria um mapa { categoryId: winnerNomineeId }
            const winnersMap = {};
            const seenCategories = new Set();

            rows.forEach(row => {
                // Como ordenamos por votos DESC, o primeiro registro de cada categoria é o vencedor
                if (!seenCategories.has(row.category_id)) {
                    winnersMap[row.category_id] = row.winner_id;
                    seenCategories.add(row.category_id);
                }
            });

            db.query("SELECT category_id, nominee_id FROM manual_category_winners WHERE group_id = ?", [group.id], (err, manualRows) => {
                if (err) return res.status(500).send(err);
                manualRows.forEach(row => { winnersMap[row.category_id] = row.nominee_id; });
                res.send(winnersMap);
            });
        });
    });
});

manualWinnerSchemaReady.then(() => {
    app.listen(PORT, () => {
        console.log("Servidor rodando na porta " + PORT);
    });
});
