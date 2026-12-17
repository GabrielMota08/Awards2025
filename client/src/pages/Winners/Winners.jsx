import React, { useEffect, useState, useContext } from "react";
import { Link, useParams, useNavigate } from "react-router-dom";
import api from "../../services/api";
import AppContext from "../../context/AppContext";
import WinnerRevealSection from "../../components/WinnerRevealSection";
import styles from "./Winners.module.css";
import CategoryNavigator from "../../components/categoryNavigator";

const Winners = () => {
    const { token, id } = useParams(); 
    const navigate = useNavigate();

    const [groupData, setGroupData] = useState(null);
    const [winnersMap, setWinnersMap] = useState({});
    const [loading, setLoading] = useState(true);
    
    const [lowOpacity, setLowOpacity] = useState(0);
    const categoryIndex = Number(id || 0);

    useEffect(() => {
        window.scrollTo(0, 0);
    }, [categoryIndex]);

useEffect(() => {
        const fetchData = async () => {
            try {
                const response = await api.get(`/vote-data/${token}`, { skipAuthRedirect: true });
                setGroupData(response.data);

                try {
                    const winnersRes = await api.get(`/winners/${token}`, { skipAuthRedirect: true });
                    setWinnersMap(winnersRes.data);
                } catch (err) {
                    console.error("Erro ao carregar os vencedores.", err);
                }

            } catch (err) {
                console.error("Erro ao buscar dados", err);

            } finally {
                setLoading(false);
            }
        };
        fetchData();
    }, [token]);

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
            navigate(`/winners/${token}/${next}`);
        }
    };

    if (loading) return (
        <div className={styles.loadingSkeleton} role="status" aria-label="Carregando vencedores">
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
    if (!groupData || !groupData.categories[categoryIndex]) {
        return <div style={{ color: "white", padding: "20px" }}>Categoria inválida.</div>;
    }

    const currentCategory = groupData.categories[categoryIndex];

    return (
        <div className={styles.indicadosContainer}>
            <CategoryNavigator
                lowOpacity={lowOpacity}
                navigateTo={navigateTo}
                token={token}
                categoryProgress={`${categoryIndex + 1}/${groupData.categories.length}`}
            />

            <section className={styles.indicadosSection}>
                <div className={styles.categorieTitle}>
                    <h1>{currentCategory.name}</h1>
                </div>

                <h2>{currentCategory.description}</h2>

                <WinnerRevealSection
                    category={currentCategory}
                    winnerId={winnersMap[currentCategory.id]}
                />
            </section>
        </div>
    );
};

export default Winners;
