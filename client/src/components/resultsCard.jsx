import React, { useContext } from "react";
import PropTypes from "prop-types";
import styles from "./resultsCard.module.css";
import AppContext from "../context/AppContext";

const ResultsCard = ({ content, numericId, winner, revealed = true, animateWinner = true }) => {
    const { votes } = useContext(AppContext);
    const showWinner = revealed && winner;
    const showExpired = revealed && !winner;

    return (
        <div 
            className={`${styles.resultsCardDiv} ${
                showWinner ? `${styles.winnerCard} ${animateWinner ? styles.winnerCardAnimated : ""}` : showExpired ? styles.voteExpiredDiv : ""
            }`}
        >
            <li // Obs: Certifique-se que o pai deste componente seja um <ul>
                className={styles.nomineesCard}
                key={content.name}
            >
                <div className={styles.cardMedia}>
                    {/* Imagem Principal */}
                    <img
                        src={content.image} // Verifique se o objeto traz 'image' ou 'img'
                        alt={content.name}
                        className={styles.imgNomineesCard}
                        onLoad={(e) => {
                            const img = e.target;
                            const card = img.closest("li");
                            if (!card) return;
                            
                            card.classList.remove(styles.nomineesCardA, styles.nomineesCardB);

                            if (img.naturalWidth > img.naturalHeight) {
                                card.classList.add(styles.nomineesCardB);
                            } else {
                                card.classList.add(styles.nomineesCardA);
                            }
                        }}
                    />
                    
                    <button 
                        className={`${styles.voteButton} ${
                            showWinner ? styles.vencedor : showExpired ? styles.voteExpired : styles.awaitingReveal
                        }`}
                        disabled={votes[numericId] !== undefined || !revealed}
                    >
                        <span>
                            {!revealed ? "AGUARDANDO REVELAÇÃO" : winner ? "VENCEDOR" : "VOTAÇÃO ENCERRADA"}
                        </span>
                    </button>
                </div>

                <h2>{content.name}</h2>
                <p>{content.description}</p>
            </li>
        </div>
    );
};

ResultsCard.propTypes = {
    content: PropTypes.shape({
        id: PropTypes.oneOfType([PropTypes.number, PropTypes.string]).isRequired,
        image: PropTypes.string.isRequired,
        name: PropTypes.string.isRequired,
        description: PropTypes.string.isRequired,
    }).isRequired,
    numericId: PropTypes.number.isRequired,
    showLink: PropTypes.bool,
    winner: PropTypes.bool,
    revealed: PropTypes.bool,
    animateWinner: PropTypes.bool
};

export default ResultsCard;
