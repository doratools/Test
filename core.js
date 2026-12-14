const $ = (id) => document.getElementById(id);

const urlParams = new URLSearchParams(window.location.search);
const customColor = urlParams.get("c");
const autoplay = urlParams.get("ap") === "1" ? 1 : 0;
const volume = parseInt(urlParams.get("vol") || "100", 10);

const DoraPlayer = (window.DoraPlayer = {
    videoId: urlParams.get("v"),
    player: null,
    isPlaying: false,
    isLooping: false,
    currentTitle: "",
    onTrackTitle: null,
    onTrackEnded: null,
    onBeforeInit: null,
});

let progressInterval = null;
let seeking = false;
const ytApiReadyCallbacks = [];

function ensureYouTubeAPI(callback) {
    if (window.YT && window.YT.Player) {
        callback();
        return;
    }
    ytApiReadyCallbacks.push(callback);
    if (!$("yt-iframe-api")) {
        const tag = document.createElement("script");
        tag.id = "yt-iframe-api";
        tag.src = "https://www.youtube.com/iframe_api";
        const firstScriptTag = document.getElementsByTagName("script")[0];
        firstScriptTag.parentNode.insertBefore(tag, firstScriptTag);
    }
    window.onYouTubeIframeAPIReady = function () {
        while (ytApiReadyCallbacks.length > 0) ytApiReadyCallbacks.shift()();
    };
}

function setTrackTitle(text, url = "#") {
    DoraPlayer.currentTitle = text;
    const t1 = $("ytAnchorTitle1");
    const t2 = $("ytAnchorTitle2");
    if (t1) {
        t1.innerText = text;
        t1.href = url;
    }
    if (t2) {
        t2.innerText = text;
        t2.href = url;
    }
    if (typeof DoraPlayer.onTrackTitle === "function") {
        DoraPlayer.onTrackTitle(DoraPlayer.videoId, text, url);
    }
}

function updateThumbnailAndTheme(vid) {
    const ytUrl = `https://www.youtube.com/watch?v=${vid}`;
    const thumbnailAnchor = $("ytAnchorThumbnail");
    if (thumbnailAnchor) {
        thumbnailAnchor.style.display = "flex";
        thumbnailAnchor.href = ytUrl;
    }

    const thumbnailImg = $("trackThumbnail");
    if (!thumbnailImg) return;
    thumbnailImg.src = `https://img.youtube.com/vi/${vid}/hqdefault.jpg`;

    thumbnailImg.onload = function () {
        try {
            const canvas = document.createElement("canvas");
            const ctx = canvas.getContext("2d");
            canvas.width = 50;
            canvas.height = 50;
            ctx.drawImage(thumbnailImg, 0, 0, 50, 50);

            const imgData = ctx.getImageData(0, 0, 50, 50).data;
            const colors = [];
            let brightestColor = { r: 255, g: 51, b: 133, score: -1 };

            for (let i = 0; i < imgData.length; i += 16) {
                const tr = imgData[i];
                const tg = imgData[i + 1];
                const tb = imgData[i + 2];
                const brightness = (tr * 299 + tg * 587 + tb * 114) / 1000;
                const saturationScore = brightness * (Math.max(tr, tg, tb) - Math.min(tr, tg, tb));

                if (saturationScore > brightestColor.score && brightness > 30 && brightness < 245) {
                    brightestColor = { r: tr, g: tg, b: tb, score: saturationScore };
                }
                if (brightness > 20 && brightness < 240) {
                    colors.push({ r: tr, g: tg, b: tb });
                }
            }

            let c1 = `rgb(${brightestColor.r}, ${brightestColor.g}, ${brightestColor.b})`;
            const brightestBrightness =
                (brightestColor.r * 299 + brightestColor.g * 587 + brightestColor.b * 114) / 1000;

            if (brightestBrightness < 90) {
                const factor = 140 / (brightestBrightness || 1);
                c1 = `rgb(${Math.min(255, Math.floor(brightestColor.r * factor))}, ${Math.min(255, Math.floor(brightestColor.g * factor))}, ${Math.min(255, Math.floor(brightestColor.b * factor))})`;
            }

            const baseR = brightestColor.r;
            const baseG = brightestColor.g;
            const baseB = brightestColor.b;
            const rgbOf = (c) => `rgb(${c.r}, ${c.g}, ${c.b})`;

            const c2 = colors[Math.floor(colors.length / 3)]
                ? rgbOf(colors[Math.floor(colors.length / 3)])
                : `rgb(${Math.max(0, baseR - 40)}, ${Math.max(0, baseG - 40)}, ${Math.max(0, baseB - 40)})`;
            const c3 = colors[Math.floor(colors.length / 1.5)]
                ? rgbOf(colors[Math.floor(colors.length / 1.5)])
                : `rgb(${Math.min(255, baseR + 30)}, ${Math.min(255, baseG + 10)}, ${Math.min(255, baseB + 50)})`;
            const c4 = colors[colors.length - 1]
                ? rgbOf(colors[colors.length - 1])
                : `rgb(${Math.max(0, baseR - 70)}, ${Math.max(0, baseG - 70)}, ${Math.max(0, baseB - 70)})`;
            const c5 = colors[Math.floor(colors.length / 4)]
                ? rgbOf(colors[Math.floor(colors.length / 4)])
                : `rgb(20, 20, 25)`;

            if (customColor) c1 = "#" + customColor;

            const s = document.documentElement.style;
            s.setProperty("--c1", c1);
            s.setProperty("--c5", c5);
            s.setProperty("--c2", c2);
            s.setProperty("--c3", c3);
            s.setProperty("--c4", c4);
        } catch (e) {}
    };
}

function initPlayer(vid, autoPlayState) {
    DoraPlayer.videoId = vid;
    if (typeof DoraPlayer.onBeforeInit === "function") {
        DoraPlayer.onBeforeInit(vid);
    }

    updateThumbnailAndTheme(vid);

    const oldTarget = $("youtube-player");
    if (oldTarget) oldTarget.remove();

    const newTarget = document.createElement("div");
    newTarget.id = "youtube-player";
    newTarget.style.display = "none";
    document.body.appendChild(newTarget);

    ensureYouTubeAPI(() => createPlayerInstance(vid, autoPlayState));
}

function createPlayerInstance(vid, autoPlayState) {
    DoraPlayer.player = new YT.Player("youtube-player", {
        height: "0",
        width: "0",
        videoId: vid,
        playerVars: {
            autoplay: autoPlayState,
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
                if (autoPlayState) e.target.playVideo();
                updateTrackMetadata();
            },
            onStateChange: onPlayerStateChange,
        },
    });
}

function updateTrackMetadata() {
    const vid = DoraPlayer.videoId;
    const ytUrl = `https://www.youtube.com/watch?v=${vid}`;
    try {
        const videoData = DoraPlayer.player.getVideoData();
        if (videoData && videoData.title) setTrackTitle(videoData.title, ytUrl);
        else setTrackTitle(`YouTube Track (${vid})`, ytUrl);
    } catch (e) {
        setTrackTitle(`YouTube Track (${vid})`, ytUrl);
    }
}

function onPlayerStateChange(event) {
    const playIcon = $("playIcon");
    const pauseIcon = $("pauseIcon");
    const playerWrapper = $("playerWrapper");

    if (event.data === YT.PlayerState.PLAYING) {
        DoraPlayer.isPlaying = true;
        if (playIcon) playIcon.style.display = "none";
        if (pauseIcon) pauseIcon.style.display = "block";
        if (playerWrapper) playerWrapper.classList.add("playing");
        startProgressTracker();
        updateTrackMetadata();
    } else if (event.data === YT.PlayerState.PAUSED) {
        DoraPlayer.isPlaying = false;
        if (playIcon) playIcon.style.display = "block";
        if (pauseIcon) pauseIcon.style.display = "none";
        if (playerWrapper) playerWrapper.classList.remove("playing");
        stopProgressTracker();
    } else if (event.data === YT.PlayerState.ENDED) {
        DoraPlayer.isPlaying = false;
        if (playIcon) playIcon.style.display = "block";
        if (pauseIcon) pauseIcon.style.display = "none";
        if (playerWrapper) playerWrapper.classList.remove("playing");
        stopProgressTracker();

        if (DoraPlayer.isLooping) {
            DoraPlayer.player.seekTo(0);
            DoraPlayer.player.playVideo();
        } else if (typeof DoraPlayer.onTrackEnded === "function") {
            DoraPlayer.onTrackEnded();
        }
    }
}

function formatTime(seconds) {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs < 10 ? "0" : ""}${secs}`;
}

function startProgressTracker() {
    clearInterval(progressInterval);
    progressInterval = setInterval(() => {
        const p = DoraPlayer.player;
        if (!p || typeof p.getCurrentTime !== "function") return;
        const currentTime = p.getCurrentTime();
        const duration = p.getDuration();
        if (duration > 0 && !seeking) {
            const fill = $("progressBarFill");
            const timeEl = $("trackTimeDisplay");
            if (fill) fill.style.width = `${(currentTime / duration) * 100}%`;
            if (timeEl) timeEl.innerText = `${formatTime(currentTime)} / ${formatTime(duration)}`;
        }
    }, 500);
}

function stopProgressTracker() {
    clearInterval(progressInterval);
}

// ══════════ TRANSPORT CONTROLS & SEEK BAR ══════════
$("playPauseBtn")?.addEventListener("click", () => {
    const p = DoraPlayer.player;
    if (!p) return;
    if (DoraPlayer.isPlaying) p.pauseVideo();
    else p.playVideo();
});

$("startOverBtn")?.addEventListener("click", () => {
    const p = DoraPlayer.player;
    if (!p) return;
    p.seekTo(0);
    p.playVideo();
});

$("endSongBtn")?.addEventListener("click", () => {
    const p = DoraPlayer.player;
    if (!p) return;
    p.seekTo(p.getDuration());
    p.pauseVideo();
    const fill = $("progressBarFill");
    if (fill) fill.style.width = "100%";
});

const loopBtn = $("loopBtn");
loopBtn?.addEventListener("click", () => {
    DoraPlayer.isLooping = !DoraPlayer.isLooping;
    loopBtn.classList.toggle("active", DoraPlayer.isLooping);
});

const progressBarContainer = $("progressBarContainer");
function seekFromEvent(e, commit) {
    const p = DoraPlayer.player;
    if (!p || typeof p.getDuration !== "function") return;
    const rect = progressBarContainer.getBoundingClientRect();
    const pos = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
    const dur = p.getDuration() || 0;
    const fill = $("progressBarFill");
    const timeEl = $("trackTimeDisplay");
    if (fill) fill.style.width = `${pos * 100}%`;
    if (dur > 0 && timeEl) timeEl.innerText = `${formatTime(pos * dur)} / ${formatTime(dur)}`;
    if (commit) p.seekTo(pos * dur, true);
}

if (progressBarContainer) {
    progressBarContainer.addEventListener("pointerdown", (e) => {
        seeking = true;
        try {
            progressBarContainer.setPointerCapture(e.pointerId);
        } catch (err) {}
        seekFromEvent(e, false);
    });
    progressBarContainer.addEventListener("pointermove", (e) => {
        if (seeking) seekFromEvent(e, false);
    });
    progressBarContainer.addEventListener("pointerup", (e) => {
        if (!seeking) return;
        seeking = false;
        seekFromEvent(e, true);
    });
    progressBarContainer.addEventListener("pointercancel", () => {
        seeking = false;
    });
}

// Expose shared helpers for addon.js
DoraPlayer.initPlayer = initPlayer;
DoraPlayer.setTrackTitle = setTrackTitle;
DoraPlayer.ensureYouTubeAPI = ensureYouTubeAPI;

// Auto-boot if ?v= is present in URL
if (DoraPlayer.videoId) {
    initPlayer(DoraPlayer.videoId, autoplay);
}
