import { useEffect, useMemo, useRef, useState } from "react";
import PropTypes from "prop-types";
import { FaTrophy } from "react-icons/fa6";
import ResultsCard from "./resultsCard";
import { extractYouTubeVideo, loadYouTubeIframeApi } from "../utils/youtube";
import styles from "./WinnerRevealSection.module.css";

const REVEAL_DURATION_MS = 3000;

const WinnerRevealSection = ({ category, winnerId }) => {
    const [revealedCategories, setRevealedCategories] = useState({});
    const [isRevealing, setIsRevealing] = useState(false);

    const playerHostRef = useRef(null);
    const playerRef = useRef(null);
    const isPlayerReadyRef = useRef(false);
    const pendingPlayRef = useRef(false);
    const isMountedCategoryRef = useRef(true);
    const timerRef = useRef(null);

    const revealAnimation = category.reveal_animation !== false && Number(category.reveal_animation) !== 0;
    const isRevealed = !revealAnimation || Boolean(revealedCategories[category.id]);

    const winnerNominee = useMemo(
        () => category.nominees.find((nominee) => Number(nominee.id) === Number(winnerId)) || null,
        [category.nominees, winnerId]
    );
    const winnerVideo = useMemo(
        () => extractYouTubeVideo(winnerNominee?.video_url),
        [winnerNominee?.video_url]
    );

    const destroyPlayer = () => {
        isPlayerReadyRef.current = false;
        pendingPlayRef.current = false;
        if (playerRef.current) {
            try {
                playerRef.current.destroy();
            } catch {
                // Ignore destroy errors from unmounted YouTube nodes.
            }
            playerRef.current = null;
        }
        if (playerHostRef.current) {
            playerHostRef.current.innerHTML = "";
        }
    };

    useEffect(() => {
        isMountedCategoryRef.current = true;

        if (timerRef.current) {
            clearTimeout(timerRef.current);
            timerRef.current = null;
        }
        setIsRevealing(false);
        destroyPlayer();

        if (!winnerVideo?.videoId) {
            return () => {
                isMountedCategoryRef.current = false;
            };
        }

        let isCancelled = false;

        loadYouTubeIframeApi()
            .then((YT) => {
                if (isCancelled || !isMountedCategoryRef.current || !playerHostRef.current) return;

                destroyPlayer();

                const mountNode = document.createElement("div");
                playerHostRef.current.appendChild(mountNode);

                playerRef.current = new YT.Player(mountNode, {
                    width: "200",
                    height: "200",
                    videoId: winnerVideo.videoId,
                    playerVars: {
                        autoplay: 0,
                        controls: 0,
                        playsinline: 1,
                        rel: 0,
                        start: winnerVideo.startSeconds || 0,
                    },
                    events: {
                        onReady: (event) => {
                            if (isCancelled || !isMountedCategoryRef.current) return;
                            isPlayerReadyRef.current = true;
                            if (pendingPlayRef.current) {
                                pendingPlayRef.current = false;
                                if (typeof event.target.unMute === "function") event.target.unMute();
                                if (typeof event.target.setVolume === "function") event.target.setVolume(100);
                                event.target.playVideo();
                            }
                        },
                        onError: (event) => {
                            pendingPlayRef.current = false;
                            console.warn("Não foi possível reproduzir o vídeo do YouTube:", event?.data);
                        },
                    },
                });
            })
            .catch((err) => {
                console.warn("Erro ao carregar API do YouTube:", err);
            });

        return () => {
            isCancelled = true;
            isMountedCategoryRef.current = false;
            if (timerRef.current) {
                clearTimeout(timerRef.current);
                timerRef.current = null;
            }
            destroyPlayer();
        };
    }, [category.id, winnerVideo?.videoId, winnerVideo?.startSeconds]);

    const startWinnerMusic = () => {
        if (!winnerVideo?.videoId) return;

        if (playerRef.current && isPlayerReadyRef.current) {
            if (typeof playerRef.current.unMute === "function") playerRef.current.unMute();
            if (typeof playerRef.current.setVolume === "function") playerRef.current.setVolume(100);
            playerRef.current.playVideo();
        } else {
            pendingPlayRef.current = true;
        }
    };

    const handleRevealWinner = () => {
        if (isRevealed || isRevealing) return;

        setIsRevealing(true);

        timerRef.current = setTimeout(() => {
            timerRef.current = null;
            if (!isMountedCategoryRef.current) return;

            setIsRevealing(false);
            setRevealedCategories((prev) => ({
                ...prev,
                [category.id]: true,
            }));
            startWinnerMusic();
        }, REVEAL_DURATION_MS);
    };

    return (
        <>
            {revealAnimation && !isRevealed && !isRevealing && (
                <div className={styles.revealToolbar}>
                    <button type="button" className={styles.revealButton} onClick={handleRevealWinner}>
                        <FaTrophy /> REVELAR VENCEDOR
                    </button>
                </div>
            )}

            {revealAnimation && isRevealing && (
                <div className={styles.revealOverlay} role="status" aria-live="polite">
                    <p className={styles.revealPhrase}>E o vencedor é...</p>
                </div>
            )}

            <div className={styles.hiddenYoutubeHost} aria-hidden="true" ref={playerHostRef} />

            <ul>
                {category.nominees.map((nominee) => {
                    const isWinner = Number(winnerId) === Number(nominee.id);

                    return (
                        <li key={nominee.id}>
                            <ResultsCard
                                content={nominee}
                                numericId={category.id}
                                winner={isWinner}
                                revealed={isRevealed}
                                animateWinner={revealAnimation}
                            />
                        </li>
                    );
                })}
            </ul>
        </>
    );
};

WinnerRevealSection.propTypes = {
    category: PropTypes.shape({
        id: PropTypes.number.isRequired,
        nominees: PropTypes.arrayOf(
            PropTypes.shape({
                id: PropTypes.number.isRequired,
                name: PropTypes.string.isRequired,
                description: PropTypes.string,
                image: PropTypes.string,
                video_url: PropTypes.string,
            })
        ).isRequired,
        reveal_animation: PropTypes.oneOfType([PropTypes.bool, PropTypes.number]),
    }).isRequired,
    winnerId: PropTypes.number,
};

export default WinnerRevealSection;
