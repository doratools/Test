(function () {
    const VIDEO_ID_REGEX = /^[A-Za-z0-9_-]{11}$/;
    const params = new URLSearchParams(window.location.search);
    const rawVid = (params.get("v") || "").trim();
    const initialVideoId = VIDEO_ID_REGEX.test(rawVid) ? rawVid : null;

    const UNNECESSARY_SELECTORS = [
        'link[href*="headbar-sidebar.css"]',
        'link[href*="music-addon.css"]',
        "#playerWrapper",
        "#youtube-player",
        "#contentContainer",
        "#tabBar",
        "#customAlertOverlay",
        "#pickerOverlay",
        "#songMenu",
        "#sidebar-toggle",
        ".top-brand-bar",
        ".sidebar-backdrop",
        ".sidebar-drawer",
        'script[src*="addons.js"]',
        'script[src*="sidebar-module-blocker.js"]',
    ];

    function dumpUnnecessaryDom(isDirect) {
        if (!isDirect) return;
        for (let i = 0; i < UNNECESSARY_SELECTORS.length; i++) {
            document.querySelectorAll(UNNECESSARY_SELECTORS[i]).forEach((el) => {
                if (!el.closest("#dora-player-root")) {
                    el.remove();
                }
            });
        }
        document.body.classList.remove("has-tabs", "has-chrome");
        document.body.classList.add("direct-player-only");
    }

    function createStore(reducer, preloadedState) {
        let state = preloadedState;
        const listeners = new Set();
        return {
            getState: () => state,
            dispatch: (action) => {
                const nextState = reducer(state, action);
                if (nextState !== state) {
                    state = nextState;
                    listeners.forEach((fn) => fn());
                }
                return action;
            },
            subscribe: (fn) => {
                listeners.add(fn);
                return () => listeners.delete(fn);
            },
        };
    }

    const initialState = {
        videoId: initialVideoId,
        isDirectMode: Boolean(initialVideoId),
        autoplay: params.get("ap") === "1" ? 1 : 0,
        volume: Math.min(100, Math.max(0, parseInt(params.get("vol") || "100", 10) || 100)),
        customColor: params.get("c") || "",
        title: initialVideoId ? `YouTube Track (${initialVideoId})` : "No track loaded",
        isPlaying: false,
        isLooping: false,
    };

    function playerReducer(state, action) {
        switch (action.type) {
            case "SET_VIDEO_ID":
                if (action.videoId) dumpUnnecessaryDom(true);
                return {
                    ...state,
                    videoId: action.videoId,
                    isDirectMode: Boolean(action.videoId),
                    title: action.videoId ? `YouTube Track (${action.videoId})` : "No track loaded",
                    isPlaying: false,
                };
            case "SET_TITLE":
                return action.title === state.title ? state : { ...state, title: action.title };
            case "SET_PLAYING":
                return action.isPlaying === state.isPlaying ? state : { ...state, isPlaying: action.isPlaying };
            case "TOGGLE_LOOP":
                return { ...state, isLooping: !state.isLooping };
            default:
                return state;
        }
    }

    dumpUnnecessaryDom(Boolean(initialVideoId));
    const store = createStore(playerReducer, initialState);

    if (!initialVideoId && !document.getElementById("dora-core-script")) {
        const core = document.createElement("script");
        core.id = "dora-core-script";
        core.src = "./core.js";
        core.onload = () => {
            if (!store.getState().isDirectMode && !document.getElementById("dora-addons-script")) {
                const add = document.createElement("script");
                add.id = "dora-addons-script";
                add.src = "./addons.js";
                document.head.appendChild(add);
            }
        };
        document.head.appendChild(core);
    }

    function fmt(sec) {
        const s = Math.max(0, Math.floor(sec || 0));
        const m = Math.floor(s / 60);
        const r = s % 60;
        return `${m}:${r < 10 ? "0" : ""}${r}`;
    }

    function paintTheme(vid, customColor) {
        const img = new Image();
        img.crossOrigin = "anonymous";
        img.src = `https://img.youtube.com/vi/${vid}/hqdefault.jpg`;
        img.onload = () => {
            try {
                const canvas = document.createElement("canvas");
                const ctx = canvas.getContext("2d");
                canvas.width = 50;
                canvas.height = 50;
                ctx.drawImage(img, 0, 0, 50, 50);
                const data = ctx.getImageData(0, 0, 50, 50).data;
                const colors = [];
                let best = { r: 255, g: 51, b: 133, score: -1 };

                for (let i = 0; i < data.length; i += 16) {
                    const r = data[i], g = data[i + 1], b = data[i + 2];
                    const lum = (r * 299 + g * 587 + b * 114) / 1000;
                    const sat = lum * (Math.max(r, g, b) - Math.min(r, g, b));
                    if (sat > best.score && lum > 30 && lum < 245) best = { r, g, b, score: sat };
                    if (lum > 20 && lum < 240) colors.push({ r, g, b });
                }

                let c1 = `rgb(${best.r}, ${best.g}, ${best.b})`;
                const bestLum = (best.r * 299 + best.g * 587 + best.b * 114) / 1000;
                if (bestLum < 90) {
                    const f = 140 / (bestLum || 1);
                    c1 = `rgb(${Math.min(255, Math.floor(best.r * f))}, ${Math.min(255, Math.floor(best.g * f))}, ${Math.min(255, Math.floor(best.b * f))})`;
                }

                const rgb = (c) => `rgb(${c.r}, ${c.g}, ${c.b})`;
                const c2 = colors[Math.floor(colors.length / 3)] ? rgb(colors[Math.floor(colors.length / 3)]) : `rgb(${Math.max(0, best.r - 40)}, ${Math.max(0, best.g - 40)}, ${Math.max(0, best.b - 40)})`;
                const c3 = colors[Math.floor(colors.length / 1.5)] ? rgb(colors[Math.floor(colors.length / 1.5)]) : `rgb(${Math.min(255, best.r + 30)}, ${Math.min(255, best.g + 10)}, ${Math.min(255, best.b + 50)})`;
                const c4 = colors[colors.length - 1] ? rgb(colors[colors.length - 1]) : `rgb(${Math.max(0, best.r - 70)}, ${Math.max(0, best.g - 70)}, ${Math.max(0, best.b - 70)})`;
                const c5 = colors[Math.floor(colors.length / 4)] ? rgb(colors[Math.floor(colors.length / 4)]) : "rgb(20, 20, 25)";

                const st = document.documentElement.style;
                st.setProperty("--c1", customColor ? `#${customColor}` : c1);
                st.setProperty("--c2", c2);
                st.setProperty("--c3", c3);
                st.setProperty("--c4", c4);
                st.setProperty("--c5", c5);
            } catch (_) {}
        };
    }

    let reactRoot = null;

    function mountReactApp(React, ReactDOM) {
        if (reactRoot) return;
        const { useEffect, useRef, useState } = React;
        const h = React.createElement;

        function useStoreSelector() {
            const [, force] = useState(0);
            useEffect(() => store.subscribe(() => force((n) => (n + 1) & 1023)), []);
            return store.getState();
        }

        function PlayerView() {
            const { videoId, isDirectMode, autoplay, volume, customColor, title, isPlaying, isLooping } = useStoreSelector();
            const ytRef = useRef(null);
            const timerRef = useRef(null);
            const fillRef = useRef(null);
            const timeRef = useRef(null);
            const barRef = useRef(null);

            useEffect(() => {
                dumpUnnecessaryDom(isDirectMode);
                if (!videoId) return;

                paintTheme(videoId, customColor);
                if (fillRef.current) fillRef.current.style.width = "0%";
                if (timeRef.current) timeRef.current.textContent = "0:00 / 0:00";

                const oldEl = document.getElementById("yt-lite-host");
                if (oldEl) oldEl.remove();
                const host = document.createElement("div");
                host.id = "yt-lite-host";
                host.style.display = "none";
                document.body.appendChild(host);

                const startTimer = () => {
                    clearInterval(timerRef.current);
                    timerRef.current = setInterval(() => {
                        const p = ytRef.current;
                        if (!p || typeof p.getCurrentTime !== "function") return;
                        const cur = p.getCurrentTime();
                        const dur = p.getDuration();
                        if (dur > 0) {
                            if (fillRef.current) fillRef.current.style.width = `${(cur / dur) * 100}%`;
                            if (timeRef.current) timeRef.current.textContent = `${fmt(cur)} / ${fmt(dur)}`;
                        }
                    }, 500);
                };

                const createYT = () => {
                    ytRef.current = new window.YT.Player("yt-lite-host", {
                        height: "0",
                        width: "0",
                        videoId,
                        playerVars: {
                            autoplay,
                            controls: 0,
                            disablekb: 1,
                            fs: 0,
                            iv_load_policy: 3,
                            modestbranding: 1,
                            playsinline: 1,
                        },
                        events: {
                            onReady: (e) => {
                                e.target.setVolume(volume);
                                if (autoplay) e.target.playVideo();
                                const d = e.target.getVideoData && e.target.getVideoData();
                                if (d && d.title) store.dispatch({ type: "SET_TITLE", title: d.title });
                            },
                            onStateChange: (e) => {
                                const S = window.YT.PlayerState;
                                if (e.data === S.PLAYING) {
                                    store.dispatch({ type: "SET_PLAYING", isPlaying: true });
                                    const d = e.target.getVideoData && e.target.getVideoData();
                                    if (d && d.title) store.dispatch({ type: "SET_TITLE", title: d.title });
                                    startTimer();
                                } else if (e.data === S.PAUSED) {
                                    store.dispatch({ type: "SET_PLAYING", isPlaying: false });
                                    clearInterval(timerRef.current);
                                } else if (e.data === S.ENDED) {
                                    store.dispatch({ type: "SET_PLAYING", isPlaying: false });
                                    clearInterval(timerRef.current);
                                    if (store.getState().isLooping) {
                                        e.target.seekTo(0);
                                        e.target.playVideo();
                                    }
                                }
                            },
                        },
                    });
                };

                if (window.YT && window.YT.Player) {
                    createYT();
                } else {
                    const prev = window.onYouTubeIframeAPIReady;
                    window.onYouTubeIframeAPIReady = () => {
                        if (typeof prev === "function") prev();
                        createYT();
                    };
                    if (!document.getElementById("yt-iframe-api")) {
                        const s = document.createElement("script");
                        s.id = "yt-iframe-api";
                        s.src = "https://www.youtube.com/iframe_api";
                        document.head.appendChild(s);
                    }
                }

                return () => clearInterval(timerRef.current);
            }, [videoId, isDirectMode, autoplay, volume, customColor]);

            if (!videoId) return null;

            const ytUrl = `https://www.youtube.com/watch?v=${videoId}`;
            const onSeek = (e) => {
                const p = ytRef.current;
                const bar = barRef.current;
                if (!p || !bar || typeof p.getDuration !== "function") return;
                const rect = bar.getBoundingClientRect();
                const ratio = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
                const dur = p.getDuration() || 0;
                p.seekTo(ratio * dur, true);
                if (fillRef.current) fillRef.current.style.width = `${ratio * 100}%`;
                if (dur > 0 && timeRef.current) timeRef.current.textContent = `${fmt(ratio * dur)} / ${fmt(dur)}`;
            };

            return h(
                "div",
                { className: `player-wrapper${isPlaying ? " playing" : ""}`, id: "playerWrapper" },
                h(
                    "div",
                    { className: "player-main" },
                    h(
                        "div",
                        { className: "track-left" },
                        h(
                            "a",
                            { className: "yt-link", href: ytUrl, target: "_blank", rel: "noopener noreferrer", title: "Watch on YouTube" },
                            h("img", { src: `https://img.youtube.com/vi/${videoId}/hqdefault.jpg`, alt: "Thumbnail", crossOrigin: "anonymous" })
                        ),
                        h(
                            "div",
                            { className: "track-info" },
                            h("div", { className: "brand-title" }, "Dora's Music Player"),
                            h(
                                "div",
                                { className: "marquee-container" },
                                h(
                                    "div",
                                    { className: "track-title-wrapper" },
                                    h("a", { className: "track-title", href: ytUrl, target: "_blank", rel: "noopener noreferrer" }, title),
                                    h("a", { className: "track-title", href: ytUrl, target: "_blank", rel: "noopener noreferrer" }, title)
                                )
                            ),
                            h("div", { className: "track-time", ref: timeRef }, "0:00 / 0:00")
                        )
                    ),
                    h(
                        "div",
                        { className: "controls" },
                        h(
                            "button",
                            {
                                type: "button",
                                className: "control-btn",
                                title: "Start Over",
                                onClick: () => {
                                    if (ytRef.current) { ytRef.current.seekTo(0); ytRef.current.playVideo(); }
                                },
                            },
                            h("svg", { viewBox: "0 0 24 24" }, h("path", { d: "M6 6h2v12H6zm3.5 6l8.5 6V6z" }))
                        ),
                        h(
                            "button",
                            {
                                type: "button",
                                className: "control-btn primary",
                                title: "Play/Pause",
                                onClick: () => {
                                    if (!ytRef.current) return;
                                    if (isPlaying) ytRef.current.pauseVideo();
                                    else ytRef.current.playVideo();
                                },
                            },
                            isPlaying
                                ? h("svg", { viewBox: "0 0 24 24" }, h("path", { d: "M6 19h4V5H6v14zm8-14v14h4V5h-4z" }))
                                : h("svg", { viewBox: "0 0 24 24" }, h("path", { d: "M8 5v14l11-7z" }))
                        ),
                        h(
                            "button",
                            {
                                type: "button",
                                className: "control-btn",
                                title: "End Song",
                                onClick: () => {
                                    if (!ytRef.current) return;
                                    const d = ytRef.current.getDuration() || 0;
                                    ytRef.current.seekTo(d);
                                    ytRef.current.pauseVideo();
                                    if (fillRef.current) fillRef.current.style.width = "100%";
                                },
                            },
                            h("svg", { viewBox: "0 0 24 24" }, h("path", { d: "M18 18h-2V6h2zM14.5 12L6 6v12z" }))
                        ),
                        h(
                            "button",
                            {
                                type: "button",
                                className: `control-btn${isLooping ? " active" : ""}`,
                                title: "Toggle Loop",
                                onClick: () => store.dispatch({ type: "TOGGLE_LOOP" }),
                            },
                            h("svg", { viewBox: "0 0 24 24" }, h("path", { d: "M12 4V1L8 5l4 4V6c3.31 0 6 2.69 6 6 0 1.01-.25 1.97-.7 2.8l1.46 1.46C19.54 15.03 20 13.57 20 12c0-4.42-3.58-8-8-8zm0 14c-3.31 0-6-2.69-6-6 0-1.01.25-1.97.7-2.8L5.24 7.74C4.46 8.97 4 10.43 4 12c0 4.42 3.58 8 8 8v3l4-4-4-4v3z" }))
                        )
                    )
                ),
                h(
                    "div",
                    { className: "progress-bar-container", title: "Seek", ref: barRef, onClick: onSeek },
                    h("div", { className: "progress-bar-fill", ref: fillRef, style: { width: "0%" } })
                )
            );
        }

        const mountTarget = document.getElementById("dora-player-root") || (() => {
            const d = document.createElement("div");
            d.id = "dora-player-root";
            document.body.prepend(d);
            return d;
        })();

        reactRoot = ReactDOM.createRoot(mountTarget);
        reactRoot.render(h(PlayerView));
    }

    import("https://esm.sh/react@18").then(async (ReactMod) => {
        const DomMod = await import("https://esm.sh/react-dom@18/client");
        mountReactApp(ReactMod.default || ReactMod, DomMod.default || DomMod);
    });

    window.DoraReduxStore = store;
})();
