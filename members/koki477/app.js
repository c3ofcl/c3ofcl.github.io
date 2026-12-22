/**
 * sk Portfolio Script
 * 初心者の方でも読みやすいよう、機能ごとにシンプルな関数に分けて書いています。
 */

// リロード時にブラウザが以前のスクロール位置を復元しないようにする
if ("scrollRestoration" in history) {
  history.scrollRestoration = "manual";
}

document.addEventListener("DOMContentLoaded", () => {
  window.scrollTo(0, 0);
  initThemeToggle();
  initMobileMenu();
  initSmoothScroll();
  initScrollReveal();
  initBlueStarScroll();
  initSecretGallery();
  initStarCatcherGame();
});

window.addEventListener("load", () => {
  window.scrollTo(0, 0);
});

/**
 * 0. ライト／ダークモード切り替え（localStorageに保存）
 */
function initThemeToggle() {
  const toggleBtn = document.getElementById("themeToggle");
  const root = document.documentElement;
  const storageKey = "sk-portfolio-theme";

  const applyTheme = (theme) => {
    if (theme === "dark") {
      root.setAttribute("data-theme", "dark");
      if (toggleBtn) toggleBtn.setAttribute("aria-label", "ライトモードに切り替え");
    } else {
      root.removeAttribute("data-theme");
      if (toggleBtn) toggleBtn.setAttribute("aria-label", "ダークモードに切り替え");
    }
  };

  // 保存済みテーマがあれば復元
  const savedTheme = localStorage.getItem(storageKey);
  if (savedTheme === "dark" || savedTheme === "light") {
    applyTheme(savedTheme);
  }

  if (!toggleBtn) return;

  toggleBtn.addEventListener("click", () => {
    const isDark = root.getAttribute("data-theme") === "dark";
    const nextTheme = isDark ? "light" : "dark";
    applyTheme(nextTheme);
    localStorage.setItem(storageKey, nextTheme);
  });
}

/**
 * 1. スマホ用ハンバーガーメニューの開閉制御
 */
function initMobileMenu() {
  const menuToggle = document.getElementById("menuToggle");
  const siteNav = document.getElementById("siteNav");

  if (!menuToggle || !siteNav) return;

  const closeMenu = () => {
    siteNav.classList.remove("is-open");
    menuToggle.setAttribute("aria-expanded", "false");
    menuToggle.setAttribute("aria-label", "メニューを開く");
  };

  menuToggle.addEventListener("click", () => {
    const isOpen = siteNav.classList.toggle("is-open");
    menuToggle.setAttribute("aria-expanded", String(isOpen));
    menuToggle.setAttribute("aria-label", isOpen ? "メニューを閉じる" : "メニューを開く");
  });

  siteNav.querySelectorAll("a").forEach((link) => {
    link.addEventListener("click", closeMenu);
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      closeMenu();
    }
  });
}

/**
 * 2. ページ内リンク（Works / About / Skills / Contact / トップへ戻る）のスムーズスクロール
 */
function initSmoothScroll() {
  const header = document.getElementById("siteHeader");
  const anchorLinks = document.querySelectorAll('a[href^="#"]');

  anchorLinks.forEach((link) => {
    link.addEventListener("click", (event) => {
      const targetId = link.getAttribute("href");

      if (!targetId || targetId === "#") {
        event.preventDefault();
        return;
      }

      const targetElement = document.querySelector(targetId);
      if (!targetElement) return;

      event.preventDefault();

      if (targetId === "#top") {
        window.scrollTo({ top: 0, behavior: "smooth" });
        return;
      }

      const headerHeight = header ? header.offsetHeight : 0;
      const targetTop =
        targetElement.getBoundingClientRect().top + window.scrollY - headerHeight - 16;

      window.scrollTo({
        top: Math.max(0, targetTop),
        behavior: "smooth",
      });
    });
  });
}

/**
 * 3. 各セクションのカードを画面に入ったときに軽くフェードインさせる演出
 */
function initScrollReveal() {
  const targets = document.querySelectorAll(
    ".work-card, .about-profile-card, .about-timeline-card, .skill-group-card, .contact-sns-card, .contact-form-card"
  );

  if (!targets.length) return;

  targets.forEach((el) => el.classList.add("reveal-target"));

  if (!("IntersectionObserver" in window)) {
    targets.forEach((el) => el.classList.add("is-visible"));
    return;
  }

  const observer = new IntersectionObserver(
    (entries, obs) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-visible");
          obs.unobserve(entry.target);
        }
      });
    },
    {
      threshold: 0.12,
      rootMargin: "0px 0px -30px 0px",
    }
  );

  targets.forEach((el) => observer.observe(el));
}

/**
 * 4. 遊び心ギミック：スクロールに連動して5つのピースが集まり「青い星」が完成する演出
 */
function initBlueStarScroll() {
  const overlay = document.getElementById("blueStarOverlay");
  const pieces = overlay ? overlay.querySelectorAll(".star-piece") : [];

  if (!overlay || !pieces.length) return;

  // 初期状態（scroll = 0%）：ビューポート幅・高さに対する割合（vw / vh 比率）で配置
  const scatteredOffsets = [
    { vx: -0.26, vy: -0.38, rot: -140, scale: 1.15, arcX: -0.05, arcY: -0.03 }, // 左上
    { vx: -0.04, vy: -0.44, rot: 110, scale: 1.08, arcX: 0.04, arcY: -0.02 },   // 上中央寄り
    { vx: -0.34, vy: -0.14, rot: -160, scale: 1.12, arcX: 0.06, arcY: 0.03 },   // 左中段
    { vx: -0.22, vy: 0.02, rot: 150, scale: 1.1, arcX: -0.04, arcY: 0.02 },     // 左下寄り
    { vx: -0.1, vy: -0.22, rot: -115, scale: 1.08, arcX: 0.05, arcY: -0.03 },   // 中央寄り
  ];

  // ファーストビューで外側からシュッと飛び込むイントロ演出用
  let introProgress = 0;
  const introStart = performance.now();
  const introDuration = 820;

  const updateStar = () => {
    const scrollHeight = document.documentElement.scrollHeight;
    const vh = window.innerHeight;
    const vw = window.innerWidth;
    const maxScroll = scrollHeight - vh;

    // 分母が0以下（1画面に収まる大画面など）の場合は最初から完成扱い
    const rawProgress =
      maxScroll <= 0 ? 1 : Math.min(1, Math.max(0, window.scrollY / maxScroll));

    const isComplete = rawProgress >= 0.98 || maxScroll - window.scrollY <= 4;

    // スクロール0%付近では呼吸アニメーションを表示
    if (rawProgress < 0.04 && !isComplete) {
      overlay.classList.add("is-hero-active");
    } else {
      overlay.classList.remove("is-hero-active");
    }

    if (isComplete) {
      // 全5ピースを確実に完成座標(0,0,0deg,scale=1)へ揃え、メッセージと同時に完成させる
      pieces.forEach((piece) => {
        piece.style.transform = "translate(0px, 0px) rotate(0deg) scale(1)";
        piece.style.opacity = "1";
      });
      overlay.classList.add("is-complete");
      return;
    }

    overlay.classList.remove("is-complete");

    // 0.0 〜 0.98 を 0.0 〜 1.0 に正規化してイージング
    const normalized = Math.min(1, rawProgress / 0.98);
    const eased = 1 - Math.pow(1 - normalized, 3);
    const remaining = 1 - eased;
    const introBoost = 1 + (1 - introProgress) * 0.3;

    pieces.forEach((piece, index) => {
      const start = scatteredOffsets[index % scatteredOffsets.length];
      const arc = Math.sin(normalized * Math.PI);

      const tx =
        start.vx * vw * introBoost * remaining + start.arcX * vw * arc;
      const ty =
        start.vy * vh * introBoost * remaining + start.arcY * vh * arc;
      const rot = start.rot * remaining;
      const scale = start.scale + (1 - start.scale) * eased;
      const opacity = (0.76 + 0.24 * eased) * (0.3 + 0.7 * introProgress);

      piece.style.transform = `translate(${tx.toFixed(1)}px, ${ty.toFixed(1)}px) rotate(${rot.toFixed(1)}deg) scale(${scale.toFixed(3)})`;
      piece.style.opacity = opacity.toFixed(2);
    });
  };

  const runIntro = (now) => {
    const t = Math.min(1, (now - introStart) / introDuration);
    introProgress = 1 - Math.pow(1 - t, 3);
    updateStar();
    if (t < 1) {
      window.requestAnimationFrame(runIntro);
    }
  };
  window.requestAnimationFrame(runIntro);

  let ticking = false;
  window.addEventListener(
    "scroll",
    () => {
      if (!ticking) {
        window.requestAnimationFrame(() => {
          updateStar();
          ticking = false;
        });
        ticking = true;
      }
    },
    { passive: true }
  );

  window.addEventListener("resize", updateStar);
  updateStar();
}

/**
 * 5. 隠し要素（イースターエッグ）：長押し（2秒）または下に引っ張ると開く旅行ギャラリー
 */
function initSecretGallery() {
  const trigger = document.getElementById("secretTrigger");
  const progressBar = document.getElementById("secretProgressBar");
  const modal = document.getElementById("travelModal");
  const closeBtn = document.getElementById("travelModalClose");
  const backdrop = document.getElementById("travelModalBackdrop");

  if (!trigger || !progressBar || !modal) return;

  const holdDuration = 2000;
  let rafId = null;
  let startTime = 0;
  let startY = 0;
  let isHolding = false;

  const openModal = () => {
    modal.hidden = false;
    document.body.style.overflow = "hidden";
    resetHold();
  };

  const closeModal = () => {
    modal.hidden = true;
    document.body.style.overflow = "";
  };

  const resetHold = () => {
    isHolding = false;
    trigger.classList.remove("is-holding");
    trigger.style.transform = "";
    progressBar.style.width = "0%";
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
  };

  const stepHold = (now) => {
    if (!isHolding) return;
    const elapsed = now - startTime;
    const ratio = Math.min(1, elapsed / holdDuration);
    progressBar.style.width = `${(ratio * 100).toFixed(1)}%`;

    if (ratio >= 1) {
      openModal();
      return;
    }
    rafId = requestAnimationFrame(stepHold);
  };

  const beginHold = (event) => {
    isHolding = true;
    startTime = performance.now();
    startY = event.clientY || 0;
    trigger.classList.add("is-holding");
    rafId = requestAnimationFrame(stepHold);
  };

  const moveHold = (event) => {
    if (!isHolding) return;
    const dy = Math.max(0, (event.clientY || 0) - startY);
    const clampedDy = Math.min(48, dy);
    trigger.style.transform = `translateY(${clampedDy * 0.4}px)`;

    // 下に40px以上引っ張ったら即座にゲージ完了→開く
    if (dy >= 40) {
      progressBar.style.width = "100%";
      openModal();
    }
  };

  trigger.addEventListener("pointerdown", beginHold);
  window.addEventListener("pointermove", moveHold);
  window.addEventListener("pointerup", resetHold);
  window.addEventListener("pointercancel", resetHold);

  // キーボード操作（Enter / Space で開く）
  trigger.addEventListener("keydown", (event) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      openModal();
    }
  });

  if (closeBtn) closeBtn.addEventListener("click", closeModal);
  if (backdrop) backdrop.addEventListener("click", closeModal);
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !modal.hidden) {
      closeModal();
    }
  });
}

/**
 * 6. 隠しミニゲーム：Star Catcher（流れ星キャッチ）
 * 20秒で100点を目指すCanvasミニゲーム。ライト／ダークモード配色と連動。
 */
function initStarCatcherGame() {
  const starOverlay = document.getElementById("blueStarOverlay");
  const modal = document.getElementById("starCatcherModal");
  const backdrop = document.getElementById("scBackdrop");
  const closeBtn = document.getElementById("scCloseBtn");
  const resultCloseBtn = document.getElementById("scResultCloseBtn");
  const startBtn = document.getElementById("scStartBtn");
  const retryBtn = document.getElementById("scRetryBtn");
  const startOverlay = document.getElementById("scStartOverlay");
  const resultOverlay = document.getElementById("scResultOverlay");
  const resultBadge = document.getElementById("scResultBadge");
  const resultScoreEl = document.getElementById("scResultScore");
  const resultMsgEl = document.getElementById("scResultMessage");
  const timeEl = document.getElementById("scTime");
  const scoreEl = document.getElementById("scScore");
  const boardEl = document.getElementById("scBoard");
  const canvas = document.getElementById("scCanvas");

  if (!starOverlay || !modal || !canvas || !boardEl) return;

  const ctx = canvas.getContext("2d");
  const W = canvas.width;
  const H = canvas.height;

  const GAME_DURATION = 20;
  const CLEAR_SCORE = 80;
  const SUPER_SCORE = 101;

  let running = false;
  let rafId = null;
  let lastTime = 0;
  let timeLeft = GAME_DURATION;
  let score = 0;
  let spawnTimer = 0;
  let stars = [];
  let popups = [];
  let keys = { left: false, right: false };

  const basket = { x: W / 2, y: H - 36, w: 92, h: 18 };

  const isDarkMode = () =>
    document.documentElement.getAttribute("data-theme") === "dark";

  const drawStarShape = (x, y, r, color) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.beginPath();
    for (let i = 0; i < 5; i++) {
      const outer = (i * 4 * Math.PI) / 5 - Math.PI / 2;
      const inner = outer + (2 * Math.PI) / 10;
      if (i === 0) ctx.moveTo(Math.cos(outer) * r, Math.sin(outer) * r);
      else ctx.lineTo(Math.cos(outer) * r, Math.sin(outer) * r);
      ctx.lineTo(Math.cos(inner) * r * 0.45, Math.sin(inner) * r * 0.45);
    }
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.shadowColor = color;
    ctx.shadowBlur = 10;
    ctx.fill();
    // 夕景背景でもはっきり見えるよう、細い縁取りを追加
    ctx.shadowBlur = 0;
    ctx.lineWidth = 1.4;
    ctx.strokeStyle = isDarkMode()
      ? "rgba(255, 255, 255, 0.55)"
      : "rgba(15, 23, 42, 0.55)";
    ctx.stroke();
    ctx.restore();
  };

  const spawnStar = () => {
    const roll = Math.random();
    const dark = isDarkMode();
    let type = "small";
    let points = 1;
    let r = 10;
    let speed = 135 + Math.random() * 65;
    let color = dark ? "#38BDF8" : "#FFFFFF";

    if (roll > 0.78) {
      type = "orange";
      points = 5;
      r = 11;
      speed = 235 + Math.random() * 75;
      color = "#F97316";
    } else if (roll > 0.4) {
      type = "large";
      points = 3;
      r = 16;
      speed = 155 + Math.random() * 55;
      color = dark ? "#FFFFFF" : "#0284C7";
    }

    stars.push({
      x: 24 + Math.random() * (W - 48),
      y: -20,
      r,
      speed,
      points,
      color,
      type,
    });
  };

  const render = () => {
    ctx.clearRect(0, 0, W, H);

    // 落ちてくる星を描画
    stars.forEach((s) => drawStarShape(s.x, s.y, s.r, s.color));

    // かご（キャッチャー）を描画
    ctx.save();
    ctx.fillStyle = "#F97316";
    ctx.shadowColor = "rgba(249, 115, 22, 0.5)";
    ctx.shadowBlur = 8;
    ctx.beginPath();
    ctx.roundRect(basket.x - basket.w / 2, basket.y - basket.h / 2, basket.w, basket.h, 9);
    ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.45)";
    ctx.beginPath();
    ctx.roundRect(basket.x - basket.w / 2 + 8, basket.y - basket.h / 2 + 3, basket.w - 16, 4, 2);
    ctx.fill();
    ctx.restore();

    // 得点ポップアップ
    popups.forEach((p) => {
      ctx.save();
      ctx.globalAlpha = Math.max(0, p.life);
      ctx.font = "bold 18px sans-serif";
      ctx.textAlign = "center";
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = "rgba(15, 23, 42, 0.78)";
      ctx.strokeText(`+${p.points}`, p.x, p.y);
      ctx.fillStyle = p.color;
      ctx.fillText(`+${p.points}`, p.x, p.y);
      ctx.restore();
    });
  };

  const finishGame = () => {
    running = false;
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
    timeEl.textContent = "0";
    resultScoreEl.textContent = String(score);
    if (score >= SUPER_SCORE) {
      resultBadge.textContent = "AMAZING!!";
      resultBadge.classList.remove("is-retry");
      resultMsgEl.textContent = "すごい！！101点超えの圧巻スコア！横浜の空の星をほとんど独り占めですね✨";
    } else if (score >= CLEAR_SCORE) {
      resultBadge.textContent = "CLEAR!";
      resultBadge.classList.remove("is-retry");
      resultMsgEl.textContent = "おめでとうございます！80点クリア達成！101点超えにも挑戦してみてください！";
    } else {
      resultBadge.textContent = "RETRY?";
      resultBadge.classList.add("is-retry");
      resultMsgEl.textContent = `あと ${CLEAR_SCORE - score} 点でクリア！もう一回挑戦しよう！`;
    }
    resultOverlay.hidden = false;
  };

  const loop = (now) => {
    if (!running) return;
    const dt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;

    timeLeft = Math.max(0, timeLeft - dt);
    timeEl.textContent = Math.ceil(timeLeft).toString();

    if (timeLeft <= 0) {
      finishGame();
      return;
    }

    // キーボード操作
    const moveSpeed = 380;
    if (keys.left) basket.x -= moveSpeed * dt;
    if (keys.right) basket.x += moveSpeed * dt;
    basket.x = Math.max(basket.w / 2, Math.min(W - basket.w / 2, basket.x));

    // 星の出現
    spawnTimer -= dt;
    if (spawnTimer <= 0) {
      spawnStar();
      spawnTimer = 0.28 + Math.random() * 0.14;
    }

    // 星の更新と当たり判定
    for (let i = stars.length - 1; i >= 0; i--) {
      const s = stars[i];
      s.y += s.speed * dt;

      const hitY = s.y + s.r >= basket.y - basket.h / 2 && s.y - s.r <= basket.y + basket.h / 2;
      const hitX = s.x + s.r >= basket.x - basket.w / 2 && s.x - s.r <= basket.x + basket.w / 2;

      if (hitX && hitY) {
        score += s.points;
        scoreEl.textContent = String(score);
        popups.push({ x: s.x, y: basket.y - 18, points: s.points, color: s.color, life: 1 });
        stars.splice(i, 1);
      } else if (s.y - s.r > H) {
        stars.splice(i, 1);
      }
    }

    // ポップアップ更新
    for (let i = popups.length - 1; i >= 0; i--) {
      popups[i].y -= 42 * dt;
      popups[i].life -= dt * 1.4;
      if (popups[i].life <= 0) popups.splice(i, 1);
    }

    render();
    rafId = requestAnimationFrame(loop);
  };

  const startGame = () => {
    running = true;
    timeLeft = GAME_DURATION;
    score = 0;
    spawnTimer = 0.1;
    stars = [];
    popups = [];
    basket.x = W / 2;
    timeEl.textContent = String(GAME_DURATION);
    scoreEl.textContent = "0";
    startOverlay.hidden = true;
    resultOverlay.hidden = true;
    lastTime = performance.now();
    rafId = requestAnimationFrame(loop);
  };

  const openModal = () => {
    modal.hidden = false;
    document.body.style.overflow = "hidden";
    running = false;
    timeEl.textContent = String(GAME_DURATION);
    scoreEl.textContent = "0";
    startOverlay.hidden = false;
    resultOverlay.hidden = true;
    stars = [];
    popups = [];
    basket.x = W / 2;
    render();
  };

  const closeModal = () => {
    running = false;
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
    modal.hidden = true;
    document.body.style.overflow = "";
  };

  const updateBasketFromClientX = (clientX) => {
    const rect = canvas.getBoundingClientRect();
    const scaleX = W / Math.max(1, rect.width);
    const x = (clientX - rect.left) * scaleX;
    basket.x = Math.max(basket.w / 2, Math.min(W - basket.w / 2, x));
  };

  boardEl.addEventListener("pointermove", (e) => {
    if (!running) return;
    updateBasketFromClientX(e.clientX);
  });

  boardEl.addEventListener(
    "touchmove",
    (e) => {
      if (!running || !e.touches.length) return;
      e.preventDefault();
      updateBasketFromClientX(e.touches[0].clientX);
    },
    { passive: false }
  );

  document.addEventListener("keydown", (e) => {
    if (e.key === "ArrowLeft") keys.left = true;
    if (e.key === "ArrowRight") keys.right = true;
    if (e.key === "Escape" && !modal.hidden) closeModal();
  });

  document.addEventListener("keyup", (e) => {
    if (e.key === "ArrowLeft") keys.left = false;
    if (e.key === "ArrowRight") keys.right = false;
  });

  starOverlay.addEventListener("click", () => {
    if (starOverlay.classList.contains("is-complete")) {
      openModal();
    }
  });

  if (startBtn) startBtn.addEventListener("click", startGame);
  if (retryBtn) retryBtn.addEventListener("click", startGame);
  if (closeBtn) closeBtn.addEventListener("click", closeModal);
  if (resultCloseBtn) resultCloseBtn.addEventListener("click", closeModal);
  if (backdrop) backdrop.addEventListener("click", closeModal);
}
