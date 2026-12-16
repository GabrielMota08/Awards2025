import React, { useContext, useEffect, useState } from "react";
import api from "../../services/api"; 
import AppContext from "../../context/AppContext";
import styles from "./Categoria.module.css";
import { Link, useParams } from "react-router-dom";

const Categoria = () => {
    const { token } = useParams()
    const [categories, setCategories] = useState([]);
    const [group, setGroup] = useState(null);
    const [loading, setLoading] = useState(true);
    const [wasVotingNotStarted, setWasVotingNotStarted] = useState(false);
    const { themeBg, isVotingStarted, setStartDate, setTargetDate } = useContext(AppContext);

    useEffect(() => {
        const fetchData = async () => {
            try {
                const response = await api.get(`/vote-data/${token}`, { skipAuthRedirect: true });
                const fetchedGroup = response.data.group || null;
                setGroup(fetchedGroup);
                setCategories(response.data.categories || []);
                setWasVotingNotStarted(Boolean(response.data.votingNotStarted));
                if (fetchedGroup) {
                    const parsedStart = fetchedGroup.start_date ? new Date(fetchedGroup.start_date) : null;
                    setStartDate(parsedStart && !Number.isNaN(parsedStart.getTime()) ? parsedStart : null);
                    if (fetchedGroup.end_date) {
                        setTargetDate(new Date(fetchedGroup.end_date));
                    }
                }
            } catch (error) {
                console.error("Erro ao buscar dados", error);
            } finally {
                setLoading(false);
            }
        };
        fetchData();
    }, [token, setStartDate, setTargetDate]);

    const groupStartDate = group?.start_date ? new Date(group.start_date) : null;
    const hasValidStartDate = Boolean(groupStartDate && !Number.isNaN(groupStartDate.getTime()));
    const isVotingNotStarted = hasValidStartDate && new Date() < groupStartDate;

    useEffect(() => {
        if (!isVotingStarted || !wasVotingNotStarted || isVotingNotStarted) return;
        api.get(`/vote-data/${token}`, { skipAuthRedirect: true })
            .then((response) => {
                setGroup(response.data.group || null);
                setCategories(response.data.categories || []);
                setWasVotingNotStarted(Boolean(response.data.votingNotStarted));
            })
            .catch((error) => console.error("Erro ao atualizar dados da votação", error));
    }, [isVotingStarted, wasVotingNotStarted, isVotingNotStarted, token]);

    return (   
        <>
        <section className={`${styles.categories} ${styles[`categories${themeBg || "Purple"}`]}`}>
            <h1>TODAS AS CATEGORIAS</h1>
            <div>
            <h2>
                <span className={styles.indicados}>INDICADOS</span>
                {loading
                    ? <span className={styles.titleSkeleton} aria-hidden="true" />
                    : group?.title}
            </h2>
            {loading ?
                <p className={styles.categoriesSkeleton} role="status" aria-label="Carregando categorias">
                    {Array.from({ length: 6 }, (_, index) => <span className={styles.categorySkeletonCard} key={index} />)}
                </p>
            : isVotingNotStarted ? (
                <section className={styles.votingNotOpenBox} role="status">
                    <span className={styles.votingNotOpenMessage}>
                        A votação ainda não foi aberta. Os indicados serão revelados em{" "}
                        {groupStartDate.toLocaleString("pt-BR", {
                            day: "2-digit",
                            month: "2-digit",
                            year: "numeric",
                            hour: "2-digit",
                            minute: "2-digit",
                        })}
                        .
                    </span>
                    <Link to={`/${token}`} className={styles.backHomeLink}>
                        Voltar para a página inicial
                    </Link>
                </section>
            )
            : (categories.length > 0) 
            ?   <p className={styles[`categoriesCard${themeBg || "Purple"}`]}>
                    {categories.map(({ id, name }, index) => (
                        <Link to={`/nominees/${token}/${index}`} key={id}>
                            {name}
                        </Link>
                    ))}
                </p>
            : <h4 style={{marginLeft: "20px"}}>Votação não encontrada</h4>}
            </div>
        </section>
        </>
    );
};

export default Categoria;
