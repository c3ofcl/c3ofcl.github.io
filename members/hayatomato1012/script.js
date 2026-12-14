/**
 * 作品データ（新しい順に記載）
 * isFeatured: true にした作品が、トップ画面の Photography / Media Art カード背景に使われます。
 */
const works = [
  {
    id: 1,
    category: "photography",
    type: "photo",
    categoryLabel: "Photography",
    isFeatured: true,
    title: "Stillness at Dawn",
    date: "2026.12",
    src: createPlaceholder("REPRESENTATIVE PHOTO", "#1b2029", "#3c475c"),
    description: "早朝の静けさと光の階調を捉えた一枚。トップ画面のPhotography代表作として表示されます。"
  },
  {
    id: 2,
    category: "media-art",
    type: "video",
    categoryLabel: "Media Art",
    isFeatured: true,
    title: "Audio-Visual Study #04",
    date: "2026.11",
    // 実際の動画ファイルを使う場合は "media/art01.mp4" を指定
    src: "",
    poster: createPlaceholder("REPRESENTATIVE MEDIA ART", "#14131c", "#352c4d"),
    description: "音響解析とリアルタイム描画を連動させたメディアアート作品。トップ画面のMedia Art代表作として表示されます。"
  },
  {
    id: 3,
    category: "photography",
    type: "photo",
    categoryLabel: "Photography",
    isFeatured: false,
    title: "Concrete & Shadow",
    date: "2026.10",
    src: createPlaceholder("PHOTO 02", "#211f1d", "#4a433c"),
    description: "都市の構造物と強いコントラストを切り取ったスナップ。"
  },
  {
    id: 4,
    category: "media-art",
    type: "video",
    categoryLabel: "Media Art",
    isFeatured: false,
    title: "Perceptual Shift",
    date: "2026.09",
    src: "",
    poster: createPlaceholder("MEDIA ART 02", "#101c1e", "#224a4f"),
    description: "知覚の揺らぎと残像をテーマにしたインタラクティブ映像の実験。"
  },
  {
    id: 5,
    category: "photography",
    type: "photo",
    categoryLabel: "Photography",
    isFeatured: false,
    title: "After Rain",
    date: "2026.07",
    src: createPlaceholder("PHOTO 03", "#182129", "#324c61"),
    description: "雨上がりの夜にアスファルトへ映る光を撮影。"
  },
  {
    id: 6,
    category: "media-art",
    type: "video",
    categoryLabel: "Media Art",
    isFeatured: false,
    title: "Resonance Field",
    date: "2026.05",
    src: "",
    poster: createPlaceholder("MEDIA ART 03", "#1d1518", "#4a2835"),
    description: "低周波の揺らぎを粒子状の視覚表現へ変換したリアルタイム映像。"
  },
  {
    id: 7,
    category: "photography",
    type: "photo",
    categoryLabel: "Photography",
    isFeatured: false,
    title: "Horizon Line",
    date: "2026.03",
    src: createPlaceholder("PHOTO 04", "#232529", "#51565e"),
    description: "曇天の海と水平線をミニマルな構図で収めた作品。"
  }
];

const CATEGORIES = {
  photography: {
    title: "Photography",
    shortDesc: "Selected still works",
    description: "都市の質感、光の境界、日常に潜む静けさを中心に撮影した写真作品の一覧です。"
  },
  "media-art": {
    title: "Media Art",
    shortDesc: "Audio-visual & generative works",
    description: "リアルタイム処理、音響反応、知覚表現をテーマに制作したメディアアート映像の一覧です。"
  }
};

const RECENT_LIMIT = 4;

/**
 * 仮のプレースホルダー画像生成（ご自身の画像・動画に差し替えたら削除可）
 */
function createPlaceholder(label, colorA, colorB) {
  const svg = `
    <svg xmlns="http://www.w3.org/2000/svg" width="1280" height="800" viewBox="0 0 1280 800">
      <defs>
        <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="${colorA}" />
          <stop offset="100%" stop-color="${colorB}" />
        </linearGradient>
      </defs>
      <rect width="1280" height="800" fill="url(#g)" />
      <text x="50%" y="50%" fill="rgba(255,255,255,0.38)" font-family="monospace"
            font-size="24" letter-spacing="4" text-anchor="middle" dominant-baseline="middle">
        ${label}
      </text>
    </svg>`;
  return `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`;
}

// DOM要素
const viewHome = document.getElementById("view-home");
const viewCategory = document.getElementById("view-category");
const portalsGrid = document.getElementById("portals-grid");
const homeWorksGrid = document.getElementById("home-works-grid");
const homeListHeading = document.getElementById("home-list-heading");
const modeButtons = document.querySelectorAll(".mode-btn");
const navLinks = document.querySelectorAll(".nav a[data-nav]");

const categoryTitle = document.getElementById("category-title");
const categoryCount = document.getElementById("category-count");
const categoryDesc = document.getElementById("category-desc");
const categoryWorksGrid = document.getElementById("category-works-grid");

const themeToggle = document.getElementById("theme-toggle");

// ライトボックス関連
const lightbox = document.getElementById("lightbox");
const lightboxMedia = document.getElementById("lightbox-media");
const lightboxCategory = document.getElementById("lightbox-category");
const lightboxDate = document.getElementById("lightbox-date");
const lightboxTitle = document.getElementById("lightbox-title");
const lightboxDesc = document.getElementById("lightbox-desc");
const btnClose = document.getElementById("lightbox-close");
const btnPrev = document.getElementById("lightbox-prev");
const btnNext = document.getElementById("lightbox-next");

let homeMode = "recent"; // "recent" | "all"
let activeLightboxList = [];
let currentLightboxIndex = 0;

document.getElementById("year").textContent = new Date().getFullYear();

// =========================================
// スクロール表示アニメーション
// =========================================
const observer = new IntersectionObserver(
  (entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        entry.target.classList.add("is-visible");
        observer.unobserve(entry.target);
      }
    });
  },
  { threshold: 0.08 }
);

function escapeHtml(str) {
  return String(str).replace(/[&<>"']/g, (m) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[m]);
}

// =========================================
// トップの2大導線（Photography / Media Art）描画
// =========================================
function renderPortals() {
  portalsGrid.innerHTML = "";

  ["photography", "media-art"].forEach((key) => {
    const info = CATEGORIES[key];
    const items = works.filter((w) => w.category === key);
    const featured = items.find((w) => w.isFeatured) || items[0];

    const link = document.createElement("a");
    link.href = `#${key}`;
    link.className = "portal-card";

    const mediaWrap = document.createElement("div");
    mediaWrap.className = "portal-media";

    if (featured && featured.type === "video" && featured.src) {
      const video = document.createElement("video");
      video.src = featured.src;
      if (featured.poster) video.poster = featured.poster;
      video.muted = true;
      video.loop = true;
      video.playsInline = true;
      video.autoplay = true;
      mediaWrap.appendChild(video);
    } else if (featured) {
      const img = document.createElement("img");
      img.src = featured.type === "video" ? featured.poster : featured.src;
      img.alt = `${info.title} representative work: ${featured.title}`;
      mediaWrap.appendChild(img);
    }

    const scrim = document.createElement("div");
    scrim.className = "portal-scrim";

    const overlay = document.createElement("div");
    overlay.className = "portal-overlay";
    overlay.innerHTML = `
      <div class="portal-top">
        <span>${String(items.length).padStart(2, "0")} WORKS</span>
        <span>${featured ? escapeHtml(featured.title) : ""}</span>
      </div>
      <div class="portal-bottom">
        <div>
          <h2 class="portal-title">${escapeHtml(info.title)}</h2>
          <p class="portal-caption">${escapeHtml(info.shortDesc)}</p>
        </div>
        <span class="portal-arrow" aria-hidden="true">→</span>
      </div>
    `;

    link.append(mediaWrap, scrim, overlay);
    portalsGrid.appendChild(link);
  });
}

// =========================================
// 作品カードグリッド共通描画
// =========================================
function renderWorksGrid(container, list) {
  container.innerHTML = "";

  list.forEach((work, index) => {
    const card = document.createElement("article");
    card.className = "work-card";
    card.tabIndex = 0;
    card.setAttribute("role", "button");
    card.setAttribute("aria-label", `${work.title} を開く`);

    const thumb = document.createElement("div");
    thumb.className = "work-thumb";

    if (work.type === "video" && work.src) {
      const video = document.createElement("video");
      video.src = work.src;
      if (work.poster) video.poster = work.poster;
      video.muted = true;
      video.loop = true;
      video.playsInline = true;
      video.preload = "metadata";
      thumb.appendChild(video);

      card.addEventListener("mouseenter", () => video.play().catch(() => {}));
      card.addEventListener("mouseleave", () => {
        video.pause();
        video.currentTime = 0;
      });
    } else {
      const img = document.createElement("img");
      img.src = work.type === "video" ? work.poster : work.src;
      img.alt = work.title;
      img.loading = "lazy";
      thumb.appendChild(img);
    }

    if (work.type === "video") {
      const badge = document.createElement("span");
      badge.className = "work-badge";
      badge.textContent = "VIDEO";
      thumb.appendChild(badge);
    }

    const meta = document.createElement("div");
    meta.className = "work-meta";
    meta.innerHTML = `
      <h3 class="work-title">${escapeHtml(work.title)}</h3>
      <span class="work-date">${escapeHtml(work.date)}</span>
    `;

    const cat = document.createElement("p");
    cat.className = "work-category";
    cat.textContent = work.categoryLabel;

    card.append(thumb, meta, cat);
    card.addEventListener("click", () => openLightbox(list, index));
    card.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        openLightbox(list, index);
      }
    });

    container.appendChild(card);
    observer.observe(card);
  });
}

function renderHomeList() {
  const list = homeMode === "recent" ? works.slice(0, RECENT_LIMIT) : works;
  homeListHeading.textContent = homeMode === "recent" ? "Recently" : "All Works";
  renderWorksGrid(homeWorksGrid, list);
}

modeButtons.forEach((btn) => {
  btn.addEventListener("click", () => {
    modeButtons.forEach((b) => b.classList.remove("is-active"));
    btn.classList.add("is-active");
    homeMode = btn.dataset.mode;
    renderHomeList();
  });
});

// =========================================
// ページルーティング（Home / Photography / Media Art）
// =========================================
function handleRoute() {
  const hash = window.location.hash.replace("#", "") || "home";
  closeLightbox();

  if (hash === "photography" || hash === "media-art") {
    // 下層カテゴリページを表示
    const info = CATEGORIES[hash];
    const items = works.filter((w) => w.category === hash);

    viewHome.hidden = true;
    viewCategory.hidden = false;

    categoryTitle.textContent = info.title;
    categoryCount.textContent = `(${String(items.length).padStart(2, "0")})`;
    categoryDesc.textContent = info.description;
    renderWorksGrid(categoryWorksGrid, items);

    document.title = `${info.title} — Hayato.F`;
    updateNavActive(hash);
    particleSystem.setActive(false); // 下層ページではパーティクル停止
    window.scrollTo(0, 0);
  } else {
    // ホーム画面を表示
    viewCategory.hidden = true;
    viewHome.hidden = false;
    document.title = "Hayato.F — Photography & Media Art";

    updateNavActive(hash === "contact" ? "contact" : "home");
    particleSystem.setActive(true); // ホーム画面のみパーティクル有効

    if (hash === "contact") {
      requestAnimationFrame(() => {
        const contactEl = document.getElementById("contact");
        if (contactEl) contactEl.scrollIntoView({ behavior: "smooth" });
      });
    } else {
      window.scrollTo(0, 0);
    }
  }
}

function updateNavActive(activeKey) {
  navLinks.forEach((a) => {
    a.classList.toggle("is-current", a.dataset.nav === activeKey);
  });
}

window.addEventListener("hashchange", handleRoute);

// =========================================
// ライトボックス（拡大・動画再生）
// =========================================
function openLightbox(list, index) {
  activeLightboxList = list;
  currentLightboxIndex = index;
  updateLightboxContent();
  lightbox.classList.add("is-open");
  lightbox.setAttribute("aria-hidden", "false");
  document.body.style.overflow = "hidden";
}

function closeLightbox() {
  if (!lightbox.classList.contains("is-open")) return;
  stopActiveVideo();
  lightbox.classList.remove("is-open");
  lightbox.setAttribute("aria-hidden", "true");
  document.body.style.overflow = "";
}

function stopActiveVideo() {
  const activeVideo = lightboxMedia.querySelector("video");
  if (activeVideo) {
    activeVideo.pause();
    activeVideo.currentTime = 0;
  }
}

function updateLightboxContent() {
  stopActiveVideo();
  const work = activeLightboxList[currentLightboxIndex];
  if (!work) return;

  lightboxMedia.innerHTML = "";

  if (work.type === "video" && work.src) {
    const video = document.createElement("video");
    video.src = work.src;
    if (work.poster) video.poster = work.poster;
    video.controls = true;
    video.autoplay = true;
    video.playsInline = true;
    lightboxMedia.appendChild(video);
  } else {
    const img = document.createElement("img");
    img.src = work.type === "video" ? work.poster : work.src;
    img.alt = work.title;
    lightboxMedia.appendChild(img);
  }

  lightboxCategory.textContent = work.categoryLabel.toUpperCase();
  lightboxDate.textContent = work.date;
  lightboxTitle.textContent = work.title;
  lightboxDesc.textContent = work.description;
}

function showRelative(step) {
  if (activeLightboxList.length <= 1) return;
  currentLightboxIndex =
    (currentLightboxIndex + step + activeLightboxList.length) % activeLightboxList.length;
  updateLightboxContent();
}

btnClose.addEventListener("click", closeLightbox);
btnPrev.addEventListener("click", () => showRelative(-1));
btnNext.addEventListener("click", () => showRelative(1));
lightbox.addEventListener("click", (e) => {
  if (e.target === lightbox) closeLightbox();
});

document.addEventListener("keydown", (e) => {
  if (!lightbox.classList.contains("is-open")) return;
  if (e.key === "Escape") closeLightbox();
  if (e.key === "ArrowLeft") showRelative(-1);
  if (e.key === "ArrowRight") showRelative(1);
});

// =========================================
// ダーク / ライトモード切り替え
// =========================================
const savedTheme = localStorage.getItem("theme") || "dark";
applyTheme(savedTheme);

themeToggle.addEventListener("click", () => {
  const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
  applyTheme(next);
  localStorage.setItem("theme", next);
});

function applyTheme(theme) {
  document.documentElement.dataset.theme = theme;
  themeToggle.textContent = theme === "dark" ? "LIGHT" : "DARK";
}

// =========================================
// カーソル追従パーティクル（ホーム画面限定）
// =========================================
const particleSystem = (() => {
  const canvas = document.getElementById("particle-canvas");
  const ctx = canvas.getContext("2d");

  let isActive = false;
  let rafId = null;
  let width = 0;
  let height = 0;
  let lastX = null;
  let lastY = null;
  const particles = [];
  const MAX_PARTICLES = 180;

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function spawnAt(x, y, vxBase, vyBase) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 0.6 + Math.random() * 2.4;

    particles.push({
      x,
      y,
      vx: vxBase * 0.16 + Math.cos(angle) * speed,
      vy: vyBase * 0.16 + Math.sin(angle) * speed,
      size: 1.1 + Math.random() * 2.1,
      alpha: 0.55 + Math.random() * 0.4,
      decay: 0.018 + Math.random() * 0.022,
      gravity: 0.03 + Math.random() * 0.04,
      isSquare: Math.random() < 0.35
    });

    if (particles.length > MAX_PARTICLES) {
      particles.splice(0, particles.length - MAX_PARTICLES);
    }
  }

  function onPointerMove(e) {
    // ホーム以外、タッチ操作、ライトボックス表示中は生成しない
    if (!isActive || e.pointerType === "touch" || lightbox.classList.contains("is-open")) {
      return;
    }

    const x = e.clientX;
    const y = e.clientY;

    if (lastX === null) {
      lastX = x;
      lastY = y;
      return;
    }

    const dx = x - lastX;
    const dy = y - lastY;
    const dist = Math.hypot(dx, dy);

    // 速く動かしたときも軌跡が途切れないよう補間して飛散させる
    const steps = Math.min(Math.max(1, Math.floor(dist / 10)), 6);
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      const px = lastX + dx * t;
      const py = lastY + dy * t;
      spawnAt(px, py, dx / steps, dy / steps);
      if (Math.random() < 0.5) {
        spawnAt(px, py, dx / steps, dy / steps);
      }
    }

    lastX = x;
    lastY = y;

    if (!rafId) {
      rafId = requestAnimationFrame(loop);
    }
  }

  function onPointerLeave() {
    lastX = null;
    lastY = null;
  }

  function loop() {
    ctx.clearRect(0, 0, width, height);

    const isLight = document.documentElement.dataset.theme === "light";
    const rgb = isLight ? "20, 20, 24" : "240, 240, 246";

    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.vx *= 0.94;
      p.vy = p.vy * 0.94 + p.gravity;
      p.x += p.vx;
      p.y += p.vy;
      p.alpha -= p.decay;
      p.size *= 0.985;

      if (p.alpha <= 0.01 || p.size <= 0.2) {
        particles.splice(i, 1);
        continue;
      }

      ctx.fillStyle = `rgba(${rgb}, ${p.alpha.toFixed(3)})`;
      if (p.isSquare) {
        ctx.fillRect(p.x - p.size * 0.5, p.y - p.size * 0.5, p.size, p.size);
      } else {
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * 0.55, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    if (particles.length > 0 && isActive) {
      rafId = requestAnimationFrame(loop);
    } else {
      rafId = null;
      if (!isActive) ctx.clearRect(0, 0, width, height);
    }
  }

  function setActive(flag) {
    isActive = flag;
    canvas.classList.toggle("is-hidden", !flag);
    if (!flag) {
      particles.length = 0;
      lastX = null;
      lastY = null;
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
      ctx.clearRect(0, 0, width, height);
    }
  }

  resize();
  window.addEventListener("resize", resize);
  window.addEventListener("pointermove", onPointerMove, { passive: true });
  window.addEventListener("pointerleave", onPointerLeave);

  return { setActive };
})();

// =========================================
// 初期化
// =========================================
renderPortals();
renderHomeList();
handleRoute();
