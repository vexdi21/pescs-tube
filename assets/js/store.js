/*
  Слой данных «PesCs Tube».
  Два драйвера с одинаковым API: local (localStorage) и cloud (Supabase REST).
  Приложение не знает, какой из них работает, — и это главное.
*/
window.PescsTubeStore = (function () {
  "use strict";

  var CFG = window.PESCS_CONFIG || {};
  var SEED = window.PESCS_SEED || [];
  var LS_DATA = "pescs.data.v1";
  var LS_CLOUD = "pescs.cloud.session.v1";

  var driver = "local";
  var currentUser = null;
  var authSubs = [];
  var cloudSession = null;
  var cloudError = "";
  var preloadedVideos = null;
  var cloudUrl = (CFG.supabaseUrl || "").replace(/\/+$/, "");
  var cloudKey = CFG.supabaseKey || "";

  function uid(p) {
    return (p || "id") + "-" + Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-3);
  }
  function authError() {
    var e = new Error("Сначала войди в зал.");
    e.code = "auth";
    return e;
  }
  function emitAuth() {
    authSubs.forEach(function (fn) {
      try { fn(currentUser); } catch (e) { console.error(e); }
    });
  }

  /* ------------------------------------------------------------------ local */

  function readDB() {
    var d = null;
    try { d = JSON.parse(localStorage.getItem(LS_DATA) || "null"); } catch (e) { d = null; }
    if (!d || !Array.isArray(d.videos)) {
      d = { videos: [], comments: [], reactions: [], later: [], users: [], session: null, seeded: false };
    }
    return d;
  }
  function writeDB(d) {
    try { localStorage.setItem(LS_DATA, JSON.stringify(d)); }
    catch (e) { console.warn("[pescs] localStorage переполнен или недоступен", e); }
  }
  function localInit() {
    var d = readDB();
    if (!d.seeded) {
      d.videos = JSON.parse(JSON.stringify(SEED));
      d.reactions = [];
      d.videos.forEach(function (v, i) {
        var n = Math.max(0, Math.round((v.views || 0) * 0.11));
        for (var k = 0; k < n; k++) {
          d.reactions.push({ videoId: v.id, userId: "demo-fan-" + i + "-" + k, value: 1 });
        }
      });
      d.seeded = true;
      writeDB(d);
    }
    if (d.session) {
      var u = d.users.filter(function (x) { return x.id === d.session; })[0];
      if (u) currentUser = { id: u.id, name: u.name, mode: "local" };
      else d.session = null;
    }
  }
  function requireUser() {
    if (!currentUser) throw authError();
    return currentUser;
  }

  var local = {
    listVideos: function () {
      return readDB().videos.map(function (v) {
        return Object.assign({ tags: [], thumb: "", views: 0 }, v);
      });
    },
    addVideo: function (input) {
      var u = requireUser();
      var d = readDB();
      var v = {
        id: uid("v"),
        title: input.title,
        author: input.author || u.name,
        authorId: u.id,
        desc: input.desc || "",
        tags: input.tags || [],
        duration: input.duration || "",
        thumb: input.thumb || "",
        vk: input.vk || null,
        views: 0,
        createdAt: Date.now(),
        demo: false
      };
      d.videos.push(v);
      writeDB(d);
      return v;
    },
    deleteVideo: function (id) {
      var u = requireUser();
      var d = readDB();
      d.videos = d.videos.filter(function (v) { return !(v.id === id && v.authorId === u.id); });
      d.comments = d.comments.filter(function (c) { return c.videoId !== id; });
      d.reactions = d.reactions.filter(function (r) { return r.videoId !== id; });
      d.later = d.later.filter(function (l) { return l.videoId !== id; });
      writeDB(d);
    },
    bumpViews: function (id) {
      var d = readDB();
      var v = d.videos.filter(function (x) { return x.id === id; })[0];
      if (v) { v.views = (v.views || 0) + 1; writeDB(d); }
    },
    listReactions: function () {
      var d = readDB();
      var counts = {};
      var mine = {};
      d.reactions.forEach(function (r) {
        counts[r.videoId] = counts[r.videoId] || { likes: 0, dislikes: 0 };
        if (r.value === 1) counts[r.videoId].likes++;
        if (r.value === -1) counts[r.videoId].dislikes++;
        if (currentUser && r.userId === currentUser.id) mine[r.videoId] = r.value;
      });
      return { counts: counts, mine: mine };
    },
    setReaction: function (videoId, value) {
      var u = requireUser();
      var d = readDB();
      var i = d.reactions.findIndex(function (r) { return r.videoId === videoId && r.userId === u.id; });
      if (value === 0) {
        if (i >= 0) d.reactions.splice(i, 1);
      } else if (i >= 0) {
        d.reactions[i].value = value;
      } else {
        d.reactions.push({ videoId: videoId, userId: u.id, value: value });
      }
      writeDB(d);
    },
    listLater: function () {
      if (!currentUser) return [];
      return readDB().later.filter(function (l) { return l.userId === currentUser.id; }).map(function (l) { return l.videoId; });
    },
    setLater: function (videoId, on) {
      var u = requireUser();
      var d = readDB();
      d.later = d.later.filter(function (l) { return !(l.videoId === videoId && l.userId === u.id); });
      if (on) d.later.push({ videoId: videoId, userId: u.id });
      writeDB(d);
    },
    listComments: function (videoId) {
      return readDB().comments
        .filter(function (c) { return c.videoId === videoId; })
        .sort(function (a, b) { return a.createdAt - b.createdAt; });
    },
    addComment: function (videoId, text) {
      var u = requireUser();
      var d = readDB();
      var c = { id: uid("c"), videoId: videoId, userId: u.id, name: u.name, text: text, createdAt: Date.now() };
      d.comments.push(c);
      writeDB(d);
      return c;
    },
    deleteComment: function (id) {
      var u = requireUser();
      var d = readDB();
      d.comments = d.comments.filter(function (c) { return !(c.id === id && c.userId === u.id); });
      writeDB(d);
    },
    signInLocal: function (name) {
      var d = readDB();
      var clean = String(name || "").trim().slice(0, 40);
      if (!clean) throw new Error("Как тебя звать-то?");
      var u = d.users.filter(function (x) { return x.name.toLowerCase() === clean.toLowerCase(); })[0];
      if (!u) {
        u = { id: uid("u"), name: clean, createdAt: Date.now() };
        d.users.push(u);
      }
      d.session = u.id;
      writeDB(d);
      currentUser = { id: u.id, name: u.name, mode: "local" };
      emitAuth();
      return currentUser;
    },
    seedDemo: function () {
      var u = requireUser();
      var d = readDB();
      SEED.forEach(function (s, i) {
        d.videos.push(Object.assign({}, JSON.parse(JSON.stringify(s)), {
          id: uid("v"),
          authorId: u.id,
          author: i % 2 ? u.name : s.author,
          createdAt: Date.now() - i * 3600e3,
          demo: false
        }));
      });
      writeDB(d);
    }
  };

  /* ------------------------------------------------------------------ cloud */

  function mapCloudUser(s) {
    if (!s || !s.user) return null;
    var u = s.user;
    var meta = u.user_metadata || {};
    return {
      id: u.id,
      name: meta.name || (u.email || "друг").split("@")[0],
      email: u.email,
      mode: "cloud"
    };
  }

  var CLOUD_ERRORS = [
    ["invalid login credentials", "Неверная почта или пароль"],
    ["email not confirmed", "Почта не подтверждена — проверь письмо"],
    ["user already registered", "Такая почта уже зарегистрирована"],
    ["user already exists", "Такая почта уже зарегистрирована"],
    ["password should be at least 6 characters", "Пароль короче 6 символов"],
    ["signup requires a valid password", "Нужен пароль"],
    ["unable to validate email address", "Почта выглядит неправильно"],
    ["email address is invalid", "Почта выглядит неправильно"],
    ["invalid email", "Почта выглядит неправильно"],
    ["for security purposes, you can only request this after", "Слишком часто. Подожди немного"],
    ["email rate limit exceeded", "Слишком много писем. Подожди немного"]
  ];

  function translateCloudError(msg) {
    var m = String(msg || "").toLowerCase();
    for (var i = 0; i < CLOUD_ERRORS.length; i++) {
      if (m.indexOf(CLOUD_ERRORS[i][0]) === 0) return CLOUD_ERRORS[i][1];
    }
    return msg;
  }

  function cloudErr(res, data) {
    var msg = (data && (data.msg || data.message || data.error_description || data.error)) || ("HTTP " + res.status);
    var e = new Error(translateCloudError(msg));
    e.status = res.status;
    return e;
  }

  async function rest(path, opts) {
    opts = opts || {};
    var headers = { apikey: cloudKey, "Content-Type": "application/json" };
    if (cloudSession && cloudSession.access_token) headers.Authorization = "Bearer " + cloudSession.access_token;
    if (opts.headers) Object.assign(headers, opts.headers);
    var res;
    try {
      res = await fetch(cloudUrl + "/rest/v1/" + path, {
        method: opts.method || "GET",
        headers: headers,
        body: opts.body === undefined ? undefined : JSON.stringify(opts.body)
      });
    } catch (e) {
      throw new Error("Нет связи с Supabase — проверь интернет и URL проекта");
    }
    var text = await res.text();
    var data = null;
    if (text) { try { data = JSON.parse(text); } catch (e) { data = text; } }
    if (!res.ok) throw cloudErr(res, data);
    return data;
  }

  async function authCall(path, body) {
    var res;
    try {
      res = await fetch(cloudUrl + "/auth/v1/" + path, {
        method: "POST",
        headers: { apikey: cloudKey, "Content-Type": "application/json" },
        body: JSON.stringify(body)
      });
    } catch (e) {
      throw new Error("Нет связи с Supabase — проверь интернет");
    }
    var text = await res.text();
    var data = null;
    if (text) { try { data = JSON.parse(text); } catch (e) { data = null; } }
    if (!res.ok) throw cloudErr(res, data);
    return data;
  }

  function saveCloudSession(data) {
    cloudSession = {
      access_token: data.access_token,
      refresh_token: data.refresh_token,
      expires_at: data.expires_at || Math.floor(Date.now() / 1000) + (data.expires_in || 3600),
      user: data.user
    };
    try { localStorage.setItem(LS_CLOUD, JSON.stringify(cloudSession)); } catch (e) {}
    currentUser = mapCloudUser(cloudSession);
    emitAuth();
  }

  async function refreshCloud() {
    if (!cloudSession || !cloudSession.refresh_token) return false;
    try {
      var data = await authCall("token?grant_type=refresh_token", { refresh_token: cloudSession.refresh_token });
      saveCloudSession(data);
      return true;
    } catch (e) {
      cloudSession = null;
      currentUser = null;
      try { localStorage.removeItem(LS_CLOUD); } catch (err) {}
      return false;
    }
  }

  var cloud = {
    listVideos: async function () {
      if (preloadedVideos) {
        var pre = preloadedVideos;
        preloadedVideos = null;
        return pre;
      }
      var rows = await rest("videos?select=*&order=created_at.desc");
      return (rows || []).map(function (x) {
        return {
          id: x.id,
          title: x.title,
          author: x.author,
          authorId: x.author_id,
          desc: x.description || "",
          tags: x.tags || [],
          duration: x.duration || "",
          thumb: x.thumb || "",
          views: x.views || 0,
          vk: x.vk_oid ? { oid: x.vk_oid, id: x.vk_id, hash: x.vk_hash || "" } : null,
          createdAt: Date.parse(x.created_at) || Date.now(),
          demo: false
        };
      });
    },
    addVideo: async function (input) {
      var u = requireUser();
      var rows = await rest("videos", {
        method: "POST",
        headers: { Prefer: "return=representation" },
        body: {
          title: input.title,
          author: input.author || u.name,
          author_id: u.id,
          description: input.desc || "",
          tags: input.tags || [],
          duration: input.duration || "",
          thumb: input.thumb || "",
          vk_oid: input.vk ? input.vk.oid : null,
          vk_id: input.vk ? input.vk.id : null,
          vk_hash: input.vk ? input.vk.hash : null
        }
      });
      return rows && rows[0] ? rows[0] : null;
    },
    deleteVideo: async function (id) {
      var u = requireUser();
      await rest("videos?id=eq." + encodeURIComponent(id) + "&author_id=eq." + u.id, { method: "DELETE" });
    },
    bumpViews: async function (id) {
      try { await rest("rpc/bump_views", { method: "POST", body: { vid: id } }); }
      catch (e) { /* функция не создана — не критично */ }
    },
    listReactions: async function () {
      var rows = await rest("reactions?select=video_id,user_id,value");
      var counts = {};
      var mine = {};
      (rows || []).forEach(function (r) {
        counts[r.video_id] = counts[r.video_id] || { likes: 0, dislikes: 0 };
        if (r.value === 1) counts[r.video_id].likes++;
        if (r.value === -1) counts[r.video_id].dislikes++;
        if (currentUser && r.user_id === currentUser.id) mine[r.video_id] = r.value;
      });
      return { counts: counts, mine: mine };
    },
    setReaction: async function (videoId, value) {
      var u = requireUser();
      if (value === 0) {
        await rest("reactions?video_id=eq." + encodeURIComponent(videoId) + "&user_id=eq." + u.id, { method: "DELETE" });
      } else {
        await rest("reactions?on_conflict=video_id,user_id", {
          method: "POST",
          headers: { Prefer: "resolution=merge-duplicates,return=minimal" },
          body: { video_id: videoId, user_id: u.id, value: value }
        });
      }
    },
    listLater: async function () {
      if (!currentUser) return [];
      var rows = await rest("watch_later?select=video_id&user_id=eq." + currentUser.id);
      return (rows || []).map(function (r) { return r.video_id; });
    },
    setLater: async function (videoId, on) {
      var u = requireUser();
      if (on) {
        await rest("watch_later?on_conflict=video_id,user_id", {
          method: "POST",
          headers: { Prefer: "resolution=merge-duplicates,return=minimal" },
          body: { video_id: videoId, user_id: u.id }
        });
      } else {
        await rest("watch_later?video_id=eq." + encodeURIComponent(videoId) + "&user_id=eq." + u.id, { method: "DELETE" });
      }
    },
    listComments: async function (videoId) {
      var rows = await rest("comments?video_id=eq." + encodeURIComponent(videoId) + "&select=*&order=created_at.asc");
      return (rows || []).map(function (c) {
        return {
          id: c.id,
          videoId: c.video_id,
          userId: c.user_id,
          name: c.name,
          text: c.text,
          createdAt: Date.parse(c.created_at) || Date.now()
        };
      });
    },
    addComment: async function (videoId, text) {
      var u = requireUser();
      var rows = await rest("comments", {
        method: "POST",
        headers: { Prefer: "return=representation" },
        body: { video_id: videoId, user_id: u.id, name: u.name, text: text }
      });
      var c = rows && rows[0];
      return c ? { id: c.id, videoId: c.video_id, userId: c.user_id, name: c.name, text: c.text, createdAt: Date.parse(c.created_at) } : null;
    },
    deleteComment: async function (id) {
      var u = requireUser();
      await rest("comments?id=eq." + encodeURIComponent(id) + "&user_id=eq." + u.id, { method: "DELETE" });
    },
    seedDemo: async function () {
      for (var i = 0; i < SEED.length; i++) {
        var s = SEED[i];
        await cloud.addVideo({ title: s.title, author: s.author, desc: s.desc, tags: s.tags, duration: s.duration, vk: null });
      }
    }
  };

  /* ------------------------------------------------------------------- api */

  async function init() {
    if (cloudUrl && cloudKey) {
      try {
        var raw = localStorage.getItem(LS_CLOUD);
        if (raw) { try { cloudSession = JSON.parse(raw); } catch (e) { cloudSession = null; } }
        if (cloudSession && (!cloudSession.access_token || !cloudSession.user)) cloudSession = null;
        if (cloudSession && cloudSession.expires_at && cloudSession.expires_at * 1000 < Date.now() + 45000) {
          await refreshCloud();
        }
        if (cloudSession) currentUser = mapCloudUser(cloudSession);
        preloadedVideos = await cloud.listVideos(); // проверка, что таблицы на месте — список сразу пойдёт в ленту
        driver = "cloud";
      } catch (e) {
        console.warn("[pescs] Supabase не поднялся, включаю локальный режим:", e.message);
        cloudError = e.message;
        driver = "local";
        currentUser = null;
        localInit();
      }
    } else {
      driver = "local";
      localInit();
    }
    return { mode: driver, error: cloudError, user: currentUser };
  }

  var api = {
    init: init,
    mode: function () { return driver; },
    cloudError: function () { return cloudError; },
    user: function () { return currentUser; },
    onAuth: function (fn) { authSubs.push(fn); return function () { authSubs = authSubs.filter(function (f) { return f !== fn; }); }; },

    listVideos: function () { return driver === "cloud" ? cloud.listVideos() : Promise.resolve(local.listVideos()); },
    addVideo: function (v) { return driver === "cloud" ? cloud.addVideo(v) : Promise.resolve(local.addVideo(v)); },
    deleteVideo: function (id) { return driver === "cloud" ? cloud.deleteVideo(id) : Promise.resolve(local.deleteVideo(id)); },
    bumpViews: function (id) { return driver === "cloud" ? cloud.bumpViews(id) : Promise.resolve(local.bumpViews(id)); },
    listReactions: function () { return driver === "cloud" ? cloud.listReactions() : Promise.resolve(local.listReactions()); },
    setReaction: function (id, v) { return driver === "cloud" ? cloud.setReaction(id, v) : Promise.resolve(local.setReaction(id, v)); },
    listLater: function () { return driver === "cloud" ? cloud.listLater() : Promise.resolve(local.listLater()); },
    setLater: function (id, on) { return driver === "cloud" ? cloud.setLater(id, on) : Promise.resolve(local.setLater(id, on)); },
    listComments: function (id) { return driver === "cloud" ? cloud.listComments(id) : Promise.resolve(local.listComments(id)); },
    addComment: function (id, text) { return driver === "cloud" ? cloud.addComment(id, text) : Promise.resolve(local.addComment(id, text)); },
    deleteComment: function (id) { return driver === "cloud" ? cloud.deleteComment(id) : Promise.resolve(local.deleteComment(id)); },
    seedDemo: function () { return driver === "cloud" ? cloud.seedDemo() : Promise.resolve(local.seedDemo()); },

    signInLocal: function (name) { return Promise.resolve(local.signInLocal(name)); },

    signUp: async function (p) {
      if (driver !== "cloud") throw new Error("Регистрация доступна только в облачном режиме.");
      var data = await authCall("signup", { email: p.email, password: p.password, data: { name: p.name } });
      if (data && data.access_token) { saveCloudSession(data); return { needsConfirm: false }; }
      return { needsConfirm: true };
    },
    signIn: async function (p) {
      if (driver !== "cloud") throw new Error("Вход по email доступен только в облачном режиме.");
      var data = await authCall("token?grant_type=password", { email: p.email, password: p.password });
      saveCloudSession(data);
    },
    signOut: async function () {
      if (driver === "cloud" && cloudSession) {
        try { await authCall("logout", {}); } catch (e) {}
        cloudSession = null;
        try { localStorage.removeItem(LS_CLOUD); } catch (e) {}
      } else {
        var d = readDB();
        d.session = null;
        writeDB(d);
      }
      currentUser = null;
      emitAuth();
    },
    resetLocal: function () {
      try {
        localStorage.removeItem(LS_DATA);
        localStorage.removeItem("pescs.viewed.v1");
        localStorage.removeItem(LS_CLOUD);
      } catch (e) {}
    }
  };

  return api;
})();
