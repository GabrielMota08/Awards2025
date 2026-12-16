import { useContext, useEffect, useRef, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import api from "../../services/api";
import { FaArrowDown, FaArrowLeftLong, FaArrowRightLong, FaArrowUp, FaCheck, FaCrown, FaPlus, FaTrash, FaXmark } from "react-icons/fa6";
import styles from "./ManageGroup.module.css";

const themeVariant = (color) => ({
    "#24398e": "Blue", "#2e7d32": "Green", "#e91e63": "Pink", "#4fc3f7": "LightBlue",
    "#8bc34a": "LightGreen", "#ef6c00": "Orange", "#e53935": "Red"
}[color?.toLowerCase()] || "Purple");
const isHonorsCategory = (category) => {
    const label = String(category?.name || "").trim().normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase("pt-BR");
    return label.startsWith("men") && label.includes("honrosa");
};
import AppContext from "../../context/AppContext";

// --- COMPONENTE 1: HEADER DA CATEGORIA (NOVO) ---
// Funciona igual ao card: inputs abertos, salva apenas se houver mudança
const CategoryHeader = ({ category, onSave, onDelete, onDirtyChange, themeColor, isHonors = false }) => {
    const { showModal } = useContext(AppContext);
    const [data, setData] = useState({
        name: category.name,
        description: category.description
    });
    const [changed, setChanged] = useState(false);
    const uniqueId = `cat-${category.id}`;

    useEffect(() => {
        if (onDirtyChange) onDirtyChange(uniqueId, changed);
        return () => { if (onDirtyChange && changed) onDirtyChange(uniqueId, false); };
    }, [changed, uniqueId]);

    const handleChange = (field, value) => {
        setData(prev => ({ ...prev, [field]: value }));
        setChanged(true);
    };

    const handleSave = () => {
        if (!data.name.trim()) return showModal("Digite um nome para a categoria antes de salvar.", "info");
        onSave(category.id, data);
        setChanged(false);
    };

    return (
        <div className={styles.catHeaderContainer}>
            <div className={styles.catInputs}>
                <input
                    className={styles.catNameInput}
                    value={data.name}
                    placeholder="Nome da Categoria"
                    readOnly={isHonors}
                    onChange={e => handleChange("name", e.target.value)}
                    style={{ width: `${Math.max(data.name.length, 10) + 2}ch` }}
                />

                <input
                    className={styles.catDescInput}
                    value={data.description}
                    placeholder="Descrição da categoria"
                    onChange={e => handleChange("description", e.target.value)}
                    style={{ width: `${Math.max(data.description.length, 15) + 2}ch` }}
                />
            </div>

            <div className={styles.catActions}>
                <button
                    onClick={handleSave}
                    className={styles.saveCatBtn}
                    style={{
                        visibility: changed ? 'visible' : 'hidden',
                        opacity: changed ? 1 : 0
                    }}
                    title="Salvar alterações"
                >
                    <FaCheck />
                </button>

                <button
                    onClick={() => onDelete(category.id)}
                    className={styles.deleteCatBtn}
                    title="Excluir categoria"
                >
                    <FaTrash /> Excluir Categoria
                </button>
            </div>
        </div>
    );
};

const ManageCard = ({ nominee, onSave, onDelete, isNew = false, isHonors = false, onDirtyChange, uniqueId, themeColor, isManualWinner, onSetManualWinner, onClearManualWinner, onMoveUp, onMoveDown, isFirst, isLast }) => {
    const { showModal } = useContext(AppContext);
    const [data, setData] = useState({
        name: nominee?.name || "",
        description: nominee?.description || "",
        imageUrl: nominee?.image || nominee?.image_url || ""
    });
    const [changed, setChanged] = useState(false);
    const [saveState, setSaveState] = useState("idle");
    const editVersion = useRef(0);

    useEffect(() => {
        if (onDirtyChange) onDirtyChange(uniqueId, changed);
        return () => { if (onDirtyChange && changed) onDirtyChange(uniqueId, false); };
    }, [changed, uniqueId]);

    const handleChange = (field, value) => {
        editVersion.current += 1;
        setData(prev => ({ ...prev, [field]: value }));
        setChanged(true);
        setSaveState("unsaved");
    };

    const handleSave = async () => {
        if (!data.name.trim()) return showModal("Digite um nome para o indicado antes de salvar.", "info");
        const versionBeingSaved = editVersion.current;
        setSaveState("saving");
        const wasSaved = await onSave(data);
        if (!wasSaved) {
            setSaveState("unsaved");
            return;
        }
        if (!isNew) {
            if (editVersion.current === versionBeingSaved) {
                setChanged(false);
                setSaveState("saved");
            } else {
                setSaveState("unsaved");
            }
        } else if (editVersion.current === versionBeingSaved) {
            setData({ name: "", description: "", imageUrl: "" });
            setChanged(false);
            setSaveState("idle");
        } else {
            setSaveState("unsaved");
        }
    };

    const handleCancelNew = () => {
        setData({ name: "", description: "", imageUrl: "" });
        setChanged(false);
        setSaveState("idle");
    };

    if (isNew && !changed) {
        return (
            <button type="button" className={`${styles.addCard} ${styles[`addCard${themeVariant(themeColor)}`]}`} onClick={() => setChanged(true)}>
                <FaPlus size={30} />
                <span>Adicionar indicado</span>
                <small>Preencha os dados do participante</small>
            </button>
        );
    }

    return (
        <article className={`${styles.nomineeManagementCard} ${isManualWinner ? styles.nomineeWinner : ""}`}>
            <div className={styles.manageCard}>
                <div className={styles.cardLeftColumn}>
                    <div className={styles.imageInputArea}>
                        {data.imageUrl && <img src={data.imageUrl} alt={`Imagem de ${data.name || "indicado"}`} />}
                        {!data.imageUrl && <span className={styles.imagePlaceholder}>Imagem</span>}
                        <input
                            aria-label="URL da imagem do indicado"
                            placeholder="URL da imagem"
                            value={data.imageUrl}
                            onChange={e => handleChange("imageUrl", e.target.value)}
                        />
                    </div>
                </div>
                <div className={styles.cardRightColumn}>
                    <input
                        className={`${styles.nameInput} ${styles[`nameInput${themeVariant(themeColor)}`]}`}
                        placeholder="Nome do indicado"
                        value={data.name}
                        onChange={e => handleChange("name", e.target.value)}
                    />
                    <textarea
                        className={styles.descInput}
                        placeholder="Descrição do indicado"
                        rows={3}
                        value={data.description}
                        onChange={e => handleChange("description", e.target.value)}
                    />
                    <div className={styles.cardActions}>
                        <button
                            className={`${styles.saveButton} ${styles[`saveButton${themeVariant(themeColor)}`]} ${saveState === "saved" ? styles.saveButtonSaved : ""}`}
                            onClick={handleSave}
                            disabled={saveState === "saving" || saveState === "saved"}
                        >
                            <FaCheck /> {saveState === "saving" ? "Salvando..." : isNew ? "Adicionar" : saveState === "saved" ? "Salvo" : "Salvar"}
                        </button>
                        {!isNew && <button className={styles.deleteButton} onClick={onDelete} aria-label="Excluir indicado"><FaTrash /></button>}
                        {isNew && <button className={styles.deleteButton} onClick={handleCancelNew} aria-label="Cancelar"><FaXmark /></button>}
                    </div>
                </div>
            </div>
            {!isNew && !isHonors && (
                <footer className={styles.nomineeCardFooter}>
                    <span className={styles.nomineeOrderControls}>
                        <button type="button" onClick={onMoveUp} disabled={isFirst} aria-label="Mover indicado para esquerda"><FaArrowLeftLong /></button>
                        <button type="button" onClick={onMoveDown} disabled={isLast} aria-label="Mover indicado para direita"><FaArrowRightLong /></button>
                    </span>
                    {isManualWinner && <span className={styles.winnerBadge}><FaCrown /> Vencedor escolhido</span>}
                    <button
                        className={isManualWinner ? styles.clearWinnerButton : styles.setWinnerButton}
                        onClick={isManualWinner ? onClearManualWinner : onSetManualWinner}
                    >
                        {isManualWinner ? "Usar resultado dos votos" : "Definir como vencedor"}
                    </button>
                </footer>
            )}
        </article>
    );
};

const ManageGroup = () => {
    const { groupId } = useParams();
    const { isLoading, isAuthenticated, showModal, showConfirm } = useContext(AppContext);
    const navigate = useNavigate();
    const [groupData, setGroupData] = useState(null);
    const [themeColor, setThemeColor] = useState();
    const [newCategoryName, setNewCategoryName] = useState("");
    const [manualWinners, setManualWinners] = useState({});
    const [savingOrder, setSavingOrder] = useState(false);
    const [savingNomineeOrder, setSavingNomineeOrder] = useState(false);

    const [dirtyItems, setDirtyItems] = useState(new Set());

    useEffect(() => {
        if (!isLoading && !isAuthenticated) {
            navigate("/auth");
        }
    }, [isLoading, isAuthenticated, navigate]);

    const handleDirtyChange = (id, isDirty) => {
        setDirtyItems(prev => {
            const newSet = new Set(prev);
            if (isDirty) newSet.add(id);
            else newSet.delete(id);
            return newSet;
        });
    };

    useEffect(() => {
        const handleBeforeUnload = (e) => {
            if (dirtyItems.size > 0) {
                e.preventDefault();
                e.returnValue = "Há alterações não salvas!";
            }
        };
        window.addEventListener("beforeunload", handleBeforeUnload);
        return () => window.removeEventListener("beforeunload", handleBeforeUnload);
    }, [dirtyItems]);

    const handleGoBack = () => {
        if (dirtyItems.size > 0) {
            if (!window.confirm("Há alterações não salvas. Deseja sair e perder o progresso?")) return;
        }
        navigate("/account/#my-awards");
    };

    useEffect(() => {
        fetchData();
    }, [groupId]);

    const fetchData = async () => {
        try {
            const groupsRes = await api.get("/my-groups");
            const currentGroup = groupsRes.data.find(g => g.id === parseInt(groupId));
            if (currentGroup) {
                const detailsRes = await api.get(`/vote-data/${currentGroup.access_token}`);
                const responseData = detailsRes.data;
                const honors = responseData.honors || responseData.categories?.find(isHonorsCategory) || null;
                const normalCategories = (responseData.categories || []).filter(category => !isHonorsCategory(category));
                const normalizedData = { ...responseData, categories: normalCategories, honors };
                setGroupData(normalizedData);
                setThemeColor(normalizedData.group.theme);
                const winnersRes = await api.get(`/groups/${groupId}/winners/manual`);
                setManualWinners(winnersRes.data);
                return normalizedData;
            }
            return null;
        } catch (err) { console.error(err); return null; }
    };

    // --- AÇÕES ---

    const handleAddCategory = async () => {
        if (!newCategoryName.trim()) {
            showModal("Digite o nome da categoria para poder criá-la.", "info");
            return;
        }
        try {
            await api.post("/categories", { groupId, name: newCategoryName.trim(), description: "Nova categoria" });
            setNewCategoryName("");
            fetchData();
        } catch (err) { showModal("Não foi possível criar a categoria.", "error"); }
    };

    const handleAddHonorsCategory = async () => {
        try {
            await api.post("/categories", { groupId, name: "Menção Honrosa", description: "Indicados à menção honrosa" });
            const updatedData = await fetchData();
            if (updatedData?.honors) {
                showModal("Categoria Menção Honrosa criada. Agora você pode cadastrar os indicados.", "success");
            } else {
                showModal("A categoria foi criada, mas não foi localizada no carregamento. Atualize a página para sincronizar.", "error");
            }
        } catch (err) {
            showModal(err.response?.data?.msg || "Não foi possível criar a área de menção honrosa.", "error");
        }
    };

    const handleReorderCategory = async (index, offset) => {
        const reordered = [...groupData.categories];
        const targetIndex = index + offset;
        if (targetIndex < 0 || targetIndex >= reordered.length || savingOrder) return;
        [reordered[index], reordered[targetIndex]] = [reordered[targetIndex], reordered[index]];
        setGroupData(prev => ({ ...prev, categories: reordered }));
        setSavingOrder(true);
        try {
            await api.put(`/groups/${groupId}/categories/order`, { categoryIds: reordered.map(category => category.id) });
        } catch (err) {
            showModal("Não foi possível atualizar a ordem das categorias.", "error");
            fetchData();
        } finally {
            setSavingOrder(false);
        }
    };

    const handleReorderNominee = async (categoryId, index, offset) => {
        const category = groupData.categories.find(item => item.id === categoryId);
        const nominees = [...category.nominees];
        const targetIndex = index + offset;
        if (targetIndex < 0 || targetIndex >= nominees.length || savingNomineeOrder) return;
        [nominees[index], nominees[targetIndex]] = [nominees[targetIndex], nominees[index]];
        setGroupData(prev => ({ ...prev, categories: prev.categories.map(item => item.id === categoryId ? { ...item, nominees } : item) }));
        setSavingNomineeOrder(true);
        try { await api.put(`/nominees/order/${categoryId}`, { nomineeIds: nominees.map(item => item.id) }); }
        catch (err) { showModal("Não foi possível atualizar a ordem dos indicados.", "error"); fetchData(); }
        finally { setSavingNomineeOrder(false); }
    };

    const handleSetManualWinner = async (categoryId, nomineeId) => {
        try {
            await api.put(`/groups/${groupId}/winners/manual`, { categoryId, nomineeId });
            setManualWinners(prev => ({ ...prev, [categoryId]: nomineeId }));
            showModal("O vencedor foi definido manualmente. Essa escolha será exibida no resultado, mesmo que os votos indiquem outro indicado.", "success");
        } catch (err) {
            showModal(err.response?.data?.msg || "Não foi possível definir o vencedor.", "error");
        }
    };

    const handleClearManualWinner = async (categoryId) => {
        try {
            await api.put(`/groups/${groupId}/winners/manual`, { categoryId, nomineeId: null });
            setManualWinners(prev => {
                const next = { ...prev };
                delete next[categoryId];
                return next;
            });
            showModal("O resultado automático por votos foi restaurado.", "success");
        } catch (err) {
            showModal("Não foi possível restaurar o resultado por votos.", "error");
        }
    };

    const handleSaveCategory = async (catId, data) => {
        try {
            await api.put(`/categories/${catId}`, data);
            // Não recarrega tudo (fetchData) para não perder o foco do input ou resetar outros estados sujos
        } catch (err) { showModal("Não foi possível salvar a categoria.", "error"); }
    };

    const handleDeleteCategory = async (catId) => {
        if (!window.confirm("Apagar esta categoria e todos os seus indicados?")) return;
        try {
            await api.delete(`/categories/${catId}`);
            fetchData();
        } catch (err) { showModal("Não foi possível excluir a categoria.", "error"); }
    };

    const handleUpdateNominee = async (id, data) => {
        try {
            await api.put(`/nominees/${id}`, { ...data, image_url: data.imageUrl });
            return true;
        } catch (err) {
            showModal("Não foi possível salvar o indicado.", "error");
            return false;
        }
    };

    const handleCreateNominee = async (categoryId, data) => {
        try {
            await api.post("/nominees", { ...data, categoryId });
            fetchData();
            return true;
        } catch (err) {
            showModal("Não foi possível criar o indicado.", "error");
            return false;
        }
    };

    const handleDeleteNominee = async (id) => {
        showConfirm("Tem certeza de que deseja remover este indicado? Esta ação não pode ser desfeita.", async () => {
            try {
                await api.delete(`/nominees/${id}`);
                await fetchData();
                showModal("O indicado foi removido.", "success");
            } catch (err) {
                showModal("Não foi possível excluir o indicado.", "error");
            }
        });
    };

    if (!groupData) return (
        <div className={styles.manageLoading} role="status" aria-label="Carregando gerenciamento do evento">
            <div className={styles.loadingPanel} />
            <div className={styles.loadingPanel} />
        </div>
    );

    return (
        <div className={styles.manageContainer}>
            <div className={styles.header}>
                <button onClick={handleGoBack} className={styles.backButton}>
                    <FaArrowLeftLong /> Voltar
                </button>
                <span className={styles.eyebrow}>GERENCIAMENTO DO EVENTO</span>
                <h1>{groupData.group.title}</h1>
                {groupData.group.description && <p className={styles.groupDescription}>{groupData.group.description}</p>}
                <div className={styles.headerMeta}>
                    <span>{groupData.categories.length} {groupData.categories.length === 1 ? "categoria" : "categorias"}</span>
                    <span>Organize a ordem, edite os indicados e escolha vencedores</span>
                </div>
            </div>

            <form className={styles.createCategoryBar} onSubmit={e => { e.preventDefault(); handleAddCategory(); }}>
                <input
                    className={styles.newCategoryInput}
                    placeholder="Ex.: Melhor filme"
                    value={newCategoryName}
                    onChange={e => setNewCategoryName(e.target.value)}
                />
                <button type="submit" className={styles.createCategoryButton} style={{ "--theme-color": themeColor || "#7c4dff" }}>
                    <FaPlus /> Criar categoria
                </button>
            </form>

            <section className={styles.honorsManagementSection}>
                <div className={styles.honorsManagementHeading}>
                    <div>
                        <span className={styles.honorsEyebrow}>DESTAQUE NA PÁGINA INICIAL</span>
                        {/* <h2>Menção Honrosa</h2>
                        <p>Estes indicados aparecem na Página inicial.</p> */}
                    </div>
                    {!groupData.honors && (
                        <button type="button" className={styles.createCategoryButton} style={{ "--theme-color": themeColor || "#7c4dff" }} onClick={handleAddHonorsCategory}>
                            <FaPlus /> Criar categoria
                        </button>
                    )}
                </div>
                {groupData.honors && <>
                    <CategoryHeader category={groupData.honors} onSave={handleSaveCategory} onDelete={handleDeleteCategory} onDirtyChange={handleDirtyChange} themeColor={themeColor} isHonors />
                    <div className={styles.categoryToolbar}>
                        <span className={styles.categoryNomineeCount}>{groupData.honors.nominees.length} {groupData.honors.nominees.length === 1 ? "indicado" : "indicados"}</span>
                    </div>
                    <div className={styles.grid}>
                        {groupData.honors.nominees.map((nominee) => (
                            <ManageCard key={nominee.id} uniqueId={`nominee-${nominee.id}`} nominee={nominee}
                                isHonors
                                onSave={data => handleUpdateNominee(nominee.id, data)}
                                onDelete={() => handleDeleteNominee(nominee.id)} onDirtyChange={handleDirtyChange}
                                themeColor={themeColor} />
                        ))}
                        <ManageCard isNew uniqueId={`new-honors-${groupData.honors.id}`}
                            onSave={data => handleCreateNominee(groupData.honors.id, data)}
                            onDirtyChange={handleDirtyChange} themeColor={themeColor} />
                    </div>
                </>}
            </section>

            {groupData.categories.length === 0 ? (
                <div className={styles.emptyState}>
                    <span className={styles.emptyStateIcon}><FaPlus /></span>
                    <h2>Seu evento está começando</h2>
                    <p>Crie a primeira categoria para adicionar indicados e organizar a premiação.</p>
                </div>
            ) : groupData.categories.map((category, categoryIndex) => (
                <section key={category.id} className={`${styles.categorySection} ${styles[`categorySection${themeVariant(themeColor)}`]}`}>
                    <CategoryHeader
                        category={category}
                        onSave={handleSaveCategory}
                        onDelete={handleDeleteCategory}
                        onDirtyChange={handleDirtyChange}
                        themeColor={themeColor}
                    />

                    <div className={styles.categoryToolbar}>
                        <div className={styles.categoryOrder}>
                            <span>Posição {String(categoryIndex + 1).padStart(2, "0")}</span>
                            <button type="button" onClick={() => handleReorderCategory(categoryIndex, -1)} disabled={categoryIndex === 0 || savingOrder} aria-label="Mover categoria para cima"><FaArrowUp /></button>
                            <button type="button" onClick={() => handleReorderCategory(categoryIndex, 1)} disabled={categoryIndex === groupData.categories.length - 1 || savingOrder} aria-label="Mover categoria para baixo"><FaArrowDown /></button>
                        </div>
                        <span className={styles.categoryNomineeCount}>{category.nominees.length} {category.nominees.length === 1 ? "indicado" : "indicados"}</span>
                    </div>

                    <div className={styles.grid}>
                        {category.nominees.map((nominee, nomineeIndex) => (
                            <ManageCard
                                key={nominee.id}
                                uniqueId={`nominee-${nominee.id}`}
                                nominee={nominee}
                                onSave={(data) => handleUpdateNominee(nominee.id, data)}
                                onDelete={() => handleDeleteNominee(nominee.id)}
                                onDirtyChange={handleDirtyChange}
                                themeColor={themeColor}
                                isManualWinner={Number(manualWinners[category.id]) === Number(nominee.id)}
                                onMoveUp={() => handleReorderNominee(category.id, nomineeIndex, -1)}
                                onMoveDown={() => handleReorderNominee(category.id, nomineeIndex, 1)}
                                isFirst={nomineeIndex === 0}
                                isLast={nomineeIndex === category.nominees.length - 1}
                                onSetManualWinner={() => handleSetManualWinner(category.id, nominee.id)}
                                onClearManualWinner={() => handleClearManualWinner(category.id)}
                            />
                        ))}
                        <ManageCard
                            isNew={true}
                            uniqueId={`new-cat-${category.id}`}
                            onSave={(data) => handleCreateNominee(category.id, data)}
                            onDirtyChange={handleDirtyChange}
                            themeColor={themeColor}
                        />
                    </div>
                </section>
            ))}
        </div>
    );
};

export default ManageGroup;
