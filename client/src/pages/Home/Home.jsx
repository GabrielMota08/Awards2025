import React, { useState, useEffect, useContext } from "react";
import logo2 from "../../assets/logo_reduzido.png";
import logoFooter from "../../assets/awards.png";
import styles from "./Home.module.css";
import { Link, useParams, useNavigate } from "react-router-dom";
import AppContext from "../../context/AppContext";
import { GoChevronDown } from "react-icons/go";
import { FaPlusCircle } from "react-icons/fa";
import api from "../../services/api";

const isHonorsCategory = (category) => {
    const label = String(category?.name || "").trim().normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase("pt-BR");
    return label.startsWith("men") && label.includes("honrosa");
};

const Home = () => {
    const { shortlisted, startDate, targetDate, themeBg, setStartDate, setTargetDate, isVotingStarted, activeVotingToken, setActiveVotingToken } = useContext(AppContext);
    const { token, id } = useParams();
    const navigate = useNavigate();

    const activeToken = token || activeVotingToken || "1";

    const [accessLink, setAccessLink] = useState("");
    const [honors, setHonors] = useState([]);
    const [wasVotingNotStarted, setWasVotingNotStarted] = useState(false);
    const [now, setNow] = useState(() => new Date());
    
    const [timeLeft, setTimeLeft] = useState({
        days: 0, hours: 0, minutes: 0, seconds: 0,
    });

    const isVotingNotStarted = Boolean(startDate && now < startDate);
    const isWinnersEnabled = now >= targetDate;

    useEffect(() => {
        window.scrollTo(0, 0);
    }, []);

    useEffect(() => {
        const fetchHomeData = async () => {
            try {
                const response = await api.get(`/vote-data/${activeToken}`, { skipAuthRedirect: true });
                const data = response.data;

                if (data.group) {
                    const parsedStart = data.group.start_date ? new Date(data.group.start_date) : null;
                    setStartDate(parsedStart && !Number.isNaN(parsedStart.getTime()) ? parsedStart : null);
                    if (data.group.end_date) {
                        setTargetDate(new Date(data.group.end_date));
                    }
                }
                const honorsCategory = data.honors || data.categories?.find(isHonorsCategory);
                setHonors((honorsCategory?.nominees || []).map(person => ({ ...person, img: person.image })));
                setWasVotingNotStarted(Boolean(data.votingNotStarted));
            

            } catch (err) {
                console.error("Erro ao carregar dados da Home:", err);
            }
        };

        fetchHomeData();
    }, [activeToken, setStartDate, setTargetDate]);

    useEffect(() => {
        if (!isVotingStarted || !wasVotingNotStarted || isVotingNotStarted) return;
        api.get(`/vote-data/${activeToken}`, { skipAuthRedirect: true })
            .then(({ data }) => {
                const honorsCategory = data.honors || data.categories?.find(isHonorsCategory);
                setHonors((honorsCategory?.nominees || []).map(person => ({ ...person, img: person.image })));
                setWasVotingNotStarted(Boolean(data.votingNotStarted));
            })
            .catch((err) => console.error("Erro ao atualizar destaques da Home:", err));
    }, [isVotingStarted, wasVotingNotStarted, isVotingNotStarted, activeToken]);

    const handleScroll = () => {
        const target = document.getElementById("scrollTarget");
        if (target) {
            const targetPosition = target.getBoundingClientRect().top + window.scrollY;
            window.scrollTo({
                top: targetPosition,
                behavior: "smooth",
            });
        }
    };

    useEffect(() => {
        const updateCountdown = () => {
            const currentNow = new Date();
            setNow(currentNow);
            const countdownTarget = startDate && currentNow < startDate ? startDate : targetDate;
            const difference = countdownTarget - currentNow;

            if (difference > 0) {
                const days = Math.floor(difference / (1000 * 60 * 60 * 24));
                const hours = Math.floor((difference % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
                const minutes = Math.floor((difference % (1000 * 60 * 60)) / (1000 * 60));
                const seconds = Math.floor((difference % (1000 * 60)) / 1000);

                setTimeLeft({ days, hours, minutes, seconds });
            } else {
                setTimeLeft({ days: 0, hours: 0, minutes: 0, seconds: 0 });
            }
        };

        updateCountdown();
        const interval = setInterval(updateCountdown, 1000);

        return () => clearInterval(interval);
    }, [startDate, targetDate]);

    const { days, hours, minutes, seconds } = timeLeft;

    const handleAccess = () => {
        if (!accessLink) return;
        if (accessLink.includes("http")) {
            window.location.href = accessLink;
        } else {
            setActiveVotingToken(accessLink);
            navigate(`/nominees/${accessLink}/0`);
        }
    };

    return (
        <div className={styles.home}>
            <section className={`${styles.pageElements} ${styles[`pageElements${themeBg || "Purple"}`]}`}>
                <div className={styles.title}>
                    <img src={logo2} alt="Logo2" />
                    <h1 className={styles.titleAwards}>AWARDS MELHORES DO ANO</h1>
                </div>

                <section className={styles.subtitle}>
                    <div className={`${styles.description} ${styles[`description${themeBg || "Purple"}`]}`}>
                        <Link
                            className={
                                isWinnersEnabled 
                                    ? styles.animateSlide
                                    : styles.disableWinners
                            }
                            to={`/winners/${activeToken}/${id || 0}`}
                        >
                            CONFIRA OS VENCEDORES
                        </Link>

                        <Link 
                            to={`/categories/${activeToken}`}
                            className={
                                isVotingNotStarted
                                    ? styles.disableWinners
                                    : styles.animateSlideDelay
                            }
                            aria-disabled={isVotingNotStarted}
                            tabIndex={isVotingNotStarted ? -1 : undefined}
                        >
                            VEJA OS INDICADOS
                        </Link>
                    </div>

                    <div className={`${styles.timer} ${styles[`timer${themeBg || "Purple"}`]}`}>
                        <h2>{isVotingNotStarted ? "A VOTAÇÃO ABRE EM:" : "OS VENCEDORES SERÃO REVELADOS EM:"}</h2>

                        <div className={styles.clock}>
                            <p>{days}</p>:
                            <p>{hours}</p>:
                            <p>{minutes}</p>:
                            <p>{seconds}</p>
                        </div>

                        {isVotingNotStarted ? (
                            <span className={styles.disabledVoteButton} aria-disabled="true">
                                VOTAÇÃO EM BREVE
                            </span>
                        ) : (
                            <Link to={`/nominees/${activeToken}/${id || 0}`}>VOTE AGORA</Link>
                        )}
                    </div>
                </section>

                <div id="scrollTarget" className={styles.arrowDown}>
                    <p onClick={handleScroll}>
                        <GoChevronDown />
                    </p>
                </div>
            </section>

            <section className={styles.create}>
                <p className={styles.honorsTitle}>
                    PARTICIPE AGORA
                </p>
                
                <div className={styles.createOptionsContainer}>
                    <div className={`${styles.createBox} ${styles[`createBox${themeBg || "Purple"}`]}`}>
                        <h3>Já tem um link?</h3>
                        <p className={styles.boxDesc}>Cole o link da votação abaixo para acessar.</p>
                        <div className={`${styles.inputGroup} ${styles[`inputGroup${themeBg || "Purple"}`]}`}>
                            <input 
                                type="text" 
                                placeholder={token ? token : "Cole o link ou token aqui..." }
                                value={accessLink}
                                onChange={(e) => setAccessLink(e.target.value)}
                            />
                            <button onClick={handleAccess}>
                                ACESSAR
                            </button>
                        </div>
                    </div>

                    <Link to="/account" className={`${styles.createBoxLink} ${styles[`createBoxLink${themeBg || "Purple"}`]}`}>
                        <div className={styles.createBoxContent}>
                            <FaPlusCircle className={`${styles.createIcon} ${styles[`createIcon${themeBg || "Purple"}`]}`} />
                            <h3>Crie sua Votação</h3>
                            <p className={styles.boxDesc}>Comece do zero e compartilhe com seus amigos.</p>
                        </div>
                    </Link>
                </div>
            </section>

            {!isVotingNotStarted && honors.length > 0 && (
                <section className={styles.honors}>
                    <p className={styles.honorsTitle}>MENÇÃO HONROSA</p>
                    <ul className={styles.honorsList}>
                        {honors.map((indicado) => (
                            <li
                                className={styles.honorsCard}
                                key={indicado.id}
                            >
                                <img src={indicado.img} alt={indicado.name}
                                    onLoad={(e) => {
                                        const img = e.target;
                                        const parent = img.parentNode;
                                        parent.classList.remove(styles.honorsCardA, styles.honorsCardB);
                                        parent.classList.add(img.naturalWidth > img.naturalHeight ? styles.honorsCardB : styles.honorsCardA);
                                    }} />
                                <h2>{indicado.name}</h2>
                                <p>{indicado.description}</p>
                            </li>
                        ))}
                    </ul>
                </section>
            )}

            <section className={styles.footer}>
                <div className={styles.footerLogo}>
                    <img src={logoFooter} alt="LogoFooter" />
                    <h1 className={styles.titleFooter}>AWARDS MELHORES DO ANO</h1>
                </div>
                <p>© 2024</p>
            </section>
        </div>
    );
};

export default Home;
