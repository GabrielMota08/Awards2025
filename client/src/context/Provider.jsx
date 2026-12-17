import React, { useState, useEffect, useCallback, useMemo } from 'react';
import AppContext from './AppContext';
import PropTypes from 'prop-types';
import api from '../services/api'; 
import AlertModal from '../components/AlertModal';
import { useLocation } from 'react-router-dom';

const getVotingTokenFromPath = (pathname) => {
    const routeMatch = pathname.match(/^\/(?:nominees|winners|categories|auth)\/([^/]+)/);
    if (routeMatch) return decodeURIComponent(routeMatch[1]);
    const firstSegment = pathname.split('/').filter(Boolean)[0];
    const systemRoutes = ['auth', 'account', 'login', 'register', 'nominees', 'winners', 'categories'];
    return firstSegment && !systemRoutes.includes(firstSegment) ? decodeURIComponent(firstSegment) : null;
};

function Provider({ children }) {
    const location = useLocation();
    const [menuOpen, setMenuOpen] = useState(false);
    const [user, setUser] = useState(null);
    const [isLoading, setIsLoading] = useState(true);
    const [isAuthenticated, setIsAuthenticated] = useState(false);
    
    const DEFAULT_TOKEN = "1";
    const [activeVotingToken, setActiveVotingToken] = useState(() => localStorage.getItem('activeVotingToken') || DEFAULT_TOKEN);

    const [startDate, setStartDate] = useState(null);
    const [targetDate, setTargetDate] = useState(new Date("2026-01-01"));
    const [isVotingStarted, setIsVotingStarted] = useState(false);
    const [isVotingEnded, setIsVotingEnded] = useState(false);
    
    const [themeBg, setThemeBg] = useState("Purple"); 
    const [alertModal, setAlertModal] = useState(null);

    const rememberVotingToken = useCallback((token) => {
        if (!token) return;
        const normalizedToken = String(token).trim();
        if (!normalizedToken) return;
        localStorage.setItem('activeVotingToken', normalizedToken);
        setActiveVotingToken((currentToken) => {
            if (currentToken !== normalizedToken) setVotes({});
            return normalizedToken;
        });
    }, []);

    const showModal = useCallback((message, type = "info") => {
        setAlertModal({ message, type });
    }, []);
    const showConfirm = useCallback((message, onConfirm) => {
        setAlertModal({ message, type: "confirm", onConfirm });
    }, []);
    const closeModal = useCallback(() => setAlertModal(null), []);
    
    const shortlisted = []; 
    const [votes, setVotes] = useState({}); 

    const saveVote = useCallback((categoryId, nomineeName) => {
        setVotes((prev) => ({
            ...prev,
            [categoryId]: nomineeName
        }));
    }, []);

    const fetchUserVotes = useCallback(async (groupId) => {
        const token = localStorage.getItem('token');
        if (!token) return;

        try {
            const response = await api.get(`/my-votes/${groupId}`);
            setVotes(prev => ({ ...prev, ...response.data }));
        } catch (error) {
            console.error("Erro ao buscar votos anteriores:", error);
        }
    }, []);

    useEffect(() => {
        const checkTime = () => {
            const now = new Date();
            setIsVotingStarted(!startDate || now >= startDate);
            setIsVotingEnded(now > targetDate);
        };
        checkTime();
        const timer = setInterval(checkTime, 1000);
        return () => clearInterval(timer);
    }, [startDate, targetDate]);

    useEffect(() => {
        const routeToken = getVotingTokenFromPath(location.pathname);
        if (routeToken) rememberVotingToken(routeToken);
    }, [location.pathname, rememberVotingToken]);

    useEffect(() => {
        let isCurrent = true;
        api.get(`/vote-data/${activeVotingToken}`, { skipAuthRedirect: true })
            .then(async ({ data }) => {
                if (!isCurrent || !data.group) return;
                const parsedStart = data.group.start_date ? new Date(data.group.start_date) : null;
                setStartDate(parsedStart && !Number.isNaN(parsedStart.getTime()) ? parsedStart : null);
                if (data.group.end_date) setTargetDate(new Date(data.group.end_date));
                const colorNames = {
                    "#24398e": "Blue", "#2e7d32": "Green", "#e91e63": "Pink",
                    "#4fc3f7": "LightBlue", "#8bc34a": "LightGreen", "#ef6c00": "Orange",
                    "#7c4dff": "Purple", "#e53935": "Red"
                };
                setThemeBg(data.group.theme ? colorNames[data.group.theme.toLowerCase()] || "Purple" : "Purple");
                if (user) await fetchUserVotes(data.group.id);
            })
            .catch((error) => console.error("Erro ao carregar dados da votação ativa:", error));
        return () => { isCurrent = false; };
    }, [activeVotingToken, user, fetchUserVotes]);

    useEffect(() => {
        const initApp = async () => {
            const tokenLS = localStorage.getItem('token');
            const storedUser = localStorage.getItem('user');
            if (tokenLS && storedUser) {
                try {
                    await api.get("/validate-token", {
                        headers: { Authorization: `Bearer ${tokenLS}` }
                    }).catch(() => null); 

                    const storedUserData = JSON.parse(storedUser);
                    setUser(storedUserData);
                    setIsAuthenticated(true);
                } catch (error) {
                    localStorage.removeItem("token");
                    localStorage.removeItem("user");
                }
            }

            const tokenToKeep = getVotingTokenFromPath(window.location.pathname)
                || localStorage.getItem('activeVotingToken')
                || DEFAULT_TOKEN;
            rememberVotingToken(tokenToKeep);
            setIsLoading(false);
        };

        initApp();
    }, [fetchUserVotes, rememberVotingToken]);

    const login = async (email, password) => {
        try {
            const response = await api.post("/login", { email, password });
            if (response.data.token) {
                localStorage.setItem("token", response.data.token);
                localStorage.setItem("user", JSON.stringify(response.data.user)); 
                setUser(response.data.user);
                setIsAuthenticated(true);
                window.location.href = "/account"; 
                return { success: true };
            }
            return { success: false, msg: response.data.msg };
        } catch (error) {
            return { success: false, msg: "Erro de conexão" };
        }
    };

    const logout = () => {
        localStorage.removeItem("token");
        localStorage.removeItem("user");
        setUser(null);
        setIsAuthenticated(false);
        setVotes({}); 
        window.location.href = "/";
    };

    const value = useMemo(() => ({
        menuOpen, 
        setMenuOpen,
        user, 
        login, 
        logout,
        isLoading, 
        isAuthenticated,
        votes, 
        saveVote, 
        fetchUserVotes,
        startDate,
        setStartDate,
        targetDate, 
        setTargetDate, 
        isVotingStarted,
        isVotingEnded,
        shortlisted,
        themeBg, 
        setThemeBg,
        activeVotingToken,
        setActiveVotingToken: rememberVotingToken,
        showModal,
        showConfirm
    }), [menuOpen, user, isLoading, isAuthenticated, votes, saveVote, fetchUserVotes, startDate, targetDate, isVotingStarted, isVotingEnded, shortlisted, themeBg, activeVotingToken, rememberVotingToken, showModal, showConfirm]);

    return (
        <AppContext.Provider value={value}>
            <>
                {!isLoading && children}
                <AlertModal message={alertModal?.message} type={alertModal?.type} onClose={closeModal} onConfirm={alertModal?.onConfirm} confirmLabel="Remover indicado" />
            </>
        </AppContext.Provider>
    );
}

export default Provider;

Provider.propTypes = {
    children: PropTypes.any,
};
