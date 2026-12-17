import { useEffect } from "react";
import { FaCheck, FaCircleExclamation, FaInfo } from "react-icons/fa6";
import styles from "./AlertModal.module.css";

const AlertModal = ({ message, type = "info", onClose, onConfirm, confirmLabel = "Confirmar" }) => {
    useEffect(() => {
        if (!message) return undefined;
        const handleKeyDown = (event) => {
            if (event.key === "Escape") onClose();
        };
        window.addEventListener("keydown", handleKeyDown);
        return () => window.removeEventListener("keydown", handleKeyDown);
    }, [message, onClose]);

    if (!message) return null;

    const isConfirmation = type === "confirm";
    const icon = type === "success" ? <FaCheck /> : type === "error" || isConfirmation ? <FaCircleExclamation /> : <FaInfo />;
    const title = isConfirmation ? "Confirmar remoção?" : type === "success" ? "Tudo certo!" : type === "error" ? "Ops, algo deu errado" : "Atenção";

    const handleConfirm = () => {
        onClose();
        onConfirm?.();
    };

    return (
        <div className={styles.overlay} onMouseDown={onClose}>
            <section
                className={`${styles.modal} ${styles[type] || styles.info}`}
                role="alertdialog"
                aria-modal="true"
                aria-labelledby="alert-modal-title"
                aria-describedby="alert-modal-message"
                onMouseDown={(event) => event.stopPropagation()}
            >
                <div className={styles.icon}>{icon}</div>
                <h2 id="alert-modal-title">{title}</h2>
                <p id="alert-modal-message">{message}</p>
                {isConfirmation ? (
                    <div className={styles.actions}>
                        <button type="button" className={styles.cancelButton} onClick={onClose} autoFocus>Cancelar</button>
                        <button type="button" className={styles.confirmButton} onClick={handleConfirm}>{confirmLabel}</button>
                    </div>
                ) : (
                    <button type="button" onClick={onClose} autoFocus>Entendi</button>
                )}
            </section>
        </div>
    );
};

export default AlertModal;
