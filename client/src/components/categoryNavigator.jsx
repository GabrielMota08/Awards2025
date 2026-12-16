import { MdArrowBackIosNew, MdArrowForwardIos } from "react-icons/md";
import { Link } from "react-router-dom";
import styles from "./categoryNavigator.module.css"
import { FaArrowLeftLong } from "react-icons/fa6";
import { useContext } from "react";
import AppContext from "../context/AppContext";

const CategoryNavigator = ({ lowOpacity, navigateTo, token, categoryProgress, isLoading = false }) => {

    const {themeBg} = useContext(AppContext);

    return (
        <div className={`${styles.categoriesNominees} ${styles[`categoriesNominees${themeBg || "Purple"}`]}`}>
            <Link to={`/${token}`} className={styles.backToHome}>
                <FaArrowLeftLong /> PÁGINA INICIAL
            </Link>
            <section className={styles.categoriesNomineesSection}>
                <div 
                    className={`${isLoading ? styles.disabledNavigation : ""} ${
                        lowOpacity === 1 
                        ? styles.lowOpacity 
                        : styles.setaAnterior
                    }`}
                    aria-disabled={isLoading || lowOpacity === 1}
                    onClick={() => !isLoading && navigateTo("prev")}
                >
                    <MdArrowBackIosNew />
                    <p>Anterior</p>
                </div>

                <Link to={`/categories/${token}`}>VER CATEGORIAS</Link>

                <div 
                    className={`${isLoading ? styles.disabledNavigation : ""} ${
                        lowOpacity === 2 
                        ? styles.lowOpacity 
                        : styles.setaProximo
                    }`}
                    aria-disabled={isLoading || lowOpacity === 2}
                    onClick={() => !isLoading && navigateTo("next")}
                >
                    <p>Próximo</p>
                    <MdArrowForwardIos />
                </div>
            </section>
            <div className={styles.votesCast}>
                {categoryProgress}
            </div>
        </div>
    )
}

export default CategoryNavigator;
