import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

/**
 * Blenderモデル読み込み設定
 */
const USE_EXTERNAL_MODELS = true;
const MODEL_PATHS = {
  tree: "models/tree.glb",
  moon: "models/moon.glb"
};

/**
 * 抑制された3色カラー設計（気流パーティクル・2D粒子用）
 */
const REFINED_PALETTE_HEX = [
  0xdce6f2, // 白銀
  0xdce6f2,
  0x48b0a6, // 深い青緑
  0x48b0a6,
  0xc9a66b  // 淡い琥珀
];
const REFINED_PALETTE_RGB = [
  [220, 230, 242],
  [220, 230, 242],
  [72, 176, 166],
  [72, 176, 166],
  [201, 166, 107]
];

// =========================================
// ローディング画面制御
// =========================================
const siteLoader = document.getElementById("site-loader");
const siteLoaderFill = document.getElementById("site-loader-fill");
const loadState = {
  worksDone: false,
  treeDone: !USE_EXTERNAL_MODELS,
  treeProgress: USE_EXTERNAL_MODELS ? 0 : 1,
  dismissed: false
};

function updateLoaderProgress() {
  if (!siteLoaderFill) return;
  const worksPart = loadState.worksDone ? 0.25 : 0.08;
  const treePart = loadState.treeProgress * 0.75;
  const pct = Math.min(100, Math.round((worksPart + treePart) * 100));
  siteLoaderFill.style.width = `${pct}%`;
}

function tryDismissLoader(force = false) {
  if (loadState.dismissed) return;
  const currentHash = window.location.hash.replace("#", "") || "home";
  const needsTree = currentHash === "home" || currentHash === "contact";
  const ready = loadState.worksDone && (!needsTree || loadState.treeDone);
  if (!force && !ready) return;

  loadState.dismissed = true;
  if (siteLoaderFill) siteLoaderFill.style.width = "100%";

  // 初回フレームの描画が落ち着いてからフェードアウト
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      if (siteLoader) {
        siteLoader.classList.add("is-hidden");
        setTimeout(() => siteLoader.remove(), 950);
      }
      // ローダー解除後に月を一度だけ軽く「コトン」と揺らす
      setTimeout(() => {
        if (typeof triggerInitialMoonNudge === "function") triggerInitialMoonNudge();
      }, 420);
      // 少し遅れて木の上部から控えめな予告パルスを一度だけ走らせる
      setTimeout(() => {
        if (typeof triggerInitialTreeHint === "function") triggerInitialTreeHint();
      }, 1050);
    });
  });
}

updateLoaderProgress();
// 通信が不安定な場合でも最大7秒で必ず解除する安全タイマー
setTimeout(() => tryDismissLoader(true), 7000);

function createPlaceholder(label, colorA, colorB, w = 1500, h = 1000) {
  const svg = `
    <svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
      <defs>
        <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="${colorA}" />
          <stop offset="100%" stop-color="${colorB}" />
        </linearGradient>
      </defs>
      <rect width="${w}" height="${h}" fill="url(#g)" />
      <text x="50%" y="50%" fill="rgba(255,255,255,0.42)" font-family="monospace"
            font-size="28" letter-spacing="4" text-anchor="middle" dominant-baseline="middle">
        ${label} (${w}x${h})
      </text>
    </svg>`;
  return `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`;
}

// =========================================
// 作品データ（works.json から動的に読み込み）
// =========================================
let selectedPhotos = [];
let photoSeries = [];
let streetPhotos = [];
let mediaArtWorks = [];

let lastMaskW = 0;
let lastMaskH = 0;

function escapeHtml(str) {
  return String(str).replace(/[&<>"']/g, (m) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[m]);
}

const HERO_FALLBACK = createPlaceholder("REPRESENTATIVE PHOTO (media/hero-photo.jpg)", "#121215", "#2c2c34", 1600, 1066);
const heroImg = document.getElementById("hero-photo-img");
if (heroImg) {
  heroImg.addEventListener("error", () => {
    heroImg.dataset.failedSrc = heroImg.getAttribute("src") || "";
    if (heroImg.src !== HERO_FALLBACK) heroImg.src = HERO_FALLBACK;
  });
  heroImg.addEventListener("load", () => {
    lastMaskW = 0;
    lastMaskH = 0;
    buildHeroDotMask();
  });
}

document.getElementById("year").textContent = new Date().getFullYear();

function normalizeWorksData(data) {
  selectedPhotos = (Array.isArray(data.selected) ? data.selected : [])
    .filter((item) => item && item.src)
    .map((item) => ({
      id: item.id || "",
      src: item.src,
      title: item.title || "",
      year: item.year || "",
      caption: item.caption || ""
    }));

  photoSeries = (Array.isArray(data.series) ? data.series : []).map((s) => {
    const photos = (Array.isArray(s.photos) ? s.photos : []).filter((p) => p && p.src);
    const cover = s.cover || (photos[0] ? photos[0].src : createPlaceholder(s.title || "SERIES", "#16161b", "#3d3d4a", 1500, 1000));
    return {
      slug: s.slug || "",
      title: s.title || "Untitled Series",
      year: s.year || "",
      caption: s.caption || "",
      cover,
      photos
    };
  });

  streetPhotos = (Array.isArray(data.street) ? data.street : [])
    .filter((item) => item && item.src)
    .map((item) => ({
      id: item.id || "",
      src: item.src,
      title: item.title || "",
      year: item.year || "",
      caption: item.caption || ""
    }));

  mediaArtWorks = (Array.isArray(data.mediaArt) ? data.mediaArt : []).map((w) => {
    const videoSrc = w.video ?? w.src ?? "";
    const posterSrc = w.poster || (videoSrc ? "" : createPlaceholder(w.title || "NEW MEDIA ART", "#0f181a", "#214047", 1600, 1000));
    return {
      id: w.id || "",
      isFeatured: Boolean(w.featured ?? w.isFeatured),
      title: w.title || "Untitled",
      date: w.date || "",
      src: videoSrc,
      poster: posterSrc,
      description: w.description || ""
    };
  });

  if (heroImg && data.hero && data.hero.src) {
    if (data.hero.alt) heroImg.alt = data.hero.alt;
    if (
      heroImg.getAttribute("src") !== data.hero.src &&
      heroImg.dataset.failedSrc !== data.hero.src
    ) {
      heroImg.src = data.hero.src;
    }
  }
}

async function loadWorksData() {
  try {
    const res = await fetch("./works.json", { cache: "no-store" });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    normalizeWorksData(data);
  } catch (err) {
    console.warn("works.json の読み込みに失敗しました（ローカルサーバー経由で開いているか確認してください）:", err);
  }

  buildHomeTracks();
  buildSelectedCarousel();
  renderPhotographsExtras();
  renderMediaArtPage();

  const hash = window.location.hash.replace("#", "") || "home";
  if (hash === "photography") {
    positionSelectedCarousel(false);
    startSelectedAutoplay();
  } else if (hash.startsWith("series/")) {
    const slug = decodeURIComponent(hash.slice("series/".length));
    renderSeriesDetailPage(slug);
    const found = photoSeries.find((s) => s.slug === slug);
    document.title = `${found ? found.title : "Series"} — Hayato Fukasawa`;
  } else {
    cacheHorizontalMetrics();
    updateHorizontalTracks(0);
    buildHeroDotMask();
  }

  loadState.worksDone = true;
  updateLoaderProgress();
  tryDismissLoader();
}

// =========================================
// Web Audio API ジェネレーティブ音響（スマホ完全アンロック対応）
// =========================================
const soundEngine = (() => {
  let ctx = null;
  let isEnabled = true;
  let hasUnlockedAudio = false;
  let masterGain = null;
  let droneFilter = null;
  let padBusGain = null;
  let subOsc = null;
  let subGain = null;
  let padOscs = [];
  let airGain = null;
  let airFilter = null;
  let fxBus = null;

  let melodyBus = null;
  let melodyAnalyser = null;
  let melodyData = null;
  let smoothMelodyLevel = 0;

  let silentAudioEl = null;

  const NIGHT_CHORDS = [
    [73.42, 110.0, 164.81, 261.63],
    [58.27, 116.54, 174.61, 220.0],
    [49.0, 98.0, 146.83, 233.08],
    [55.0, 110.0, 146.83, 196.0]
  ];

  const DAY_CHORDS = [
    [73.42, 110.0, 174.61, 246.94],
    [98.0, 146.83, 196.0, 261.63],
    [65.41, 130.81, 164.81, 220.0],
    [55.0, 110.0, 146.83, 220.0]
  ];

  const MINOR_SCALE_NIGHT = [146.83, 155.56, 174.61, 196.0, 220.0, 233.08, 261.63, 293.66, 311.13, 349.23];
  const MINOR_SCALE_DAY = [174.61, 196.0, 220.0, 246.94, 261.63, 293.66, 329.63, 349.23, 392.0];
  const FM_RATIOS = [1.5, 2.0, 2.756, 3.01];

  let chordIdx = 0;
  let lastChordChangeAt = 0;
  let nextSparseDropAt = 0;
  let lastMoonChimeAt = 0;

  function init() {
    if (ctx) return;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    ctx = new AudioCtx();

    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.value = -14;
    compressor.knee.value = 18;
    compressor.ratio.value = 6;
    compressor.attack.value = 0.008;
    compressor.release.value = 0.22;
    compressor.connect(ctx.destination);

    masterGain = ctx.createGain();
    masterGain.gain.value = 0.0001;
    masterGain.connect(compressor);

    fxBus = ctx.createGain();
    fxBus.gain.value = 1.0;
    fxBus.connect(masterGain);

    melodyBus = ctx.createGain();
    melodyBus.gain.value = 1.0;
    melodyAnalyser = ctx.createAnalyser();
    melodyAnalyser.fftSize = 256;
    melodyData = new Uint8Array(melodyAnalyser.fftSize);
    melodyBus.connect(melodyAnalyser);
    melodyAnalyser.connect(fxBus);

    const delayL = ctx.createDelay(1.2);
    const delayR = ctx.createDelay(1.2);
    delayL.delayTime.value = 0.43;
    delayR.delayTime.value = 0.62;
    const fbL = ctx.createGain();
    const fbR = ctx.createGain();
    fbL.gain.value = 0.44;
    fbR.gain.value = 0.39;
    const wetFilter = ctx.createBiquadFilter();
    wetFilter.type = "lowpass";
    wetFilter.frequency.value = 1950;
    const wetGain = ctx.createGain();
    wetGain.gain.value = 0.52;

    fxBus.connect(delayL);
    delayL.connect(fbL);
    fbL.connect(delayR);
    delayR.connect(fbR);
    fbR.connect(wetFilter);
    wetFilter.connect(delayL);
    delayL.connect(wetGain);
    delayR.connect(wetGain);
    wetGain.connect(masterGain);

    droneFilter = ctx.createBiquadFilter();
    droneFilter.type = "lowpass";
    droneFilter.frequency.value = 380;
    droneFilter.Q.value = 0.85;

    padBusGain = ctx.createGain();
    padBusGain.gain.value = 0.78;
    droneFilter.connect(padBusGain);
    padBusGain.connect(fxBus);

    subOsc = ctx.createOscillator();
    subOsc.type = "sine";
    subOsc.frequency.value = 73.42;
    subGain = ctx.createGain();
    subGain.gain.value = 0.06;
    subOsc.connect(subGain);
    subGain.connect(masterGain);
    subOsc.start();

    const padBaseGains = [0.145, 0.115, 0.068, 0.058];
    NIGHT_CHORDS[0].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      osc.type = "sine";
      osc.frequency.value = freq;
      osc.detune.value = (i - 1.5) * 3.8;
      const g = ctx.createGain();
      g.gain.value = padBaseGains[i];
      osc.connect(g);
      g.connect(droneFilter);
      osc.start();
      padOscs.push(osc);
    });

    const bufferSize = ctx.sampleRate * 2;
    const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    let lastOut = 0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      data[i] = (lastOut + 0.02 * white) / 1.02;
      lastOut = data[i];
      data[i] *= 2.4;
    }
    const noiseSrc = ctx.createBufferSource();
    noiseSrc.buffer = noiseBuffer;
    noiseSrc.loop = true;

    airFilter = ctx.createBiquadFilter();
    airFilter.type = "bandpass";
    airFilter.frequency.value = 520;
    airFilter.Q.value = 1.4;

    airGain = ctx.createGain();
    airGain.gain.value = 0.0001;

    noiseSrc.connect(airFilter);
    airFilter.connect(airGain);
    airGain.connect(fxBus);
    noiseSrc.start();

    lastChordChangeAt = performance.now();
    nextSparseDropAt = performance.now() + 2000;
  }

  function unlockMobileAudioHardware() {
    if (navigator.audioSession) {
      try { navigator.audioSession.type = "playback"; } catch (_) { }
    }
    if (!silentAudioEl) {
      try {
        // 極小無音WAVでiOSのサイレントスイッチ制限を回避
        silentAudioEl = document.createElement("audio");
        silentAudioEl.setAttribute("playsinline", "");
        silentAudioEl.loop = false;
        silentAudioEl.src = "data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA";
        silentAudioEl.volume = 0.001;
      } catch (_) { }
    }
    if (silentAudioEl) {
      const p = silentAudioEl.play();
      if (p && p.catch) p.catch(() => { });
    }
  }

  function playSilentWebAudioTick() {
    if (!ctx) return;
    try {
      const buf = ctx.createBuffer(1, 1, 22050);
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.connect(ctx.destination);
      src.start(0);
    } catch (_) { }
  }

  function ensureStarted() {
    if (!isEnabled) return false;
    unlockMobileAudioHardware();
    if (!ctx) init();
    playSilentWebAudioTick();

    const fadeIn = () => {
      if (!isEnabled || !ctx || ctx.state !== "running") return;
      if (!hasUnlockedAudio) {
        hasUnlockedAudio = true;
        lastChordChangeAt = performance.now();
        nextSparseDropAt = performance.now() + 1400;
      }
      const now = ctx.currentTime;
      masterGain.gain.cancelScheduledValues(now);
      masterGain.gain.setTargetAtTime(0.95, now, 0.45);
    };

    if (ctx.state === "running") {
      fadeIn();
    } else if (ctx.state === "suspended" || ctx.state === "interrupted") {
      ctx.resume().then(fadeIn).catch(() => { });
    }
    return hasUnlockedAudio;
  }

  function toggle() {
    unlockMobileAudioHardware();
    if (!ctx) init();

    // ON設定なのにまだスマホ等でアンロック前だった場合は、OFFにせず即鳴らす
    if (isEnabled && (!hasUnlockedAudio || ctx.state !== "running")) {
      ensureStarted();
      setTimeout(() => playThemeChime(isDayMode), 60);
      return true;
    }

    isEnabled = !isEnabled;

    if (isEnabled) {
      playSilentWebAudioTick();
      const startNow = () => {
        hasUnlockedAudio = true;
        const now = ctx.currentTime;
        masterGain.gain.cancelScheduledValues(now);
        masterGain.gain.setTargetAtTime(0.95, now, 0.35);
        playThemeChime(isDayMode);
      };
      if (ctx.state !== "running") {
        ctx.resume().then(startNow).catch(() => { });
      } else {
        startNow();
      }
      lastChordChangeAt = performance.now();
      nextSparseDropAt = performance.now() + 1600;
    } else {
      const now = ctx.currentTime;
      masterGain.gain.cancelScheduledValues(now);
      masterGain.gain.setTargetAtTime(0.0001, now, 0.3);
    }
    return isEnabled;
  }

  function playMinorFmNote(freq, pan = 0, duration = 3.2, peakGain = 0.19) {
    if (!isEnabled || !ctx || ctx.state !== "running") return;
    const now = ctx.currentTime;
    const dur = duration * (0.88 + Math.random() * 0.28);
    const ratio = FM_RATIOS[Math.floor(Math.random() * FM_RATIOS.length)];
    const detuneCents = (Math.random() - 0.5) * 9.0;

    const carrier = ctx.createOscillator();
    carrier.type = "sine";
    carrier.frequency.setValueAtTime(freq, now);
    carrier.detune.setValueAtTime(detuneCents, now);

    const mod = ctx.createOscillator();
    mod.type = "sine";
    mod.frequency.setValueAtTime(freq * ratio, now);

    const modGain = ctx.createGain();
    const modIndex = freq * (0.35 + Math.random() * 0.55);
    modGain.gain.setValueAtTime(modIndex, now);
    modGain.gain.exponentialRampToValueAtTime(0.01, now + 0.35 + Math.random() * 0.35);

    mod.connect(modGain);
    modGain.connect(carrier.frequency);

    const lpf = ctx.createBiquadFilter();
    lpf.type = "lowpass";
    lpf.frequency.setValueAtTime(Math.min(2600, freq * 6.5), now);
    lpf.frequency.exponentialRampToValueAtTime(Math.max(240, freq * 1.45), now + dur * 0.7);
    lpf.Q.value = 1.1;

    const amp = ctx.createGain();
    amp.gain.setValueAtTime(0.0001, now);
    amp.gain.linearRampToValueAtTime(peakGain, now + 0.02 + Math.random() * 0.025);
    amp.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    carrier.connect(lpf);
    lpf.connect(amp);

    if (ctx.createStereoPanner) {
      const panner = ctx.createStereoPanner();
      panner.pan.setValueAtTime(THREE.MathUtils.clamp(pan + (Math.random() - 0.5) * 0.2, -0.85, 0.85), now);
      amp.connect(panner);
      panner.connect(melodyBus);
    } else {
      amp.connect(melodyBus);
    }

    carrier.start(now);
    mod.start(now);
    carrier.stop(now + dur + 0.08);
    mod.stop(now + dur + 0.08);
  }

  function playPulseNote(normX, normY, dayMode) {
    if (!isEnabled || !ctx || ctx.state !== "running") return;
    const scale = dayMode ? MINOR_SCALE_DAY : MINOR_SCALE_NIGHT;
    const baseIdx = Math.min(scale.length - 1, Math.max(0, Math.floor((1 - normY) * scale.length)));
    const jitter = Math.random() < 0.32 ? (Math.random() < 0.5 ? -1 : 1) : 0;
    const idx = Math.min(scale.length - 1, Math.max(0, baseIdx + jitter));
    const pan = (normX - 0.5) * 1.3;
    playMinorFmNote(scale[idx], pan, 3.1, 0.23);
    if (Math.random() < 0.4) {
      setTimeout(() => playMinorFmNote(scale[idx] * 1.498, -pan * 0.5, 2.2, 0.075), 70);
    }
  }

  function playThemeChime(dayMode) {
    if (!isEnabled || !ctx || ctx.state !== "running") return;
    const notes = dayMode ? [196.0, 246.94, 293.66, 392.0] : [293.66, 233.08, 174.61, 146.83];
    notes.forEach((f, i) => {
      setTimeout(() => playMinorFmNote(f, (i - 1.5) * 0.3, 3.2, 0.14), i * 130);
    });
  }

  function playGravityRelease(dayMode) {
    if (!isEnabled || !ctx || ctx.state !== "running") return;
    const scale = dayMode ? MINOR_SCALE_DAY : MINOR_SCALE_NIGHT;
    for (let i = 0; i < 4; i++) {
      const f = scale[Math.floor(Math.random() * scale.length)] * (i > 2 ? 2 : 1);
      setTimeout(() => playMinorFmNote(f, (Math.random() - 0.5) * 1.2, 2.0, 0.1), i * 60);
    }
  }

  function reactMoonMotion(speed, dayMode) {
    if (!isEnabled || !ctx || ctx.state !== "running") return;
    const now = performance.now();
    if (speed > 0.14 && now - lastMoonChimeAt > 240) {
      lastMoonChimeAt = now;
      const scale = dayMode ? MINOR_SCALE_DAY : MINOR_SCALE_NIGHT;
      const f = scale[Math.floor(Math.random() * scale.length)] * 2;
      playMinorFmNote(f, 0.35, 2.2, Math.min(0.12, speed * 0.22));
    }
  }

  function getMelodyLevel() {
    if (!isEnabled || !melodyAnalyser || !melodyData || !ctx || ctx.state !== "running") {
      smoothMelodyLevel *= 0.9;
      return smoothMelodyLevel;
    }
    melodyAnalyser.getByteTimeDomainData(melodyData);
    let sumSq = 0;
    for (let i = 0; i < melodyData.length; i++) {
      const v = (melodyData[i] - 128) / 128;
      sumSq += v * v;
    }
    const rms = Math.sqrt(sumSq / melodyData.length);
    const rawLevel = Math.min(1.0, Math.pow(rms * 5.8, 0.88));
    const rate = rawLevel > smoothMelodyLevel ? 0.38 : 0.085;
    smoothMelodyLevel += (rawLevel - smoothMelodyLevel) * rate;
    return smoothMelodyLevel;
  }

  function update(t, scrollProgress, dFactor, gravityHolding, homeActive, lightboxOpen) {
    if (!isEnabled || !ctx || ctx.state !== "running") return;
    const now = ctx.currentTime;
    const perfNow = performance.now();

    if (perfNow - lastChordChangeAt > 14000) {
      lastChordChangeAt = perfNow;
      chordIdx = (chordIdx + 1) % NIGHT_CHORDS.length;
    }

    if (homeActive && !lightboxOpen && perfNow >= nextSparseDropAt) {
      nextSparseDropAt = perfNow + 2400 + Math.random() * 2800;
      const scale = dFactor > 0.5 ? MINOR_SCALE_DAY : MINOR_SCALE_NIGHT;
      const idx = Math.floor(Math.random() * scale.length);
      const note = scale[idx];
      const oct = scrollProgress < 0.35 && Math.random() < 0.4 ? 2.0 : 1.0;
      const pan = (Math.random() - 0.5) * 1.1;
      playMinorFmNote(note * oct, pan, 3.6, 0.115);

      if (Math.random() < 0.35) {
        const nextIdx = Math.min(scale.length - 1, Math.max(0, idx + (Math.random() < 0.5 ? 2 : -1)));
        setTimeout(() => {
          playMinorFmNote(scale[nextIdx] * oct, -pan * 0.6, 3.2, 0.085);
        }, 380 + Math.random() * 260);
      }
    }

    const targetMaster = lightboxOpen ? 0.22 : (homeActive ? 0.95 : 0.48);
    masterGain.gain.setTargetAtTime(targetMaster, now, 0.35);

    const nightChord = NIGHT_CHORDS[chordIdx];
    const dayChord = DAY_CHORDS[chordIdx];

    for (let i = 0; i < padOscs.length; i++) {
      const targetFreq = THREE.MathUtils.lerp(nightChord[i], dayChord[i], dFactor);
      padOscs[i].frequency.setTargetAtTime(targetFreq, now, 1.4);
    }
    const rootFreq = THREE.MathUtils.lerp(nightChord[0], dayChord[0], dFactor);
    subOsc.frequency.setTargetAtTime(rootFreq, now, 1.4);

    const breathLfo = 0.72 + 0.28 * Math.sin(t * 0.36);
    const skyWeight = Math.max(0, 1 - scrollProgress * 2.2);
    const rootWeight = Math.max(0, (scrollProgress - 0.55) / 0.45);

    const baseCutoff = THREE.MathUtils.lerp(420, 200, scrollProgress) + dFactor * 180;
    const holdBoost = gravityHolding ? 440 : 0;
    droneFilter.frequency.setTargetAtTime(baseCutoff * breathLfo + holdBoost, now, 0.25);
    padBusGain.gain.setTargetAtTime(0.76 * breathLfo + (gravityHolding ? 0.26 : 0), now, 0.3);

    subGain.gain.setTargetAtTime(0.055 + rootWeight * 0.16 + (gravityHolding ? 0.09 : 0), now, 0.25);
    airGain.gain.setTargetAtTime(0.008 + dFactor * 0.042 + (gravityHolding ? 0.025 : 0), now, 0.4);
    airFilter.frequency.setTargetAtTime(480 + skyWeight * 360 + dFactor * 180, now, 0.35);
  }

  return { toggle, ensureStarted, update, getMelodyLevel, playPulseNote, playThemeChime, playGravityRelease, reactMoonMotion };
})();

const soundToggleBtn = document.getElementById("sound-toggle");

soundToggleBtn.classList.add("is-sound-on");
soundToggleBtn.setAttribute("aria-pressed", "true");

const unlockOnFirstGesture = (e) => {
  if (e.target && e.target.closest && e.target.closest("#sound-toggle")) return;
  soundEngine.ensureStarted();
};
window.addEventListener("touchstart", unlockOnFirstGesture, { passive: true });
window.addEventListener("touchend", unlockOnFirstGesture, { passive: true });
window.addEventListener("pointerdown", unlockOnFirstGesture, { passive: true });
window.addEventListener("keydown", unlockOnFirstGesture, { passive: true });

soundToggleBtn.addEventListener("click", () => {
  const on = soundEngine.toggle();
  soundToggleBtn.classList.toggle("is-sound-on", on);
  soundToggleBtn.setAttribute("aria-pressed", String(on));
});

// =========================================
// 昼／夜 モード管理
// =========================================
let isDayMode = false;
let dayFactor = 0;
const themeToggleBtn = document.getElementById("theme-toggle");

const NIGHT_BG_HEX = new THREE.Color(0x040407);
const DAY_BG_HEX = new THREE.Color(0xeff1f5);
const currentBgColor = NIGHT_BG_HEX.clone();

function toggleDayNight(forceMode) {
  isDayMode = typeof forceMode === "boolean" ? forceMode : !isDayMode;
  document.body.dataset.theme = isDayMode ? "day" : "night";
  themeToggleBtn.setAttribute(
    "aria-label",
    isDayMode ? "昼モード（クリックで夜に切り替え）" : "夜モード（クリックで昼に切り替え）"
  );
  soundEngine.playThemeChime(isDayMode);
}

themeToggleBtn.addEventListener("click", () => toggleDayNight());

// =========================================
// 代表写真の上下ドットマトリクス境界（GPUマスク）
// =========================================
const heroPhotoFrame = document.getElementById("hero-photo-frame");
const heroEdgeDots = document.getElementById("hero-edge-dots");

function buildHeroDotMask() {
  if (!heroPhotoFrame || !heroEdgeDots) return;
  const rect = heroPhotoFrame.getBoundingClientRect();
  const w = Math.floor(rect.width);
  const h = Math.floor(rect.height);
  if (w <= 0 || h <= 0) return;
  if (Math.abs(w - lastMaskW) < 4 && Math.abs(h - lastMaskH) < 4) return;
  lastMaskW = w;
  lastMaskH = h;

  const offscreen = document.createElement("canvas");
  offscreen.width = w;
  offscreen.height = h;
  const ctx = offscreen.getContext("2d");

  const bandHeight = Math.min(Math.max(h * 0.032, 18), 30);
  const spacing = 4.6;
  const maxRadius = spacing * 0.64;

  ctx.fillStyle = "#ffffff";

  const drawBand = (isTop) => {
    const rows = Math.ceil(bandHeight / spacing) + 1;
    const cols = Math.ceil(w / spacing) + 2;
    for (let row = 0; row <= rows; row++) {
      const distFromEdge = row * spacing;
      const t = Math.min(distFromEdge / bandHeight, 1);
      const radius = maxRadius * Math.pow(1 - t, 1.55);
      if (radius < 0.35) continue;
      const y = isTop ? distFromEdge : h - distFromEdge;
      const offsetX = (row % 2 === 1) ? spacing * 0.5 : 0;
      for (let col = -1; col <= cols; col++) {
        const x = col * spacing + offsetX;
        ctx.beginPath();
        ctx.arc(x, y, radius, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  };

  drawBand(true);
  drawBand(false);

  const maskUrl = `url("${offscreen.toDataURL("image/png")}")`;
  heroEdgeDots.style.webkitMaskImage = maskUrl;
  heroEdgeDots.style.maskImage = maskUrl;
}

// =========================================
// HOME：横流しトラック（Safari Flexbox対策＋3Dチルト連動）
// =========================================
const trackPhotos = document.getElementById("track-photos");
const trackMedia = document.getElementById("track-media");

const hSections = [
  { el: document.getElementById("section-photos"), track: trackPhotos, maxShift: 0, scrollable: 1 },
  { el: document.getElementById("section-media"), track: trackMedia, maxShift: 0, scrollable: 1 }
];

function cacheHorizontalMetrics() {
  const vh = window.innerHeight;
  const vw = window.innerWidth;
  hSections.forEach((s) => {
    s.scrollable = Math.max(1, s.el.offsetHeight - vh);
    s.maxShift = Math.max(0, s.track.scrollWidth - vw + 64);
  });
}

function refreshHomeTracksLayout() {
  cacheHorizontalMetrics();
  updateHorizontalTracks(0);
}

let safariRelayoutQueued = false;
function forceSafariTrackRelayout() {
  if (safariRelayoutQueued) return;
  safariRelayoutQueued = true;
  requestAnimationFrame(() => {
    safariRelayoutQueued = false;
    [trackPhotos, trackMedia].forEach((track) => {
      if (!track) return;
      track.style.display = "none";
      void track.offsetHeight;
      track.style.display = "";
    });
    refreshHomeTracksLayout();
  });
}

function applyCardAspect(card, mediaEl, width, height) {
  if (width > 0 && height > 0) {
    const ratio = `${width} / ${height}`;
    card.style.aspectRatio = ratio;
    card.style.flexShrink = "0";
    mediaEl.style.aspectRatio = ratio;
  }
  forceSafariTrackRelayout();
}

if (typeof ResizeObserver !== "undefined") {
  const trackResizeObserver = new ResizeObserver(() => refreshHomeTracksLayout());
  if (trackPhotos) trackResizeObserver.observe(trackPhotos);
  if (trackMedia) trackResizeObserver.observe(trackMedia);
}

function buildHomeTracks() {
  trackPhotos.innerHTML = "";
  selectedPhotos.forEach((item) => {
    const a = document.createElement("a");
    a.href = "#photography";
    a.className = "h-card";
    const img = document.createElement("img");
    img.alt = item.title || "Selected photograph";
    img.decoding = "async";
    const onImgReady = () => applyCardAspect(a, img, img.naturalWidth, img.naturalHeight);
    img.addEventListener("load", onImgReady);
    img.src = item.src;
    if (img.complete && img.naturalWidth > 0) onImgReady();
    a.appendChild(img);
    trackPhotos.appendChild(a);
  });

  trackMedia.innerHTML = "";
  mediaArtWorks.forEach((work) => {
    const a = document.createElement("a");
    a.href = "#media-art";
    a.className = "h-card";
    if (work.src) {
      const video = document.createElement("video");
      video.muted = true;
      video.loop = true;
      video.playsInline = true;
      video.preload = "metadata";
      if (work.poster) video.poster = work.poster;
      const onVideoReady = () => applyCardAspect(a, video, video.videoWidth, video.videoHeight);
      video.addEventListener("loadedmetadata", onVideoReady);
      // ポスター未設定でも Safari で先頭フレームが表示されるようにする
      video.src = work.poster ? work.src : `${work.src}#t=0.001`;
      a.appendChild(video);
      a.addEventListener("mouseenter", () => video.play().catch(() => { }));
      a.addEventListener("mouseleave", () => { video.pause(); video.currentTime = 0; });
    } else {
      const img = document.createElement("img");
      img.alt = work.title;
      img.decoding = "async";
      const onImgReady = () => applyCardAspect(a, img, img.naturalWidth, img.naturalHeight);
      img.addEventListener("load", onImgReady);
      img.src = work.poster;
      if (img.complete && img.naturalWidth > 0) onImgReady();
      a.appendChild(img);
    }
    trackMedia.appendChild(a);
  });

  refreshHomeTracksLayout();
}

let artworkDimFactor = 1.0;
let smoothTiltDeg = 0;

function updateHorizontalTracks(scrollVel = 0) {
  const vh = window.innerHeight;
  let inArtworkZone = 0;

  const targetTilt = THREE.MathUtils.clamp(-scrollVel * 420, -6.5, 6.5);
  smoothTiltDeg += (targetTilt - smoothTiltDeg) * 0.12;
  const tiltStr = `${smoothTiltDeg.toFixed(2)}deg`;

  hSections.forEach((s) => {
    const rect = s.el.getBoundingClientRect();
    const progress = Math.min(Math.max(-rect.top / s.scrollable, 0), 1);
    s.track.style.transform = `translate3d(${-progress * s.maxShift}px, 0, 0)`;
    s.track.style.setProperty("--scroll-tilt", tiltStr);

    if (rect.top < vh * 0.45 && rect.bottom > vh * 0.55) {
      inArtworkZone = 1;
    }
  });

  const targetDim = inArtworkZone ? 0.52 : 1.0;
  artworkDimFactor += (targetDim - artworkDimFactor) * 0.06;
}

// =========================================
// PHOTOGRAPHS PAGE：無限ループカルーセル
// =========================================
const selectedViewport = document.getElementById("selected-viewport");
const selectedTrack = document.getElementById("selected-track");
const selectedPrevBtn = document.getElementById("selected-prev");
const selectedNextBtn = document.getElementById("selected-next");

const CLONE_BUFFER = 2;
let selectedSlideEls = [];
let selectedCurrentIndex = CLONE_BUFFER;
let selectedAutoTimer = null;
let isSelectedTransitioning = false;

function buildSelectedCarousel() {
  selectedTrack.innerHTML = "";
  selectedSlideEls = [];
  isSelectedTransitioning = false;
  const total = selectedPhotos.length;
  if (total === 0) {
    selectedTrack.style.transition = "none";
    selectedTrack.style.transform = "none";
    selectedTrack.innerHTML = `<p style="opacity:0.42;font-size:12px;letter-spacing:0.12em;padding:4rem 2rem;">No selected photographs yet.</p>`;
    return;
  }

  const wrapIndex = (i) => ((i % total) + total) % total;
  const extended = [];
  for (let i = total - CLONE_BUFFER; i < total; i++) {
    const realIdx = wrapIndex(i);
    extended.push({ ...selectedPhotos[realIdx], realIdx });
  }
  selectedPhotos.forEach((p, i) => extended.push({ ...p, realIdx: i }));
  for (let i = 0; i < CLONE_BUFFER; i++) {
    const realIdx = wrapIndex(i);
    extended.push({ ...selectedPhotos[realIdx], realIdx });
  }

  selectedSlideEls = extended.map((item, slideIdx) => {
    const div = document.createElement("div");
    div.className = "selected-slide";
    const img = document.createElement("img");
    img.src = item.src;
    img.alt = item.title || "Selected photograph";
    img.decoding = "async";
    img.addEventListener("load", () => positionSelectedCarousel(false));
    div.appendChild(img);

    div.addEventListener("click", () => {
      if (slideIdx === selectedCurrentIndex) {
        openLightbox(selectedPhotos.map((p) => ({ type: "photo", src: p.src, title: p.title })), item.realIdx, true);
      } else {
        moveSelectedTo(slideIdx, true);
        startSelectedAutoplay();
      }
    });

    selectedTrack.appendChild(div);
    return div;
  });

  selectedCurrentIndex = CLONE_BUFFER;
}

function positionSelectedCarousel(animate = true) {
  const activeEl = selectedSlideEls[selectedCurrentIndex];
  if (!activeEl || !selectedViewport) return;
  const viewportWidth = selectedViewport.clientWidth;
  if (viewportWidth <= 0) return;

  const targetCenter = activeEl.offsetLeft + activeEl.offsetWidth * 0.5;
  const shiftX = viewportWidth * 0.5 - targetCenter;

  selectedTrack.style.transition = animate
    ? "transform 0.85s cubic-bezier(0.22, 1, 0.36, 1)"
    : "none";
  selectedTrack.style.transform = `translate3d(${shiftX}px, 0, 0)`;

  selectedSlideEls.forEach((el, idx) => {
    el.classList.toggle("is-active", idx === selectedCurrentIndex);
  });
}

function moveSelectedTo(nextIndex, animate = true) {
  if (selectedPhotos.length === 0) return;
  if (isSelectedTransitioning && animate) return;
  isSelectedTransitioning = animate;
  selectedCurrentIndex = nextIndex;
  positionSelectedCarousel(animate);
}

selectedTrack.addEventListener("transitionend", (e) => {
  if (e.target !== selectedTrack) return;
  isSelectedTransitioning = false;
  const total = selectedPhotos.length;
  if (total === 0) return;
  if (selectedCurrentIndex >= total + CLONE_BUFFER) {
    selectedCurrentIndex -= total;
    positionSelectedCarousel(false);
  } else if (selectedCurrentIndex < CLONE_BUFFER) {
    selectedCurrentIndex += total;
    positionSelectedCarousel(false);
  }
});

function startSelectedAutoplay() {
  stopSelectedAutoplay();
  if (selectedPhotos.length <= 1) return;
  selectedAutoTimer = setInterval(() => {
    if (!viewPhotographs.hidden && !lightbox.classList.contains("is-open")) {
      moveSelectedTo(selectedCurrentIndex + 1, true);
    }
  }, 4200);
}

function stopSelectedAutoplay() {
  if (selectedAutoTimer) {
    clearInterval(selectedAutoTimer);
    selectedAutoTimer = null;
  }
}

selectedPrevBtn.addEventListener("click", () => {
  if (selectedPhotos.length === 0) return;
  moveSelectedTo(selectedCurrentIndex - 1, true);
  startSelectedAutoplay();
});
selectedNextBtn.addEventListener("click", () => {
  if (selectedPhotos.length === 0) return;
  moveSelectedTo(selectedCurrentIndex + 1, true);
  startSelectedAutoplay();
});

// =========================================
// Series / Street / Media Art 描画
// =========================================
const seriesTrack = document.getElementById("series-track");
const streetStreamEl = document.getElementById("street-stream");
const seriesTitleEl = document.getElementById("series-title");
const seriesMetaEl = document.getElementById("series-meta");
const seriesStreamEl = document.getElementById("series-stream");
const mediaFeaturedWrap = document.getElementById("media-featured-wrap");
const mediaGridEl = document.getElementById("media-grid");

document.getElementById("media-scroll-cue")?.addEventListener("click", () => {
  document.getElementById("media-archive-section")?.scrollIntoView({ behavior: "smooth" });
});

function renderPhotographsExtras() {
  seriesTrack.innerHTML = "";
  if (photoSeries.length === 0) {
    seriesTrack.innerHTML = `<p style="opacity:0.42;font-size:12px;letter-spacing:0.12em;padding:2rem 0;">No series yet.</p>`;
  } else {
    photoSeries.forEach((s) => {
      const a = document.createElement("a");
      a.href = `#series/${encodeURIComponent(s.slug)}`;
      a.className = "series-card";
      a.innerHTML = `
        <div class="series-card-thumb"><img src="${escapeHtml(s.cover)}" alt="${escapeHtml(s.title)}" decoding="async"></div>
        <div class="series-card-caption">
          <span class="series-card-title">${escapeHtml(s.title)}</span>
          <span class="series-card-year">${escapeHtml(s.year)}</span>
        </div>
        <p class="series-card-sub">${escapeHtml(s.caption)}</p>
      `;
      seriesTrack.appendChild(a);
    });
  }

  streetStreamEl.innerHTML = "";
  if (streetPhotos.length === 0) {
    streetStreamEl.innerHTML = `<p style="opacity:0.42;font-size:12px;letter-spacing:0.12em;padding:2rem 0;">No street photographs yet.</p>`;
  } else {
    streetPhotos.forEach((photo, idx) => {
      const div = document.createElement("div");
      div.className = "series-photo";
      const img = document.createElement("img");
      img.src = photo.src;
      img.alt = photo.title || `Street photograph ${idx + 1}`;
      img.loading = "lazy";
      img.decoding = "async";
      div.appendChild(img);
      div.addEventListener("click", () => {
        openLightbox(streetPhotos.map((p) => ({ type: "photo", src: p.src, title: p.title })), idx, true);
      });
      streetStreamEl.appendChild(div);
    });
  }
}

document.querySelectorAll("[data-slider-prev]").forEach((btn) => {
  btn.addEventListener("click", () => {
    const target = document.getElementById(btn.dataset.sliderPrev);
    if (target) target.scrollBy({ left: -window.innerWidth * 0.45, behavior: "smooth" });
  });
});

document.querySelectorAll("[data-slider-next]").forEach((btn) => {
  btn.addEventListener("click", () => {
    const target = document.getElementById(btn.dataset.sliderNext);
    if (target) target.scrollBy({ left: window.innerWidth * 0.45, behavior: "smooth" });
  });
});

function renderSeriesDetailPage(slug) {
  seriesStreamEl.innerHTML = "";
  const series = photoSeries.find((s) => s.slug === slug) || photoSeries[0];
  if (!series) {
    seriesTitleEl.textContent = "Series";
    seriesMetaEl.textContent = "0 PHOTOGRAPHS";
    seriesStreamEl.innerHTML = `<p style="opacity:0.42;font-size:12px;letter-spacing:0.12em;padding:2rem 0;">No series registered yet.</p>`;
    return;
  }

  seriesTitleEl.textContent = series.title;
  seriesMetaEl.textContent = `${series.year} — ${series.photos.length} PHOTOGRAPHS`;

  if (series.photos.length === 0) {
    seriesStreamEl.innerHTML = `<p style="opacity:0.42;font-size:12px;letter-spacing:0.12em;padding:2rem 0;">No photographs in this series yet.</p>`;
    return;
  }

  series.photos.forEach((photo, idx) => {
    const div = document.createElement("div");
    div.className = "series-photo";
    const img = document.createElement("img");
    img.src = photo.src;
    img.alt = photo.title || `${series.title} ${idx + 1}`;
    img.loading = "lazy";
    img.decoding = "async";
    div.appendChild(img);
    div.addEventListener("click", () => {
      openLightbox(series.photos.map((p) => ({ type: "photo", src: p.src, title: p.title })), idx, true);
    });
    seriesStreamEl.appendChild(div);
  });
}

function renderMediaArtPage() {
  mediaFeaturedWrap.innerHTML = "";
  mediaFeaturedWrap.onclick = null;
  mediaGridEl.innerHTML = "";

  if (mediaArtWorks.length === 0) {
    mediaFeaturedWrap.innerHTML = `<p style="opacity:0.42;font-size:12px;letter-spacing:0.12em;padding:4rem 2rem;text-align:center;">No new media works yet.</p>`;
    return;
  }

  const featuredIdx = Math.max(0, mediaArtWorks.findIndex((w) => w.isFeatured));
  const featured = mediaArtWorks[featuredIdx];

  if (featured) {
    if (featured.src) {
      const video = document.createElement("video");
      video.src = featured.poster ? featured.src : `${featured.src}#t=0.001`;
      if (featured.poster) video.poster = featured.poster;
      video.muted = true;
      video.loop = true;
      video.autoplay = true;
      video.playsInline = true;
      video.preload = "metadata";
      mediaFeaturedWrap.appendChild(video);
    } else {
      const img = document.createElement("img");
      img.src = featured.poster;
      img.alt = featured.title;
      img.decoding = "async";
      mediaFeaturedWrap.appendChild(img);
    }
    const cap = document.createElement("div");
    cap.className = "media-featured-caption";
    cap.innerHTML = `<span>${escapeHtml(featured.title)}</span><span>${escapeHtml(featured.date)}</span>`;
    mediaFeaturedWrap.appendChild(cap);

    mediaFeaturedWrap.onclick = () => {
      openLightbox(
        mediaArtWorks.map((w) => ({
          type: "video", src: w.src, poster: w.poster,
          title: w.title, date: w.date, description: w.description
        })),
        featuredIdx,
        false
      );
    };
  }

  mediaArtWorks.forEach((work, idx) => {
    const card = document.createElement("article");
    card.className = "media-card";
    card.tabIndex = 0;

    const thumb = document.createElement("div");
    thumb.className = "media-thumb";
    if (work.src) {
      const video = document.createElement("video");
      video.src = work.poster ? work.src : `${work.src}#t=0.001`;
      if (work.poster) video.poster = work.poster;
      video.muted = true;
      video.loop = true;
      video.playsInline = true;
      video.preload = "metadata";
      thumb.appendChild(video);
      card.addEventListener("mouseenter", () => video.play().catch(() => { }));
      card.addEventListener("mouseleave", () => { video.pause(); video.currentTime = 0; });
    } else {
      const img = document.createElement("img");
      img.src = work.poster;
      img.alt = work.title;
      img.decoding = "async";
      thumb.appendChild(img);
    }

    const badge = document.createElement("span");
    badge.className = "media-badge";
    badge.textContent = "VIDEO";
    thumb.appendChild(badge);

    const meta = document.createElement("div");
    meta.className = "media-meta";
    meta.innerHTML = `<h3>${escapeHtml(work.title)}</h3><span>${escapeHtml(work.date)}</span>`;

    card.append(thumb, meta);
    card.addEventListener("click", () => {
      openLightbox(
        mediaArtWorks.map((w) => ({
          type: "video", src: w.src, poster: w.poster,
          title: w.title, date: w.date, description: w.description
        })),
        idx,
        false
      );
    });
    mediaGridEl.appendChild(card);
  });
}

// =========================================
// ライトボックス
// =========================================
const lightbox = document.getElementById("lightbox");
const lightboxMedia = document.getElementById("lightbox-media");
const lightboxInfo = document.getElementById("lightbox-info");
const lightboxDate = document.getElementById("lightbox-date");
const lightboxTitle = document.getElementById("lightbox-title");
const lightboxDesc = document.getElementById("lightbox-desc");

let lightboxList = [];
let lightboxIndex = 0;
let lightboxMinimal = false;

function openLightbox(list, index, minimal = false) {
  if (!list || list.length === 0) return;
  lightboxList = list;
  lightboxIndex = index;
  lightboxMinimal = minimal;
  updateLightbox();
  lightbox.classList.add("is-open");
  lightbox.setAttribute("aria-hidden", "false");
  document.body.style.overflow = "hidden";
}

function closeLightbox() {
  const v = lightboxMedia.querySelector("video");
  if (v) v.pause();
  lightbox.classList.remove("is-open");
  lightbox.setAttribute("aria-hidden", "true");
  document.body.style.overflow = "";
}

function updateLightbox() {
  const item = lightboxList[lightboxIndex];
  if (!item) return;
  lightboxMedia.innerHTML = "";

  if (item.type === "video" && item.src) {
    const video = document.createElement("video");
    video.src = item.src;
    if (item.poster) video.poster = item.poster;
    video.controls = true;
    video.autoplay = true;
    video.playsInline = true;
    lightboxMedia.appendChild(video);
  } else {
    const img = document.createElement("img");
    img.src = item.type === "video" ? item.poster : item.src;
    img.alt = item.title || "Photograph";
    lightboxMedia.appendChild(img);
  }

  lightboxInfo.hidden = lightboxMinimal;
  if (!lightboxMinimal) {
    lightboxDate.textContent = item.date || "";
    lightboxTitle.textContent = item.title || "";
    lightboxDesc.textContent = item.description || "";
  }
}

document.getElementById("lightbox-close").addEventListener("click", closeLightbox);
document.getElementById("lightbox-prev").addEventListener("click", () => {
  if (lightboxList.length === 0) return;
  lightboxIndex = (lightboxIndex - 1 + lightboxList.length) % lightboxList.length;
  updateLightbox();
});
document.getElementById("lightbox-next").addEventListener("click", () => {
  if (lightboxList.length === 0) return;
  lightboxIndex = (lightboxIndex + 1) % lightboxList.length;
  updateLightbox();
});
lightbox.addEventListener("click", (e) => { if (e.target === lightbox) closeLightbox(); });
document.addEventListener("keydown", (e) => {
  if (!lightbox.classList.contains("is-open")) return;
  if (e.key === "Escape") closeLightbox();
  if (lightboxList.length === 0) return;
  if (e.key === "ArrowLeft") { lightboxIndex = (lightboxIndex - 1 + lightboxList.length) % lightboxList.length; updateLightbox(); }
  if (e.key === "ArrowRight") { lightboxIndex = (lightboxIndex + 1) % lightboxList.length; updateLightbox(); }
});

// =========================================
// Three.js 3Dシーン
// =========================================
const webglCanvas = document.getElementById("webgl-canvas");
const renderer = new THREE.WebGLRenderer({
  canvas: webglCanvas,
  antialias: true,
  alpha: false,
  powerPreference: "high-performance"
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setClearColor(NIGHT_BG_HEX, 1);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;
renderer.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0x040407, 0.017);

const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 260);
camera.position.set(0, 11.4, 17.0);

const hemiLight = new THREE.HemisphereLight(0x7898d4, 0x070910, 0.65);
scene.add(hemiLight);

const moonKeyLight = new THREE.DirectionalLight(0xdce8ff, 2.1);
moonKeyLight.position.set(12, 18, 14);
scene.add(moonKeyLight);

const backRimLight = new THREE.DirectionalLight(0x88c4cc, 2.2);
backRimLight.position.set(-14, 6, -16);
scene.add(backRimLight);

const rootFillLight = new THREE.PointLight(0x4a7096, 1.4, 42, 1.5);
rootFillLight.position.set(4, -18, 8);
scene.add(rootFillLight);

const LIGHT_COLORS = {
  hemiSkyNight: new THREE.Color(0x7898d4),
  hemiSkyDay: new THREE.Color(0xffffff),
  hemiGndNight: new THREE.Color(0x070910),
  hemiGndDay: new THREE.Color(0xc8ceda),
  keyNight: new THREE.Color(0xdce8ff),
  keyDay: new THREE.Color(0xfffaf0),
  rimNight: new THREE.Color(0x88c4cc),
  rimDay: new THREE.Color(0xd8e2f0),
  rootNight: new THREE.Color(0x4a7096),
  rootDay: new THREE.Color(0xb8c2d4)
};

// =========================================
// 360° 全天球の星空＋天の川（高密度・負荷最適化）
// =========================================
function createEtherealStarfield() {
  const starGroup = new THREE.Group();
  starGroup.position.set(0, 4.0, 0);

  const palette = [
    new THREE.Color(0x88b8ff), new THREE.Color(0xbcd8ff),
    new THREE.Color(0xffffff), new THREE.Color(0xfff3dc),
    new THREE.Color(0xffc994), new THREE.Color(0x8ef2ff),
    new THREE.Color(0xcfb8ff)
  ];

  const tiltEuler = new THREE.Euler(0.36, 0, 0.24);
  const tmpVec = new THREE.Vector3();

  const isMobileLike = window.innerWidth < 768 || navigator.maxTouchPoints > 1;
  const count = isMobileLike ? 75000 : 160000;
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const sizes = new Float32Array(count);
  const phases = new Float32Array(count);
  const brightness = new Float32Array(count);

  const clusterDirs = [];
  for (let c = 0; c < 20; c++) {
    const az = (c / 20) * Math.PI * 2 + (Math.random() - 0.5) * 0.25;
    const lat = (Math.random() - 0.5) * 0.32;
    const v = new THREE.Vector3(
      Math.cos(lat) * Math.cos(az),
      Math.sin(lat),
      Math.cos(lat) * Math.sin(az)
    ).applyEuler(tiltEuler);
    clusterDirs.push(v);
  }

  for (let i = 0; i < count; i++) {
    const mode = Math.random();
    if (mode < 0.58) {
      const az = Math.random() * Math.PI * 2;
      const lat = (Math.random() + Math.random() + Math.random() + Math.random() - 2.0) * 0.23;
      const rad = 64 + Math.random() * 28;
      tmpVec.set(
        Math.cos(lat) * Math.cos(az),
        Math.sin(lat),
        Math.cos(lat) * Math.sin(az)
      ).applyEuler(tiltEuler).multiplyScalar(rad);
    } else if (mode < 0.74) {
      const baseDir = clusterDirs[i % clusterDirs.length];
      const rad = 66 + Math.random() * 24;
      const jitter = Math.pow(Math.random(), 1.6) * 14.0;
      const th = Math.random() * Math.PI * 2;
      const ph = Math.acos(2 * Math.random() - 1);
      tmpVec.copy(baseDir).multiplyScalar(rad);
      tmpVec.x += jitter * Math.sin(ph) * Math.cos(th);
      tmpVec.y += jitter * Math.cos(ph) * 0.7;
      tmpVec.z += jitter * Math.sin(ph) * Math.sin(th);
    } else {
      const az = Math.random() * Math.PI * 2;
      const cosP = 2 * Math.random() - 1;
      const sinP = Math.sqrt(Math.max(0, 1 - cosP * cosP));
      const rad = 56 + Math.random() * 44;
      tmpVec.set(sinP * Math.cos(az) * rad, cosP * rad, sinP * Math.sin(az) * rad);
    }

    positions[i * 3] = tmpVec.x;
    positions[i * 3 + 1] = tmpVec.y;
    positions[i * 3 + 2] = tmpVec.z;

    // 増やした星のほとんどを微細な星屑に振り分け、白飛びとオーバードローを防止
    const r = Math.random();
    const isHeroStar = r > 0.9985;
    const isMidStar = r > 0.985 && !isHeroStar;
    sizes[i] = isHeroStar
      ? 13.5 + Math.random() * 15.0
      : (isMidStar ? 4.8 + Math.random() * 5.2 : 0.85 + Math.pow(r, 3.2) * 2.6);

    const baseCol = palette[Math.floor(Math.random() * palette.length)].clone();
    if (!isHeroStar && !isMidStar) baseCol.lerp(new THREE.Color(0xffffff), Math.random() * 0.42);
    colors[i * 3] = baseCol.r; colors[i * 3 + 1] = baseCol.g; colors[i * 3 + 2] = baseCol.b;

    phases[i] = Math.random() * Math.PI * 2;
    brightness[i] = isHeroStar
      ? 0.95
      : (isMidStar ? 0.62 + Math.random() * 0.30 : 0.16 + Math.random() * 0.46);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geo.setAttribute("aColor", new THREE.BufferAttribute(colors, 3));
  geo.setAttribute("aSize", new THREE.BufferAttribute(sizes, 1));
  geo.setAttribute("aPhase", new THREE.BufferAttribute(phases, 1));
  geo.setAttribute("aBrightness", new THREE.BufferAttribute(brightness, 1));

  const starShaderMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uPixelRatio: { value: Math.min(window.devicePixelRatio, 2) },
      uOpacity: { value: 1.0 }
    },
    vertexShader: `
      attribute vec3 aColor;
      attribute float aSize;
      attribute float aPhase;
      attribute float aBrightness;
      uniform float uTime;
      uniform float uPixelRatio;
      varying vec3 vColor;
      varying float vAlpha;
      varying float vIsHero;
      void main() {
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        float twinkle = 0.68 + 0.32 * sin(uTime * (1.1 + fract(aPhase) * 2.6) + aPhase);
        vColor = aColor;
        vAlpha = aBrightness * twinkle;
        vIsHero = step(13.5, aSize);
        gl_PointSize = aSize * uPixelRatio * (52.0 / max(-mvPosition.z, 1.0));
        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: `
      uniform float uOpacity;
      varying vec3 vColor;
      varying float vAlpha;
      varying float vIsHero;
      void main() {
        if (uOpacity <= 0.005) discard;
        vec2 uv = gl_PointCoord - 0.5;
        float d = length(uv);
        if (d > 0.5) discard;
        float core = exp(-d * d * 42.0);
        float halo = exp(-d * d * 8.0) * 0.55;
        float spike = 0.0;
        if (vIsHero > 0.5) {
          float sx = exp(-abs(uv.y) * 36.0) * exp(-abs(uv.x) * 6.0);
          float sy = exp(-abs(uv.x) * 36.0) * exp(-abs(uv.y) * 6.0);
          spike = (sx + sy) * 0.5;
        }
        float intensity = (core + halo + spike) * vAlpha * uOpacity;
        vec3 finalCol = mix(vColor, vec3(1.0), core * 0.65);
        gl_FragColor = vec4(finalCol, clamp(intensity, 0.0, 1.0));
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending
  });

  starGroup.add(new THREE.Points(geo, starShaderMat));

  const nebulaCount = 260;
  const nebPos = new Float32Array(nebulaCount * 3);
  const nebCol = new Float32Array(nebulaCount * 3);
  const nebSize = new Float32Array(nebulaCount);
  const nebColors = [
    new THREE.Color(0x162f66), new THREE.Color(0x221b4a),
    new THREE.Color(0x113847), new THREE.Color(0x20315a)
  ];

  for (let i = 0; i < nebulaCount; i++) {
    const az = Math.random() * Math.PI * 2;
    const lat = (Math.random() - 0.5) * 0.42;
    const rad = 68 + Math.random() * 24;
    tmpVec.set(
      Math.cos(lat) * Math.cos(az),
      Math.sin(lat),
      Math.cos(lat) * Math.sin(az)
    ).applyEuler(tiltEuler).multiplyScalar(rad);

    nebPos[i * 3] = tmpVec.x; nebPos[i * 3 + 1] = tmpVec.y; nebPos[i * 3 + 2] = tmpVec.z;
    const c = nebColors[i % nebColors.length];
    nebCol[i * 3] = c.r; nebCol[i * 3 + 1] = c.g; nebCol[i * 3 + 2] = c.b;
    nebSize[i] = 110 + Math.random() * 150;
  }

  const nebGeo = new THREE.BufferGeometry();
  nebGeo.setAttribute("position", new THREE.BufferAttribute(nebPos, 3));
  nebGeo.setAttribute("aColor", new THREE.BufferAttribute(nebCol, 3));
  nebGeo.setAttribute("aSize", new THREE.BufferAttribute(nebSize, 1));

  const nebMat = new THREE.ShaderMaterial({
    uniforms: {
      uPixelRatio: { value: Math.min(window.devicePixelRatio, 2) },
      uOpacity: { value: 1.0 }
    },
    vertexShader: `
      attribute vec3 aColor;
      attribute float aSize;
      uniform float uPixelRatio;
      varying vec3 vColor;
      void main() {
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        vColor = aColor;
        gl_PointSize = aSize * uPixelRatio * (56.0 / max(-mvPosition.z, 1.0));
        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: `
      uniform float uOpacity;
      varying vec3 vColor;
      void main() {
        if (uOpacity <= 0.005) discard;
        float d = length(gl_PointCoord - 0.5);
        if (d > 0.5) discard;
        float glow = pow(max(1.0 - d * 2.0, 0.0001), 2.3) * 0.105 * uOpacity;
        gl_FragColor = vec4(vColor, glow);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending
  });

  starGroup.add(new THREE.Points(nebGeo, nebMat));
  starGroup.userData = { starShaderMat, nebMat };
  return starGroup;
}

const stars = createEtherealStarfield();
scene.add(stars);

const dayHaloMat = new THREE.ShaderMaterial({
  uniforms: { uOpacity: { value: 0.0 }, uTime: { value: 0.0 } },
  vertexShader: `
    varying vec2 vUv;
    void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
  `,
  fragmentShader: `
    uniform float uOpacity;
    uniform float uTime;
    varying vec2 vUv;
    void main() {
      if (uOpacity <= 0.005) discard;
      vec2 p = vUv - 0.5;
      float d = length(p);
      float angle = atan(p.y, p.x);
      float rays = 0.85 + 0.15 * sin(angle * 7.0 + uTime * 0.35) * cos(angle * 3.0 - uTime * 0.2);
      float glow = exp(-d * d * 6.5) * rays;
      vec3 col = mix(vec3(0.95, 0.96, 0.99), vec3(1.0, 0.99, 0.96), smoothstep(0.4, 0.0, d));
      gl_FragColor = vec4(col, glow * 0.65 * uOpacity);
    }
  `,
  transparent: true,
  depthWrite: false
});
const dayHaloMesh = new THREE.Mesh(new THREE.PlaneGeometry(52, 52), dayHaloMat);
dayHaloMesh.position.set(2.5, 13.5, -24);
scene.add(dayHaloMesh);

// =========================================
// 月 ＆ 木のハイブリッド操作ガイド
// =========================================
const MOON_Z = 2.0;
const PULL_SWITCH_THRESHOLD = 2.15;
const moonAnchor = new THREE.Vector3(3.0, 18.0, MOON_Z);
const moonRestPos = new THREE.Vector3(3.0, 12.6, MOON_Z);
const moonPos = moonRestPos.clone();
const moonVel = new THREE.Vector3(0, 0, 0);
const moonDragBounds = { minX: -5, maxX: 5, minY: 7.2, maxY: 15.5 };

const moonGroup = new THREE.Group();
moonGroup.position.copy(moonPos);
scene.add(moonGroup);

const moonHitSphere = new THREE.Mesh(
  new THREE.SphereGeometry(1.55, 16, 16),
  new THREE.MeshBasicMaterial({ visible: false })
);
moonGroup.add(moonHitSphere);

const moonMaterials = [];
let isMoonPullArmed = false;

const stringPointCount = 20;
const stringGeo = new THREE.BufferGeometry();
stringGeo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(stringPointCount * 3), 3));
const stringMat = new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.45 });
const moonString = new THREE.Line(stringGeo, stringMat);
scene.add(moonString);

const moonCalloutEl = document.getElementById("moon-callout");
const moonProjVec = new THREE.Vector3();
let hasInteractedMoon = false;
let moonHintReady = false;

// 糸の上を滑り落ちる極小の光の粒（案B）
const stringBeadGeo = new THREE.BufferGeometry();
stringBeadGeo.setAttribute("position", new THREE.BufferAttribute(new Float32Array([0, -999, 0]), 3));
const stringBeadMat = new THREE.ShaderMaterial({
  uniforms: {
    uOpacity: { value: 0.0 },
    uDayFactor: { value: 0.0 },
    uPixelRatio: { value: Math.min(window.devicePixelRatio, 2) }
  },
  vertexShader: `
    uniform float uPixelRatio;
    void main() {
      vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
      gl_PointSize = 11.0 * uPixelRatio * (18.0 / max(-mvPosition.z, 1.0));
      gl_Position = projectionMatrix * mvPosition;
    }
  `,
  fragmentShader: `
    uniform float uOpacity;
    uniform float uDayFactor;
    void main() {
      if (uOpacity <= 0.005) discard;
      float d = length(gl_PointCoord - 0.5);
      if (d > 0.5) discard;
      float core = exp(-d * d * 34.0);
      float halo = exp(-d * d * 8.5) * 0.45;
      vec3 nightCol = mix(vec3(0.62, 0.90, 0.94), vec3(1.0), core * 0.75);
      vec3 dayCol = vec3(0.14, 0.22, 0.30);
      vec3 col = mix(nightCol, dayCol, uDayFactor);
      gl_FragColor = vec4(col, clamp((core + halo) * uOpacity, 0.0, 1.0));
    }
  `,
  transparent: true,
  depthWrite: false
});
const moonStringBead = new THREE.Points(stringBeadGeo, stringBeadMat);
scene.add(moonStringBead);

function dismissMoonHint() {
  if (hasInteractedMoon) return;
  hasInteractedMoon = true;
  if (moonCalloutEl) {
    moonCalloutEl.classList.remove("is-visible");
    moonCalloutEl.classList.add("is-dismissed");
  }
  stringBeadMat.uniforms.uOpacity.value = 0.0;
}

function triggerInitialMoonNudge() {
  if (hasInteractedMoon || !isHomeActive) return;
  moonHintReady = true;
  // 一度だけ軽く「コトン」と下へ弾ませる
  moonVel.y -= 0.16;
  moonVel.x += 0.025;
}

function updateMoonString(t = 0) {
  const topOfMoon = moonPos.clone().add(new THREE.Vector3(0, 1.12, 0));
  const mid = moonAnchor.clone().lerp(topOfMoon, 0.5);
  const tension = isMoonPullArmed ? 0.15 : 1.0;
  mid.x += -moonVel.x * 1.4 * tension;
  mid.y -= Math.min(0.32, Math.abs(moonPos.x - moonAnchor.x) * 0.06) * tension;
  const curve = new THREE.QuadraticBezierCurve3(moonAnchor, mid, topOfMoon);
  const pts = curve.getPoints(stringPointCount - 1);
  const posAttr = stringGeo.attributes.position;
  for (let i = 0; i < pts.length; i++) posAttr.setXYZ(i, pts[i].x, pts[i].y, pts[i].z);
  posAttr.needsUpdate = true;

  // 糸の上を数秒おきに滑り落ちる光の粒
  if (!hasInteractedMoon && moonHintReady && smoothScroll < 0.14) {
    const cycle = t % 4.4;
    if (cycle < 1.35) {
      const p = cycle / 1.35;
      const eased = p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
      const beadPt = curve.getPoint(eased);
      const bAttr = stringBeadGeo.attributes.position;
      bAttr.setXYZ(0, beadPt.x, beadPt.y, beadPt.z);
      bAttr.needsUpdate = true;
      const fade = Math.sin(p * Math.PI);
      stringBeadMat.uniforms.uOpacity.value = fade * (1.0 - smoothScroll / 0.14) * 0.92;
      stringBeadMat.uniforms.uDayFactor.value = dayFactor;
    } else {
      stringBeadMat.uniforms.uOpacity.value = 0.0;
    }
  } else {
    stringBeadMat.uniforms.uOpacity.value = 0.0;
  }

  // ファインダー風コールアウトの3D追従（案C）
  if (moonCalloutEl && !hasInteractedMoon) {
    if (!moonHintReady || !isHomeActive || smoothScroll > 0.11 || isDraggingMoon) {
      moonCalloutEl.classList.remove("is-visible");
    } else {
      moonProjVec.copy(moonPos).project(camera);
      const centerX = (moonProjVec.x * 0.5 + 0.5) * window.innerWidth;
      const flipLeft = centerX > window.innerWidth - 155;
      moonCalloutEl.classList.toggle("is-flip-left", flipLeft);

      moonProjVec.set(
        moonPos.x + (flipLeft ? -0.92 : 0.92),
        moonPos.y - 0.62,
        moonPos.z
      ).project(camera);

      const sx = (moonProjVec.x * 0.5 + 0.5) * window.innerWidth;
      const sy = (-moonProjVec.y * 0.5 + 0.5) * window.innerHeight;

      if (sy > 24 && sy < window.innerHeight - 40) {
        const tx = flipLeft ? sx - moonCalloutEl.offsetWidth : sx;
        moonCalloutEl.style.transform = `translate3d(${tx.toFixed(1)}px, ${sy.toFixed(1)}px, 0)`;
        moonCalloutEl.classList.add("is-visible");
      } else {
        moonCalloutEl.classList.remove("is-visible");
      }
    }
  }
}

const treeCalloutEl = document.getElementById("tree-callout");
const treeProjVec = new THREE.Vector3();
let hasInteractedTree = false;
let treeHintReady = false;

function dismissTreeHint() {
  if (hasInteractedTree) return;
  hasInteractedTree = true;
  if (treeCalloutEl) {
    treeCalloutEl.classList.remove("is-visible");
    treeCalloutEl.classList.add("is-dismissed");
  }
}

function triggerInitialTreeHint() {
  if (hasInteractedTree || !isHomeActive) return;
  treeHintReady = true;
  // 木の左上輪郭あたりから控えめな予告パルスを一度だけ走らせる（音なし）
  if (treeBioUniforms.uPulseStrength.value < 0.05) {
    const isNarrow = window.innerWidth < window.innerHeight;
    treeBioUniforms.uPulseOrigin.value.set(isNarrow ? -1.6 : -3.2, 10.2, -1.4);
    treeBioUniforms.uPulseRadius.value = 0.0;
    treeBioUniforms.uPulseStrength.value = 0.72;
    treeBioUniforms.uPulseSeed.value = Math.random() * 100.0;
  }
}

function updateTreeCallout() {
  if (!treeCalloutEl || hasInteractedTree) return;
  if (!treeHintReady || !isHomeActive || smoothScroll > 0.14 || isDraggingMoon) {
    treeCalloutEl.classList.remove("is-visible");
    return;
  }

  const isNarrow = window.innerWidth < window.innerHeight;
  // 樹冠の左上エッジを起点にし、テキストが空の領域に浮く高さへ配置
  treeProjVec.set(isNarrow ? -1.85 : -3.45, isNarrow ? 10.7 : 10.55, -1.2).project(camera);

  const sx = (treeProjVec.x * 0.5 + 0.5) * window.innerWidth;
  const sy = (-treeProjVec.y * 0.5 + 0.5) * window.innerHeight;

  if (sy > 48 && sy < window.innerHeight - 40) {
    const flipRight = sx < 130;
    treeCalloutEl.classList.toggle("is-flip-right", flipRight);
    const tx = flipRight ? sx : sx - treeCalloutEl.offsetWidth;
    const ty = sy - treeCalloutEl.offsetHeight + 2;
    treeCalloutEl.style.transform = `translate3d(${tx.toFixed(1)}px, ${ty.toFixed(1)}px, 0)`;
    treeCalloutEl.classList.add("is-visible");
  } else {
    treeCalloutEl.classList.remove("is-visible");
  }
}

// =========================================
// 巨木：深い暗部 × 鋭いエッジ反射 × 極細の有機走査パルス
// =========================================
const treePivot = new THREE.Group();
treePivot.position.set(0, -1.6, -2.6);
scene.add(treePivot);

const treeBioUniforms = {
  uTime: { value: 0 },
  uDayFactor: { value: 0 },
  uPulseOrigin: { value: new THREE.Vector3(0, 0, -2.6) },
  uPulseRadius: { value: 999.0 },
  uPulseStrength: { value: 0.0 },
  uPulseSeed: { value: 0.0 },
  uArtworkDim: { value: 1.0 }
};

let treeClickTargetMesh = null;

function injectTreeBioluminescence(mat) {
  if (mat.userData.bioInjected) return;
  mat.userData.bioInjected = true;

  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uBioTime = treeBioUniforms.uTime;
    shader.uniforms.uDayFactor = treeBioUniforms.uDayFactor;
    shader.uniforms.uPulseOrigin = treeBioUniforms.uPulseOrigin;
    shader.uniforms.uPulseRadius = treeBioUniforms.uPulseRadius;
    shader.uniforms.uPulseStrength = treeBioUniforms.uPulseStrength;
    shader.uniforms.uPulseSeed = treeBioUniforms.uPulseSeed;
    shader.uniforms.uArtworkDim = treeBioUniforms.uArtworkDim;

    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        `#include <common>
         varying vec3 vBioWorldPos;
         varying vec3 vBioWorldNormal;`
      )
      .replace(
        "#include <project_vertex>",
        `vec4 bioWp = modelMatrix * vec4(transformed, 1.0);
         vBioWorldPos = bioWp.xyz;
         vBioWorldNormal = normalize(mat3(modelMatrix) * objectNormal);
         #include <project_vertex>`
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
         uniform float uBioTime;
         uniform float uDayFactor;
         uniform vec3 uPulseOrigin;
         uniform float uPulseRadius;
         uniform float uPulseStrength;
         uniform float uPulseSeed;
         uniform float uArtworkDim;
         varying vec3 vBioWorldPos;
         varying vec3 vBioWorldNormal;`
      )
      .replace(
        "#include <emissivemap_fragment>",
        `#include <emissivemap_fragment>
         vec3 bioN = normalize(vBioWorldNormal + vec3(0.00001));
         vec3 bioV = normalize(cameraPosition - vBioWorldPos + vec3(0.00001));
         float ndv = clamp(1.0 - max(dot(bioN, bioV), 0.0), 0.0001, 1.0);
         float sharpRim = pow(ndv, 3.8);

         float breath = 0.78 + 0.22 * sin(uBioTime * 0.85 - vBioWorldPos.y * 0.12);
         float edgeTone = clamp(sin(vBioWorldPos.y * 0.22 + vBioWorldPos.x * 0.35 + uBioTime * 0.25) * 0.5 + 0.5, 0.0, 1.0);
         vec3 rimCol = mix(vec3(0.62, 0.72, 0.86), vec3(0.28, 0.68, 0.64), edgeTone);

         float nightOnly = 1.0 - uDayFactor;
         vec3 ambientRim = rimCol * (sharpRim * 0.42) * breath * nightOnly * uArtworkDim;

         vec3 pulseGlow = vec3(0.0);
         if (uPulseStrength > 0.004) {
           vec3 dVec = vBioWorldPos - uPulseOrigin;
           float rawDist = length(dVec);

           float w1 = sin(vBioWorldPos.x * 1.45 + uPulseSeed) * cos(vBioWorldPos.y * 1.05 - uPulseSeed * 0.6) * sin(vBioWorldPos.z * 1.35);
           float w2 = sin(vBioWorldPos.y * 2.8 + vBioWorldPos.x * 2.1 - uBioTime * 1.2) * 0.42;
           float warp = (w1 * 1.1 + w2) * (0.35 + 0.14 * rawDist);
           float wDist = rawDist + warp;

           float leadLine = exp(-pow((wDist - uPulseRadius) * 8.5, 2.0));
           float echoLine = exp(-pow((wDist - (uPulseRadius - 1.05)) * 6.0, 2.0)) * 0.38;
           float filament = smoothstep(-0.35, 0.9, sin(vBioWorldPos.x * 6.2 + vBioWorldPos.z * 5.8 + vBioWorldPos.y * 2.4));
           float originPin = exp(-rawDist * rawDist * 4.5) * smoothstep(3.8, 0.0, uPulseRadius) * 1.4;

           vec3 cSilver = vec3(0.90, 0.94, 1.0);
           vec3 cTeal = vec3(0.32, 0.80, 0.74);
           vec3 cAmber = vec3(0.84, 0.68, 0.44);
           vec3 nightLineCol = mix(cTeal, cSilver, leadLine);
           nightLineCol = mix(nightLineCol, cAmber, clamp(echoLine * 1.6, 0.0, 1.0));
           vec3 dayLineCol = mix(vec3(0.14, 0.28, 0.32), vec3(0.12, 0.14, 0.18), leadLine);
           vec3 finalCol = mix(nightLineCol, dayLineCol, uDayFactor * 0.8);

           float mask = (leadLine + echoLine) * (0.35 + 0.65 * filament) + originPin;
           pulseGlow = finalCol * mask * uPulseStrength * (0.95 + sharpRim * 1.6);
         }

         totalEmissiveRadiance += ambientRim + pulseGlow;`
      );
  };
  mat.needsUpdate = true;
}

function fitModelToHeight(model, targetHeight, targetCenterY) {
  const box = new THREE.Box3().setFromObject(model);
  const size = new THREE.Vector3();
  box.getSize(size);
  if (size.y > 0) {
    const scale = targetHeight / size.y;
    model.scale.multiplyScalar(scale);
    const scaledBox = new THREE.Box3().setFromObject(model);
    const scaledCenter = new THREE.Vector3();
    scaledBox.getCenter(scaledCenter);
    model.position.x -= scaledCenter.x;
    model.position.z -= scaledCenter.z;
    model.position.y += (targetCenterY - scaledCenter.y);
  }
}

function enhancePBRMaterial(object, isMoon = false) {
  object.traverse((child) => {
    if (!child.isMesh || !child.material) return;
    const mats = Array.isArray(child.material) ? child.material : [child.material];
    mats.forEach((mat) => {
      if (mat.transparent || mat.alphaMap || mat.alphaTest > 0) {
        mat.side = THREE.DoubleSide;
        mat.alphaTest = Math.max(mat.alphaTest || 0, 0.4);
        mat.transparent = false;
      }
      if (isMoon) {
        mat.emissive = new THREE.Color(0xdce6ff);
        mat.emissiveIntensity = 0.32;
        if (mat.map) mat.emissiveMap = mat.map;
        moonMaterials.push(mat);
      } else {
        injectTreeBioluminescence(mat);
      }
      mat.needsUpdate = true;
    });
  });
}

function createFallbackMoon() {
  const mat = new THREE.MeshStandardMaterial({ color: 0xdce4f5, roughness: 0.7, emissive: 0xdce6ff, emissiveIntensity: 0.35 });
  moonMaterials.push(mat);
  return new THREE.Mesh(new THREE.SphereGeometry(1.15, 32, 32), mat);
}

if (USE_EXTERNAL_MODELS) {
  const loader = new GLTFLoader();
  loader.load(
    MODEL_PATHS.tree,
    (gltf) => {
      fitModelToHeight(gltf.scene, 35.0, -5.0);
      enhancePBRMaterial(gltf.scene, false);
      treePivot.add(gltf.scene);
      treeClickTargetMesh = gltf.scene;
      loadState.treeProgress = 1;
      loadState.treeDone = true;
      updateLoaderProgress();
      tryDismissLoader();
    },
    (xhr) => {
      if (xhr && xhr.lengthComputable && xhr.total > 0) {
        loadState.treeProgress = Math.min(0.95, xhr.loaded / xhr.total);
        updateLoaderProgress();
      }
    },
    (err) => {
      console.error("tree.glb load error:", err);
      loadState.treeProgress = 1;
      loadState.treeDone = true;
      updateLoaderProgress();
      tryDismissLoader();
    }
  );

  loader.load(
    MODEL_PATHS.moon,
    (gltf) => {
      fitModelToHeight(gltf.scene, 2.5, 0);
      enhancePBRMaterial(gltf.scene, true);
      moonGroup.add(gltf.scene);
    },
    undefined,
    (err) => {
      console.error("moon.glb load error:", err);
      moonGroup.add(createFallbackMoon());
    }
  );
} else {
  moonGroup.add(createFallbackMoon());
}

// =========================================
// ハイブリッド1：極小の微細点群（砂粒・螺旋気流）
// =========================================
function createMicroPointCloudStream() {
  const group = new THREE.Group();
  const paletteCols = REFINED_PALETTE_HEX.map((h) => new THREE.Color(h));

  const count = 4200;
  const originData = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const sizes = new Float32Array(count);
  const speeds = new Float32Array(count);
  const phases = new Float32Array(count);

  for (let i = 0; i < count; i++) {
    const baseY = -23.0 + Math.random() * 36.5;
    const heightProfile =
      baseY > 4.0
        ? 4.2 + ((baseY - 4.0) / 9.5) * 6.2
        : (baseY < -14.0 ? 3.5 + ((-14.0 - baseY) / 9.0) * 5.2 : 2.8 + Math.random() * 2.2);

    const radialSpread = heightProfile + (Math.random() - 0.35) * 3.8;

    originData[i * 3] = Math.random() * Math.PI * 2;
    originData[i * 3 + 1] = Math.max(1.5, radialSpread);
    originData[i * 3 + 2] = baseY;

    const c = paletteCols[Math.floor(Math.random() * paletteCols.length)].clone();
    c.offsetHSL(0, 0, (Math.random() - 0.5) * 0.08);
    colors[i * 3] = c.r; colors[i * 3 + 1] = c.g; colors[i * 3 + 2] = c.b;

    const r = Math.random();
    sizes[i] = r > 0.975 ? (3.6 + Math.random() * 1.4) : (1.1 + Math.pow(r, 2.4) * 1.9);
    speeds[i] = 0.28 + Math.random() * 0.72;
    phases[i] = Math.random() * Math.PI * 2;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(originData, 3));
  geo.setAttribute("aColor", new THREE.BufferAttribute(colors, 3));
  geo.setAttribute("aSize", new THREE.BufferAttribute(sizes, 1));
  geo.setAttribute("aSpeed", new THREE.BufferAttribute(speeds, 1));
  geo.setAttribute("aPhase", new THREE.BufferAttribute(phases, 1));

  const streamMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uScrollDrift: { value: 0 },
      uPixelRatio: { value: Math.min(window.devicePixelRatio, 2) },
      uDayFactor: { value: 0 },
      uDimFactor: { value: 1.0 }
    },
    vertexShader: `
      attribute vec3 aColor;
      attribute float aSize;
      attribute float aSpeed;
      attribute float aPhase;
      uniform float uTime;
      uniform float uScrollDrift;
      uniform float uPixelRatio;
      varying vec3 vColor;
      varying float vAlpha;

      void main() {
        float yRange = 36.5;
        float y = mod(position.z + 23.0 + uTime * aSpeed * 0.62 + uScrollDrift * (0.5 + aSpeed * 0.35), yRange) - 23.0;
        float swirl = position.x + y * 0.11 + uTime * 0.08 * aSpeed;
        float curlR = position.y + sin(y * 0.38 + uTime * 0.55 + aPhase) * 0.45;

        vec3 localPos = vec3(cos(swirl) * curlR, y, sin(swirl) * curlR);
        vec4 mvPosition = modelViewMatrix * vec4(localPos, 1.0);

        float twinkle = 0.55 + 0.45 * sin(uTime * (1.2 + aSpeed * 1.4) + aPhase);
        float edgeFade = smoothstep(-23.0, -20.0, y) * smoothstep(13.5, 10.5, y);

        vColor = aColor;
        vAlpha = twinkle * edgeFade;
        gl_PointSize = aSize * uPixelRatio * (16.0 / max(-mvPosition.z, 1.0));
        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: `
      uniform float uDayFactor;
      uniform float uDimFactor;
      varying vec3 vColor;
      varying float vAlpha;

      void main() {
        vec2 uv = gl_PointCoord - 0.5;
        float d = length(uv);
        if (d > 0.5) discard;

        float dotShape = smoothstep(0.5, 0.08, d);
        vec3 nightCol = mix(vColor, vec3(1.0), smoothstep(0.28, 0.0, d) * 0.55);
        vec3 dayCol = mix(vColor * 0.35, vec3(0.14, 0.16, 0.22), 0.6);
        vec3 finalCol = mix(nightCol, dayCol, uDayFactor);

        float alpha = dotShape * vAlpha * uDimFactor * mix(0.72, 0.4, uDayFactor);
        gl_FragColor = vec4(finalCol, clamp(alpha, 0.0, 1.0));
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.NormalBlending
  });
  group.add(new THREE.Points(geo, streamMat));

  const burstMax = 260;
  const burstPos = new Float32Array(burstMax * 3);
  const burstCol = new Float32Array(burstMax * 3);
  const burstVel = new Float32Array(burstMax * 3);
  const burstLife = new Float32Array(burstMax);
  for (let i = 0; i < burstMax; i++) {
    burstPos[i * 3 + 1] = -999;
    const c = paletteCols[i % paletteCols.length];
    burstCol[i * 3] = c.r; burstCol[i * 3 + 1] = c.g; burstCol[i * 3 + 2] = c.b;
  }
  const burstGeo = new THREE.BufferGeometry();
  burstGeo.setAttribute("position", new THREE.BufferAttribute(burstPos, 3));
  burstGeo.setAttribute("color", new THREE.BufferAttribute(burstCol, 3));
  const burstMat = new THREE.PointsMaterial({
    size: 0.075, vertexColors: true, transparent: true, opacity: 0.85,
    blending: THREE.AdditiveBlending, depthWrite: false
  });
  scene.add(new THREE.Points(burstGeo, burstMat));

  let burstCursor = 0;
  let activeBurstCount = 0;
  let scrollDriftAccum = 0;

  function spawnBurst(origin, count = 65) {
    activeBurstCount = Math.min(burstMax, activeBurstCount + count);
    for (let i = 0; i < count; i++) {
      const idx = burstCursor % burstMax;
      burstCursor++;
      const th = Math.random() * Math.PI * 2;
      const ph = Math.acos(2 * Math.random() - 1);
      const spd = 0.03 + Math.random() * 0.13;
      burstPos[idx * 3] = origin.x + (Math.random() - 0.5) * 0.7;
      burstPos[idx * 3 + 1] = origin.y + (Math.random() - 0.5) * 0.7;
      burstPos[idx * 3 + 2] = origin.z + (Math.random() - 0.5) * 0.7;
      burstVel[idx * 3] = Math.sin(ph) * Math.cos(th) * spd;
      burstVel[idx * 3 + 1] = Math.cos(ph) * spd + 0.02;
      burstVel[idx * 3 + 2] = Math.sin(ph) * Math.sin(th) * spd;
      burstLife[idx] = 1.0;
    }
    burstGeo.attributes.position.needsUpdate = true;
  }

  function update(t, dt, scrollVelocity, dFactor, dimFactor) {
    scrollDriftAccum += Math.min(Math.abs(scrollVelocity) * 14.0, 1.8) * dt;
    streamMat.uniforms.uTime.value = t;
    streamMat.uniforms.uScrollDrift.value = scrollDriftAccum;
    streamMat.uniforms.uDayFactor.value = dFactor;
    streamMat.uniforms.uDimFactor.value = dimFactor;

    if (activeBurstCount > 0) {
      const bAttr = burstGeo.attributes.position;
      let alive = 0;
      for (let i = 0; i < burstMax; i++) {
        if (burstLife[i] <= 0) continue;
        burstLife[i] -= dt * 0.72;
        if (burstLife[i] <= 0) { bAttr.setY(i, -999); continue; }
        alive++;
        burstVel[i * 3] *= 0.965;
        burstVel[i * 3 + 1] = burstVel[i * 3 + 1] * 0.965 + 0.001;
        burstVel[i * 3 + 2] *= 0.965;
        bAttr.setXYZ(
          i,
          bAttr.getX(i) + burstVel[i * 3],
          bAttr.getY(i) + burstVel[i * 3 + 1],
          bAttr.getZ(i) + burstVel[i * 3 + 2]
        );
      }
      activeBurstCount = alive;
      bAttr.needsUpdate = true;
    }
    burstMat.opacity = THREE.MathUtils.lerp(0.85, 0.3, dFactor);
  }

  function setPixelRatio(pr) {
    streamMat.uniforms.uPixelRatio.value = pr;
  }

  return { group, update, spawnBurst, setPixelRatio };
}

// =========================================
// クリスタル魚用：ファセット（切子面）ジオメトリ生成
// =========================================
function createCrystalFishGeometry() {
  const verts = [];
  const pushTri = (a, b, c) => {
    verts.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
  };

  const nose = [0, 0, 0.52];

  const fT = [0, 0.135, 0.16];
  const fB = [0, -0.115, 0.16];
  const fR = [0.095, 0.0, 0.16];
  const fL = [-0.095, 0.0, 0.16];

  const mT = [0, 0.08, -0.10];
  const mB = [0, -0.07, -0.10];
  const mR = [0.052, 0.0, -0.10];
  const mL = [-0.052, 0.0, -0.10];

  const tT = [0, 0.028, -0.29];
  const tB = [0, -0.024, -0.29];
  const tR = [0.016, 0.0, -0.29];
  const tL = [-0.016, 0.0, -0.29];

  // 頭部
  pushTri(nose, fT, fR);
  pushTri(nose, fR, fB);
  pushTri(nose, fB, fL);
  pushTri(nose, fL, fT);

  // 胴体前半
  pushTri(fT, mT, fR); pushTri(mT, mR, fR);
  pushTri(fR, mR, fB); pushTri(mR, mB, fB);
  pushTri(fB, mB, fL); pushTri(mB, mL, fL);
  pushTri(fL, mL, fT); pushTri(mL, mT, fT);

  // 胴体後半
  pushTri(mT, tT, mR); pushTri(tT, tR, mR);
  pushTri(mR, tR, mB); pushTri(tR, tB, mB);
  pushTri(mB, tB, mL); pushTri(tB, tL, mL);
  pushTri(mL, tL, mT); pushTri(tL, tT, mT);

  // 二股のクリスタル尾びれ
  const tailUpperTip = [0, 0.175, -0.54];
  const tailLowerTip = [0, -0.15, -0.52];
  const tailNotch = [0, 0.0, -0.39];
  pushTri(tT, tailUpperTip, tailNotch);
  pushTri(tT, tailNotch, tB);
  pushTri(tB, tailNotch, tailLowerTip);

  // 背びれ
  const dorsalTip = [0, 0.22, -0.06];
  pushTri(fT, dorsalTip, mT);

  // 左右の胸びれ
  const finR = [0.22, -0.045, -0.02];
  const finL = [-0.22, -0.045, -0.02];
  pushTri([0.075, -0.02, 0.18], finR, [0.055, -0.04, 0.02]);
  pushTri([-0.075, -0.02, 0.18], [-0.055, -0.04, 0.02], finL);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(verts, 3));
  geo.computeVertexNormals();
  return geo;
}

// =========================================
// ハイブリッド2：薄いシアンのクリスタル小魚（屈折プリズム＆鋭い閃光）
// =========================================
function createSwarmingCrystalFlocks() {
  const cyanCrystalPalettes = [
    [new THREE.Color(0xdcfaff), new THREE.Color(0x9ceeff)],
    [new THREE.Color(0xc8f4ff), new THREE.Color(0x88e6f8)],
    [new THREE.Color(0xe6fcff), new THREE.Color(0xaef2ff)],
    [new THREE.Color(0xbef2ff), new THREE.Color(0x7be0f5)]
  ];

  const flockSpecs = [];
  const FLOCK_COUNT = 28;

  for (let f = 0; f < FLOCK_COUNT; f++) {
    const zone = Math.random();
    let baseY, orbitR;
    if (zone < 0.56) {
      baseY = 1.6 + Math.random() * 9.2;
      orbitR = 2.3 + Math.random() * 4.8;
    } else if (zone < 0.84) {
      baseY = -12.0 + Math.random() * 13.5;
      orbitR = 2.0 + Math.random() * 2.7;
    } else {
      baseY = -20.2 + Math.random() * 7.2;
      orbitR = 2.4 + Math.random() * 3.4;
    }

    flockSpecs.push({
      baseAngle: Math.random() * Math.PI * 2,
      baseY,
      orbitR,
      orbitSpeed: (0.055 + Math.random() * 0.085) * (Math.random() < 0.5 ? 1 : -1),
      bobAmp: 0.35 + Math.random() * 0.8,
      bobFreq: 0.28 + Math.random() * 0.42,
      radialAmp: 0.28 + Math.random() * 0.65,
      flockPhase: Math.random() * Math.PI * 2,
      count: 9 + Math.floor(Math.random() * 6),
      pal: cyanCrystalPalettes[f % cyanCrystalPalettes.length]
    });
  }

  const totalCount = flockSpecs.reduce((sum, s) => sum + s.count, 0);
  const geo = createCrystalFishGeometry();

  const colors = new Float32Array(totalCount * 3);
  const flockCenter = new Float32Array(totalCount * 4);
  const flockMotion = new Float32Array(totalCount * 4);
  const localOffset = new Float32Array(totalCount * 3);
  const individual = new Float32Array(totalCount * 4);

  const cTmp = new THREE.Color();
  let cursor = 0;

  flockSpecs.forEach((f) => {
    for (let j = 0; j < f.count; j++) {
      const along = (Math.random() - 0.5) * 1.9;
      const spreadR = 0.14 + Math.pow(Math.random(), 0.72) * 0.68;
      const spreadA = Math.random() * Math.PI * 2;

      localOffset[cursor * 3] = along;
      localOffset[cursor * 3 + 1] = Math.sin(spreadA) * spreadR * 0.68;
      localOffset[cursor * 3 + 2] = Math.cos(spreadA) * spreadR;

      flockCenter[cursor * 4] = f.baseAngle;
      flockCenter[cursor * 4 + 1] = f.orbitR;
      flockCenter[cursor * 4 + 2] = f.baseY;
      flockCenter[cursor * 4 + 3] = f.orbitSpeed;

      flockMotion[cursor * 4] = f.bobAmp;
      flockMotion[cursor * 4 + 1] = f.bobFreq;
      flockMotion[cursor * 4 + 2] = f.radialAmp;
      flockMotion[cursor * 4 + 3] = f.flockPhase;

      const colorT = THREE.MathUtils.clamp(0.5 + (along / 2.2) + (Math.random() - 0.5) * 0.25, 0, 1);
      cTmp.copy(f.pal[0]).lerp(f.pal[1], colorT);
      colors[cursor * 3] = cTmp.r;
      colors[cursor * 3 + 1] = cTmp.g;
      colors[cursor * 3 + 2] = cTmp.b;

      individual[cursor * 4] = 0.36 + Math.random() * 0.20;
      individual[cursor * 4 + 1] = Math.random() * Math.PI * 2;
      individual[cursor * 4 + 2] = 5.2 + Math.random() * 2.8;
      individual[cursor * 4 + 3] = along;
      cursor++;
    }
  });

  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uDayFactor: { value: 0 },
      uMelodyLevel: { value: 0 },
      uArtworkDim: { value: 1.0 },
      uFogColor: { value: NIGHT_BG_HEX.clone() },
      uFogDensity: { value: 0.017 },
      uPulseOrigin: treeBioUniforms.uPulseOrigin,
      uPulseRadius: treeBioUniforms.uPulseRadius,
      uPulseStrength: treeBioUniforms.uPulseStrength
    },
    vertexShader: `
      attribute vec3 aColor;
      attribute vec4 aFlockCenter;
      attribute vec4 aFlockMotion;
      attribute vec3 aLocalOffset;
      attribute vec4 aIndividual;

      uniform float uTime;
      uniform float uMelodyLevel;
      uniform vec3 uPulseOrigin;
      uniform float uPulseRadius;
      uniform float uPulseStrength;

      varying vec3 vColor;
      varying vec3 vWorldNormal;
      varying vec3 vViewDir;
      varying float vFogDepth;
      varying float vPulse;
      varying float vBodyZ;
      varying float vSparkle;

      void main() {
        float baseAngle = aFlockCenter.x;
        float orbitR = aFlockCenter.y;
        float baseY = aFlockCenter.z;
        float orbitSpeed = aFlockCenter.w;

        float bobAmp = aFlockMotion.x;
        float bobFreq = aFlockMotion.y;
        float radialAmp = aFlockMotion.z;
        float fPhase = aFlockMotion.w;

        float fishScale = aIndividual.x;
        float iPhase = aIndividual.y;
        float swimFreq = aIndividual.z;
        float trail = aIndividual.w;

        float curAngle = baseAngle + uTime * orbitSpeed + sin(uTime * 0.22 + fPhase) * 0.20;
        float curR = orbitR + sin(uTime * (bobFreq * 0.85) + fPhase * 1.4) * radialAmp;
        float curY = baseY + sin(uTime * bobFreq + fPhase) * bobAmp;
        float velY = cos(uTime * bobFreq + fPhase) * bobAmp * bobFreq;

        vec3 radialDir = vec3(cos(curAngle), 0.0, sin(curAngle));
        vec3 baseTangent = vec3(-sin(curAngle), 0.0, cos(curAngle)) * sign(orbitSpeed);
        float pitch = clamp(velY / max(abs(orbitSpeed) * curR, 0.25), -0.35, 0.35);

        vec3 forward = normalize(baseTangent + vec3(0.0, pitch, 0.0));
        vec3 side = normalize(cross(vec3(0.0, 1.0, 0.0), forward));
        vec3 up = normalize(cross(forward, side));
        mat3 orientMat = mat3(side, up, forward);

        float tailMask = clamp((0.46 - position.z) / 1.0, 0.0, 1.0);
        float wagAmp = (0.045 + uMelodyLevel * 0.035) * pow(tailMask, 1.55);
        float wagPhase = uTime * swimFreq - position.z * 5.2 + iPhase;
        float wagX = sin(wagPhase) * wagAmp;

        vec3 animVert = position;
        animVert.x += wagX;

        float wagSlope = cos(wagPhase) * wagAmp * 2.4;
        vec3 animNorm = normalize(vec3(normal.x - normal.z * wagSlope, normal.y, normal.z));

        vec3 swimDrift = vec3(
          sin(uTime * 1.15 + iPhase + trail) * 0.06,
          cos(uTime * 1.35 + iPhase * 1.2) * 0.07,
          sin(uTime * 0.95 + iPhase * 0.7) * 0.06
        );

        vec3 centerPos = radialDir * curR + vec3(0.0, curY, 0.0);
        vec3 fishOrigin = centerPos
          + baseTangent * aLocalOffset.x
          + vec3(0.0, aLocalOffset.y, 0.0)
          + radialDir * aLocalOffset.z
          + swimDrift;

        float vib = uMelodyLevel * 0.045;
        fishOrigin += vec3(
          sin(uTime * 42.0 + iPhase * 17.3),
          cos(uTime * 49.0 + iPhase * 21.7),
          sin(uTime * 37.0 + iPhase * 13.1)
        ) * vib;

        float s = fishScale * (1.0 + uMelodyLevel * 0.14);
        vec3 worldLocalPos = fishOrigin + orientMat * (animVert * s);
        vec3 worldLocalNorm = normalize(orientMat * animNorm);

        vec4 wp = modelMatrix * vec4(worldLocalPos, 1.0);

        float pWave = 0.0;
        if (uPulseStrength > 0.004) {
          float pDist = distance(wp.xyz, uPulseOrigin);
          pWave = exp(-pow((pDist - uPulseRadius) * 2.2, 2.0)) * uPulseStrength;
          wp.xyz += normalize(wp.xyz - uPulseOrigin + vec3(0.0001)) * min(pWave * 0.14, 0.26);
        }

        vec4 mvPosition = viewMatrix * wp;
        vColor = aColor;
        vWorldNormal = normalize(mat3(modelMatrix) * worldLocalNorm);
        vViewDir = normalize(cameraPosition - wp.xyz + vec3(0.0001));
        vFogDepth = -mvPosition.z;
        vPulse = clamp(pWave, 0.0, 1.5);
        vBodyZ = position.z;
        vSparkle = 0.80 + 0.20 * sin(uTime * 2.4 + iPhase + fPhase);

        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: `
      uniform float uDayFactor;
      uniform float uMelodyLevel;
      uniform float uArtworkDim;
      uniform vec3 uFogColor;
      uniform float uFogDensity;

      varying vec3 vColor;
      varying vec3 vWorldNormal;
      varying vec3 vViewDir;
      varying float vFogDepth;
      varying float vPulse;
      varying float vBodyZ;
      varying float vSparkle;

      void main() {
        vec3 n = normalize(vWorldNormal);
        if (!gl_FrontFacing) n = -n;
        vec3 v = normalize(vViewDir);

        vec3 lMoon = normalize(vec3(0.42, 0.80, 0.44));
        vec3 lStar = normalize(vec3(-0.68, 0.52, 0.52));
        vec3 lRim  = normalize(vec3(-0.35, -0.45, -0.82));

        vec3 hMoon = normalize(lMoon + v);
        vec3 hStar = normalize(lStar + v);
        vec3 hRim  = normalize(lRim + v);

        float ndv = clamp(abs(dot(n, v)), 0.0001, 1.0);
        float fresnel = pow(clamp(1.0 - ndv, 0.0001, 1.0), 2.1);
        float razorEdge = pow(clamp(1.0 - ndv, 0.0001, 1.0), 4.8);

        // 屈折（IOR = 1.52）＋ プリズム色分散
        vec3 refrR = refract(-v, n, 1.0 / 1.48);
        vec3 refrG = refract(-v, n, 1.0 / 1.52);
        vec3 refrB = refract(-v, n, 1.0 / 1.58);
        vec3 refl  = reflect(-v, n);

        float caustR = pow(clamp(dot(refrR, -lMoon) * 0.5 + 0.5, 0.0, 1.0), 7.0);
        float caustG = pow(clamp(dot(refrG, -lMoon) * 0.5 + 0.5, 0.0, 1.0), 7.0);
        float caustB = pow(clamp(dot(refrB, -lMoon) * 0.5 + 0.5, 0.0, 1.0), 7.0);
        vec3 prismRefract = vec3(caustR * 0.82, caustG * 0.98, caustB * 1.15);

        // 切子面の鋭い閃光
        float reflBand = pow(clamp(refl.y * 0.5 + 0.5, 0.0, 1.0), 6.0);
        float glint1 = pow(max(dot(n, hMoon), 0.0), 56.0) * 1.9;
        float glint2 = pow(max(dot(n, hStar), 0.0), 72.0) * 1.6;
        float glint3 = pow(max(dot(n, hRim),  0.0), 32.0) * 0.85;
        float razorFlash = smoothstep(0.55, 0.98, max(dot(n, hMoon), dot(n, hStar))) * 0.9;
        float totalGlint = (glint1 + glint2 + glint3 + razorFlash) * (1.0 + uMelodyLevel * 0.85);

        float finMask = smoothstep(-0.18, -0.48, vBodyZ);

        // 夜モード
        vec3 crystalBody = mix(vec3(0.05, 0.14, 0.20), vColor * 0.55, 0.42 + reflBand * 0.45);
        vec3 rimWrap = mix(vColor * 1.15, vec3(0.92, 0.99, 1.0), 0.48) * fresnel * (1.15 + uMelodyLevel * 0.95) * vSparkle;
        vec3 edgeGlint = vec3(0.96, 1.0, 1.0) * razorEdge * (1.35 + uMelodyLevel * 1.1);
        vec3 specFlash = mix(vColor, vec3(1.0), 0.78) * totalGlint;

        vec3 nightCol = (crystalBody + prismRefract * 0.85 + rimWrap + edgeGlint + specFlash + vColor * finMask * 0.35)
          * (0.74 + 0.26 * uArtworkDim);
        nightCol += vec3(0.82, 0.98, 1.0) * vPulse * (0.75 + fresnel * 1.2);

        // 昼モード
        vec3 dayBody = mix(vec3(0.16, 0.32, 0.40), vColor * 0.72, 0.48);
        vec3 dayRim = mix(vec3(1.0), vColor, 0.42) * (fresnel * 1.05 + razorEdge * 0.9);
        vec3 dayCol = dayBody * (0.55 + reflBand * 0.45) + prismRefract * 0.45 + dayRim + vec3(1.0) * totalGlint * 0.9;
        dayCol += vColor * vPulse * 0.5;

        vec3 col = mix(nightCol, dayCol, uDayFactor);

        float baseAlpha = mix(0.20, 0.95, fresnel) + clamp(totalGlint * 0.55, 0.0, 0.7) + razorEdge * 0.4 + vPulse * 0.25;
        float alpha = clamp(baseAlpha * (0.68 + 0.32 * uArtworkDim), 0.0, 0.99);

        float fogFactor = 1.0 - exp(-uFogDensity * uFogDensity * vFogDepth * vFogDepth);
        col = mix(col, uFogColor, clamp(fogFactor, 0.0, 1.0));
        alpha *= (1.0 - clamp(fogFactor * 0.85, 0.0, 1.0));

        gl_FragColor = vec4(col, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    depthTest: true,
    side: THREE.DoubleSide
  });

  const mesh = new THREE.InstancedMesh(geo, mat, totalCount);
  mesh.frustumCulled = false;
  mesh.renderOrder = 2;

  const idMat = new THREE.Matrix4();
  for (let i = 0; i < totalCount; i++) mesh.setMatrixAt(i, idMat);
  mesh.instanceMatrix.needsUpdate = true;

  geo.setAttribute("aColor", new THREE.InstancedBufferAttribute(colors, 3));
  geo.setAttribute("aFlockCenter", new THREE.InstancedBufferAttribute(flockCenter, 4));
  geo.setAttribute("aFlockMotion", new THREE.InstancedBufferAttribute(flockMotion, 4));
  geo.setAttribute("aLocalOffset", new THREE.InstancedBufferAttribute(localOffset, 3));
  geo.setAttribute("aIndividual", new THREE.InstancedBufferAttribute(individual, 4));

  function update(t, dFactor, melodyLevel, dimFactor, fogColor, fogDensity) {
    mat.uniforms.uTime.value = t;
    mat.uniforms.uDayFactor.value = dFactor;
    mat.uniforms.uMelodyLevel.value = melodyLevel;
    mat.uniforms.uArtworkDim.value = dimFactor;
    mat.uniforms.uFogColor.value.copy(fogColor);
    mat.uniforms.uFogDensity.value = fogDensity;
  }

  function setPixelRatio() { }

  return { points: mesh, update, setPixelRatio };
}

const treeParticles = createMicroPointCloudStream();
treePivot.add(treeParticles.group);

const swarmingFlocks = createSwarmingCrystalFlocks();
treePivot.add(swarmingFlocks.points);

// =========================================
// レスポンシブ座標計算
// =========================================
const camStartY = 11.4;
const camEndY = -16.2;

function updateResponsiveScene() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  const aspect = w / Math.max(h, 1);

  camera.aspect = aspect;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h);

  const camZ = aspect < 1.0
    ? THREE.MathUtils.lerp(24.5, 17.2, THREE.MathUtils.clamp((aspect - 0.45) / 0.55, 0, 1))
    : 17.0;
  camera.position.z = camZ;

  const distToMoon = camZ - MOON_Z;
  const vFovRad = THREE.MathUtils.degToRad(camera.fov);
  const visibleHeight = 2 * Math.tan(vFovRad / 2) * distToMoon;
  const visibleWidth = visibleHeight * aspect;

  const moonMarginX = 1.55;
  const maxSafeX = Math.max(0.4, visibleWidth * 0.5 - moonMarginX);
  const targetMoonX = Math.min(visibleWidth * 0.26, maxSafeX);
  const targetMoonY = camStartY + visibleHeight * 0.16;

  moonRestPos.set(targetMoonX, targetMoonY, MOON_Z);
  moonAnchor.set(targetMoonX, camStartY + visibleHeight * 0.62, MOON_Z);

  moonDragBounds.minX = -maxSafeX;
  moonDragBounds.maxX = maxSafeX;
  moonDragBounds.minY = camStartY - visibleHeight * 0.34;
  moonDragBounds.maxY = camStartY + visibleHeight * 0.36;

  if (!isDraggingMoon) {
    moonPos.x = THREE.MathUtils.clamp(moonPos.x, moonDragBounds.minX, moonDragBounds.maxX);
    moonPos.y = THREE.MathUtils.clamp(moonPos.y, moonDragBounds.minY, moonDragBounds.maxY);
  }

  const pr = Math.min(window.devicePixelRatio, 2);
  if (stars.userData.starShaderMat) stars.userData.starShaderMat.uniforms.uPixelRatio.value = pr;
  if (stars.userData.nebMat) stars.userData.nebMat.uniforms.uPixelRatio.value = pr;
  stringBeadMat.uniforms.uPixelRatio.value = pr;
  treeParticles.setPixelRatio(pr);
  swarmingFlocks.setPixelRatio(pr);
}

// =========================================
// インタラクション統合（PC＋スマホ最適化）
// =========================================
const raycaster = new THREE.Raycaster();
const pointerNDC = new THREE.Vector2();
const dragPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), -MOON_Z);
const treeFallbackPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 2.6);
const dragIntersect = new THREE.Vector3();
const dragOffset = new THREE.Vector3();

let isDraggingMoon = false;
let isHomeActive = true;
let pointerDownTime = 0;
let pointerDownPos = { x: 0, y: 0 };
let lastPointerPos = { x: 0, y: 0 };
let holdGravityTimer = null;
let isGravityHolding = false;
let activePointerId = null;

function setPointerNDCFromXY(clientX, clientY) {
  pointerNDC.x = (clientX / window.innerWidth) * 2 - 1;
  pointerNDC.y = -(clientY / window.innerHeight) * 2 + 1;
}

function hitTestMoon(clientX, clientY) {
  setPointerNDCFromXY(clientX, clientY);
  raycaster.setFromCamera(pointerNDC, camera);
  return raycaster.intersectObject(moonHitSphere, false).length > 0;
}

function startMoonDrag(clientX, clientY) {
  dismissMoonHint();
  isDraggingMoon = true;
  isMoonPullArmed = false;
  document.body.classList.add("is-dragging-moon");
  setPointerNDCFromXY(clientX, clientY);
  raycaster.setFromCamera(pointerNDC, camera);
  if (raycaster.ray.intersectPlane(dragPlane, dragIntersect)) {
    dragOffset.copy(moonPos).sub(dragIntersect);
  }
}

function moveMoonDrag(clientX, clientY) {
  setPointerNDCFromXY(clientX, clientY);
  raycaster.setFromCamera(pointerNDC, camera);
  if (raycaster.ray.intersectPlane(dragPlane, dragIntersect)) {
    const target = dragIntersect.clone().add(dragOffset);
    target.x = THREE.MathUtils.clamp(target.x, moonDragBounds.minX, moonDragBounds.maxX);
    target.y = THREE.MathUtils.clamp(target.y, moonDragBounds.minY, moonDragBounds.maxY);
    moonVel.copy(target).sub(moonPos).multiplyScalar(0.35);
    moonPos.lerp(target, 0.45);
    soundEngine.reactMoonMotion(moonVel.length(), isDayMode);

    const pullDist = moonRestPos.y - moonPos.y;
    isMoonPullArmed = pullDist >= PULL_SWITCH_THRESHOLD;
  }
}

function triggerTreePulse(clientX, clientY) {
  dismissTreeHint();
  setPointerNDCFromXY(clientX, clientY);
  raycaster.setFromCamera(pointerNDC, camera);

  let hitPoint = null;
  if (treeClickTargetMesh) {
    const hits = raycaster.intersectObject(treeClickTargetMesh, true);
    if (hits.length > 0) hitPoint = hits[0].point.clone();
  }
  if (!hitPoint) {
    const pt = new THREE.Vector3();
    if (raycaster.ray.intersectPlane(treeFallbackPlane, pt)) {
      hitPoint = pt;
    } else {
      hitPoint = new THREE.Vector3(0, camera.position.y - 1.0, -2.6);
    }
  }

  treeBioUniforms.uPulseOrigin.value.copy(hitPoint);
  treeBioUniforms.uPulseRadius.value = 0.0;
  treeBioUniforms.uPulseStrength.value = 1.85;
  treeBioUniforms.uPulseSeed.value = Math.random() * 100.0;
  treeParticles.spawnBurst(hitPoint, 65);
  soundEngine.playPulseNote(
    clientX / Math.max(window.innerWidth, 1),
    clientY / Math.max(window.innerHeight, 1),
    isDayMode
  );
}

// スマホの Pull-to-Refresh / スクロール競合を防ぐためのタッチ専用ガード
window.addEventListener("touchstart", (e) => {
  if (!isHomeActive || lightbox.classList.contains("is-open")) return;
  if (e.touches.length !== 1) return;
  if (e.target.closest("a, button, .h-card, .roots-card")) return;

  const touch = e.touches[0];
  lastPointerPos = { x: touch.clientX, y: touch.clientY };

  // 月に触れた瞬間にドラッグ開始＆ブラウザの更新ジェスチャーを遮断
  if (hitTestMoon(touch.clientX, touch.clientY)) {
    e.preventDefault();
    startMoonDrag(touch.clientX, touch.clientY);
  }
}, { passive: false });

window.addEventListener("touchmove", (e) => {
  if (!isHomeActive) return;
  if (e.touches.length === 1) {
    lastPointerPos = { x: e.touches[0].clientX, y: e.touches[0].clientY };
  }

  // 月ドラッグ中、またはパーティクル集合中のみブラウザのスクロール／引っ張って更新を止める
  if (isDraggingMoon || isGravityHolding) {
    e.preventDefault();
    if (isDraggingMoon && e.touches.length === 1) {
      moveMoonDrag(e.touches[0].clientX, e.touches[0].clientY);
    }
  }
}, { passive: false });

window.addEventListener("pointermove", (e) => {
  if (!isHomeActive) return;
  if (activePointerId !== null && e.pointerId !== activePointerId) return;

  lastPointerPos = { x: e.clientX, y: e.clientY };

  if (isDraggingMoon) {
    moveMoonDrag(e.clientX, e.clientY);
    return;
  }

  // 集合発動前に指を大きく動かしたら通常スクロールとみなし、長押しタイマーを解除
  if (holdGravityTimer && !isGravityHolding) {
    const moveDist = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
    if (moveDist > 12) {
      clearTimeout(holdGravityTimer);
      holdGravityTimer = null;
    }
  }

  if (isGravityHolding) {
    particleSystem.setGravityWell(true, e.clientX, e.clientY);
    return;
  }

  if (e.pointerType !== "touch") {
    document.body.classList.toggle("is-hovering-moon", hitTestMoon(e.clientX, e.clientY));
  }
});

window.addEventListener("pointerdown", (e) => {
  if (e.button !== 0 || lightbox.classList.contains("is-open")) return;

  if (!isHomeActive) {
    if (e.target.closest("a, button, img, video, .selected-slide, .series-card, .series-photo, .media-card, .media-featured-wrap")) {
      return;
    }
    particleSystem.spawnOrganicRipple(e.clientX, e.clientY);
    particleSystem.burst2D(e.clientX, e.clientY, 16);
    soundEngine.playPulseNote(
      e.clientX / Math.max(window.innerWidth, 1),
      e.clientY / Math.max(window.innerHeight, 1),
      isDayMode
    );
    return;
  }

  if (e.target.closest("a, button, .h-card, .roots-card")) return;

  activePointerId = e.pointerId;
  pointerDownPos = { x: e.clientX, y: e.clientY };
  lastPointerPos = { x: e.clientX, y: e.clientY };

  // touchstart 側ですでに月を掴んでいればそのまま継続
  if (isDraggingMoon) return;

  if (hitTestMoon(e.clientX, e.clientY)) {
    startMoonDrag(e.clientX, e.clientY);
    return;
  }

  pointerDownTime = performance.now();

  clearTimeout(holdGravityTimer);
  holdGravityTimer = setTimeout(() => {
    holdGravityTimer = null;
    isGravityHolding = true;
    document.body.classList.add("is-holding-gravity");
    particleSystem.setGravityWell(true, lastPointerPos.x, lastPointerPos.y);
  }, 200);
});

function finishPointerInteraction(e, isCanceled = false) {
  if (e && activePointerId !== null && e.pointerId !== undefined && e.pointerId !== activePointerId) {
    return;
  }

  clearTimeout(holdGravityTimer);
  holdGravityTimer = null;
  activePointerId = null;

  const endX = (e && typeof e.clientX === "number") ? e.clientX : lastPointerPos.x;
  const endY = (e && typeof e.clientY === "number") ? e.clientY : lastPointerPos.y;

  if (isDraggingMoon) {
    isDraggingMoon = false;
    document.body.classList.remove("is-dragging-moon");
    if (!isCanceled && isMoonPullArmed) {
      isMoonPullArmed = false;
      toggleDayNight();
      moonVel.y += 0.42;
      treeParticles.spawnBurst(moonPos.clone(), 55);
    } else {
      isMoonPullArmed = false;
    }
    pointerDownTime = 0;
    return;
  }

  if (isGravityHolding) {
    isGravityHolding = false;
    document.body.classList.remove("is-holding-gravity");
    particleSystem.releaseGravityWell(endX, endY);
    if (!isCanceled) soundEngine.playGravityRelease(isDayMode);
    pointerDownTime = 0;
    return;
  }

  if (!isCanceled && isHomeActive && pointerDownTime > 0 && e) {
    const dt = performance.now() - pointerDownTime;
    const moveDist = Math.hypot(endX - pointerDownPos.x, endY - pointerDownPos.y);
    if (dt < 260 && moveDist < 12 && !e.target.closest("a, button, .h-card, .roots-card")) {
      triggerTreePulse(endX, endY);
      particleSystem.burst2D(endX, endY, 18);
    }
  }
  pointerDownTime = 0;
}

window.addEventListener("pointerup", (e) => finishPointerInteraction(e, false));
window.addEventListener("pointercancel", (e) => finishPointerInteraction(e, true));
window.addEventListener("touchend", () => {
  if (isDraggingMoon || isGravityHolding) finishPointerInteraction(null, false);
});
window.addEventListener("touchcancel", () => {
  if (isDraggingMoon || isGravityHolding) finishPointerInteraction(null, true);
});
window.addEventListener("blur", () => finishPointerInteraction(null, true));

// =========================================
// 2D微細粒子＆極細波紋システム
// =========================================
const particleSystem = (() => {
  const canvas = document.getElementById("particle-canvas");
  const ctx = canvas.getContext("2d");
  const particles = [];
  const ripples = [];
  const ambientSpores = [];

  let mode = "home";
  let lastX = null;
  let lastY = null;
  let gravityActive = false;
  let gx = 0;
  let gy = 0;

  function pickRgb() {
    return REFINED_PALETTE_RGB[Math.floor(Math.random() * REFINED_PALETTE_RGB.length)];
  }

  function initAmbientSpores() {
    ambientSpores.length = 0;
    const w = window.innerWidth;
    const h = window.innerHeight;
    for (let i = 0; i < 85; i++) {
      ambientSpores.push({
        x: Math.random() * w,
        y: Math.random() * h,
        vy: -(0.08 + Math.random() * 0.24),
        vx: (Math.random() - 0.5) * 0.14,
        size: Math.random() > 0.9 ? 1.5 : 0.85,
        phase: Math.random() * Math.PI * 2,
        rgb: REFINED_PALETTE_RGB[i % REFINED_PALETTE_RGB.length]
      });
    }
  }

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.floor(window.innerWidth * dpr);
    canvas.height = Math.floor(window.innerHeight * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (ambientSpores.length === 0) initAmbientSpores();
  }

  window.addEventListener("pointermove", (e) => {
    if (mode !== "home" || e.pointerType === "touch") return;
    if (gravityActive) { gx = e.clientX; gy = e.clientY; }
    if (lastX === null) { lastX = e.clientX; lastY = e.clientY; return; }
    const dx = e.clientX - lastX;
    const dy = e.clientY - lastY;
    const dist = Math.hypot(dx, dy);
    const steps = Math.min(Math.max(1, Math.floor(dist / 14)), 4);
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      const angle = Math.random() * Math.PI * 2;
      const speed = 0.35 + Math.random() * 1.3;
      particles.push({
        x: lastX + dx * t, y: lastY + dy * t,
        vx: (dx / steps) * 0.12 + Math.cos(angle) * speed,
        vy: (dy / steps) * 0.12 + Math.sin(angle) * speed,
        size: 0.75 + Math.random() * 0.95,
        alpha: 0.52 + Math.random() * 0.32,
        decay: 0.018 + Math.random() * 0.018,
        rgb: pickRgb()
      });
    }
    if (particles.length > 220) particles.splice(0, particles.length - 220);
    lastX = e.clientX; lastY = e.clientY;
  }, { passive: true });

  function setGravityWell(flag, x, y) { gravityActive = flag; gx = x; gy = y; }

  function releaseGravityWell(x, y) {
    gravityActive = false;
    particles.forEach((p) => {
      const dx = p.x - x;
      const dy = p.y - y;
      const dist = Math.max(Math.hypot(dx, dy), 6);
      const force = Math.min(16, 200 / dist);
      p.vx += (dx / dist) * force + (Math.random() - 0.5) * 2.0;
      p.vy += (dy / dist) * force + (Math.random() - 0.5) * 2.0;
      p.alpha = Math.min(1, p.alpha + 0.3);
      p.decay = 0.016 + Math.random() * 0.014;
    });
    burst2D(x, y, 32);
  }

  function burst2D(x, y, count = 18) {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const spd = 1.4 + Math.random() * 4.8;
      particles.push({
        x, y, vx: Math.cos(angle) * spd, vy: Math.sin(angle) * spd,
        size: 0.8 + Math.random() * 1.1, alpha: 0.78, decay: 0.017 + Math.random() * 0.015,
        rgb: pickRgb()
      });
    }
    if (particles.length > 260) particles.splice(0, particles.length - 260);
  }

  function spawnOrganicRipple(x, y) {
    ripples.push({
      x, y, radius: 3, maxRadius: Math.min(window.innerWidth, window.innerHeight) * 0.36,
      alpha: 0.65, seed: Math.random() * 10, rgb: pickRgb()
    });
    if (ripples.length > 6) ripples.shift();
  }

  function drawFineRipple(r, radius, alpha, rgb) {
    const segs = 56;
    ctx.beginPath();
    for (let i = 0; i <= segs; i++) {
      const a = (i / segs) * Math.PI * 2;
      const wobble =
        Math.sin(a * 3 + r.seed) * (radius * 0.055) +
        Math.cos(a * 5 - r.seed * 1.3) * (radius * 0.032);
      const rad = Math.max(1, radius + wobble);
      const px = r.x + Math.cos(a) * rad;
      const py = r.y + Math.sin(a) * rad;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.strokeStyle = isDayMode
      ? `rgba(${Math.floor(rgb[0] * 0.3)}, ${Math.floor(rgb[1] * 0.35)}, ${Math.floor(rgb[2] * 0.4)}, ${alpha.toFixed(3)})`
      : `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${alpha.toFixed(3)})`;
    ctx.lineWidth = 0.75;
    ctx.stroke();
  }

  function updateAndDraw(t) {
    const w = window.innerWidth;
    const h = window.innerHeight;
    ctx.clearRect(0, 0, w, h);

    if (mode === "subpage") {
      for (let i = 0; i < ambientSpores.length; i++) {
        const s = ambientSpores[i];
        s.x += s.vx + Math.sin(t * 0.5 + s.phase) * 0.14;
        s.y += s.vy;
        if (s.y < -8) { s.y = h + 8; s.x = Math.random() * w; }
        if (s.x < -8) s.x = w + 8;
        if (s.x > w + 8) s.x = -8;

        const tw = 0.45 + 0.55 * Math.sin(t * 1.1 + s.phase);
        const alpha = (isDayMode ? 0.28 : 0.48) * tw;
        const [r, g, b] = s.rgb;
        ctx.fillStyle = isDayMode
          ? `rgba(${Math.floor(r * 0.3)}, ${Math.floor(g * 0.35)}, ${Math.floor(b * 0.4)}, ${alpha.toFixed(3)})`
          : `rgba(${r}, ${g}, ${b}, ${alpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.size, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    for (let i = ripples.length - 1; i >= 0; i--) {
      const r = ripples[i];
      r.radius += (r.maxRadius - r.radius) * 0.045 + 1.2;
      r.alpha *= 0.96;
      if (r.alpha < 0.015) { ripples.splice(i, 1); continue; }
      drawFineRipple(r, r.radius, r.alpha, r.rgb);
    }

    if (mode === "home" && gravityActive) {
      for (let k = 0; k < 3; k++) {
        const ang = Math.random() * Math.PI * 2;
        const rad = 65 + Math.random() * 130;
        particles.push({
          x: gx + Math.cos(ang) * rad, y: gy + Math.sin(ang) * rad,
          vx: -Math.sin(ang) * 2.2, vy: Math.cos(ang) * 2.2,
          size: 0.8 + Math.random() * 0.9, alpha: 0.72, decay: 0.004,
          rgb: pickRgb()
        });
      }
      if (particles.length > 260) particles.splice(0, particles.length - 260);

      ctx.strokeStyle = isDayMode ? "rgba(24, 28, 38, 0.22)" : "rgba(200, 224, 240, 0.28)";
      ctx.lineWidth = 0.75;
      ctx.beginPath();
      ctx.arc(gx, gy, 16 + Math.sin(performance.now() * 0.01) * 3, 0, Math.PI * 2);
      ctx.stroke();
    }

    const dim = mode === "home" ? artworkDimFactor : 0.75;
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      if (mode === "home" && gravityActive) {
        const dx = gx - p.x;
        const dy = gy - p.y;
        const dist = Math.max(Math.hypot(dx, dy), 10);
        p.vx = p.vx * 0.92 + (dx / dist) * 1.15 - (dy / dist) * 0.48;
        p.vy = p.vy * 0.92 + (dy / dist) * 1.15 + (dx / dist) * 0.48;
        p.alpha -= p.decay * 0.4;
      } else {
        p.vx *= 0.94;
        p.vy = p.vy * 0.94 + 0.02;
        p.alpha -= p.decay;
        p.size *= 0.988;
      }

      p.x += p.vx;
      p.y += p.vy;

      if (p.alpha <= 0.01) { particles.splice(i, 1); continue; }
      const [r, g, b] = p.rgb;
      const a = p.alpha * dim;
      ctx.fillStyle = isDayMode
        ? `rgba(${Math.floor(r * 0.3)}, ${Math.floor(g * 0.35)}, ${Math.floor(b * 0.4)}, ${a.toFixed(3)})`
        : `rgba(${r}, ${g}, ${b}, ${a.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function setMode(nextMode) {
    mode = nextMode;
    gravityActive = false;
    lastX = null;
    lastY = null;
    if (nextMode === "subpage" && ambientSpores.length === 0) initAmbientSpores();
  }

  resize();
  window.addEventListener("resize", resize);
  return { updateAndDraw, setMode, setGravityWell, releaseGravityWell, burst2D, spawnOrganicRipple };
})();

// =========================================
// メインアニメーションループ（常時60fps）
// =========================================
let smoothScroll = 0;
let prevSmoothScroll = 0;
const clock = new THREE.Clock();

function getScrollProgress() {
  const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
  return Math.min(Math.max(window.scrollY / maxScroll, 0), 1);
}

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);
  const t = clock.elapsedTime;

  const targetDay = isDayMode ? 1.0 : 0.0;
  dayFactor += (targetDay - dayFactor) * Math.min(dt * 3.8, 0.12);

  soundEngine.update(t, smoothScroll, dayFactor, isGravityHolding, isHomeActive, lightbox.classList.contains("is-open"));
  const melodyLevel = soundEngine.getMelodyLevel();

  if (isHomeActive) {
    currentBgColor.copy(NIGHT_BG_HEX).lerp(DAY_BG_HEX, dayFactor);
    renderer.setClearColor(currentBgColor, 1);
    scene.fog.color.copy(currentBgColor);
    const currentFogDensity = THREE.MathUtils.lerp(0.017, 0.021, dayFactor);
    scene.fog.density = currentFogDensity;

    const nightOpacity = Math.max(0, 1.0 - dayFactor * 1.35);
    stars.userData.starShaderMat.uniforms.uTime.value = t;
    stars.userData.starShaderMat.uniforms.uOpacity.value = nightOpacity;
    stars.userData.nebMat.uniforms.uOpacity.value = nightOpacity;
    stars.rotation.y = t * 0.008;

    dayHaloMat.uniforms.uOpacity.value = Math.max(0, (dayFactor - 0.15) / 0.85);
    dayHaloMat.uniforms.uTime.value = t;

    hemiLight.color.copy(LIGHT_COLORS.hemiSkyNight).lerp(LIGHT_COLORS.hemiSkyDay, dayFactor);
    hemiLight.groundColor.copy(LIGHT_COLORS.hemiGndNight).lerp(LIGHT_COLORS.hemiGndDay, dayFactor);
    // 昼は環境光を抑えめにして、サイド光の明暗差を際立たせる
    hemiLight.intensity = THREE.MathUtils.lerp(0.65, 0.88, dayFactor);

    // 昼モード時はライト位置を右サイド（低い斜光）へ滑らかに移動
    moonKeyLight.position.set(
      THREE.MathUtils.lerp(12, 24, dayFactor),
      THREE.MathUtils.lerp(18, 4.5, dayFactor),
      THREE.MathUtils.lerp(14, 2.5, dayFactor)
    );
    moonKeyLight.color.copy(LIGHT_COLORS.keyNight).lerp(LIGHT_COLORS.keyDay, dayFactor);
    moonKeyLight.intensity = THREE.MathUtils.lerp(2.1, 2.85, dayFactor);

    // 反対側（左奥）から冷たいリム光をうっすら当てて影側の輪郭を残す
    backRimLight.position.set(
      THREE.MathUtils.lerp(-14, -20, dayFactor),
      THREE.MathUtils.lerp(6, 9, dayFactor),
      THREE.MathUtils.lerp(-16, -8, dayFactor)
    );
    backRimLight.color.copy(LIGHT_COLORS.rimNight).lerp(LIGHT_COLORS.rimDay, dayFactor);
    backRimLight.intensity = THREE.MathUtils.lerp(2.2, 1.15, dayFactor);

    rootFillLight.color.copy(LIGHT_COLORS.rootNight).lerp(LIGHT_COLORS.rootDay, dayFactor);
    rootFillLight.intensity = THREE.MathUtils.lerp(1.4, 0.65, dayFactor);

    stringMat.color.setRGB(
      THREE.MathUtils.lerp(1.0, 0.16, dayFactor),
      THREE.MathUtils.lerp(1.0, 0.18, dayFactor),
      THREE.MathUtils.lerp(1.0, 0.24, dayFactor)
    );
    stringMat.opacity = isMoonPullArmed ? 0.95 : 0.45;

    moonMaterials.forEach((m) => {
      m.emissiveIntensity = isMoonPullArmed
        ? 1.15
        : THREE.MathUtils.lerp(0.32, 0.72, dayFactor);
    });

    const targetScroll = getScrollProgress();
    smoothScroll += (targetScroll - smoothScroll) * 0.08;
    const scrollVel = smoothScroll - prevSmoothScroll;
    prevSmoothScroll = smoothScroll;

    camera.position.y = THREE.MathUtils.lerp(camStartY, camEndY, smoothScroll);
    camera.lookAt(0, camera.position.y - 1.1, -2.6);

    treePivot.rotation.y = smoothScroll * Math.PI * 2.1 + Math.sin(t * 0.22) * 0.04;

    treeBioUniforms.uTime.value = t;
    treeBioUniforms.uDayFactor.value = dayFactor;
    treeBioUniforms.uArtworkDim.value = artworkDimFactor;

    if (treeBioUniforms.uPulseStrength.value > 0.005) {
      treeBioUniforms.uPulseRadius.value += dt * 15.0;
      treeBioUniforms.uPulseStrength.value *= Math.pow(0.32, dt);
    } else {
      treeBioUniforms.uPulseStrength.value = 0.0;
    }

    treeParticles.update(t, dt, scrollVel, dayFactor, artworkDimFactor);
    swarmingFlocks.update(t, dayFactor, melodyLevel, artworkDimFactor, currentBgColor, currentFogDensity);

    if (!isDraggingMoon) {
      const springK = 0.045;
      const damping = 0.90;
      const idleSwayX = Math.sin(t * 0.85) * 0.14;
      const idleSwayY = Math.cos(t * 1.1) * 0.07;
      const fx = (moonRestPos.x + idleSwayX - moonPos.x) * springK;
      const fy = (moonRestPos.y + idleSwayY - moonPos.y) * springK;
      moonVel.x = (moonVel.x + fx) * damping;
      moonVel.y = (moonVel.y + fy) * damping;
      moonPos.add(moonVel);
    }
    moonGroup.position.copy(moonPos);
    moonGroup.rotation.z = -(moonPos.x - moonRestPos.x) * 0.08;
    updateMoonString(t);
    updateTreeCallout();

    updateHorizontalTracks(scrollVel);
    renderer.render(scene, camera);
  }

  particleSystem.updateAndDraw(t);
}

window.addEventListener("resize", () => {
  updateResponsiveScene();
  cacheHorizontalMetrics();
  updateHorizontalTracks(0);
  buildHeroDotMask();
  if (!viewPhotographs.hidden) positionSelectedCarousel(false);
});

// =========================================
// ルーティング
// =========================================
const viewHome = document.getElementById("view-home");
const viewPhotographs = document.getElementById("view-photographs");
const viewSeries = document.getElementById("view-series");
const viewMediaArt = document.getElementById("view-media-art");

function hideAllViews() {
  viewHome.hidden = true;
  viewPhotographs.hidden = true;
  viewSeries.hidden = true;
  viewMediaArt.hidden = true;
}

function handleRoute() {
  const hash = window.location.hash.replace("#", "") || "home";
  closeLightbox();
  stopSelectedAutoplay();
  hideAllViews();

  if (hash === "photography") {
    isHomeActive = false;
    document.body.classList.add("is-subpage");
    viewPhotographs.hidden = false;
    webglCanvas.style.opacity = "0";
    particleSystem.setMode("subpage");
    document.body.classList.remove("is-hovering-moon", "is-dragging-moon", "is-holding-gravity");
    document.title = "Photographs — Hayato Fukasawa";
    window.scrollTo(0, 0);
    requestAnimationFrame(() => {
      positionSelectedCarousel(false);
      startSelectedAutoplay();
    });
  } else if (hash.startsWith("series/")) {
    isHomeActive = false;
    document.body.classList.add("is-subpage");
    const slug = decodeURIComponent(hash.slice("series/".length));
    renderSeriesDetailPage(slug);
    viewSeries.hidden = false;
    webglCanvas.style.opacity = "0";
    particleSystem.setMode("subpage");
    document.body.classList.remove("is-hovering-moon", "is-dragging-moon", "is-holding-gravity");
    const found = photoSeries.find((s) => s.slug === slug);
    document.title = `${found ? found.title : "Series"} — Hayato Fukasawa`;
    window.scrollTo(0, 0);
  } else if (hash === "media-art") {
    isHomeActive = false;
    document.body.classList.add("is-subpage");
    viewMediaArt.hidden = false;
    webglCanvas.style.opacity = "0";
    particleSystem.setMode("subpage");
    document.body.classList.remove("is-hovering-moon", "is-dragging-moon", "is-holding-gravity");
    document.title = "New Media Arts — Hayato Fukasawa";
    window.scrollTo(0, 0);
  } else {
    isHomeActive = true;
    document.body.classList.remove("is-subpage");
    viewHome.hidden = false;
    webglCanvas.style.opacity = "1";
    particleSystem.setMode("home");
    document.title = "Hayato Fukasawa — Photographs & New Media Arts";

    if (hash === "contact") {
      requestAnimationFrame(() => {
        document.getElementById("contact")?.scrollIntoView({ behavior: "smooth" });
      });
    } else {
      window.scrollTo(0, 0);
    }
    requestAnimationFrame(() => {
      updateResponsiveScene();
      cacheHorizontalMetrics();
      updateHorizontalTracks(0);
      buildHeroDotMask();
    });
  }
}

window.addEventListener("hashchange", handleRoute);

updateResponsiveScene();
cacheHorizontalMetrics();
moonPos.copy(moonRestPos);
handleRoute();
animate();
loadWorksData();