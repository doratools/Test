(function () {
    const DP = window.DoraPlayer;
    if (!DP) return;

    const $ = (id) => document.getElementById(id);

    // ══════════ CUSTOM ALERTS & MODALS ══════════
    function showAlert(title, message, isEmbed = false, embedText = "") {
        $("modalTitle").innerText = title;
        $("customAlertMessage").innerText = message;
        const extraContainer = $("modalExtraContainer");
        const btnGroup = document.querySelector("#customAlertOverlay .custom-alert-btn-group");
        extraContainer.innerHTML = "";

        if (isEmbed) {
            const textarea = document.createElement("textarea");
            textarea.className = "custom-alert-textarea";
            textarea.value = embedText;
            textarea.readOnly = true;
            extraContainer.appendChild(textarea);

            btnGroup.innerHTML = `
                <button id="modalCopyBtn" class="custom-alert-btn">Copy Code</button>
                <button id="customAlertOkBtn" class="custom-alert-btn secondary">Close</button>`;

            $("modalCopyBtn").addEventListener("click", () => {
                textarea.select();
                textarea.setSelectionRange(0, 99999);
                try {
                    navigator.clipboard.writeText(textarea.value).then(() => {
                        const copyBtn = $("modalCopyBtn");
                        copyBtn.innerText = "Copied!";
                        setTimeout(() => (copyBtn.innerText = "Copy Code"), 2000);
                    });
                } catch (err) {
                    document.execCommand("copy");
                }
            });
        } else {
            btnGroup.innerHTML = `<button id="customAlertOkBtn" class="custom-alert-btn">OK</button>`;
        }

        $("customAlertOverlay").style.display = "flex";
        $("customAlertOkBtn").addEventListener(
            "click",
            () => {
                $("customAlertOverlay").style.display = "none";
            },
            { once: true }
        );
    }

    // ══════════ STORAGE HELPERS ══════════
    function ls(k, d) {
        try {
            const v = JSON.parse(localStorage.getItem(k));
            return v == null ? d : v;
        } catch (e) {
            return d;
        }
    }
    function sv(k, v) {
        try {
            localStorage.setItem(k, JSON.stringify(v));
        } catch (e) {}
    }

    const K = { liked: "dora_liked", saved: "dora_saved", pl: "dora_playlists", fol: "dora_follows" };
    const inList = (arr, vid) => arr.some((x) => x.vid === vid);
    const clean = (i) => ({ vid: i.vid, title: i.title || "Untitled", author: i.author || "YouTube" });

    let curTab = "home";
    let isHistoryExpanded = false;

    function toggleIn(key, item) {
        let a = ls(key, []);
        if (inList(a, item.vid)) a = a.filter((x) => x.vid !== item.vid);
        else a.unshift(clean(item));
        sv(key, a);
        afterChange();
    }
    function afterChange() {
        refreshHearts();
        if (curTab === "feed") renderFeed();
    }
    function refreshHearts() {
        const L = ls(K.liked, []);
        document.querySelectorAll(".heart-btn").forEach((b) => b.classList.toggle("liked", inList(L, b.dataset.vid)));
    }
    function createPlaylist(name) {
        const a = ls(K.pl, []);
        const id = "p" + Date.now();
        a.push({ id, name, tracks: [] });
        sv(K.pl, a);
        return id;
    }
    function addToPlaylist(id, item) {
        const a = ls(K.pl, []);
        const p = a.find((x) => x.id === id);
        if (p && !inList(p.tracks, item.vid)) p.tracks.push(clean(item));
        sv(K.pl, a);
        afterChange();
    }
    function removeFromPlaylist(id, vid) {
        const a = ls(K.pl, []);
        const p = a.find((x) => x.id === id);
        if (p) p.tracks = p.tracks.filter((t) => t.vid !== vid);
        sv(K.pl, a);
        afterChange();
    }

    // ══════════ ICONS / ROWS / MENU / MODAL ══════════
    const IC = {
        heart: '<svg viewBox="0 0 24 24"><path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/></svg>',
        dots: '<svg viewBox="0 0 24 24"><circle cx="12" cy="5" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="12" cy="19" r="2"/></svg>',
        plus: '<svg viewBox="0 0 24 24"><path d="M19 13h-6v6h-2v-6H5v-2h6V5h2v6h6v2z"/></svg>',
    };

    function makeActions(item, ctx) {
        const w = document.createElement("div");
        w.className = "row-actions";
        const h = document.createElement("button");
        h.className = "icon-btn heart-btn";
        h.dataset.vid = item.vid;
        h.title = "Like";
        h.innerHTML = IC.heart;
        h.classList.toggle("liked", inList(ls(K.liked, []), item.vid));
        h.addEventListener("click", (e) => {
            e.stopPropagation();
            toggleIn(K.liked, item);
        });
        const d = document.createElement("button");
        d.className = "icon-btn";
        d.title = "More";
        d.innerHTML = IC.dots;
        d.addEventListener("click", (e) => {
            e.stopPropagation();
            openMenu(d, item, ctx);
        });
        w.append(h, d);
        return w;
    }

    const menu = $("songMenu");
    function closeMenu() {
        if (menu) menu.style.display = "none";
    }
    document.addEventListener("click", closeMenu);
    document.addEventListener("scroll", closeMenu, true);

    function openMenuItems(btn, items) {
        menu.innerHTML = "";
        items.forEach(([t, fn]) => {
            const b = document.createElement("button");
            b.textContent = t;
            b.addEventListener("click", (e) => {
                e.stopPropagation();
                closeMenu();
                fn();
            });
            menu.appendChild(b);
        });
        menu.style.display = "flex";
        const r = btn.getBoundingClientRect(),
            mh = menu.offsetHeight,
            mw = menu.offsetWidth;
        let top = r.bottom + 4;
        if (top + mh > innerHeight - 60) top = r.top - mh - 4;
        menu.style.top = Math.max(4, top) + "px";
        menu.style.left = Math.max(4, Math.min(r.right - mw, innerWidth - mw - 4)) + "px";
    }

    function openMenu(btn, item, ctx) {
        const isSaved = inList(ls(K.saved, []), item.vid);
        const items = [
            [isSaved ? "Remove from saved" : "Save song", () => toggleIn(K.saved, item)],
            ["Save to playlist", () => openPicker(item)],
        ];
        if (ctx && ctx.playlistId)
            items.push(["Remove from this playlist", () => removeFromPlaylist(ctx.playlistId, item.vid)]);
        openMenuItems(btn, items);
    }

    function openModal(title, build) {
        $("pkTitle").textContent = title;
        const b = $("pkBody");
        b.innerHTML = "";
        build(b);
        $("pickerOverlay").style.display = "flex";
    }
    function closeModal() {
        $("pickerOverlay").style.display = "none";
    }
    $("pkClose")?.addEventListener("click", closeModal);
    $("pickerOverlay")?.addEventListener("click", (e) => {
        if (e.target === $("pickerOverlay")) closeModal();
    });

    function newPlaylistRow(item) {
        const wrap = document.createElement("div");
        const g = document.createElement("div");
        g.className = "input-group";
        const inp = document.createElement("input");
        inp.type = "text";
        inp.placeholder = "Playlist name...";
        inp.maxLength = 60;
        const btn = document.createElement("button");
        btn.textContent = "Create";
        const go = () => {
            const name = inp.value.trim();
            if (!name) return;
            const id = createPlaylist(name);
            if (item) addToPlaylist(id, item);
            closeModal();
            afterChange();
        };
        btn.addEventListener("click", go);
        inp.addEventListener("keydown", (e) => {
            if (e.key === "Enter") go();
        });
        g.append(inp, btn);
        wrap.append(g);
        setTimeout(() => inp.focus(), 60);
        return wrap;
    }

    function openPicker(item) {
        openModal("Save to playlist", (b) => {
            const pls = ls(K.pl, []);
            const dd = document.createElement("div");
            dd.className = "dd";
            const trig = document.createElement("button");
            trig.className = "dd-trigger" + (pls.length ? "" : " empty");
            const lab = document.createElement("span");
            lab.textContent = pls.length ? "Select a playlist..." : "No playlists yet";
            trig.appendChild(lab);
            trig.insertAdjacentHTML("beforeend", '<svg viewBox="0 0 24 24"><path d="M7 10l5 5 5-5z"/></svg>');
            const panel = document.createElement("div");
            panel.className = "dd-panel";
            pls.forEach((p) => {
                const has = inList(p.tracks, item.vid);
                const o = document.createElement("div");
                o.className = "dd-opt" + (has ? " disabled" : "");
                const n = document.createElement("span");
                n.textContent = p.name;
                const c = document.createElement("span");
                c.textContent = has ? "✓ added" : p.tracks.length + " songs";
                o.append(n, c);
                if (!has)
                    o.addEventListener("click", () => {
                        addToPlaylist(p.id, item);
                        closeModal();
                    });
                panel.appendChild(o);
            });
            if (pls.length) trig.addEventListener("click", () => dd.classList.toggle("open"));
            dd.append(trig, panel);
            const mk = document.createElement("button");
            mk.className = "pk-create";
            mk.textContent = "+ Create new playlist";
            mk.addEventListener("click", () => openModal("New playlist", (bd) => bd.appendChild(newPlaylistRow(item))));
            b.append(dd, mk);
        });
    }

    function playTrack(item, plId) {
        DP.videoId = item.vid;
        DP.setTrackTitle(item.title, `https://www.youtube.com/watch?v=${item.vid}`);
        DP.initPlayer(item.vid, 1);
        if (plId) startQueue(plId, item.vid);
        window.scrollTo({ top: 0, behavior: "smooth" });
    }

    function songRow(item, ctx) {
        const div = document.createElement("div");
        div.className = "search-result-item";
        const img = document.createElement("img");
        img.className = "search-result-thumb";
        img.src = `https://img.youtube.com/vi/${item.vid}/mqdefault.jpg`;
        img.alt = "";
        img.loading = "lazy";
        const info = document.createElement("div");
        info.className = "search-result-info";
        const t = document.createElement("div");
        t.className = "search-result-title";
        t.textContent = item.title || "Loading…";
        const m = document.createElement("div");
        m.className = "search-result-meta";
        m.textContent = item.author || "YouTube";
        if (!item.title)
            fetchMeta(item.vid).then((d) => {
                item.title = d.title;
                t.textContent = d.title;
                if (!item.author) {
                    item.author = d.author;
                    m.textContent = d.author;
                }
            });
        info.append(t, m);
        div.append(img, info, makeActions(item, ctx));
        div.dataset.vid = item.vid;
        div.addEventListener("click", () => {
            if (Date.now() - (window._dragEnd || 0) < 400) return;
            playTrack(item, ctx && ctx.playlistId);
        });
        return div;
    }

    // ══════════ HISTORY ══════════
    function getHistory() {
        try {
            return JSON.parse(localStorage.getItem("dora_music_history") || "[]");
        } catch (e) {
            return [];
        }
    }
    function saveHistory(vid, title) {
        let history = getHistory().filter((item) => item.vid !== vid);
        history.unshift({ vid, title: title || `Track (${vid})` });
        if (history.length > 100) history = history.slice(0, 100);
        try {
            localStorage.setItem("dora_music_history", JSON.stringify(history));
        } catch (e) {}
        renderHistoryUI();
    }
    function removeHistoryItem(vid, event) {
        event.stopPropagation();
        let history = getHistory().filter((item) => item.vid !== vid);
        try {
            localStorage.setItem("dora_music_history", JSON.stringify(history));
        } catch (e) {}
        renderHistoryUI();
    }
    $("clearHistoryBtn")?.addEventListener("click", () => {
        try {
            localStorage.removeItem("dora_music_history");
        } catch (e) {}
        isHistoryExpanded = false;
        renderHistoryUI();
    });
    window.toggleHistoryExpansion = function () {
        isHistoryExpanded = !isHistoryExpanded;
        renderHistoryUI();
    };
    function renderHistoryUI() {
        const history = getHistory();
        const section = $("historySection"),
            list = $("historyList"),
            toggleBtn = $("historyToggleBtn");
        if (!section || !list || !toggleBtn) return;
        list.innerHTML = "";
        $("historyLabel").textContent = `Recently Played History (${history.length}/100)`;
        if (history.length > 0) {
            section.style.display = "flex";
            const displayLimit = isHistoryExpanded ? history.length : 3;
            history.slice(0, displayLimit).forEach((item) => {
                const div = document.createElement("div");
                div.className = "history-item";
                const spanTitle = document.createElement("span");
                spanTitle.className = "history-title-text";
                spanTitle.innerText = item.title;
                spanTitle.title = item.title;
                const removeBtn = document.createElement("button");
                removeBtn.className = "history-remove-btn";
                removeBtn.innerHTML = "&times;";
                removeBtn.title = "Remove from history";
                removeBtn.addEventListener("click", (e) => removeHistoryItem(item.vid, e));
                div.appendChild(spanTitle);
                div.appendChild(makeActions(item));
                div.appendChild(removeBtn);
                div.addEventListener("click", () => {
                    DP.initPlayer(item.vid, 1);
                });
                list.appendChild(div);
            });
            if (history.length > 3) {
                toggleBtn.style.display = "block";
                toggleBtn.innerText = isHistoryExpanded ? "See less" : "See more";
            } else toggleBtn.style.display = "none";
        } else {
            section.style.display = "none";
            isHistoryExpanded = false;
        }
    }

    // ══════════ SEARCH ENGINE ══════════
    const ytSearchInput = $("ytSearchInput"),
        ytSearchBtn = $("ytSearchBtn"),
        suggestionsDropdown = $("suggestionsDropdown"),
        searchResultsList = $("searchResultsList");
    let suggestTimeout;

    window.handleYtSuggestions = function (data) {
        if (!suggestionsDropdown) return;
        suggestionsDropdown.innerHTML = "";
        if (!data || !data[1] || data[1].length === 0 || document.activeElement !== ytSearchInput) {
            suggestionsDropdown.style.display = "none";
            return;
        }
        data[1].slice(0, 6).forEach((item) => {
            const text = Array.isArray(item) ? item[0] : item;
            const div = document.createElement("div");
            div.className = "suggestion-item";
            const icon = document.createElement("span");
            icon.textContent = "🔍";
            const label = document.createElement("span");
            label.textContent = text;
            div.append(icon, label);
            div.addEventListener("click", () => {
                ytSearchInput.value = text;
                suggestionsDropdown.style.display = "none";
                performYouTubeSearch(text);
            });
            suggestionsDropdown.appendChild(div);
        });
        suggestionsDropdown.style.display = "flex";
    };

    ytSearchInput?.addEventListener("input", () => {
        clearTimeout(suggestTimeout);
        const q = ytSearchInput.value.trim();
        if (!q) {
            suggestionsDropdown.style.display = "none";
            return;
        }
        if (/youtu\.?be/i.test(q)) {
            const directId = extractVideoId(q);
            if (directId) {
                suggestionsDropdown.style.display = "none";
                DP.initPlayer(directId, 1);
                return;
            }
        }
        suggestTimeout = setTimeout(() => {
            const oldScript = $("yt-suggest-jsonp");
            if (oldScript) oldScript.remove();
            const script = document.createElement("script");
            script.id = "yt-suggest-jsonp";
            script.src = `https://clients1.google.com/complete/search?client=youtube&hl=en&ds=yt&q=${encodeURIComponent(q)}&callback=handleYtSuggestions`;
            document.body.appendChild(script);
        }, 180);
    });

    ytSearchInput?.addEventListener("keydown", (e) => {
        if (e.key === "Enter") {
            suggestionsDropdown.style.display = "none";
            performYouTubeSearch(ytSearchInput.value.trim());
        }
    });

    ytSearchBtn?.addEventListener("click", () => {
        suggestionsDropdown.style.display = "none";
        performYouTubeSearch(ytSearchInput.value.trim());
    });

    document.addEventListener("click", (e) => {
        if (suggestionsDropdown && !e.target.closest(".search-box-wrapper")) {
            suggestionsDropdown.style.display = "none";
        }
    });

    async function fetchWithTimeout(url, ms = 7000, asText = false) {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), ms);
        try {
            const res = await fetch(url, { signal: controller.signal });
            if (!res.ok) throw new Error("HTTP " + res.status);
            return asText ? await res.text() : await res.json();
        } finally {
            clearTimeout(timer);
        }
    }

    const INVIDIOUS_HOSTS = [
        "https://yewtu.be",
        "https://inv.nadeko.net",
        "https://invidious.nerdvpn.de",
        "https://invidious.f5.si",
        "https://invidious.privacyredirect.com",
        "https://iv.melmac.space",
        "https://inv.tux.pizza",
    ];
    const PIPED_HOSTS = [
        "https://pipedapi.kavin.rocks",
        "https://pipedapi.adminforge.de",
        "https://api.piped.private.coffee",
        "https://pipedapi.leptons.xyz",
        "https://piped-api.garudalinux.org",
        "https://pipedapi.drgns.space",
    ];
    const CORS_PROXIES = [
        (u) => "https://api.allorigins.win/raw?url=" + encodeURIComponent(u),
        (u) => "https://corsproxy.io/?" + encodeURIComponent(u),
        (u) => "https://api.codetabs.com/v1/proxy?quest=" + encodeURIComponent(u),
        (u) => "https://thingproxy.freeboard.io/fetch/" + u,
    ];

    function fixUrl(u, base) {
        if (!u) return "";
        if (u.startsWith("//")) return "https:" + u;
        if (u.startsWith("/")) return (base || "") + u;
        return u;
    }
    const nonEmpty = (arr) => {
        if (!arr || !arr.length) throw new Error("empty");
        return arr;
    };

    function invidiousProvider(base) {
        const fetchPage = async (q, page) => {
            const data = await fetchWithTimeout(`${base}/api/v1/search?q=${encodeURIComponent(q)}&type=video&page=${page}`);
            const items = nonEmpty(
                (Array.isArray(data) ? data : [])
                    .filter((x) => x && x.videoId)
                    .map((x) => ({
                        vid: x.videoId,
                        title: x.title || "Untitled",
                        author: x.author || "YouTube",
                    }))
            );
            return { items, state: { page: page + 1 } };
        };
        return {
            name: "inv:" + base,
            first: (q) => fetchPage(q, 1),
            more: (q, state) => fetchPage(q, state.page),
            channels: async (q) => {
                const d = await fetchWithTimeout(`${base}/api/v1/search?q=${encodeURIComponent(q)}&type=channel`);
                return nonEmpty(
                    (Array.isArray(d) ? d : [])
                        .filter((x) => x && x.authorId && !x.videoId)
                        .map((x) => {
                            const t = x.authorThumbnails || [];
                            return {
                                id: x.authorId,
                                name: x.author,
                                thumb: fixUrl((t[Math.min(1, t.length - 1)] || {}).url, base),
                                subs: x.subCount,
                            };
                        })
                );
            },
            chPage: async (id, tok) => {
                const d = await fetchWithTimeout(
                    `${base}/api/v1/channels/${id}/videos${tok ? "?continuation=" + encodeURIComponent(tok) : ""}`
                );
                const a = Array.isArray(d) ? d : d.videos || [];
                const items = a
                    .filter((x) => x.videoId)
                    .map((x) => ({
                        vid: x.videoId,
                        title: x.title || "Untitled",
                        author: x.author || "YouTube",
                        ts: (x.published || 0) * 1000,
                    }));
                if (!items.length && !tok) throw new Error("empty");
                return { items, next: Array.isArray(d) ? null : d.continuation || null };
            },
            chVideos: async (id) => {
                const d = await fetchWithTimeout(`${base}/api/v1/channels/${id}/videos`);
                const a = Array.isArray(d) ? d : d.videos;
                return nonEmpty(
                    (a || [])
                        .filter((x) => x.videoId)
                        .map((x) => ({
                            vid: x.videoId,
                            title: x.title || "Untitled",
                            author: x.author || "YouTube",
                            ts: (x.published || 0) * 1000,
                        }))
                );
            },
        };
    }

    function pipedProvider(base) {
        const parse = (data) => {
            const items = nonEmpty(
                (data.items || [])
                    .filter((x) => x && x.url && x.url.includes("watch?v="))
                    .map((x) => ({
                        vid: x.url.split("watch?v=")[1].split("&")[0],
                        title: x.title || "Untitled",
                        author: x.uploaderName || "YouTube",
                    }))
            );
            return { items, state: { token: data.nextpage || null } };
        };
        return {
            name: "piped:" + base,
            first: async (q) => parse(await fetchWithTimeout(`${base}/search?q=${encodeURIComponent(q)}&filter=videos`)),
            more: async (q, state) => {
                if (!state.token) throw new Error("end");
                return parse(
                    await fetchWithTimeout(
                        `${base}/nextpage/search?nextpage=${encodeURIComponent(state.token)}&q=${encodeURIComponent(q)}&filter=videos`
                    )
                );
            },
            channels: async (q) => {
                const d = await fetchWithTimeout(`${base}/search?q=${encodeURIComponent(q)}&filter=channels`);
                return nonEmpty(
                    (d.items || [])
                        .filter((x) => x && x.url && x.url.includes("/channel/"))
                        .map((x) => ({
                            id: x.url.split("/channel/")[1].split(/[?&/]/)[0],
                            name: x.name,
                            thumb: fixUrl(x.thumbnail, base),
                            subs: x.subscribers,
                        }))
                );
            },
            chPage: async (id, tok) => {
                const d = await fetchWithTimeout(
                    tok ? `${base}/nextpage/channel/${id}?nextpage=${encodeURIComponent(tok)}` : `${base}/channel/${id}`
                );
                const items = (d.relatedStreams || [])
                    .filter((x) => x.url && x.url.includes("watch?v="))
                    .map((x) => ({
                        vid: x.url.split("watch?v=")[1].split("&")[0],
                        title: x.title || "Untitled",
                        author: x.uploaderName || d.name || "YouTube",
                        ts: x.uploaded || 0,
                    }));
                if (!items.length && !tok) throw new Error("empty");
                return { items, next: d.nextpage || null };
            },
            chVideos: async (id) => {
                const d = await fetchWithTimeout(`${base}/channel/${id}`);
                return nonEmpty(
                    (d.relatedStreams || [])
                        .filter((x) => x.url && x.url.includes("watch?v="))
                        .map((x) => ({
                            vid: x.url.split("watch?v=")[1].split("&")[0],
                            title: x.title || "Untitled",
                            author: x.uploaderName || d.name || "YouTube",
                            ts: x.uploaded || 0,
                        }))
                );
            },
        };
    }

    function scrapeProvider(proxyFn, idx) {
        const getRoot = async (url) => {
            const html = await fetchWithTimeout(proxyFn(url), 10000, true);
            const m = html.match(/var ytInitialData\s*=\s*(\{.+?\});\s*<\/script>/s);
            if (!m) throw new Error("no data");
            return JSON.parse(m[1]);
        };
        const walk = (root, key, fn) =>
            (function w(n) {
                if (!n || typeof n !== "object") return;
                if (n[key]) {
                    fn(n[key]);
                    return;
                }
                for (const k in n) w(n[k]);
            })(root);
        const videos = (root) => {
            const items = [];
            walk(root, "videoRenderer", (v) => {
                if (!v.videoId) return;
                items.push({
                    vid: v.videoId,
                    title: (v.title && v.title.runs && v.title.runs.map((r) => r.text).join("")) || "Untitled",
                    author: (v.ownerText && v.ownerText.runs && v.ownerText.runs[0].text) || "YouTube",
                });
            });
            return nonEmpty(items);
        };
        return {
            name: "scrape:" + idx,
            first: async (q) => ({
                items: videos(
                    await getRoot(
                        `https://www.youtube.com/results?search_query=${encodeURIComponent(q)}&sp=EgIQAQ%253D%253D`
                    )
                ),
                state: { done: true },
            }),
            more: async () => {
                throw new Error("end");
            },
            channels: async (q) => {
                const root = await getRoot(
                    `https://www.youtube.com/results?search_query=${encodeURIComponent(q)}&sp=EgIQAg%253D%253D`
                );
                const out = [];
                walk(root, "channelRenderer", (c) => {
                    if (!c.channelId) return;
                    out.push({
                        id: c.channelId,
                        name:
                            (c.title && (c.title.simpleText || (c.title.runs || []).map((r) => r.text).join(""))) ||
                            "Channel",
                        thumb: fixUrl(c.thumbnail && c.thumbnail.thumbnails && c.thumbnail.thumbnails[0].url),
                        subs:
                            c.videoCountText && c.videoCountText.simpleText
                                ? c.videoCountText.simpleText
                                : c.subscriberCountText && c.subscriberCountText.simpleText,
                    });
                });
                return nonEmpty(out);
            },
            chPage: async (id, tok) => {
                if (tok) return scrapeNext(proxyFn, tok);
                const html = await fetchWithTimeout(proxyFn(`https://www.youtube.com/channel/${id}/videos`), 10000, true);
                const m = html.match(/var ytInitialData\s*=\s*(\{.+?\});\s*<\/script>/s);
                if (!m) throw new Error("no data");
                const root = JSON.parse(m[1]);
                const key = (html.match(/"INNERTUBE_API_KEY":"([^"]+)"/) || [])[1];
                const ver = (html.match(/"INNERTUBE_CLIENT_VERSION":"([^"]+)"/) || [])[1];
                const ct = findCont(root);
                return {
                    items: videos(root),
                    next: ct && key ? { scrape: 1, t: ct, key, ver: ver || "2.20250101.00.00" } : null,
                };
            },
            chVideos: async (id) => videos(await getRoot(`https://www.youtube.com/channel/${id}/videos`)),
        };
    }

    function findCont(root) {
        let r = null;
        (function w(x) {
            if (!x || typeof x !== "object") return;
            if (x.continuationItemRenderer) {
                const t =
                    x.continuationItemRenderer.continuationEndpoint &&
                    x.continuationItemRenderer.continuationEndpoint.continuationCommand;
                if (t && t.token) r = t.token;
            }
            for (const k in x) w(x[k]);
        })(root);
        return r;
    }
    function collectVideos(root) {
        const items = [];
        (function w(x) {
            if (!x || typeof x !== "object") return;
            if (x.videoRenderer && x.videoRenderer.videoId) {
                const v = x.videoRenderer;
                items.push({
                    vid: v.videoId,
                    title: (v.title && v.title.runs && v.title.runs.map((r) => r.text).join("")) || "Untitled",
                    author: (v.ownerText && v.ownerText.runs && v.ownerText.runs[0].text) || "",
                    ts: 0,
                });
                return;
            }
            for (const k in x) w(x[k]);
        })(root);
        return items;
    }
    async function scrapeNext(proxyFn, tok) {
        const ctl = new AbortController();
        const timer = setTimeout(() => ctl.abort(), 10000);
        try {
            const res = await fetch(proxyFn(`https://www.youtube.com/youtubei/v1/browse?key=${tok.key}`), {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                signal: ctl.signal,
                body: JSON.stringify({
                    context: { client: { clientName: "WEB", clientVersion: tok.ver, hl: "en" } },
                    continuation: tok.t,
                }),
            });
            if (!res.ok) throw new Error("HTTP " + res.status);
            const d = await res.json();
            const t = findCont(d);
            return { items: collectVideos(d), next: t ? { ...tok, t } : null };
        } finally {
            clearTimeout(timer);
        }
    }

    const ALL_PROVIDERS = [...INVIDIOUS_HOSTS.map(invidiousProvider), ...PIPED_HOSTS.map(pipedProvider)];
    const SCRAPE_PROVIDERS = CORS_PROXIES.map((p, i) => scrapeProvider(p, i));

    const instancesReady = (async () => {
        try {
            const [inv, pip] = await Promise.allSettled([
                fetchWithTimeout("https://api.invidious.io/instances.json?sort_type=health", 6000),
                fetchWithTimeout("https://piped-instances.kavin.rocks/", 6000),
            ]);
            const known = new Set([...INVIDIOUS_HOSTS, ...PIPED_HOSTS]);
            if (inv.status === "fulfilled" && Array.isArray(inv.value))
                inv.value
                    .filter((x) => x[1] && x[1].api === true && x[1].type === "https" && x[1].uri)
                    .slice(0, 10)
                    .forEach((x) => {
                        const u = x[1].uri.replace(/\/$/, "");
                        if (!known.has(u)) {
                            known.add(u);
                            ALL_PROVIDERS.push(invidiousProvider(u));
                        }
                    });
            if (pip.status === "fulfilled" && Array.isArray(pip.value))
                pip.value
                    .filter((x) => x.api_url)
                    .slice(0, 10)
                    .forEach((x) => {
                        const u = x.api_url.replace(/\/$/, "");
                        if (!known.has(u)) {
                            known.add(u);
                            ALL_PROVIDERS.push(pipedProvider(u));
                        }
                    });
        } catch (e) {}
    })();

    function promiseAny(promises) {
        return new Promise((resolve, reject) => {
            let rejected = 0;
            if (promises.length === 0) return reject(new Error("none"));
            promises.forEach((p) =>
                p.then(resolve, () => {
                    rejected++;
                    if (rejected === promises.length) reject(new Error("all failed"));
                })
            );
        });
    }

    async function raceAll(fn) {
        await Promise.race([instancesReady, new Promise((r) => setTimeout(r, 2500))]);
        const run = (ps) => promiseAny(ps.map((p) => fn(p).then((result) => ({ provider: p, result }))));
        try {
            return await run(ALL_PROVIDERS);
        } catch (e) {
            return await run(SCRAPE_PROVIDERS);
        }
    }

    const searchState = {
        seq: 0,
        query: "",
        provider: null,
        providerState: null,
        loading: false,
        done: false,
        seen: new Set(),
    };

    function setSearchStatus(msg) {
        searchResultsList.innerHTML = "";
        const div = document.createElement("div");
        div.className = "search-status";
        div.textContent = msg;
        searchResultsList.appendChild(div);
    }

    const getFol = () => ls(K.fol, []);
    const isFollowing = (id) => getFol().some((c) => c.id === id);
    function toggleFollow(ch) {
        let a = getFol();
        if (isFollowing(ch.id)) a = a.filter((c) => c.id !== ch.id);
        else a.push({ id: ch.id, name: ch.name, thumb: ch.thumb });
        sv(K.fol, a);
    }
    function fmtSubs(s) {
        if (s == null || s === "") return "Channel";
        if (typeof s === "number")
            return s < 0 ? "Channel" : new Intl.NumberFormat("en", { notation: "compact" }).format(s) + " subscribers";
        return String(s);
    }
    function channelRow(ch) {
        const div = document.createElement("div");
        div.className = "search-result-item";
        const img = document.createElement("img");
        img.className = "ch-avatar";
        img.src = ch.thumb || "";
        img.alt = "";
        const info = document.createElement("div");
        info.className = "search-result-info";
        const t = document.createElement("div");
        t.className = "search-result-title";
        t.textContent = ch.name;
        const m = document.createElement("div");
        m.className = "search-result-meta";
        m.textContent = fmtSubs(ch.subs);
        info.append(t, m);
        const btn = document.createElement("button");
        const paint = () => {
            const f = isFollowing(ch.id);
            btn.className = "follow-btn" + (f ? " following" : "");
            btn.textContent = f ? "Following" : "Follow";
        };
        paint();
        btn.addEventListener("click", (e) => {
            e.stopPropagation();
            toggleFollow(ch);
            paint();
        });
        div.append(img, info, btn);
        return div;
    }

    async function performYouTubeSearch(query) {
        if (!query || !searchResultsList) return;
        if (/youtu\.?be/i.test(query)) {
            const directId = extractVideoId(query);
            if (directId) {
                DP.initPlayer(directId, 1);
                return;
            }
        }
        const mySeq = ++searchState.seq;
        searchState.query = query;
        searchState.provider = null;
        searchState.providerState = null;
        searchState.done = false;
        searchState.loading = true;
        searchState.seen = new Set();
        searchResultsList.scrollTop = 0;
        setSearchStatus("Searching YouTube...");
        try {
            const { provider, result } = await raceAll((p) => p.first(query));
            if (mySeq !== searchState.seq) return;
            searchState.provider = provider;
            searchState.providerState = result.state;
            searchResultsList.innerHTML = "";
            appendSearchResults(result.items);
            searchState.loading = false;
            if (searchState.seen.size === 0) {
                setSearchStatus("No results found. Try another search!");
                searchState.done = true;
                return;
            }
            provider
                .channels(query)
                .catch(() => raceAll((p) => p.channels(query)).then((r) => r.result))
                .then((chs) => {
                    if (mySeq !== searchState.seq) return;
                    chs.slice(0, 2)
                        .reverse()
                        .forEach((ch) => searchResultsList.insertBefore(channelRow(ch), searchResultsList.firstChild));
                    searchResultsList.scrollTop = 0;
                })
                .catch(() => {});
            maybeLoadMore();
        } catch (e) {
            if (mySeq !== searchState.seq) return;
            searchState.loading = false;
            searchState.done = true;
            setSearchStatus("Could not reach search servers. Check your connection and try again.");
        }
    }

    async function loadMoreResults() {
        if (searchState.loading || searchState.done || !searchState.provider) return;
        const mySeq = searchState.seq;
        searchState.loading = true;
        const loader = document.createElement("div");
        loader.className = "search-status";
        loader.textContent = "Loading more...";
        searchResultsList.appendChild(loader);
        try {
            const r = await searchState.provider.more(searchState.query, searchState.providerState);
            if (mySeq !== searchState.seq) return;
            loader.remove();
            const before = searchState.seen.size;
            searchState.providerState = r.state;
            appendSearchResults(r.items);
            if (searchState.seen.size === before) searchState.done = true;
        } catch (e) {
            if (mySeq !== searchState.seq) return;
            loader.remove();
            searchState.done = true;
        } finally {
            if (mySeq === searchState.seq) {
                searchState.loading = false;
                maybeLoadMore();
            }
        }
    }

    function maybeLoadMore() {
        if (searchState.done || searchState.loading || !searchResultsList) return;
        const el = searchResultsList;
        if (el.scrollHeight - el.scrollTop - el.clientHeight < 80) loadMoreResults();
    }
    searchResultsList?.addEventListener("scroll", maybeLoadMore);

    function appendSearchResults(items) {
        (items || []).forEach((item) => {
            if (!item.vid || searchState.seen.has(item.vid)) return;
            searchState.seen.add(item.vid);
            searchResultsList.appendChild(songRow(item));
        });
    }

    function extractVideoId(input) {
        input = (input || "").trim();
        const regExp = /^.*(youtu\.be\/|v\/|u\/\w\/|embed\/|shorts\/|watch\?v=|\&v=)([^#\&\?\/]*).*/;
        const match = input.match(regExp);
        if (match && match[2].length === 11) return match[2];
        return /^[A-Za-z0-9_-]{11}$/.test(input) && !/\s/.test(input) ? input : null;
    }

    // ══════════ TABS ══════════
    function setTab(name) {
        curTab = name;
        ["home", "subs", "feed"].forEach((t) => $("view-" + t)?.classList.toggle("active", t === name));
        document.querySelectorAll(".tab-btn").forEach((b) => b.classList.toggle("active", b.dataset.tab === name));
        if (name === "subs") renderSubs();
        if (name === "feed") renderFeed();
        if (name === "home") renderHistoryUI();
        window.scrollTo({ top: 0 });
    }
    document.querySelectorAll(".tab-btn").forEach((b) => b.addEventListener("click", () => setTab(b.dataset.tab)));

    // ══════════ SUBSCRIPTION / FOLLOWING TAB ══════════
    let subSel = null,
        subSeq = 0,
        subFeed = null,
        subList = null;
    const nearBottom = () =>
        document.documentElement.scrollHeight < innerHeight + 500 ||
        scrollY + innerHeight > document.documentElement.scrollHeight - 500;

    window.addEventListener(
        "scroll",
        () => {
            if (curTab === "subs" && subFeed && nearBottom()) subMore();
        },
        { passive: true }
    );

    function buildFeed(targets, res) {
        const withData = res.filter((a) => a.length);
        const dated = withData.length > 0 && withData.every((a) => a.some((i) => i.ts > 0));
        const chs = targets.map((c, idx) => {
            const arr = res[idx] || [];
            const ch = {
                id: c.id,
                name: c.name,
                q: [],
                pos: 0,
                done: false,
                seen: new Set(),
                provider: null,
                token: null,
                busy: null,
                dated,
                total: arr.length,
                lastEst: Date.now(),
                gap: 6048e5,
            };
            arr.forEach((it, k) => {
                it.rank = k;
            });
            if (dated && arr.length) {
                const kn = arr.filter((x) => x.ts > 0);
                const newest = kn[0].ts,
                    oldest = kn[kn.length - 1].ts,
                    lastRank = kn[kn.length - 1].rank;
                ch.gap = kn.length > 1 && newest > oldest ? (newest - oldest) / (kn.length - 1) : 6048e5;
                arr.forEach((it) => {
                    it.est = it.ts > 0 ? it.ts : oldest - Math.max(1, it.rank - lastRank) * ch.gap;
                });
                ch.lastEst = arr[arr.length - 1].est;
            } else
                arr.forEach((it) => {
                    it.est = -it.rank;
                });
            arr.forEach((it) => {
                ch.seen.add(it.vid);
                ch.q.push(it);
            });
            return ch;
        });
        return { chs, busy: false, ended: false, count: 0, gseen: new Set() };
    }

    function withEst(c, it) {
        if (c.dated) {
            const e = it.ts > 0 ? Math.min(it.ts, c.lastEst - 1) : c.lastEst - c.gap;
            c.lastEst = e;
            it.est = e;
        } else it.est = -c.total++;
        return it;
    }

    function fetchMoreFor(c) {
        if (c.busy) return c.busy;
        c.busy = (async () => {
            try {
                for (let g = 0; g < 25 && c.pos >= c.q.length && !c.done; g++) {
                    let page;
                    try {
                        if (!c.provider) {
                            const r = c.forceScrape
                                ? await promiseAny(
                                      SCRAPE_PROVIDERS.map((p) =>
                                          p.chPage(c.id, null).then((result) => ({ provider: p, result }))
                                      )
                                  )
                                : await raceAll((p) => p.chPage(c.id, null));
                            c.provider = r.provider;
                            page = r.result;
                        } else if (c.token) {
                            try {
                                page = await c.provider.chPage(c.id, c.token);
                            } catch (e) {
                                page = null;
                                if (c.token.scrape) {
                                    for (const sp of SCRAPE_PROVIDERS) {
                                        try {
                                            page = await sp.chPage(c.id, c.token);
                                            c.provider = sp;
                                            break;
                                        } catch (_) {}
                                    }
                                }
                                if (!page) throw e;
                            }
                        } else {
                            c.done = true;
                            break;
                        }
                    } catch (e) {
                        if (!c.forceScrape) {
                            c.forceScrape = true;
                            c.provider = null;
                            c.token = null;
                            continue;
                        }
                        throw e;
                    }
                    c.token = page.next || null;
                    page.items
                        .filter((x) => x.vid && !c.seen.has(x.vid))
                        .forEach((x) => {
                            c.seen.add(x.vid);
                            c.q.push(withEst(c, { ...x, author: x.author || c.name }));
                        });
                    if (!c.token) c.done = true;
                }
            } catch (e) {
                c.done = true;
            } finally {
                c.busy = null;
            }
        })();
        return c.busy;
    }

    async function nextBatch(f, n) {
        const out = [];
        while (out.length < n) {
            await Promise.all(f.chs.filter((c) => c.pos >= c.q.length && !c.done).map(fetchMoreFor));
            const live = f.chs.filter((c) => c.pos < c.q.length);
            if (!live.length) break;
            const c = live.reduce((a, b) => (b.q[b.pos].est > a.q[a.pos].est ? b : a));
            const it = c.q[c.pos++];
            if (f.gseen.has(it.vid)) continue;
            f.gseen.add(it.vid);
            out.push(it);
        }
        return out;
    }

    async function subMore() {
        const f = subFeed;
        if (!f || f.busy || f.ended) return;
        f.busy = true;
        const list = subList;
        const loader = statusDiv("Loading more...");
        list.appendChild(loader);
        const items = await nextBatch(f, 20);
        loader.remove();
        f.busy = false;
        if (f !== subFeed) return;
        items.forEach((i) => list.appendChild(songRow(i)));
        f.count += items.length;
        if (items.length < 20) {
            f.ended = true;
            if (!f.count) {
                const r = statusDiv("Could not load videos. Tap to retry.");
                r.style.cursor = "pointer";
                r.addEventListener("click", renderSubs);
                list.appendChild(r);
            } else list.appendChild(statusDiv("You're all caught up"));
        } else if (nearBottom()) subMore();
    }

    const chCache = {};
    async function rssVideos(id) {
        const url = `https://www.youtube.com/feeds/videos.xml?channel_id=${id}`;
        const run = (proxyFn) =>
            fetchWithTimeout(proxyFn(url), 9000, true).then((xml) => {
                const doc = new DOMParser().parseFromString(xml, "text/xml");
                const items = [...doc.getElementsByTagName("entry")]
                    .map((e) => {
                        const g = (n) => {
                            const x = e.getElementsByTagName(n)[0];
                            return x ? x.textContent : "";
                        };
                        return {
                            vid: g("yt:videoId"),
                            title: g("title") || "Untitled",
                            author: g("name") || "YouTube",
                            ts: Date.parse(g("published")) || 0,
                        };
                    })
                    .filter((i) => i.vid);
                return nonEmpty(items);
            });
        return promiseAny(CORS_PROXIES.map(run));
    }

    const metaCache = {};
    function fetchMeta(vid) {
        if (metaCache[vid]) return metaCache[vid];
        const u = encodeURIComponent(`https://www.youtube.com/watch?v=${vid}`);
        const ok = (d) => {
            if (!d || !d.title) throw new Error("no title");
            return { title: d.title, author: d.author_name || "YouTube" };
        };
        metaCache[vid] = promiseAny([
            fetchWithTimeout(`https://noembed.com/embed?url=${u}`, 8000).then(ok),
            fetchWithTimeout(`https://www.youtube.com/oembed?format=json&url=${u}`, 8000).then(ok),
        ]).catch(() => ({ title: `YouTube Video (${vid})`, author: "YouTube" }));
        return metaCache[vid];
    }

    function iframeUploads(id, prefix = "UU") {
        return new Promise((resolve, reject) => {
            if (!/^UC/.test(id)) return reject(new Error("bad id"));
            DP.ensureYouTubeAPI(() => {
                const hid = "ytl-" + Math.random().toString(36).slice(2);
                const holder = document.createElement("div");
                holder.id = hid;
                holder.style.cssText =
                    "position:fixed;width:1px;height:1px;opacity:0;pointer-events:none;left:-9999px;top:0;";
                document.body.appendChild(holder);
                let pl = null,
                    done = false,
                    iv = null;
                const cleanup = () => {
                    clearInterval(iv);
                    try {
                        pl && pl.destroy();
                    } catch (e) {}
                    const el = document.getElementById(hid);
                    if (el) el.remove();
                };
                const fail = () => {
                    if (done) return;
                    done = true;
                    clearTimeout(t);
                    cleanup();
                    reject(new Error("iframe list failed"));
                };
                const t = setTimeout(fail, 12000);
                try {
                    pl = new YT.Player(hid, {
                        height: "1",
                        width: "1",
                        playerVars: {
                            listType: "playlist",
                            list: prefix + id.slice(2),
                            autoplay: 0,
                            controls: 0,
                        },
                        events: {
                            onReady: (e) => {
                                let n = 0;
                                iv = setInterval(() => {
                                    n++;
                                    let ids = null;
                                    try {
                                        ids = e.target.getPlaylist();
                                    } catch (_) {}
                                    if (ids && ids.length) {
                                        if (done) return;
                                        done = true;
                                        clearTimeout(t);
                                        cleanup();
                                        resolve(ids.map((v) => ({ vid: v, title: "", author: "", ts: 0 })));
                                    } else if (n > 40) fail();
                                }, 250);
                            },
                            onError: fail,
                        },
                    });
                } catch (e) {
                    fail();
                }
            });
        });
    }

    async function getChannelVideos(id, name) {
        if (chCache[id]) return chCache[id];
        const rich = promiseAny([rssVideos(id), raceAll((p) => p.chVideos(id)).then((x) => x.result)]).catch(() => []);
        let full = await iframeUploads(id).catch(() => []);
        if (full.length >= 190) {
            const ex = await Promise.all(["UULF", "UUSH", "UULV"].map((pf) => iframeUploads(id, pf).catch(() => [])));
            const have = new Set(full.map((x) => x.vid)),
                add = [];
            for (let k = 0; ex.some((a) => k < a.length); k++)
                ex.forEach((a) => {
                    if (a[k] && !have.has(a[k].vid)) {
                        have.add(a[k].vid);
                        add.push(a[k]);
                    }
                });
            full = full.concat(add);
        }
        let r = [];
        if (full.length) r = await Promise.race([rich, new Promise((res) => setTimeout(() => res([]), 2500))]);
        else r = await rich;
        let out;
        if (full.length) {
            const meta = {};
            r.forEach((x) => {
                meta[x.vid] = x;
            });
            out = full.map((x) => {
                const m = meta[x.vid] || {};
                return {
                    vid: x.vid,
                    title: m.title || "",
                    author: m.author || name || "YouTube",
                    ts: m.ts || 0,
                };
            });
        } else out = r.map((x) => ({ ...x, author: x.author || name || "YouTube" }));
        if (!out.length) throw new Error("no videos");
        chCache[id] = out;
        return out;
    }

    function statusDiv(text) {
        const d = document.createElement("div");
        d.className = "search-status";
        d.textContent = text;
        return d;
    }

    async function renderSubs() {
        const root = $("subsContent");
        if (!root) return;
        root.innerHTML = "";
        const fol = getFol();
        if (!fol.length) {
            root.appendChild(statusDiv("Follow creators from the search results on Home to see their videos here."));
            return;
        }
        if (subSel && !fol.some((c) => c.id === subSel)) subSel = null;

        const strip = document.createElement("div");
        strip.className = "creator-strip";
        fol.forEach((c) => {
            const chip = document.createElement("button");
            chip.className = "creator-chip" + (subSel === c.id ? " active" : "");
            const img = document.createElement("img");
            img.src = c.thumb || "";
            img.alt = "";
            const nm = document.createElement("span");
            nm.textContent = c.name;
            chip.append(img, nm);
            chip.addEventListener("click", () => {
                subSel = subSel === c.id ? null : c.id;
                renderSubs();
            });
            strip.appendChild(chip);
        });
        root.appendChild(strip);

        if (subSel) {
            const sel = fol.find((c) => c.id === subSel);
            const row = document.createElement("div");
            row.className = "history-header";
            const lab = document.createElement("div");
            lab.className = "history-label";
            lab.textContent = sel.name;
            const un = document.createElement("button");
            un.className = "clear-history-btn";
            un.textContent = "Unfollow";
            un.addEventListener("click", () => {
                toggleFollow(sel);
                subSel = null;
                renderSubs();
            });
            row.append(lab, un);
            root.appendChild(row);
        }

        const listEl = document.createElement("div");
        listEl.className = "list-col";
        listEl.appendChild(statusDiv("Loading videos..."));
        root.appendChild(listEl);

        const my = ++subSeq;
        subFeed = null;
        const targets = subSel ? fol.filter((c) => c.id === subSel) : fol;
        const res = await Promise.all(targets.map((c) => getChannelVideos(c.id, c.name).catch(() => [])));
        if (my !== subSeq) return;
        listEl.innerHTML = "";
        subList = listEl;
        subFeed = buildFeed(targets, res);
        subMore();
    }

    // ══════════ PLAYLIST QUEUE ══════════
    let queue = null,
        queueAdvancing = false;
    const shuffleArr = (a) => {
        a = a.slice();
        for (let i = a.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [a[i], a[j]] = [a[j], a[i]];
        }
        return a;
    };
    const getPl = (id) => ls(K.pl, []).find((p) => p.id === id);

    function buildOrder(p, startVid) {
        const t = p.tracks.slice();
        if (p.mode === "shuffle") {
            const first = t.find((x) => x.vid === startVid);
            const rest = shuffleArr(t.filter((x) => x !== first));
            return { order: first ? [first, ...rest] : rest, pos: 0 };
        }
        return {
            order: t,
            pos: Math.max(
                0,
                t.findIndex((x) => x.vid === startVid)
            ),
        };
    }

    function startQueue(plId, startVid) {
        const p = getPl(plId);
        if (!p || !p.tracks.length) return;
        queue = Object.assign({ plId }, buildOrder(p, startVid));
    }

    function advanceQueue() {
        if (!queue) return;
        const p = getPl(queue.plId);
        if (!p || !p.tracks.length) {
            queue = null;
            return;
        }
        let pos = queue.pos + 1;
        if (pos >= queue.order.length) {
            if (!p.loop) {
                queue = null;
                return;
            }
            queue.order = buildOrder(p, null).order;
            pos = 0;
        }
        queue.pos = pos;
        const item = queue.order[pos];
        queueAdvancing = true;
        DP.setTrackTitle(item.title, `https://www.youtube.com/watch?v=${item.vid}`);
        DP.initPlayer(item.vid, 1);
        queueAdvancing = false;
    }

    function setPl(id, patch) {
        const a = ls(K.pl, []);
        const p = a.find((x) => x.id === id);
        if (!p) return;
        Object.assign(p, patch);
        sv(K.pl, a);
        if (queue && queue.plId === id && "mode" in patch) {
            const cur = queue.order[queue.pos];
            startQueue(id, cur && cur.vid);
        }
    }

    function playPlaylist(id) {
        const p = getPl(id);
        if (!p || !p.tracks.length) return;
        playTrack(p.mode === "shuffle" ? p.tracks[Math.floor(Math.random() * p.tracks.length)] : p.tracks[0], id);
    }

    // ══════════ DRAG TO REORDER ══════════
    function makeSortable(container, itemSel, onDone) {
        container.classList.add("sortable");
        let drag = null,
            timer = null,
            sx = 0,
            sy = 0,
            lx = 0,
            ly = 0,
            raf = 0;
        const items = () => [...container.querySelectorAll(itemSel)];
        const paint = () => {
            drag.el.style.transform = `translate(${lx - drag.x}px,${ly - drag.y}px)`;
        };
        const hit = () => {
            for (const o of items()) {
                if (o === drag.el) continue;
                const r = o.getBoundingClientRect();
                if (lx > r.left && lx < r.right && ly > r.top && ly < r.bottom) {
                    const el = drag.el,
                        ox = el.offsetLeft,
                        oy = el.offsetTop;
                    container.insertBefore(el, o.compareDocumentPosition(el) & 4 ? o : o.nextSibling);
                    drag.x += el.offsetLeft - ox;
                    drag.y += el.offsetTop - oy;
                    break;
                }
            }
        };
        const tick = () => {
            if (!drag) return;
            let s = 0;
            if (ly < 110) s = -10;
            else if (ly > innerHeight - 130) s = 10;
            if (s) {
                const b = scrollY;
                scrollBy(0, s);
                drag.y -= scrollY - b;
            }
            hit();
            paint();
            raf = requestAnimationFrame(tick);
        };
        const begin = (el) => {
            drag = { el, x: sx, y: sy };
            lx = sx;
            ly = sy;
            el.classList.add("dragging");
            if (navigator.vibrate) navigator.vibrate(15);
            tick();
        };
        const end = () => {
            clearTimeout(timer);
            timer = null;
            if (!drag) return;
            cancelAnimationFrame(raf);
            drag.el.classList.remove("dragging");
            drag.el.style.transform = "";
            drag = null;
            window._dragEnd = Date.now();
            onDone();
        };
        const down = (el, x, y) => {
            sx = x;
            sy = y;
            clearTimeout(timer);
            timer = setTimeout(() => begin(el), 350);
        };
        const mv = (x, y, e) => {
            if (drag) {
                e.preventDefault();
                lx = x;
                ly = y;
                return;
            }
            if (timer && Math.hypot(x - sx, y - sy) > 8) {
                clearTimeout(timer);
                timer = null;
            }
        };
        container.addEventListener(
            "touchstart",
            (e) => {
                const el = e.target.closest(itemSel);
                if (!el || e.target.closest("button,input")) return;
                down(el, e.touches[0].clientX, e.touches[0].clientY);
            },
            { passive: true }
        );
        container.addEventListener("touchmove", (e) => mv(e.touches[0].clientX, e.touches[0].clientY, e), {
            passive: false,
        });
        container.addEventListener("touchend", end);
        container.addEventListener("touchcancel", end);
        container.addEventListener("mousedown", (e) => {
            const el = e.target.closest(itemSel);
            if (!el || e.target.closest("button,input")) return;
            down(el, e.clientX, e.clientY);
            const m = (ev) => mv(ev.clientX, ev.clientY, ev);
            const u = () => {
                document.removeEventListener("mousemove", m);
                document.removeEventListener("mouseup", u);
                end();
            };
            document.addEventListener("mousemove", m);
            document.addEventListener("mouseup", u);
        });
        container.addEventListener("contextmenu", (e) => e.preventDefault());
    }

    // ══════════ ACTIVITIES / LIBRARY TAB ══════════
    const FOLDER_IMAGES = {
        liked: "./Assets/Likes.webp",
        saved: "./Assets/Saved.webp",
        playlists: "./Assets/Playlists.webp",
    };
    let feedView = null,
        editing = false,
        editName = "";
    const songsTxt = (n) => n + (n === 1 ? " song" : " songs");
    function setFeed(v) {
        feedView = v;
        editing = false;
        renderFeed();
    }

    function folderCard(key, title, count, onClick) {
        const c = document.createElement("div");
        c.className = "folder-card";
        const img = document.createElement("img");
        img.alt = "";
        if (FOLDER_IMAGES[key]) img.src = FOLDER_IMAGES[key];
        else img.style.display = "none";
        img.onerror = () => {
            img.style.display = "none";
        };
        const info = document.createElement("div");
        info.className = "folder-info";
        const t = document.createElement("div");
        t.className = "folder-title";
        t.textContent = title;
        const s = document.createElement("div");
        s.className = "folder-sub";
        s.textContent = count;
        info.append(t, s);
        c.append(img, info);
        c.addEventListener("click", onClick);
        return c;
    }

    function playlistCard(p) {
        const c = document.createElement("div");
        c.className = "folder-card pl-card";
        c.dataset.id = p.id;
        const img = document.createElement("img");
        img.alt = "";
        if (p.tracks.length) img.src = `https://img.youtube.com/vi/${p.tracks[0].vid}/mqdefault.jpg`;
        else img.style.display = "none";
        const info = document.createElement("div");
        info.className = "folder-info";
        const t = document.createElement("div");
        t.className = "folder-title";
        t.textContent = p.name;
        const s = document.createElement("div");
        s.className = "folder-sub";
        s.textContent = songsTxt(p.tracks.length);
        info.append(t, s);
        const d = document.createElement("button");
        d.className = "icon-btn pl-dots";
        d.innerHTML = IC.dots;
        d.addEventListener("click", (e) => {
            e.stopPropagation();
            openMenuItems(d, [
                ["Rename", () => openRename(p.id)],
                ["Delete", () => deletePlaylist(p.id)],
            ]);
        });
        c.append(img, info, d);
        c.addEventListener("click", () => {
            if (Date.now() - (window._dragEnd || 0) < 400) return;
            setFeed({ type: "pl", id: p.id });
        });
        return c;
    }

    function openRename(id) {
        const p = getPl(id);
        if (!p) return;
        openModal("Rename playlist", (b) => {
            const g = document.createElement("div");
            g.className = "input-group";
            const inp = document.createElement("input");
            inp.type = "text";
            inp.maxLength = 60;
            inp.value = p.name;
            const btn = document.createElement("button");
            btn.textContent = "Save";
            const go = () => {
                const n = inp.value.trim();
                if (!n) return;
                setPl(id, { name: n });
                closeModal();
                afterChange();
            };
            btn.addEventListener("click", go);
            inp.addEventListener("keydown", (e) => {
                if (e.key === "Enter") go();
            });
            g.append(inp, btn);
            b.appendChild(g);
            setTimeout(() => inp.focus(), 60);
        });
    }

    function deletePlaylist(id) {
        if (!confirm("Delete this playlist?")) return;
        sv(
            K.pl,
            ls(K.pl, []).filter((p) => p.id !== id)
        );
        if (queue && queue.plId === id) queue = null;
        if (feedView && feedView.id === id) feedView = { type: "folder" };
        afterChange();
    }

    function headRow(left, right) {
        const h = document.createElement("div");
        h.className = "history-header";
        h.appendChild(left);
        if (right) h.appendChild(right);
        return h;
    }
    function labelEl(text) {
        const l = document.createElement("div");
        l.className = "history-label";
        l.textContent = text;
        return l;
    }
    function textBtn(text, cls, fn) {
        const b = document.createElement("button");
        b.className = cls;
        b.textContent = text;
        b.addEventListener("click", fn);
        return b;
    }
    function plusBtn() {
        const b = document.createElement("button");
        b.className = "icon-btn plus-btn";
        b.title = "Create playlist";
        b.innerHTML = IC.plus;
        b.addEventListener("click", () => openModal("New playlist", (bd) => bd.appendChild(newPlaylistRow(null))));
        return b;
    }

    function renderFeed() {
        const root = $("feedContent");
        if (!root) return;
        root.innerHTML = "";
        const liked = ls(K.liked, []),
            saved = ls(K.saved, []),
            pls = ls(K.pl, []);
        if (feedView && feedView.type === "pl" && !pls.some((p) => p.id === feedView.id)) feedView = { type: "folder" };
        const v = feedView;

        if (!v) {
            root.appendChild(headRow(labelEl("Your Library"), plusBtn()));
            const col = document.createElement("div");
            col.className = "list-col";
            col.appendChild(folderCard("liked", "Liked Songs", songsTxt(liked.length), () => setFeed({ type: "liked" })));
            col.appendChild(folderCard("saved", "Saved Songs", songsTxt(saved.length), () => setFeed({ type: "saved" })));
            col.appendChild(
                folderCard("playlists", "Playlists", pls.length + (pls.length === 1 ? " playlist" : " playlists"), () =>
                    setFeed({ type: "folder" })
                )
            );
            root.appendChild(col);
            return;
        }

        if (v.type === "folder") {
            root.appendChild(
                headRow(
                    textBtn("‹ Back", "history-toggle-btn", () => setFeed(null)),
                    plusBtn()
                )
            );
            root.appendChild(labelEl("Playlists"));
            if (!pls.length) {
                root.appendChild(statusDiv("No playlists yet. Tap + to create one."));
                return;
            }
            const grid = document.createElement("div");
            grid.className = "pl-grid";
            pls.forEach((p) => grid.appendChild(playlistCard(p)));
            root.appendChild(grid);
            root.appendChild(statusDiv("Hold a playlist, then drag to reorder."));
            makeSortable(grid, ".pl-card", () => {
                const order = [...grid.querySelectorAll(".pl-card")].map((e) => e.dataset.id);
                const a = ls(K.pl, []);
                sv(K.pl, order.map((id) => a.find((p) => p.id === id)).filter(Boolean));
            });
            return;
        }

        if (v.type === "liked" || v.type === "saved") {
            root.appendChild(headRow(textBtn("‹ Back", "history-toggle-btn", () => setFeed(null))));
            root.appendChild(labelEl(v.type === "liked" ? "Liked Songs" : "Saved Songs"));
            const tracks = v.type === "liked" ? liked : saved;
            const col = document.createElement("div");
            col.className = "list-col";
            if (!tracks.length) col.appendChild(statusDiv("No songs here yet."));
            else tracks.forEach((t) => col.appendChild(songRow(t)));
            root.appendChild(col);
            return;
        }

        const pl = pls.find((p) => p.id === v.id);
        const right = editing
            ? textBtn("Done", "history-toggle-btn", () => {
                  const n = (editName || "").trim();
                  if (n) setPl(pl.id, { name: n });
                  setFeed({ type: "pl", id: pl.id });
              })
            : textBtn("Edit", "history-toggle-btn", () => {
                  editing = true;
                  editName = pl.name;
                  renderFeed();
              });
        root.appendChild(
            headRow(
                textBtn("‹ Back", "history-toggle-btn", () => setFeed({ type: "folder" })),
                right
            )
        );

        if (editing) {
            const g = document.createElement("div");
            g.className = "input-group";
            const inp = document.createElement("input");
            inp.type = "text";
            inp.maxLength = 60;
            inp.value = editName;
            inp.addEventListener("input", () => {
                editName = inp.value;
            });
            g.appendChild(inp);
            root.appendChild(g);
            root.appendChild(statusDiv("Hold a song, then drag to reorder. Tap Done to save."));
        } else {
            root.appendChild(labelEl(pl.name));
            const ctl = document.createElement("div");
            ctl.className = "pl-controls";
            const play = textBtn("▶ Play", "follow-btn", () => playPlaylist(pl.id));
            const shuf = pl.mode === "shuffle";
            const modeBtn = textBtn(shuf ? "Mode: Shuffle" : "Mode: Linear", "follow-btn" + (shuf ? "" : " off"), () => {
                setPl(pl.id, { mode: shuf ? "order" : "shuffle" });
                renderFeed();
            });
            const loopBtn2 = textBtn(pl.loop ? "Loop: On" : "Loop: Off", "follow-btn" + (pl.loop ? "" : " off"), () => {
                setPl(pl.id, { loop: !pl.loop });
                renderFeed();
            });
            ctl.append(play, modeBtn, loopBtn2);
            root.appendChild(ctl);
        }

        const col = document.createElement("div");
        col.className = "list-col";
        if (!pl.tracks.length) col.appendChild(statusDiv("No songs here yet."));
        else pl.tracks.forEach((t) => col.appendChild(songRow(t, { playlistId: pl.id })));
        root.appendChild(col);
        if (editing && pl.tracks.length) {
            makeSortable(col, ".search-result-item", () => {
                const order = [...col.querySelectorAll(".search-result-item")].map((e) => e.dataset.vid);
                const a = ls(K.pl, []);
                const p = a.find((x) => x.id === pl.id);
                if (p) {
                    p.tracks = order.map((id) => p.tracks.find((t) => t.vid === id)).filter(Boolean);
                    sv(K.pl, a);
                }
            });
        }
    }

    // ══════════ CORE HOOKS & ADDON BOOT ══════════
    DP.onBeforeInit = () => {
        if (!queueAdvancing) queue = null;
    };

    DP.onTrackTitle = (vid, text) => {
        if (vid && text !== "Enter a song below") saveHistory(vid, text);
    };

    DP.onTrackEnded = () => {
        if (queue) advanceQueue();
    };

    function handleUserSubmit() {
        const newId = extractVideoId($("ytInput").value);
        if (newId) {
            $("ytInput").value = "";
            DP.initPlayer(newId, 1);
        } else {
            showAlert("Notice", "Please enter a valid YouTube link or 11-character Video ID.");
        }
    }

    $("loadBtn")?.addEventListener("click", handleUserSubmit);
    $("ytInput")?.addEventListener("keypress", (e) => {
        if (e.key === "Enter") handleUserSubmit();
    });

    document.querySelectorAll(".embed-btn").forEach((btn) =>
        btn.addEventListener("click", () => {
            const currentOrigin = window.location.origin;
            const activeVid = DP.videoId || "dQw4w9WgXcQ";
            const embedCode = `<div style="width:100%;overflow:hidden;"><iframe allow="autoplay; encrypted-media" src="${currentOrigin}/tools/music?v=${activeVid}&ap=1&vol=100" style="display:block;width:100.5%;height:75px;border:none;margin-left:-0.25%;"></iframe></div>`;
            showAlert(
                "Embed Code",
                "Copy the code below to embed this track into your project.",
                true,
                embedCode
            );
        })
    );

    if (DP.videoId) {
        if ($("contentContainer")) $("contentContainer").style.display = "none";
    } else {
        document.body.classList.add("has-chrome", "has-tabs");
        if ($("contentContainer")) $("contentContainer").style.display = "flex";
        if ($("tabBar")) $("tabBar").style.display = "flex";
        DP.setTrackTitle("Enter a song below");
        if ($("trackTimeDisplay")) $("trackTimeDisplay").innerText = "Idle";
        renderHistoryUI();
    }
})();
