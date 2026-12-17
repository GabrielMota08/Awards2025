import React, { useEffect, useContext, useState } from "react";
import { Link, useParams } from "react-router-dom";
import awards from "../assets/awards.png";
import { BsPerson } from "react-icons/bs";
import { IoMdMenu } from "react-icons/io";
import styles from "./navbar.module.css";
import AppContext from "../context/AppContext";

const Navbar = () => {
    const { isVotingStarted, isVotingEnded, themeBg, user, activeVotingToken } = useContext(AppContext);
    const { token, id } = useParams();
    const [isMobile, setIsMobile] = useState(window.innerWidth <= 700);
    const [mobileMenuExpanded, setMobileMenuExpanded] = useState(false);

    useEffect(() => {
        const mediaQuery = window.matchMedia("(max-width: 700px)");
        const handleResize = (event) => {
            setIsMobile(event.matches);
            setMobileMenuExpanded(false);
        };

        handleResize(mediaQuery);
        mediaQuery.addEventListener("change", handleResize);
        return () => mediaQuery.removeEventListener("change", handleResize);
    }, []);

    const votingToken = token || activeVotingToken || 1;

    return (
        <nav id={styles.navbar} className={styles[`navbar${themeBg || "Purple"}`]}>
            <div className={styles.navbarHeader}>
                <h2>
                    <Link to={`/${votingToken}`}>
                        <img src={awards} alt="logo" className={styles.logoImg} />
                    </Link>
                </h2>
                <div className={styles.mobileControls}>
                    <button
                        type="button"
                        className={styles.mobileMenuToggle}
                        aria-label={mobileMenuExpanded ? "Fechar menu" : "Abrir menu"}
                        aria-expanded={mobileMenuExpanded}
                        onClick={() => setMobileMenuExpanded(open => !open)}
                    >
                        <IoMdMenu />
                    </button>
                    <Link to={!user ? "/auth" : "/account"} aria-label={user ? "Minha conta" : "Entrar"}>
                        <BsPerson />
                    </Link>
                </div>
            </div>

            <div className={`${styles.optionsNavbar} ${isMobile ? (mobileMenuExpanded ? styles.mobileMenuExpanded : styles.mobileMenuCollapsed) : ""}`}>
                {isVotingEnded ? (
                    <Link to={`/winners/${votingToken}/${id || 0}`}><p>VENCEDORES</p></Link>
                ) : (
                    <p className={styles.winnerNavbarButton}>VENCEDORES</p>
                )}

                {isVotingStarted ? (
                    <>
                        <Link to={`/nominees/${votingToken}/${id || 0}`}><p>VOTA{"\u00C7\u00C3O"}</p></Link>
                        <Link to={`/categories/${votingToken}`}><p>CATEGORIAS</p></Link>
                    </>
                ) : (
                    <>
                        <p className={styles.winnerNavbarButton}>VOTA{"\u00C7\u00C3O"}</p>
                        <p className={styles.winnerNavbarButton}>CATEGORIAS</p>
                    </>
                )}
            </div>
        </nav>
    );
};

export default Navbar;
