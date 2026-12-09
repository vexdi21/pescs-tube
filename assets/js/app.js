/* PesCs Tube — приложение. Роутер на хешах, никаких сборщиков. */
(function () {
  "use strict";

  const Store = window.PescsTubeStore;
  const CFG = window.PESCS_CONFIG || {};
  const app = document.getElementById("app");

  /* --------------------------------------------------------------- утилиты */

  const esc = (s) =>
    String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  const plural = (n, one, few, many) => {
    n = Math.abs(n) % 100;
    const n1 = n % 10;
    if (n > 10 && n < 20) return many;
    if (n1 > 1 && n1 < 5) return few;
    if (n1 === 1) return one;
    return many;
  };

  const num = (n) => new Intl.NumberFormat("ru-RU").format(n || 0);
  const viewsLabel = (n) => num(n) + " " + plural(n, "просмотр", "просмотра", "просмотров");
  const commentsLabel = (n) => num(n) + " " + plural(n, "комментарий", "комментария", "комментариев");
  const pad = (n) => String(n).padStart(3, "0");

  const fmtDate = (ts) => {
    const d = new Date(ts);
    return d.toLocaleDateString("ru-RU", { day: "2-digit", month: "short" }).replace(".", "");
  };

  const timeAgo = (ts) => {
    const mins = Math.floor((Date.now() - ts) / 60000);
    if (mins < 1) return "только что";
    if (mins < 60) return mins + " мин назад";
    const h = Math.floor(mins / 60);
    if (h < 24) return h + " " + plural(h, "час", "часа", "часов") + " назад";
    const d = Math.floor(h / 24);
    if (d < 7) return d + " " + plural(d, "день", "дня", "дней") + " назад";
    return fmtDate(ts);
  };

  const initialOf = (name) => {
    const parts = String(name || "?").trim().split(/\s+/);
    return ((parts[0] || "?")[0] + (parts[1] ? parts[1][0] : "")).toUpperCase();
  };

  const AV_COLORS = ["#d8340a", "#2e5b4c", "#25427e", "#6b2f4e", "#0f6a6a", "#5a3b1e", "#3d4a1c"];
  const avColor = (seed) => {
    let h = 0;
    const s = String(seed || "x");
    for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
    return AV_COLORS[h % AV_COLORS.length];
  };

  const PALS = [
    ["#e23a0b", "#fff3e6"],
    ["#f0c33c", "#17140f"],
    ["#17140f", "#f0c33c"],
    ["#2e5b4c", "#f1e8d6"],
    ["#d9cdb8", "#17140f"],
    ["#25427e", "#f2e7cf"],
    ["#e9a6bf", "#17140f"],
    ["#0f6a6a", "#efe4cf"]
  ];
  const palette = (seed) => {
    let h = 0;
    const s = String(seed || "x");
    for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
    return PALS[h % PALS.length];
  };

  const isFresh = (v) => Date.now() - v.createdAt < 24 * 3600e3;
  const postAgo = (ts) => Date.now() - ts < 86400e3;

  /* ------------------------------------------------------------------ иконки */

  const ICONS = {
    play: '<path d="M8 5.2 19 12 8 18.8z" fill="currentColor" stroke="none"/>',
    feed: '<rect x="3.5" y="3.5" width="6.5" height="6.5"/><rect x="14" y="3.5" width="6.5" height="6.5"/><rect x="3.5" y="14" width="6.5" height="6.5"/><rect x="14" y="14" width="6.5" height="6.5"/>',
    heart: '<path d="M12 20.2S4.4 15.4 4.4 10.3A4.1 4.1 0 0 1 12 7.6a4.1 4.1 0 0 1 7.6 2.7c0 5.1-7.6 9.9-7.6 9.9z"/>',
    clock: '<circle cx="12" cy="12" r="8.6"/><path d="M12 7.2v5l3.2 2"/>',
    upload: '<path d="M12 16.5V4.6"/><path d="m7.4 9.2 4.6-4.6 4.6 4.6"/><path d="M4.4 16.4v2.4a1.2 1.2 0 0 0 1.2 1.2h12.8a1.2 1.2 0 0 0 1.2-1.2v-2.4"/>',
    dice: '<rect x="3.5" y="3.5" width="17" height="17" rx="2.4"/><circle cx="8.4" cy="8.4" r="1.25" fill="currentColor" stroke="none"/><circle cx="15.6" cy="8.4" r="1.25" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.25" fill="currentColor" stroke="none"/><circle cx="8.4" cy="15.6" r="1.25" fill="currentColor" stroke="none"/><circle cx="15.6" cy="15.6" r="1.25" fill="currentColor" stroke="none"/>',
    search: '<circle cx="11" cy="11" r="6.8"/><path d="m16.4 16.4 4.1 4.1"/>',
    moon: '<path d="M20.2 14.8A8.7 8.7 0 1 1 9.2 3.8a6.9 6.9 0 0 0 11 11z"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2.6v2M12 19.4v2M2.6 12h2M19.4 12h2M5.2 5.2l1.4 1.4M17.4 17.4l1.4 1.4M18.8 5.2l-1.4 1.4M6.6 17.4l-1.4 1.4"/>',
    user: '<circle cx="12" cy="8.2" r="3.9"/><path d="M4.4 20.6c0-3.9 3.5-5.9 7.6-5.9s7.6 2 7.6 5.9"/>',
    share: '<path d="M14 4.2h5.8V10"/><path d="M19.8 4.2 10.6 13.4"/><path d="M19.8 13.6v6.2H4.2V4.2h6.2"/>',
    thumbUp: '<path d="M7.2 20.6V10l4.6-6.6 1 1v5.6h5.6a1.9 1.9 0 0 1 1.9 2.2l-1.1 6.6a1.9 1.9 0 0 1-1.9 1.8z"/><path d="M3.2 9.6h3.4v11H3.2z"/>',
    thumbDown: '<g transform="rotate(180 12 12)"><path d="M7.2 20.6V10l4.6-6.6 1 1v5.6h5.6a1.9 1.9 0 0 1 1.9 2.2l-1.1 6.6a1.9 1.9 0 0 1-1.9 1.8z"/><path d="M3.2 9.6h3.4v11H3.2z"/></g>',
    comment: '<path d="M20.6 11.8a7.8 7.8 0 0 1-7.8 7.8H7.4L3.4 22.6v-6.1a7.8 7.8 0 0 1 4-6.9V9.4a7.8 7.8 0 0 1 7.8-6.8h1.4a4 4 0 0 1 4 4z"/>',
    trash: '<path d="M4 7.2h16"/><path d="M9.2 7.2V4.8h5.6v2.4"/><path d="m6.2 7.2 1 13h9.6l1-13"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    check: '<path d="m5 12.4 4.6 4.6L19 7.4"/>',
    film: '<rect x="3.2" y="4.2" width="17.6" height="15.6" rx="1"/><path d="M7.2 4.2v15.6M16.8 4.2v15.6M3.2 9h4M3.2 15h4M16.8 9h4M16.8 15h4"/>',
    arrow: '<path d="M4 12h15"/><path d="m13.4 6.4 5.6 5.6-5.6 5.6"/>',
    logout: '<path d="M10.4 4.2H5.2v15.6h5.2"/><path d="m15.4 8.2 3.8 3.8-3.8 3.8"/><path d="M19.2 12H9.4"/>',
    refresh: '<path d="M20 12a8 8 0 1 1-2.6-5.9"/><path d="M20.4 4v4.4H16"/>'
  };

  const icon = (name, cls) =>
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"' +
    (cls ? ' class="' + cls + '"' : "") + ">" + (ICONS[name] || "") + "</svg>";

  /* --------------------------------------------------------------- состояние */

  const S = {
    user: null,
    videos: [],
    counts: {},
    mine: {},
    later: [],
    q: "",
    sort: "new",
    theme: document.documentElement.dataset.theme || "day",
    route: { name: "feed", id: "" },
    authTab: "login",
    returnTo: "",
    cloudError: "",
    booted: false
  };

  /* ------------------------------------------------------------ vk-парсер */

  function parseVK(raw) {
    if (!raw) return null;
    const s = String(raw).trim();
    const iframe = s.match(/src\s*=\s*["']([^"']+)["']/i);
    const body = iframe ? iframe[1] : s;
    let oid = null;
    let id = null;
    let hash = "";

    const ext = body.match(/video_ext\.php[^#]*/i);
    if (ext) {
      const q = (ext[0].split("?")[1] || "").split("#")[0];
      q.split("&").forEach((pair) => {
        const [k, v] = pair.split("=");
        const val = decodeURIComponent(v || "");
        if (k === "oid") oid = val;
        else if (k === "id") id = val;
        else if (k === "hash") hash = val;
      });
    } else {
      const lm = body.match(/video(-?\d+)_(\d+)/);
      if (lm) {
        oid = lm[1];
        id = lm[2];
      }
      const hm = body.match(/[?&]hash=([A-Za-z0-9]+)/);
      if (hm) hash = hm[1];
    }
    if (!oid || !id) return null;
    return { oid, id, hash };
  }

  function vkSrc(vk) {
    if (!vk || !vk.oid || !vk.id) return "";
    return (
      "https://vk.com/video_ext.php?oid=" + encodeURIComponent(vk.oid) +
      "&id=" + encodeURIComponent(vk.id) +
      (vk.hash ? "&hash=" + encodeURIComponent(vk.hash) : "") +
      "&hd=2"
    );
  }

  /* ------------------------------------------------------------------ cover */

  function coverHTML(v, opts) {
    opts = opts || {};
    const [bg, fg] = palette(v.id || v.title);
    const kicker = opts.big ? "видео дня" : "Видео " + (opts.n ? "№" + pad(opts.n) : "");
    const dur = v.duration ? '<span class="cover__dur">' + esc(v.duration) + "</span>" : "";
    const flag = opts.flag && !opts.live ? '<span class="cover__flag">новое</span>' : "";
    const titleText = String(v.title || "Без названия");
    const scale = titleText.length <= 18 ? 16 : titleText.length <= 28 ? 13.2 : titleText.length <= 42 ? 10.8 : 9.5;
    const poster = v.thumb
      ? '<img class="cover__img" src="' + esc(v.thumb) + '" alt="" loading="lazy" referrerpolicy="no-referrer">'
      : '<span class="cover__poster" aria-hidden="true">' +
          '<span class="cover__kicker">' + esc(kicker) + "</span>" +
          (opts.big
            ? '<span class="cover__num">№' + pad(opts.n || 1) + "</span>"
            : '<span class="cover__title" style="font-size:clamp(15px,' + scale + 'cqw,46px)">' + esc(titleText) + "</span>") +
        "</span>";
    return (
      '<div class="cover' + (opts.mini ? " cover--mini" : "") + '" style="--cover-bg:' + bg + ";--cover-fg:" + fg + '">' +
        poster +
        '<span class="cover__scan"></span>' +
        '<span class="cover__reel"></span>' +
        flag +
        '<span class="cover__play">' + icon("play") + "</span>" +
        dur +
      "</div>"
    );
  }

  /* ------------------------------------------------------------------ карточки */

  function cardHTML(v, i) {
    return (
      '<a class="card" href="#/watch/' + esc(v.id) + '">' +
        '<div class="card__cover">' + coverHTML(v, { n: i + 1, flag: isFresh(v) }) + "</div>" +
        '<h3 class="card__title">' + esc(v.title) + "</h3>" +
        '<div class="card__meta"><b>' + esc(v.author) + '</b><span class="sep">/</span><span>' +
          viewsLabel(v.views) + '</span><span class="sep">/</span><span>' + timeAgo(v.createdAt) + "</span></div>" +
      "</a>"
    );
  }

  /* -------------------------------------------------------------------- shell */

  function ticker() {
    const items = [
      "PesCs Tube · видеохостинг",
      "рекомендаций: 0",
      "алгоритмы не работают и не просят",
      "видео: " + S.videos.length,
      "попкорн свой",
      "смотри до конца — там титры"
    ];
    const spans = items.map((t) => "<span>" + t + "</span>").join("");
    return '<div class="ticker" aria-hidden="true"><div class="ticker__track">' + spans + spans + "</div></div>";
  }

  function topbar() {
    const u = S.user;
    const me = u
      ? '<a class="userchip" href="#/profile" title="Профиль"><span class="avatar" style="background:' +
        avColor(u.id) + '">' + esc(initialOf(u.name)) + '</span><span class="userchip__name">' + esc(u.name) + "</span></a>"
      : '<a class="btn btn--primary btn--sm loginbtn" href="#/login">' + icon("user") + '<span class="loginbtn__t">Войти</span></a>';

    return (
      '<header class="topbar">' +
        '<div class="topbar__row">' +
          '<a class="logo" href="#/" data-act="logo" aria-label="PesCs Tube — на главную">' +
            '<span class="logo__mark">' + icon("play") + "</span>" +
            '<span class="logo__word">PesCs Tube</span>' +
          "</a>" +
          '<label class="search">' + icon("search") +
            '<input type="search" id="q" placeholder="Найти видео, друга, кота…" value="' + esc(S.q) + '" autocomplete="off" aria-label="Поиск по видео">' +
            "<kbd>/</kbd>" +
          "</label>" +
          '<div class="topbar__side">' +
            '<a class="chip" href="#/random">' + icon("dice") + " Рулетка</a>" +
            '<button class="iconbtn" type="button" data-act="theme" aria-label="Переключить тему">' + icon(S.theme === "night" ? "sun" : "moon") + "</button>" +
            me +
          "</div>" +
        "</div>" +
        ticker() +
      "</header>"
    );
  }

  function navLink(href, name, ic, label, count, active) {
    return (
      '<a class="nav__link' + (active ? " is-active" : "") + '" href="' + href + '">' +
        icon(ic) + "<span>" + label + "</span>" +
        (count != null ? '<span class="nav__count">' + count + "</span>" : "") +
      "</a>"
    );
  }

  function sidebar() {
    const r = S.route.name;
    const liked = Object.keys(S.mine).filter((k) => S.mine[k] === 1).length;
    const mine = S.user ? S.videos.filter((v) => v.authorId === S.user.id).length : 0;
    return (
      '<aside class="sidebar">' +
        '<nav class="nav" aria-label="Разделы">' +
          navLink("#/", "feed", "feed", "Лента", S.videos.length, r === "feed") +
          navLink("#/mine", "mine", "upload", "Мои видео", mine, r === "mine") +
          navLink("#/liked", "liked", "heart", "Понравилось", liked, r === "liked") +
          navLink("#/later", "later", "clock", "Посмотреть позже", S.later.length, r === "later") +
          navLink("#/random", "random", "dice", "Рулетка", null, false) +
          '<div class="nav__sep"></div>' +
          navLink("#/upload", "upload", "plus", "Загрузить видео", null, r === "upload") +
        "</nav>" +
        '<div class="side-block">' +
          '<div class="side-block__label">Статистика</div>' +
          '<div class="stat"><span>всего видео</span><b>' + S.videos.length + "</b></div>" +
          '<div class="stat"><span>мне нравится</span><b>' + liked + "</b></div>" +
          '<div class="stat"><span>отложено</span><b>' + S.later.length + "</b></div>" +
        "</div>" +
        '<div class="side-block">' +
          '<div class="side-block__label">Правила</div>' +
          '<p class="side-note">1. Кидай ссылку, а не файл.<br>2. Чужое не перезаливай.<br>3. Рекомендаций нет и не будет.</p>' +
        "</div>" +
        '<div class="side-block" style="margin-top:auto">' +
          '<p class="side-note">Плеер — VK Видео.<br>Хостинг — GitHub Pages.</p>' +
        "</div>" +
      "</aside>"
    );
  }

  function mobileNav() {
    const r = S.route.name;
    const items = [
      ["#/", "feed", "Лента", r === "feed"],
      ["#/random", "dice", "Рулетка", false],
      ["#/upload", "plus", "Загрузить", r === "upload"],
      ["#/later", "clock", "Позже", r === "later"],
      ["#/profile", "user", "Я", r === "profile"]
    ];
    return (
      '<nav class="mobilenav" aria-label="Мобильная навигация">' +
        items.map(([href, ic, label, active]) =>
          '<a href="' + href + '"' + (active ? ' class="is-active"' : "") + ">" + icon(ic) + "<span>" + label + "</span></a>"
        ).join("") +
      "</nav>"
    );
  }

  function footer() {
    return (
      '<footer class="footer">' +
        '<span><span class="footer__dot">●</span> PesCs Tube — видеохостинг</span>' +
        "<span>плеер: VK Видео / хостинг: GitHub Pages</span>" +
        "<span>рекомендаций: 0 / алгоритмов: 0</span>" +
      "</footer>"
    );
  }

  function shell(inner) {
    return topbar() + '<div class="shell">' + sidebar() + '<main class="main" id="main">' + inner + footer() + "</main></div>" + mobileNav();
  }

  /* --------------------------------------------------------------- фильтрация */

  function currentList() {
    let list = S.videos.slice();
    const q = S.q.trim().toLowerCase();
    if (q) {
      list = list.filter((v) =>
        (v.title + " " + v.author + " " + (v.tags || []).join(" ") + " " + (v.desc || "")).toLowerCase().includes(q)
      );
    }
    if (S.sort === "hot") list.sort((a, b) => (b.views || 0) - (a.views || 0));
    else if (S.sort === "new") list.sort((a, b) => b.createdAt - a.createdAt);
    else {
      for (let i = list.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [list[i], list[j]] = [list[j], list[i]];
      }
    }
    return list;
  }

  function emptyHTML(o) {
    return (
      '<div class="empty">' + icon("film", "empty__icon") +
        "<h2>" + o.title + "</h2>" +
        "<p>" + o.text + "</p>" +
        (o.cta ? '<a class="btn btn--primary" href="' + o.href + '">' + o.cta + "</a>" : "") +
        (o.extra || "") +
      "</div>"
    );
  }

  function resultsHTML(list) {
    if (!list.length) {
      if (S.q.trim()) {
        return emptyHTML({
          title: "Ничего не нашлось",
          text: "Даже обидного. Попробуй другое слово или просто полистай ленту.",
          cta: "Сбросить поиск",
          href: "#/"
        }).replace('href="#/"', 'href="#/" data-act="clear-q"');
      }
      return emptyHTML({
        title: "Пока пусто",
        text: "Ни одного видео. Это ненадолго — загрузи первое или попроси Толю, он любит такое.",
        cta: "Загрузить видео",
        href: "#/upload",
        extra: Store.mode() === "local" || S.user
          ? '<button class="btn btn--ghost" type="button" data-act="seed">Загрузить демо-набор</button>'
          : ""
      });
    }
    return '<div class="grid">' + list.map(cardHTML).join("") + "</div>";
  }

  /* -------------------------------------------------------------------- лента */

  function feedHeadHTML(list) {
    const q = S.q.trim();
    return (
      '<div class="page-head__left">' +
        '<span class="eyebrow">' + (q ? "поиск по видео" : "раздел 01") + "</span>" +
        '<h1 class="page-title">' + (q ? "Поиск" : "Лента") + "</h1>" +
        (q ? '<p class="page-sub">«' + esc(q) + "» — " + num(list.length) + " " + plural(list.length, "совпадение", "совпадения", "совпадений") + "</p>" : "") +
      "</div>"
    );
  }

  function heroHTML(v, n) {
    return (
      '<section class="hero">' +
        '<div class="hero__body">' +
          '<span class="eyebrow">главное видео · №' + pad(n) + "</span>" +
          '<h2 class="hero__title"><a href="#/watch/' + esc(v.id) + '">' + esc(v.title) + "</a></h2>" +
          '<p class="hero__desc">' + esc(v.desc || "Без описания. Смотри и делай выводы.") + "</p>" +
          '<div class="hero__meta"><span>' + esc(v.author) + '</span><span class="dot">◆</span><span>' +
            viewsLabel(v.views) + '</span><span class="dot">◆</span><span>' + timeAgo(v.createdAt) + "</span></div>" +
          '<div class="hero__actions">' +
            '<a class="btn btn--primary" href="#/watch/' + esc(v.id) + '">' + icon("play") + " Смотреть</a>" +
            '<button class="btn btn--ghost" type="button" data-act="later" data-id="' + esc(v.id) + '">' + icon("clock") + " Позже</button>" +
          "</div>" +
        "</div>" +
        '<a class="hero__cover" href="#/watch/' + esc(v.id) + '" aria-label="Открыть видео">' + coverHTML(v, { n: 1, big: true, flag: isFresh(v) }) + "</a>" +
      "</section>"
    );
  }

  function feedBodyHTML() {
    const list = currentList();
    const showHero = !S.q.trim() && list.length > 0;
    const grid = showHero ? list.slice(1) : list;
    return (
      (showHero && list.length > 1 ? heroHTML(list[0], 1) : "") +
      (showHero && list.length === 1 ? heroHTML(list[0], 1) : "") +
      '<div id="feed-results">' + (showHero && list.length === 1 ? "" : resultsHTML(grid)) + "</div>"
    );
  }

  function renderFeed() {
    const list = currentList();
    const chips = [
      ["new", "Новые"],
      ["hot", "Смотрят"],
      ["random", "Как попало"]
    ]
      .map(([k, label]) => '<button class="chip' + (S.sort === k ? " is-on" : "") + '" type="button" data-act="sort" data-sort="' + k + '">' + label + "</button>")
      .join("");

    return (
      (S.cloudError ? '<div class="err">Облако не ответило: ' + esc(S.cloudError) + ". Работаем локально, ничего не потеряется.</div>" : "") +
      '<div class="page-head">' +
        '<div data-region="feed-head">' + feedHeadHTML(list) + "</div>" +
        '<div class="page-tools">' + chips + "</div>" +
      "</div>" +
      '<div id="feed-body">' + feedBodyHTML() + "</div>"
    );
  }

  /* -------------------------------------------------------------------- просмотр */

  function testcardHTML(v) {
    return (
      '<div class="testcard">' +
        "<i></i><i></i><i></i><i></i><i></i><i></i><i></i>" +
        "<i></i><i></i><i></i><i></i><i></i><i></i><i></i>" +
        '<span class="testcard__badge">демо-видео</span>' +
        '<div class="testcard__msg">' +
          "<h3>Нет сигнала</h3>" +
          "<p>Плеер VK включается, когда в записи есть настоящая ссылка на VK Видео. Эта — просто картинка для примерки.</p>" +
          '<a class="btn btn--primary btn--sm" href="#/upload">Добавить ссылку</a>' +
        "</div>" +
      "</div>"
    );
  }

  function playerHTML(v) {
    const src = vkSrc(v.vk);
    if (src) {
      return (
        '<div class="player"><iframe src="' + esc(src) + '" title="' + esc(v.title) +
        '" allow="autoplay; encrypted-media; fullscreen; picture-in-picture" allowfullscreen loading="lazy"></iframe></div>'
      );
    }
    return '<div class="player">' + testcardHTML(v) + "</div>";
  }

  function actionsHTML(v) {
    const c = S.counts[v.id] || { likes: 0, dislikes: 0 };
    const mine = S.mine[v.id] || 0;
    const later = S.later.indexOf(v.id) >= 0;
    const own = S.user && v.authorId === S.user.id;
    return (
      '<div class="actions">' +
        '<button class="action' + (mine === 1 ? " is-on" : "") + '" type="button" data-act="like" data-id="' + esc(v.id) + '">' +
          icon("thumbUp") + " " + num(c.likes) + "</button>" +
        '<button class="action' + (mine === -1 ? " is-on--neg" : "") + '" type="button" data-act="dislike" data-id="' + esc(v.id) + '">' +
          icon("thumbDown") + "</button>" +
        '<button class="action' + (later ? " is-on" : "") + '" type="button" data-act="later" data-id="' + esc(v.id) + '">' +
          icon("clock") + (later ? " В списке" : " Позже") + "</button>" +
        '<button class="action" type="button" data-act="share" data-id="' + esc(v.id) + '">' + icon("share") + " Поделиться</button>" +
        (own ? '<button class="action" type="button" data-act="delete" data-id="' + esc(v.id) + '">' + icon("trash") + " Удалить</button>" : "") +
      "</div>"
    );
  }

  function commentsHTML(v, comments) {
    const u = S.user;
    const form = u
      ? '<form class="comment-form" data-form="comment" data-id="' + esc(v.id) + '">' +
          '<span class="avatar avatar--sm" style="background:' + avColor(u.id) + '">' + esc(initialOf(u.name)) + "</span>" +
          '<div class="grow"><textarea class="textarea" name="text" rows="2" maxlength="800" placeholder="Скажи что-нибудь по делу. Или не по делу." required></textarea>' +
            '<div style="margin-top:8px"><button class="btn btn--sm btn--primary" type="submit">Отправить</button></div>' +
          "</div>" +
        "</form>"
      : '<div class="panel"><p>Комментарии доступны после входа. <a href="#/login">Войти</a>, и поле появится.</p></div>';

    const list = comments.length
      ? '<div class="comment-list">' + comments.map((c) => {
          const own = S.user && c.userId === S.user.id;
          return (
            '<article class="comment">' +
              '<span class="avatar avatar--sm" style="background:' + avColor(c.userId || c.name) + '">' + esc(initialOf(c.name)) + "</span>" +
              '<div class="comment__body">' +
                '<div class="comment__head"><span class="comment__name">' + esc(c.name) + "</span>" +
                  '<span class="comment__time">' + timeAgo(c.createdAt) + "</span>" +
                  (own ? '<button class="comment__del" type="button" data-act="del-comment" data-id="' + esc(c.id) + '">удалить</button>' : "") +
                "</div>" +
                '<p class="comment__text">' + esc(c.text) + "</p>" +
              "</div>" +
            "</article>"
          );
        }).join("") + "</div>"
      : '<p class="side-note" style="margin:0">Пока тихо. Будь первым, кто что-то скажет.</p>';

    return (
      '<div class="comments__head"><h2>Комментарии</h2><span>' + commentsLabel(comments.length) + "</span></div>" +
      form +
      list
    );
  }

  async function renderWatch(id) {
    const v = S.videos.find((x) => x.id === id);
    if (!v) return render404();
    bumpView(v);

    let comments = [];
    try { comments = await Store.listComments(id); } catch (e) { comments = []; }

    const others = S.videos.filter((x) => x.id !== id).slice(0, 6);
    const tags = (v.tags || []).length
      ? '<div class="tags">' + v.tags.map((t) => '<a class="tag" href="#/">#' + esc(t) + "</a>").join("") + "</div>"
      : "";
    const own = S.user && v.authorId === S.user.id;

    return (
      '<div class="watch">' +
        '<div class="watch__main">' +
          playerHTML(v) +
          '<div class="watch__head">' +
            '<h1 class="watch__title">' + esc(v.title) + "</h1>" +
            '<div class="watch__meta"><span>' + viewsLabel(v.views) + '</span><span class="dot">/</span><span>' +
              fmtDate(v.createdAt) + '</span><span class="dot">/</span><span>' + (v.demo ? "демо-видео" : "VK Video") + "</span></div>" +
          "</div>" +
          '<div class="watch__bar">' +
            '<div class="author">' +
              '<span class="avatar" style="background:' + avColor(v.authorId || v.author) + '">' + esc(initialOf(v.author)) + "</span>" +
              '<div><div class="author__name">' + esc(v.author) + "</div>" +
              '<div class="author__sub">' + (own ? "это твоё видео" : "автор видео") + "</div></div>" +
            "</div>" +
            '<div data-region="actions">' + actionsHTML(v) + "</div>" +
          "</div>" +
          '<div class="panel">' +
            '<div class="panel__label">Описание</div>' +
            "<p>" + esc(v.desc || "Автор ничего не написал. Может, стесняется.") + "</p>" +
            (v.demo ? '<p class="hint" style="margin:0">Это демо-запись без ссылки на VK. Своё видео добавляется за минуту — кнопка «Загрузить».</p>' : "") +
            tags +
          "</div>" +
          '<section class="comments"><div data-region="comments">' + commentsHTML(v, comments) + "</div></section>" +
        "</div>" +
        '<aside class="watch__side">' +
          '<h2 class="side-title">Другие видео <span>' + others.length + "</span></h2>" +
          (others.length
            ? others.map((o) =>
                '<a class="side-item" href="#/watch/' + esc(o.id) + '">' +
                  '<div class="side-item__cover">' + coverHTML(o, { mini: true }) + "</div>" +
                  '<div><div class="side-item__title">' + esc(o.title) + "</div>" +
                  '<div class="side-item__meta">' + esc(o.author) + " · " + viewsLabel(o.views) + "</div></div>" +
                "</a>"
              ).join("")
            : '<p class="side-note">Больше нечего показать. Загрузи ещё.</p>') +
          '<a class="btn btn--ghost btn--block" style="margin-top:16px" href="#/random">' + icon("dice") + " Рулетка</a>" +
        "</aside>" +
      "</div>"
    );
  }

  function bumpView(v) {
    const key = "pescs.viewed." + v.id;
    try {
      if (sessionStorage.getItem(key)) return;
      sessionStorage.setItem(key, "1");
    } catch (e) {}
    v.views = (v.views || 0) + 1;
    Store.bumpViews(v.id).catch(() => {});
  }

  /* ----------------------------------------------------------------- коллекции */

  function collectionPage(o) {
    const list = o.list;
    return (
      '<div class="page-head">' +
        '<div class="page-head__left"><span class="eyebrow">' + o.eyebrow + '</span><h1 class="page-title">' + o.title + "</h1>" +
        (o.sub ? '<p class="page-sub">' + o.sub + "</p>" : "") + "</div>" +
        '<div class="page-tools"><a class="chip" href="#/">Вся лента</a></div>' +
      "</div>" +
      (list.length ? '<div class="grid">' + list.map(cardHTML).join("") + "</div>" : emptyHTML(o.empty))
    );
  }

  function renderMine() {
    if (!S.user) return gate("Сначала войди", "Свои видео видны только их автору. Вход занимает пять секунд.");
    const mine = S.videos.filter((v) => v.authorId === S.user.id);
    return collectionPage({
      eyebrow: "раздел 03",
      title: "Мои видео",
      sub: mine.length ? "Всё, что ты загрузил. Удалить можно прямо со страницы видео." : "",
      list: mine,
      empty: {
        title: "Ты пока ничего не загрузил",
        text: "Одна ссылка с VK Видео — и видео уже в ленте. Серьёзно, это быстрее, чем выбрать фильм на вечер.",
        cta: "Загрузить первое",
        href: "#/upload"
      }
    });
  }

  function renderLiked() {
    const list = S.videos.filter((v) => S.mine[v.id] === 1);
    return collectionPage({
      eyebrow: "раздел 04",
      title: "Понравилось",
      sub: S.user ? "Твои сердечки. Никто не узнает, кроме тебя и, возможно, Толи." : "Войди, чтобы помнить, что тебе нравилось.",
      list,
      empty: {
        title: "Пока ничего не нравится",
        text: "Ткни палец вверх на любом видео — оно появится здесь. Лайки честные, накрутки нет.",
        cta: "Смотреть ленту",
        href: "#/"
      }
    });
  }

  function renderLater() {
    const list = S.later.map((id) => S.videos.find((v) => v.id === id)).filter(Boolean);
    return collectionPage({
      eyebrow: "раздел 05",
      title: "Посмотреть позже",
      sub: "Список честный: если не посмотрел — он тут.",
      list,
      empty: {
        title: "Список пуст",
        text: "Нажми «Позже» на любом видео. Это единственный способ ничего не потерять.",
        cta: "Выбрать видео",
        href: "#/"
      }
    });
  }

  /* ------------------------------------------------------------------- загрузка */

  function uploadPreviewHTML() {
    return coverHTML({ id: "preview", title: "Новое видео", author: S.user ? S.user.name : "" }, { n: S.videos.length + 1, live: true });
  }

  function renderUpload() {
    if (!S.user) return gate("Сначала войди", "Загружать видео может любой зарегистрированный. Вход — имя и всё.");
    return (
      '<div class="page-head">' +
        '<div class="page-head__left"><span class="eyebrow">раздел 02</span><h1 class="page-title">Загрузить видео</h1>' +
        '<p class="page-sub">Ссылка на VK Видео + название. Файл никуда не грузится — видео остаётся в VK, сайт только показывает.</p></div>' +
      "</div>" +
      '<div class="upload">' +
        '<form class="form" data-form="video" novalidate>' +
          '<label class="field"><span>Ссылка на VK Видео или код вставки</span>' +
            '<input class="input" name="vk" placeholder="https://vk.com/video-123_456" autocomplete="off" spellcheck="false">' +
          "</label>" +
          '<p class="hint">Открой видео в VK → «Поделиться» → «Экспорт» и скопируй код целиком: мы вытащим <b>oid</b>, <b>id</b> и <b>hash</b> сами. Обычная ссылка тоже подойдёт, если видео публичное.</p>' +
          '<div class="form-row">' +
            '<label class="field"><span>Название</span><input class="input" name="title" required maxlength="90" data-preview placeholder="Как я потерял ключи"></label>' +
            '<label class="field"><span>Длительность</span><input class="input" name="duration" placeholder="12:04" data-preview autocomplete="off"></label>' +
          "</div>" +
          '<label class="field"><span>Описание</span><textarea class="textarea" name="desc" rows="4" maxlength="900" placeholder="Что происходит в кадре и почему это стоит посмотреть"></textarea></label>' +
          '<div class="form-row">' +
            '<label class="field"><span>Теги через запятую</span><input class="input" name="tags" placeholder="двор, кошка, ремонт" autocomplete="off"></label>' +
            '<label class="field"><span>Превью (ссылка, необязательно)</span><input class="input" name="thumb" placeholder="https://…" data-preview autocomplete="off" spellcheck="false"></label>' +
          "</div>" +
          '<label class="field"><span>Автор</span><input class="input" name="author" value="' + esc(S.user.name) + '" maxlength="40" data-preview></label>' +
          '<div class="form-actions">' +
            '<button class="btn btn--primary" type="submit">' + icon("check") + " Опубликовать</button>" +
            '<a class="btn btn--ghost" href="#/">Отмена</a>' +
          "</div>" +
        "</form>" +
        '<aside class="preview-card">' +
          '<div class="preview-label">Как это будет выглядеть</div>' +
          '<div id="upload-preview">' + uploadPreviewHTML() + "</div>" +
          '<p class="hint" style="margin-top:12px">Превью рисуется само: буквы, цвет и плёнка. Если кинешь ссылку на картинку — покажем её.</p>' +
        "</aside>" +
      "</div>"
    );
  }

  /* ---------------------------------------------------------------------- вход */

  function gate(title, text) {
    return (
      '<div class="empty">' + icon("user", "empty__icon") +
        "<h2>" + title + "</h2>" +
        "<p>" + text + "</p>" +
        '<a class="btn btn--primary" href="#/login">Войти</a>' +
      "</div>"
    );
  }

  function renderLogin() {
    const cloud = Store.mode() === "cloud";
    if (S.user) {
      return (
        '<div class="empty">' + icon("check", "empty__icon") +
          "<h2>Ты уже в зале</h2>" +
          "<p>" + esc(S.user.name) + ", всё на месте. Можно смотреть, загружать и комментировать.</p>" +
          '<a class="btn btn--primary" href="#/">К ленте</a>' +
        "</div>"
      );
    }

    const localForm =
      '<form data-form="local-login">' +
        '<label class="field"><span>Твоё имя</span>' +
          '<input class="input" name="name" required maxlength="40" placeholder="Толя" autocomplete="nickname" autofocus>' +
        "</label>" +
        '<p class="hint">Без пароля. Профиль живёт в этом браузере — удобно, но друзья его не увидят. Настоящие аккаунты включаются за пять минут, инструкция в README.</p>' +
        '<button class="btn btn--primary btn--block" type="submit">Войти</button>' +
      "</form>";

    const cloudForm =
      '<div class="tabs">' +
        '<button class="tab' + (S.authTab === "login" ? " is-on" : "") + '" type="button" data-act="auth-tab" data-tab="login">Вход</button>' +
        '<button class="tab' + (S.authTab === "signup" ? " is-on" : "") + '" type="button" data-act="auth-tab" data-tab="signup">Регистрация</button>' +
      "</div>" +
      (S.authTab === "login"
        ? '<form data-form="cloud-login">' +
            '<label class="field"><span>Email</span><input class="input" type="email" name="email" required autocomplete="email"></label>' +
            '<label class="field"><span>Пароль</span><input class="input" type="password" name="password" required autocomplete="current-password"></label>' +
            '<button class="btn btn--primary btn--block" type="submit">Войти</button>' +
          "</form>"
        : '<form data-form="cloud-signup">' +
            '<label class="field"><span>Как тебя звать</span><input class="input" name="name" required maxlength="40" autocomplete="nickname"></label>' +
            '<label class="field"><span>Email</span><input class="input" type="email" name="email" required autocomplete="email"></label>' +
            '<label class="field"><span>Пароль</span><input class="input" type="password" name="password" required minlength="6" autocomplete="new-password"></label>' +
            '<p class="hint">Если в Supabase включено подтверждение почты, сначала придёт письмо. Обычно его выключают — см. README.</p>' +
            '<button class="btn btn--primary btn--block" type="submit">Создать аккаунт</button>' +
          "</form>");

    return (
      '<div class="auth">' +
        '<div class="auth__main">' +
          '<span class="eyebrow">вход в зал</span>' +
          '<h1 class="auth__title">Кто в зале?</h1>' +
          '<p class="auth__lead">' + (cloud ? "Настоящие аккаунты: лайки и комментарии видят все пользователи." : "Локальный режим: всё сохраняется у тебя в браузере.") + "</p>" +
          (cloud ? cloudForm : localForm) +
          '<p style="margin-top:18px"><span class="mode-badge' + (cloud ? " is-cloud" : "") + '"><i></i>' +
            (cloud ? "облако · общие данные" : "локально · этот браузер") + "</span></p>" +
        "</div>" +
        '<aside class="auth__aside">' +
          '<span class="eyebrow">зачем это всё</span>' +
          "<h2>Аккаунт — это место в зале</h2>" +
          "<ul>" +
            "<li><b>01</b><span>Свои лайки и список «позже» — чтобы не искать заново.</span></li>" +
            "<li><b>02</b><span>Комментарии от живых людей, а не от алгоритма.</span></li>" +
            "<li><b>03</b><span>Свои видео можно удалить в любой момент.</span></li>" +
            "<li><b>04</b><span>Никаких рекомендаций, рекламы и «вам может понравиться».</span></li>" +
          "</ul>" +
        "</aside>" +
      "</div>"
    );
  }

  /* -------------------------------------------------------------------- профиль */

  function renderProfile() {
    if (!S.user) return gate("Ты ещё не в зале", "Войди, чтобы увидеть свой профиль, свои видео и настройки.");
    const u = S.user;
    const mine = S.videos.filter((v) => v.authorId === u.id).length;
    const liked = Object.keys(S.mine).filter((k) => S.mine[k] === 1).length;
    const cloud = Store.mode() === "cloud";

    return (
      '<div class="page-head">' +
        '<div class="page-head__left"><span class="eyebrow">раздел 06</span><h1 class="page-title">Профиль</h1></div>' +
        '<div class="page-tools"><a class="chip" href="#/mine">Мои видео</a></div>' +
      "</div>" +
      '<div class="profile">' +
        "<div>" +
          '<div class="profile__head">' +
            '<span class="avatar avatar--lg" style="background:' + avColor(u.id) + '">' + esc(initialOf(u.name)) + "</span>" +
            "<div><h2 class=\"profile__name\">" + esc(u.name) + "</h2>" +
            '<span class="mode-badge' + (cloud ? " is-cloud" : "") + '"><i></i>' + (cloud ? "облако · общие данные" : "локально · этот браузер") + "</span></div>" +
          "</div>" +
          '<div class="stats">' +
            "<div><b>" + mine + "</b><span>загружено</span></div>" +
            "<div><b>" + liked + "</b><span>нравится</span></div>" +
            "<div><b>" + S.later.length + "</b><span>отложено</span></div>" +
          "</div>" +
          '<div class="panel" style="margin-top:22px">' +
            '<div class="panel__label">Что дальше</div>' +
            (cloud
              ? "<p>Данные лежат в Supabase: аккаунт, лайки и комментарии общие для всех пользователей. Видео по-прежнему живут в VK.</p>"
              : "<p>Сейчас всё хранится только в этом браузере. Чтобы друзья видели общие лайки и комментарии, подключи Supabase — это бесплатно и занимает пять минут. Пошаговая инструкция в <b>README.md</b>.</p>") +
            '<div class="form-actions">' +
              '<a class="btn" href="#/upload">' + icon("plus") + " Загрузить видео</a>" +
              '<button class="btn btn--ghost" type="button" data-act="logout">' + icon("logout") + " Выйти</button>" +
              '<button class="btn btn--ghost" type="button" data-act="reset">Стереть локальные данные</button>' +
            "</div>" +
          "</div>" +
        "</div>" +
        '<aside class="watch__side">' +
          '<h2 class="side-title">Настройки</h2>' +
          '<div class="panel" style="margin-top:0">' +
            '<div class="panel__label">Тема</div>' +
            '<p style="font-size:13px">Дневная тема или ночная — переключается в шапке.</p>' +
            '<button class="btn btn--block" type="button" data-act="theme">' + icon(S.theme === "night" ? "sun" : "moon") +
              (S.theme === "night" ? " Включить день" : " Включить ночь") + "</button>" +
          "</div>" +
          '<div class="panel">' +
            '<div class="panel__label">Хостинг</div>' +
            "<p style=\"font-size:13px\">Плеер — VK Видео. Сайт — статика на GitHub Pages, без сервера.</p>" +
          "</div>" +
        "</aside>" +
      "</div>"
    );
  }

  /* --------------------------------------------------------------------- 404 */

  function render404() {
    return (
      '<div class="empty">' + icon("film", "empty__icon") +
        "<h2>Такого видео нет</h2>" +
        "<p>Либо его удалили, либо ссылка сломалась, либо киномеханик ушёл за чаем. Проверь адрес или вернись в ленту.</p>" +
        '<a class="btn btn--primary" href="#/">В ленту</a>' +
      "</div>"
    );
  }

  function errorPage(e) {
    return (
      '<div class="empty">' + icon("refresh", "empty__icon") +
        "<h2>Плёнка порвалась</h2>" +
        "<p>" + esc(e && e.message ? e.message : "Неизвестная ошибка.") + "</p>" +
        '<button class="btn btn--primary" type="button" data-act="reload">Перезагрузить</button>' +
      "</div>"
    );
  }

  /* ------------------------------------------------------------------- роутер */

  function parseHash() {
    const h = (location.hash || "").replace(/^#\/?/, "");
    const [path] = h.split("?");
    const parts = path.split("/").filter(Boolean);
    return { name: parts[0] || "feed", id: parts[1] || "" };
  }

  let lastPath = null;

  async function render(opts) {
    opts = opts || {};
    const r = parseHash();
    S.route = r;

    if (r.name === "random") {
      goRandom();
      return;
    }

    let html = "";
    try {
      switch (r.name) {
        case "feed": html = renderFeed(); break;
        case "watch": html = await renderWatch(decodeURIComponent(r.id)); break;
        case "upload": html = renderUpload(); break;
        case "mine": html = renderMine(); break;
        case "liked": html = renderLiked(); break;
        case "later": html = renderLater(); break;
        case "login": html = renderLogin(); break;
        case "profile": html = renderProfile(); break;
        default: html = render404();
      }
    } catch (e) {
      console.error(e);
      html = errorPage(e);
    }

    app.innerHTML = shell(html);

    const titles = {
      feed: "Лента",
      watch: "Видео",
      upload: "Загрузить видео",
      mine: "Мои видео",
      liked: "Понравилось",
      later: "Посмотреть позже",
      login: "Вход",
      profile: "Профиль"
    };
    document.title = (titles[r.name] || "404") + " — PesCs Tube";

    const path = location.hash || "#/";
    if (!opts.keepScroll && path !== lastPath) window.scrollTo({ top: 0 });
    lastPath = path;
  }

  /* --------------------------------------------------------------- обновление */

  async function refresh() {
    const results = await Promise.allSettled([Store.listVideos(), Store.listReactions(), Store.listLater()]);
    if (results[0].status === "fulfilled") S.videos = results[0].value;
    else console.warn(results[0].reason);
    if (results[1].status === "fulfilled") {
      S.counts = results[1].value.counts || {};
      S.mine = results[1].value.mine || {};
    }
    if (results[2].status === "fulfilled") S.later = results[2].value || [];
  }

  function paintActions(id) {
    const region = document.querySelector('[data-region="actions"]');
    const v = S.videos.find((x) => x.id === id);
    if (region && v) region.innerHTML = actionsHTML(v);
  }

  function paintComments(v, comments) {
    const region = document.querySelector('[data-region="comments"]');
    if (region) region.innerHTML = commentsHTML(v, comments);
  }

  function paintFeed() {
    const head = document.querySelector('[data-region="feed-head"]');
    if (head) head.innerHTML = feedHeadHTML(currentList());
    const body = document.getElementById("feed-body");
    if (body) body.innerHTML = feedBodyHTML();
  }

  function updatePreview(form) {
    const box = document.getElementById("upload-preview");
    if (!box) return;
    const fd = new FormData(form);
    box.innerHTML = coverHTML(
      {
        id: "preview-" + (fd.get("title") || ""),
        title: fd.get("title") || "Новое видео",
        author: fd.get("author") || (S.user ? S.user.name : ""),
        duration: fd.get("duration") || "",
        thumb: fd.get("thumb") || ""
      },
      { n: S.videos.length + 1, live: true }
    );
  }

  /* -------------------------------------------------------------------- toast */

  let toastHost = null;
  function toast(msg) {
    if (!toastHost) {
      toastHost = document.createElement("div");
      toastHost.className = "toast-host";
      document.body.appendChild(toastHost);
    }
    const el = document.createElement("div");
    el.className = "toast";
    el.textContent = msg;
    toastHost.appendChild(el);
    setTimeout(() => {
      el.style.transition = "opacity .2s, transform .2s";
      el.style.opacity = "0";
      el.style.transform = "translateY(6px)";
      setTimeout(() => el.remove(), 220);
    }, 2800);
  }

  /* ------------------------------------------------------------------ действия */

  function goRandom() {
    if (!S.videos.length) {
      toast("Пока пусто — крутить нечего.");
      location.hash = "#/";
      return;
    }
    const v = S.videos[Math.floor(Math.random() * S.videos.length)];
    location.hash = "#/watch/" + encodeURIComponent(v.id);
  }

  function playRandomEaster() {
    S.logoClicks = (S.logoClicks || 0) + 1;
    clearTimeout(S.logoTimer);
    S.logoTimer = setTimeout(() => { S.logoClicks = 0; }, 1600);
    if (S.logoClicks >= 5) {
      S.logoClicks = 0;
      toast("Киномеханик всё видел. Открываем случайное видео.");
      setTimeout(goRandom, 400);
    }
  }

  async function react(id, val) {
    if (!S.user) {
      S.returnTo = location.hash;
      toast("Сначала займи место в зале.");
      location.hash = "#/login";
      return;
    }
    const v = S.videos.find((x) => x.id === id);
    if (!v) return;
    const cur = S.mine[id] || 0;
    const next = cur === val ? 0 : val;
    const c = S.counts[id] || { likes: 0, dislikes: 0 };
    const before = { likes: c.likes, dislikes: c.dislikes };

    if (cur === 1) c.likes--;
    if (cur === -1) c.dislikes--;
    if (next === 1) c.likes++;
    if (next === -1) c.dislikes++;
    c.likes = Math.max(0, c.likes);
    c.dislikes = Math.max(0, c.dislikes);
    S.counts[id] = c;
    if (next === 0) delete S.mine[id];
    else S.mine[id] = next;
    paintActions(id);

    try {
      await Store.setReaction(id, next);
    } catch (e) {
      S.counts[id] = before;
      if (cur === 0) delete S.mine[id];
      else S.mine[id] = cur;
      paintActions(id);
      toast(e.code === "auth" ? "Нужно войти в зал." : "Не сохранилось: " + e.message);
      if (e.code === "auth") location.hash = "#/login";
    }
  }

  async function toggleLater(id) {
    if (!S.user) {
      S.returnTo = location.hash;
      toast("Сначала займи место в зале.");
      location.hash = "#/login";
      return;
    }
    const on = S.later.indexOf(id) < 0;
    const before = S.later.slice();
    S.later = on ? S.later.concat([id]) : S.later.filter((x) => x !== id);
    paintActions(id);
    try {
      await Store.setLater(id, on);
      toast(on ? "Отложено. Не потеряется." : "Убрано из списка.");
    } catch (e) {
      S.later = before;
      paintActions(id);
      toast("Не получилось: " + e.message);
    }
  }

  async function share(id) {
    const url = location.origin + location.pathname + "#/watch/" + encodeURIComponent(id);
    try {
      await navigator.clipboard.writeText(url);
      toast("Ссылка скопирована. Кидай в чат.");
    } catch (e) {
      window.prompt("Скопируй ссылку сам:", url);
    }
  }

  async function deleteVideo(id) {
    if (!confirm("Удалить видео? Оно исчезнет из ленты, комментарии и лайки тоже.")) return;
    try {
      await Store.deleteVideo(id);
      await refresh();
      toast("Видео удалено.");
      location.hash = "#/";
    } catch (e) {
      toast("Не удалилось: " + e.message);
    }
  }

  function applyTheme(next) {
    S.theme = next;
    document.documentElement.dataset.theme = next;
    try { localStorage.setItem("pescs.theme", next); } catch (e) {}
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", next === "night" ? "#12100e" : "#efebe1");
    render({ keepScroll: true });
  }

  function afterAuth() {
    const back = S.returnTo && S.returnTo !== "#/login" ? S.returnTo : "#/";
    S.returnTo = "";
    if (location.hash === back) render({ keepScroll: true });
    else location.hash = back;
  }

  /* ------------------------------------------------------------------ события */

  document.addEventListener("click", async (e) => {
    const t = e.target.closest("[data-act]");
    if (!t) return;
    const act = t.dataset.act;
    const id = t.dataset.id;

    if (act === "theme") { e.preventDefault(); applyTheme(S.theme === "night" ? "day" : "night"); return; }
    if (act === "logo") { playRandomEaster(); return; }
    if (act === "random") { e.preventDefault(); goRandom(); return; }
    if (act === "like") { e.preventDefault(); react(id, 1); return; }
    if (act === "dislike") { e.preventDefault(); react(id, -1); return; }
    if (act === "later") { e.preventDefault(); toggleLater(id); return; }
    if (act === "share") { e.preventDefault(); share(id); return; }
    if (act === "delete") { e.preventDefault(); deleteVideo(id); return; }
    if (act === "del-comment") {
      e.preventDefault();
      try {
        await Store.deleteComment(id);
        const v = S.videos.find((x) => x.id === S.route.id);
        if (v) paintComments(v, await Store.listComments(v.id));
        toast("Комментарий удалён.");
      } catch (err) { toast("Не вышло: " + err.message); }
      return;
    }
    if (act === "logout") {
      e.preventDefault();
      await Store.signOut();
      S.user = null;
      S.mine = {};
      S.later = [];
      await refresh();
      toast("Вы вышли. Заходи ещё.");
      location.hash = "#/";
      return;
    }
    if (act === "reset") {
      e.preventDefault();
      if (!confirm("Стереть все локальные данные? Демо-набор вернётся при перезагрузке.")) return;
      Store.resetLocal();
      location.hash = "#/";
      location.reload();
      return;
    }
    if (act === "sort") {
      e.preventDefault();
      S.sort = t.dataset.sort;
      render({ keepScroll: true });
      return;
    }
    if (act === "seed") {
      e.preventDefault();
      try {
        await Store.seedDemo();
        await refresh();
        render({ keepScroll: true });
        toast("Демо-набор загружен. Теперь можно и своё.");
      } catch (err) { toast("Не вышло: " + err.message); }
      return;
    }
    if (act === "clear-q") {
      e.preventDefault();
      S.q = "";
      const q = document.getElementById("q");
      if (q) q.value = "";
      paintFeed();
      return;
    }
    if (act === "auth-tab") {
      e.preventDefault();
      S.authTab = t.dataset.tab;
      render({ keepScroll: true });
      return;
    }
    if (act === "reload") { location.reload(); return; }
  });

  document.addEventListener("submit", async (e) => {
    const form = e.target;
    if (!form.matches("form[data-form]")) return;
    e.preventDefault();
    const kind = form.dataset.form;
    const val = (n) => (form.querySelector('[name="' + n + '"]') || {}).value || "";

    if (kind === "local-login") {
      try {
        await Store.signInLocal(val("name"));
        S.user = Store.user();
        await refresh();
        toast("Вход выполнен. Приятного просмотра.");
        afterAuth();
      } catch (err) { toast(err.message); }
      return;
    }

    if (kind === "cloud-login" || kind === "cloud-signup") {
      const btn = form.querySelector('button[type="submit"]');
      if (btn) btn.disabled = true;
      try {
        if (kind === "cloud-login") {
          await Store.signIn({ email: val("email"), password: val("password") });
          S.user = Store.user();
          await refresh();
          toast("С возвращением.");
          afterAuth();
        } else {
          const res = await Store.signUp({ email: val("email"), password: val("password"), name: val("name") });
          S.user = Store.user();
          if (res && res.needsConfirm) {
            toast("Аккаунт создан. Проверь почту и подтверди вход.");
            S.authTab = "login";
            render({ keepScroll: true });
          } else {
            await refresh();
            toast("Аккаунт создан. Добро пожаловать.");
            afterAuth();
          }
        }
      } catch (err) {
        toast(err.message);
      } finally {
        if (btn) btn.disabled = false;
      }
      return;
    }

    if (kind === "comment") {
      const id = form.dataset.id;
      const text = val("text").trim();
      if (!text) return;
      try {
        await Store.addComment(id, text);
        const v = S.videos.find((x) => x.id === id);
        if (v) paintComments(v, await Store.listComments(id));
        toast("Комментарий на месте.");
      } catch (err) {
        if (err.code === "auth") { S.returnTo = location.hash; location.hash = "#/login"; }
        else toast("Не отправилось: " + err.message);
      }
      return;
    }

    if (kind === "video") {
      const vkRaw = val("vk").trim();
      const parsed = vkRaw ? parseVK(vkRaw) : null;
      if (vkRaw && !parsed) {
        toast("Не похоже на ссылку VK Видео. Проверь ссылку или вставь код целиком.");
        return;
      }
      const title = val("title").trim();
      if (!title) { toast("Без названия видео не опубликуют."); return; }
      const duration = val("duration").trim();
      if (duration && !/^\d{1,2}:\d{2}(:\d{2})?$/.test(duration)) {
        toast("Длительность пиши как 12:04.");
        return;
      }
      const tags = val("tags").split(",").map((s) => s.trim().toLowerCase()).filter(Boolean).slice(0, 8);
      const btn = form.querySelector('button[type="submit"]');
      if (btn) btn.disabled = true;
      try {
        const created = await Store.addVideo({
          title,
          desc: val("desc").trim(),
          tags,
          duration,
          thumb: val("thumb").trim(),
          author: val("author").trim() || S.user.name,
          vk: parsed
        });
        S.q = "";
        await refresh();
        toast(parsed ? "Видео опубликовано." : "Видео добавлено. Ссылку на VK можно вставить позже.");
        if (created && created.id) location.hash = "#/watch/" + encodeURIComponent(created.id);
        else location.hash = "#/";
      } catch (err) {
        toast("Не опубликовалось: " + err.message);
        if (err.code === "auth") location.hash = "#/login";
      } finally {
        if (btn) btn.disabled = false;
      }
      return;
    }
  });

  document.addEventListener("input", (e) => {
    const el = e.target;
    if (el.id === "q") {
      S.q = el.value;
      if (S.route.name !== "feed") {
        location.hash = "#/";
        return;
      }
      paintFeed();
      return;
    }
    if (el.matches("[data-preview]") && el.form) updatePreview(el.form);
  });

  document.addEventListener("keydown", (e) => {
    const tag = (document.activeElement && document.activeElement.tagName) || "";
    if (e.key === "/" && !/^(INPUT|TEXTAREA|SELECT)$/.test(tag)) {
      const q = document.getElementById("q");
      if (q) { e.preventDefault(); q.focus(); q.select(); }
    }
    if (e.key === "Escape" && document.activeElement && document.activeElement.id === "q") {
      document.activeElement.blur();
    }
  });

  window.addEventListener("hashchange", () => render());

  /* --------------------------------------------------------------------- старт */

  async function boot() {
    app.innerHTML = '<div class="boot">ЗАГРУЖАЕМ ПЛЁНКУ</div>';
    try {
      const res = await Store.init();
      S.user = Store.user();
      if (res && res.error) S.cloudError = res.error;
    } catch (e) {
      console.error(e);
      S.cloudError = e.message || "не удалось загрузить данные";
    }
    Store.onAuth((u) => { S.user = u; });
    await refresh();
    S.booted = true;
    await render();
  }

  boot();
})();
