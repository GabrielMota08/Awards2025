const YOUTUBE_ID_REGEX = /^[a-zA-Z0-9_-]{11}$/;

const parseStartSeconds = (rawTime) => {
    if (!rawTime) return 0;
    const value = String(rawTime).trim();
    if (/^\d+$/.test(value)) return Number(value);

    const match = value.match(/(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s)?/i);
    if (!match) return 0;
    const hours = Number(match[1] || 0);
    const minutes = Number(match[2] || 0);
    const seconds = Number(match[3] || 0);
    return hours * 3600 + minutes * 60 + seconds;
};

export const extractYouTubeVideo = (rawUrl) => {
    if (!rawUrl) return null;
    const trimmed = String(rawUrl).trim();
    if (!trimmed) return null;

    if (YOUTUBE_ID_REGEX.test(trimmed)) {
        return { videoId: trimmed, startSeconds: 0 };
    }

    try {
        const parsed = new URL(trimmed);
        const host = parsed.hostname.replace(/^www\./i, "").toLowerCase();
        let videoId = null;

        if (host === "youtu.be") {
            videoId = parsed.pathname.split("/").filter(Boolean)[0] || null;
        } else if (host === "youtube.com" || host === "m.youtube.com" || host === "music.youtube.com") {
            const pathParts = parsed.pathname.split("/").filter(Boolean);
            if (parsed.pathname === "/watch") {
                videoId = parsed.searchParams.get("v");
            } else if (pathParts[0] === "embed" || pathParts[0] === "shorts" || pathParts[0] === "live") {
                videoId = pathParts[1] || null;
            }
        }

        if (!videoId || !YOUTUBE_ID_REGEX.test(videoId)) {
            return null;
        }

        const startSeconds = parseStartSeconds(parsed.searchParams.get("t") || parsed.searchParams.get("start"));
        return { videoId, startSeconds };
    } catch {
        return null;
    }
};

let ytApiPromise = null;

export const loadYouTubeIframeApi = () => {
    if (typeof window === "undefined") {
        return Promise.reject(new Error("Window unavailable"));
    }

    if (window.YT && typeof window.YT.Player === "function") {
        return Promise.resolve(window.YT);
    }

    if (ytApiPromise) {
        return ytApiPromise;
    }

    ytApiPromise = new Promise((resolve, reject) => {
        const previousReady = window.onYouTubeIframeAPIReady;
        window.onYouTubeIframeAPIReady = () => {
            if (typeof previousReady === "function") {
                previousReady();
            }
            resolve(window.YT);
        };

        const existingScript = document.querySelector('script[src="https://www.youtube.com/iframe_api"]');
        if (!existingScript) {
            const script = document.createElement("script");
            script.src = "https://www.youtube.com/iframe_api";
            script.async = true;
            script.onerror = () => {
                ytApiPromise = null;
                reject(new Error("Falha ao carregar API do YouTube"));
            };
            document.head.appendChild(script);
        }
    });

    return ytApiPromise;
};

