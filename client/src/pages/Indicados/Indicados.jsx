import React, { useEffect, useState, useContext } from "react";
import { Link, useParams, useNavigate } from "react-router-dom";
import api from "../../services/api"; 
import AppContext from "../../context/AppContext";
import NomineesCard from "../../components/nomineesCard";
import WinnerRevealSection from "../../components/WinnerRevealSection"; 
import styles from "./Indicados.module.css";
import CategoryNavigator from "../../components/categoryNavigator";

const Indicados = () => {
    const { token, id } = useParams(); 
    const navigate = useNavigate();
    
    const [groupData, setGroupData] = useState(null); 
    const [winnersMap, setWinnersMap] = useState({}); 
    const [loading, setLoading] = useState(true);
    
    const { user, saveVote, setStartDate, setTargetDate, fetchUserVotes, isVotingStarted, isVotingEnded, showModal } = useContext(AppContext);
    
    const [lowOpacity, setLowOpacity] = useState(0);
    const categoryIndex = Number(id || 0); 

    useEffect(() => {
        window.scrollTo(0, 0);
    }, [categoryIndex]);

    // --- CARREGAMENTO DE DADOS ---
    useEffect(() => {
        const fetchData = async () => {
            try {
                const response = await api.get(`/vote-data/${token}`, { skipAuthRedirect: true });
                const data = response.data;
                setGroupData(data);

                if (data.group) {
                    const startDate = data.group.start_date ? new Date(data.group.start_date) : null;
                    setStartDate(startDate && !Number.isNaN(startDate.getTime()) ? startDate : null);

                    if (data.group.end_date) {
                        const endDate = new Date(data.group.end_date);
                        setTargetDate(endDate);

                        if (new Date() > endDate) {
                            try {
                                const winnersRes = await api.get(`/winners/${token}`, { skipAuthRedirect: true });
                                setWinnersMap(winnersRes.data);
                            } catch (err) {
                                console.error("Ainda não foi possível carregar os vencedores.");
                            }
                        } else if (user) {
                            fetchUserVotes(data.group.id);
                        }
                    } else if (user) {
                        fetchUserVotes(data.group.id);
                    }
                }
            } catch (error) {
                console.error("Erro ao buscar dados", error);
            } finally {
                setLoading(false);
            }
        };
        fetchData();
    }, [token, user, setStartDate, setTargetDate, fetchUserVotes]);

    const groupStartDate = groupData?.group?.start_date ? new Date(groupData.group.start_date) : null;
    const hasValidStartDate = Boolean(groupStartDate && !Number.isNaN(groupStartDate.getTime()));
    const isVotingNotStarted = hasValidStartDate && new Date() < groupStartDate;

    useEffect(() => {
        if (!isVotingStarted || !groupData?.votingNotStarted || isVotingNotStarted) return;
        api.get(`/vote-data/${token}`, { skipAuthRedirect: true })
            .then((response) => {
                setGroupData(response.data);
                if (user && response.data.group?.id) {
                    fetchUserVotes(response.data.group.id);
                }
            })
            .catch((err) => console.error("Erro ao atualizar dados da votação:", err));
    }, [isVotingStarted, groupData?.votingNotStarted, isVotingNotStarted, token, user, fetchUserVotes]); 

    // --- CONTROLES VISUAIS (Navegação) ---
    useEffect(() => {
        if (!groupData) return;
        const total = groupData.categories.length;
        if (categoryIndex === 0) setLowOpacity(1);
        else if (categoryIndex === total - 1) setLowOpacity(2);
        else setLowOpacity(0);
    }, [categoryIndex, groupData]);

    const navigateTo = (direction) => {
        if (!groupData) return;
        const next = direction === "prev" ? categoryIndex - 1 : categoryIndex + 1;
        if (next >= 0 && next < groupData.categories.length) {
            navigate(`/nominees/${token}/${next}`);
        }
    };

    // --- AÇÕES DO USUÁRIO ---
    const handleVote = async (nomineeId, nomineeName) => {
        const groupStartDate = groupData?.group?.start_date ? new Date(groupData.group.start_date) : null;
        if ((groupStartDate && !Number.isNaN(groupStartDate.getTime()) && new Date() < groupStartDate) || !isVotingStarted) {
            showModal("A votação ainda não foi aberta.", "info");
            return;
        }
        if (isVotingEnded) {
            showModal("A votação já foi encerrada.", "info");
            return;
        }
        if (!user) {
            navigate(`/auth${token ? "/" + token : ""}`);
            return;
        }
        
        const realCategoryId = groupData.categories[categoryIndex].id;
        const realGroupId = groupData.group.id;

        try {
            await api.post("/vote", {
                groupId: realGroupId,
                categoryId: realCategoryId,
                nomineeId: nomineeId
            });
            saveVote(realCategoryId, nomineeName);
        } catch (err) {
            showModal(err.response?.data?.msg || "Não foi possível registrar seu voto.", "error");
        }
    };
    
    const handleDeleteVote = async (categoryId) => {
        const groupStartDate = groupData?.group?.start_date ? new Date(groupData.group.start_date) : null;
        if ((groupStartDate && !Number.isNaN(groupStartDate.getTime()) && new Date() < groupStartDate) || !isVotingStarted) {
            showModal("A votação ainda não foi aberta.", "info");
            return;
        }
        if (isVotingEnded) {
            showModal("A votação já foi encerrada.", "info");
            return;
        }
        if (!user) {
            showModal("Entre na sua conta para remover o voto.", "info");
            navigate('/auth');
            return;
        }
        const realGroupId = groupData.group.id;
        try {
            await api.delete("/vote", { data: { groupId: realGroupId, categoryId } });
            saveVote(categoryId, undefined);
        } catch (err) {
            showModal(err.response?.data?.msg || "Não foi possível remover seu voto.", "error");
        }
    };

    if (loading) return (
        <div className={styles.loadingSkeleton} role="status" aria-label="Carregando categoria">
            <CategoryNavigator
                lowOpacity={0}
                navigateTo={navigateTo}
                token={token}
                categoryProgress="-/-"
                isLoading
            />
            <section className={styles.loadingContent}>
                <div className={`${styles.skeletonBlock} ${styles.loadingTitle}`} />
                <div className={`${styles.skeletonBlock} ${styles.loadingDescription}`} />
                <div className={styles.loadingCards}>
                    {Array.from({ length: 4 }, (_, index) => <div className={styles.loadingCard} key={index} />)}
                </div>
            </section>
        </div>
    );
    if (!groupData) {
        return <div style={{color:'white', padding:'20px'}}>Votação não encontrada.</div>;
    }

    if (!isVotingEnded && isVotingNotStarted) {
        return (
            <div className={styles.indicadosContainer}>
                <section className={styles.indicadosSection}>
                    <div className={styles.categorieTitle}>
                        <h1>{groupData.group?.title || "Votação em breve"}</h1>
                    </div>
                    <p className={styles.votingNotOpenNotice} role="status">
                        A votação ainda não foi aberta. Os indicados serão revelados em{" "}
                        {groupStartDate.toLocaleString("pt-BR", {
                            day: "2-digit",
                            month: "2-digit",
                            year: "numeric",
                            hour: "2-digit",
                            minute: "2-digit",
                        })}
                        .
                    </p>
                    <div className={styles.votingNotOpenActions}>
                        <Link to={`/${token}`} className={styles.backHomeLink}>
                            Voltar para a página inicial
                        </Link>
                    </div>
                </section>
            </div>
        );
    }

    if (!groupData.categories[categoryIndex]) {
        return <div style={{color:'white', padding:'20px'}}>Votação não encontrada.</div>;
    }

    const currentCategory = groupData.categories[categoryIndex];
    const nomeados = currentCategory.nominees;
    
    // ALTERAÇÃO 3: Removemos a const local. Usamos 'isVotingEnded' direto do contexto no return.

    return (
        <div className={styles.indicadosContainer}>
            
            <CategoryNavigator lowOpacity={lowOpacity} navigateTo={navigateTo} token={token} categoryProgress={`${categoryIndex + 1}/${groupData.categories.length}`} />
            
            <section className={styles.indicadosSection}>   
                <div className={styles.categorieTitle}>
                    <h1>{currentCategory.name}</h1>
                </div>

                <h2>{currentCategory.description}</h2>

                {!isVotingEnded && isVotingNotStarted && (
                    <p className={styles.votingNotOpenNotice} role="status">
                        A votação ainda não foi aberta. Início em{" "}
                        {groupStartDate.toLocaleString("pt-BR", {
                            day: "2-digit",
                            month: "2-digit",
                            year: "numeric",
                            hour: "2-digit",
                            minute: "2-digit",
                        })}
                        .
                    </p>
                )}

                {!isVotingEnded ? (
                    <ul>
                        {nomeados.map((nominee, index) => (
                            <li key={nominee.id} style={{ animationDelay: `${index * 0.1}s` }}>
                                <NomineesCard 
                                    content={{
                                        name: nominee.name,
                                        description: nominee.description,
                                        img: nominee.image
                                    }}
                                    numericId={currentCategory.id}
                                    onDeleteVote={() => handleDeleteVote(currentCategory.id)}
                                    onVote={() => handleVote(nominee.id, nominee.name)}
                                    votingNotStarted={isVotingNotStarted}
                                />
                            </li>
                        ))}
                    </ul>
                ) : (
                    <WinnerRevealSection
                        category={currentCategory}
                        winnerId={winnersMap[currentCategory.id]}
                    />
                )}
            </section>

        </div>
    );
};

export default Indicados;
