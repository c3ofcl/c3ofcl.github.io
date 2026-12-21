document.addEventListener("DOMContentLoaded", () => {
  // localStorage が使えない環境でもエラーが出ないためのヘルパー
  const safeStorage = {
    get(key, fallback) {
      try {
        const value = localStorage.getItem(key);
        return value !== null ? value : fallback;
      } catch {
        return fallback;
      }
    },
    set(key, value) {
      try {
        localStorage.setItem(key, value);
      } catch {
        // 保存できない環境では無視
      }
    }
  };

  // 制作実績データ
  const WORKS_DATA = [
    {
      id: 1,
      title: "sample1",
      category: "web",
      categoryLabel: "Web",
      year: "2026年12月",
      thumbClass: "thumb-web1",
      thumbText: "FLOWER\nSHOP ★",
      summary: "淡い水色と花柄モチーフで仕上げたトップページ。",
      detail: "HTMLとCSSのテーブルレイアウトで制作しました。どのブラウザでも崩れないように固定幅760pxで設計しています。営業日カレンダーも手書きで更新しやすい構造にしました。"
    },
    {
      id: 2,
      title: "sample2",
      category: "web",
      categoryLabel: "Web",
      year: "2026年12月",
      thumbClass: "thumb-web2",
      thumbText: "CAFE\nKOMOREBI",
      summary: "オレンジ系のあたたかい雰囲気のメニュー紹介サイト。",
      detail: "ランチメニューやアクセスマップを1ページにまとめたシンプルなサイトです。画像の読み込みを軽くするために色数を減らして最適化しました。"
    },
    {
      id: 3,
      title: "sample3",
      category: "banner",
      categoryLabel: "バナー",
      year: "2026年12月",
      thumbClass: "thumb-banner",
      thumbText: "200×40\nBANNER",
      summary: "パステル系のドット・ストライプ柄バナー10点セット。",
      detail: "個人サイト様向けに作った200×40pxと88×31pxのフリー素材バナーです。文字が見やすくなるように白い縁取りを入れています。"
    },
    {
      id: 4,
      title: "sample4",
      category: "script",
      categoryLabel: "JS",
      year: "2026年12月",
      thumbClass: "thumb-script",
      thumbText: "JS SCRIPT\n★CLOCK★",
      summary: "今このページでも動いている軽量JavaScriptです。",
      detail: "マウスを動かした跡に星が出るエフェクトと、時間帯で挨拶が変わるデジタル時計をセットにしました。左メニューからON/OFFの切り替えもできます。"
    }
  ];

  // 1. 時間帯あいさつ＆リアルタイム時計
  const greetingText = document.getElementById("greeting-text");
  const currentClock = document.getElementById("current-clock");

  function updateClock() {
    const now = new Date();
    const hour = now.getHours();
    let msg = "こんにちは！";
    if (hour >= 5 && hour < 11) {
      msg = "おはようございます！";
    } else if (hour >= 18 || hour < 5) {
      msg = "こんばんは！夜更かしさんですね☆";
    }
    greetingText.textContent = msg;

    const pad = (n) => String(n).padStart(2, "0");
    const dateStr = `${now.getFullYear()}/${pad(now.getMonth() + 1)}/${pad(now.getDate())}`;
    const timeStr = `${pad(hour)}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`;
    currentClock.textContent = `${dateStr} ${timeStr}`;
  }
  updateClock();
  setInterval(updateClock, 1000);

  // 2. アクセスカウンター＆キリ番判定
  const counterEl = document.getElementById("access-counter");
  const kiribanEl = document.getElementById("kiriban-alert");
  let accessCount = Number(safeStorage.get("retro_portfolio_hits", "4820"));
  if (!Number.isFinite(accessCount)) accessCount = 4820;
  accessCount += 1;
  safeStorage.set("retro_portfolio_hits", String(accessCount));
  counterEl.textContent = String(accessCount).padStart(6, "0");

  if (accessCount % 100 === 0) {
    kiribanEl.textContent = `★☆ おめでとうございます！キリ番 ${accessCount} Hit を踏みました！BBSで報告してね♪ ☆★`;
    kiribanEl.classList.remove("hidden");
  }

  // 3. Web拍手ボタン
  const clapBtn = document.getElementById("clap-btn");
  const clapCountEl = document.getElementById("clap-count");
  const clapMsgEl = document.getElementById("clap-message");
  const clapMessages = [
    "パチパチありがとうございます！",
    "うれしいです！(≧▽≦)",
    "制作の励みになります♪",
    "お茶でも飲んでいってください〜",
    "今日はいいことありそうです☆"
  ];
  let clapCount = Number(safeStorage.get("retro_portfolio_claps", "128"));
  if (!Number.isFinite(clapCount)) clapCount = 128;
  clapCountEl.textContent = String(clapCount);

  clapBtn.addEventListener("click", () => {
    clapCount += 1;
    safeStorage.set("retro_portfolio_claps", String(clapCount));
    clapCountEl.textContent = String(clapCount);
    const randomMsg = clapMessages[Math.floor(Math.random() * clapMessages.length)];
    clapMsgEl.textContent = randomMsg;
  });

  // 4. バナータグをクリックしたら全選択
  const bannerCode = document.getElementById("banner-code");
  bannerCode.addEventListener("click", () => {
    bannerCode.select();
  });

  // 5. Works 一覧描画・フィルター・詳細モーダル
  const worksTbody = document.getElementById("works-tbody");
  const filterBtns = document.querySelectorAll(".filter-btn");
  const modal = document.getElementById("detail-modal");
  const modalTitle = document.getElementById("modal-title");
  const modalThumb = document.getElementById("modal-thumb");
  const modalMeta = document.getElementById("modal-meta");
  const modalDesc = document.getElementById("modal-desc");
  const modalClose = document.getElementById("modal-close");
  const modalCloseBtn = document.getElementById("modal-close-btn");

  function openModal(item) {
    modalTitle.textContent = `作品詳細 - ${item.title}`;
    modalThumb.className = `thumb modal-thumb ${item.thumbClass}`;
    modalThumb.innerText = item.thumbText;
    modalMeta.textContent = `カテゴリ：${item.categoryLabel} ／ 制作時期：${item.year}`;
    modalDesc.textContent = item.detail;
    modal.classList.remove("hidden");
  }

  function closeModal() {
    modal.classList.add("hidden");
  }

  modalClose.addEventListener("click", closeModal);
  modalCloseBtn.addEventListener("click", closeModal);
  modal.addEventListener("click", (e) => {
    if (e.target === modal) closeModal();
  });

  function renderWorks(category) {
    worksTbody.textContent = "";
    const filtered = category === "all"
      ? WORKS_DATA
      : WORKS_DATA.filter((item) => item.category === category);

    filtered.forEach((item) => {
      const tr = document.createElement("tr");

      // サムネイル列
      const tdThumb = document.createElement("td");
      const thumbDiv = document.createElement("div");
      thumbDiv.className = `thumb ${item.thumbClass}`;
      thumbDiv.innerText = item.thumbText;
      tdThumb.appendChild(thumbDiv);

      // タイトル＆コメント列
      const tdInfo = document.createElement("td");
      const catSpan = document.createElement("span");
      catSpan.className = "work-cat-label";
      catSpan.textContent = item.categoryLabel;

      const titleStrong = document.createElement("strong");
      titleStrong.textContent = item.title;

      const br = document.createElement("br");
      const summarySpan = document.createElement("span");
      summarySpan.className = "tiny-note";
      summarySpan.textContent = `${item.summary}（${item.year}）`;

      tdInfo.append(catSpan, titleStrong, br, summarySpan);

      // 詳細ボタン列
      const tdAction = document.createElement("td");
      tdAction.className = "center";
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "retro-btn";
      btn.textContent = "見る";
      btn.addEventListener("click", () => openModal(item));
      tdAction.appendChild(btn);

      tr.append(tdThumb, tdInfo, tdAction);
      worksTbody.appendChild(tr);
    });
  }

  filterBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      filterBtns.forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      renderWorks(btn.dataset.category);
    });
  });

  renderWorks("all");

  // 6. BBS（ひとこと掲示板）
  const DEFAULT_POSTS = [
    {
      id: 2,
      name: "dummy1",
      date: "2026/12/21 14:57",
      body: "通りすがりです！また遊びに来ます。"
    },
    {
      id: 1,
      name: "dummy2",
      date: "2026/12/21 14:58",
      body: "サイト開設おめでとうございます！"
    }
  ];

  const bbsForm = document.getElementById("bbs-form");
  const bbsNameInput = document.getElementById("bbs-name");
  const bbsBodyInput = document.getElementById("bbs-body");
  const bbsListEl = document.getElementById("bbs-list");

  function loadPosts() {
    try {
      const saved = JSON.parse(safeStorage.get("retro_portfolio_bbs", "null"));
      if (Array.isArray(saved) && saved.length > 0) return saved;
    } catch {
      // パース失敗時は初期データへ
    }
    return DEFAULT_POSTS;
  }

  let bbsPosts = loadPosts();

  function renderBbs() {
    bbsListEl.textContent = "";
    bbsPosts.forEach((post) => {
      const box = document.createElement("div");
      box.className = "bbs-post";

      const header = document.createElement("div");
      header.className = "bbs-post-header";

      const numSpan = document.createElement("span");
      numSpan.textContent = `[No.${post.id}] `;

      const nameSpan = document.createElement("span");
      nameSpan.className = "bbs-post-name";
      nameSpan.textContent = post.name;

      const dateSpan = document.createElement("span");
      dateSpan.textContent = ` （${post.date}）`;

      header.append(numSpan, nameSpan, dateSpan);

      const body = document.createElement("p");
      body.className = "bbs-post-body";
      body.textContent = post.body;

      box.append(header, body);
      bbsListEl.appendChild(box);
    });
  }

  bbsForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const name = bbsNameInput.value.trim() || "名無しの訪問者";
    const body = bbsBodyInput.value.trim();
    if (!body) {
      alert("メッセージを入力してください！");
      return;
    }
    const now = new Date();
    const pad = (n) => String(n).padStart(2, "0");
    const dateStr = `${now.getFullYear()}/${pad(now.getMonth() + 1)}/${pad(now.getDate())} ${pad(now.getHours())}:${pad(now.getMinutes())}`;
    const nextId = bbsPosts.reduce((max, p) => Math.max(max, p.id), 0) + 1;

    bbsPosts.unshift({ id: nextId, name, date: dateStr, body });
    safeStorage.set("retro_portfolio_bbs", JSON.stringify(bbsPosts));
    bbsBodyInput.value = "";
    renderBbs();
  });

  renderBbs();

  // 7. ダミーリンク・メールフォーム
  document.querySelectorAll(".dummy-link").forEach((link) => {
    link.addEventListener("click", (e) => {
      e.preventDefault();
      alert("※これは相互リンクのサンプル表示です。");
    });
  });

  const mailForm = document.getElementById("mail-form");
  mailForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const name = document.getElementById("mail-name").value.trim();
    const body = document.getElementById("mail-body").value.trim();
    if (!name || !body) {
      alert("お名前とご用件を入力してください！");
      return;
    }
    alert(`${name}様、メッセージありがとうございます！\n送信しました（※デモのため実際には送信されません）。`);
    mailForm.reset();
  });

  // 8. 右クリック禁止アラート（ON/OFF切替可能）
  const protectToggle = document.getElementById("protect-toggle");
  document.addEventListener("contextmenu", (e) => {
    if (!protectToggle.checked) return;
    e.preventDefault();
    alert("右クリックは禁止です！（無断転載・直リン厳禁）\n※左メニューの「サイト設定」からOFFにできます。");
  });

  // 9. マウス追従キラキラ（ON/OFF切替可能）
  const sparkleToggle = document.getElementById("sparkle-toggle");
  const sparkleChars = ["★", "☆", "♪", "＋", "・"];
  const sparkleColors = ["#ff3399", "#3399ff", "#ffaa00", "#33cc66", "#cc33ff"];
  let lastSparkleTime = 0;

  document.addEventListener("mousemove", (e) => {
    if (!sparkleToggle.checked) return;
    const now = Date.now();
    if (now - lastSparkleTime < 65) return;
    lastSparkleTime = now;

    const star = document.createElement("span");
    star.className = "sparkle-particle";
    star.textContent = sparkleChars[Math.floor(Math.random() * sparkleChars.length)];
    star.style.color = sparkleColors[Math.floor(Math.random() * sparkleColors.length)];
    star.style.left = `${e.clientX + 6}px`;
    star.style.top = `${e.clientY + 6}px`;
    document.body.appendChild(star);

    const driftX = (Math.random() - 0.5) * 30;
    const driftY = 18 + Math.random() * 24;
    requestAnimationFrame(() => {
      star.style.transform = `translate(${driftX}px, ${driftY}px)`;
      star.style.opacity = "0";
    });

    setTimeout(() => {
      star.remove();
    }, 680);
  });

  // 10. TOPへ戻る（あえてスムースにせず瞬時ジャンプ）
  const toTopLink = document.getElementById("to-top-link");
  toTopLink.addEventListener("click", (e) => {
    e.preventDefault();
    window.scrollTo(0, 0);
  });
});
