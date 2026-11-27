// Backend manzili (LoginBackend ishlab turgan joy)
const API_URL = "http://localhost:8080";
const TOKEN_KEY = "jwt_token";
const LEGACY_TASKS_KEY_PREFIX = "jwt_tasks_";
let authMode = "login";
let sessionTimer = null;
let accountUsername = "";
let tasks = [];
let taskFilter = "all";

const $ = (id) => document.getElementById(id);
const viewLogin = $("view-login");
const viewDash = $("view-dashboard");

/* ---------- Yordamchilar ---------- */
function showError(el, text) { el.textContent = text; el.hidden = false; }
function clearError(el) { el.textContent = ""; el.hidden = true; }
function showNotice(text) { const el = $("notice"); el.textContent = text; el.hidden = false; }
function clearNotice() { const el = $("notice"); el.textContent = ""; el.hidden = true; }

function b64urlDecode(str) {
  str = str.replace(/-/g, "+").replace(/_/g, "/");
  while (str.length % 4) str += "=";
  const bytes = Uint8Array.from(atob(str), (char) => char.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

function decodeToken(token) {
  const [h, p, s] = token.split(".");
  return {
    header: JSON.parse(b64urlDecode(h)),
    payload: JSON.parse(b64urlDecode(p)),
    signature: s
  };
}

function formatDate(value) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "Mavjud emas" : date.toLocaleString("uz-UZ");
}

function formatUnix(sec) {
  const timestamp = Number(sec);
  return Number.isFinite(timestamp) ? formatDate(timestamp * 1000) : "Mavjud emas";
}

function formatDuration(value) {
  const seconds = Number(value);
  if (!Number.isFinite(seconds)) return "Mavjud emas";
  const remaining = Math.max(0, Math.floor(seconds));
  const hours = Math.floor(remaining / 3600);
  const minutes = Math.floor((remaining % 3600) / 60);
  const leftoverSeconds = remaining % 60;
  return hours
    ? `${hours} soat ${minutes} daqiqa`
    : `${minutes} daqiqa ${leftoverSeconds} soniya`;
}

/* ---------- Ekranlar ---------- */
function showLogin() {
  clearInterval(sessionTimer);
  sessionTimer = null;
  viewDash.hidden = true;
  viewLogin.hidden = false;
  $("username").focus();
}

function showDashboard() {
  viewLogin.hidden = true;
  viewDash.hidden = false;
  loadDashboard();
}

/* ---------- Login ---------- */
function setAuthMode(mode) {
  authMode = mode;
  const registering = authMode === "register";
  $("form-title").textContent = registering ? "Hisob yaratish" : "Tizimga kirish";
  $("submit").textContent = registering ? "Ro‘yxatdan o‘tish" : "Kirish";
  $("mode-prompt").textContent = registering ? "Hisobingiz bormi?" : "Hisobingiz yo‘qmi?";
  $("mode-toggle").textContent = registering ? "Kirish" : "Ro‘yxatdan o‘tish";
  $("password").autocomplete = registering ? "new-password" : "current-password";
  clearError($("error"));
  clearNotice();
}

$("login-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const error = $("error");
  const btn = $("submit");
  clearError(error);
  clearNotice();

  const username = $("username").value.trim();
  const password = $("password").value;
  if (!username || !password) {
    showError(error, "Login va parolni kiriting.");
    return;
  }
  if (authMode === "register" && (username.length < 3 || username.length > 50)) {
    showError(error, "Username 3–50 belgidan iborat bo‘lishi kerak.");
    return;
  }
  if (authMode === "register" && (password.length < 8 || password.length > 72)) {
    showError(error, "Parol 8–72 belgidan iborat bo‘lishi kerak.");
    return;
  }

  btn.disabled = true;
  $("mode-toggle").disabled = true;
  btn.textContent = authMode === "register" ? "Hisob yaratilmoqda..." : "Tekshirilmoqda...";

  try {
    const registering = authMode === "register";
    const endpoint = registering ? "register" : "login";
    const res = await fetch(`${API_URL}/api/auth/${endpoint}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username, password })
    });

    if (registering && res.status === 409) {
      showError(error, "Bu username band. Boshqasini tanlang.");
      return;
    }
    if (registering && res.status === 400) {
      showError(error, "Username 3–50, parol esa 8–72 belgidan iborat bo‘lishi kerak.");
      return;
    }
    if (!registering && res.status === 401) {
      showError(error, "Login yoki parol noto'g'ri.");
      return;
    }
    if (!res.ok) {
      showError(error, `Server xatosi (${res.status}). Qayta urinib ko'ring.`);
      return;
    }

    if (registering) {
      $("password").value = "";
      setAuthMode("login");
      showNotice("Hisob yaratildi. Endi yangi login va parol bilan kiring.");
      return;
    }

    const data = await res.json();
    if (typeof data.token !== "string" || !data.token) {
      showError(error, "Backend javobida JWT token topilmadi.");
      return;
    }
    localStorage.setItem(TOKEN_KEY, data.token);
    clearNotice();
    showDashboard();
  } catch (err) {
    showError(error, "Backendga ulanib bo‘lmadi. 8080-port va CORS sozlamalarini tekshiring.");
  } finally {
    btn.disabled = false;
    $("mode-toggle").disabled = false;
    btn.textContent = authMode === "register" ? "Ro‘yxatdan o‘tish" : "Kirish";
  }
});

$("mode-toggle").addEventListener("click", () => {
  setAuthMode(authMode === "login" ? "register" : "login");
});

$("toggle-pw").addEventListener("click", () => {
  const input = $("password");
  const show = input.type === "password";
  input.type = show ? "text" : "password";
  $("toggle-pw").textContent = show ? "Yashirish" : "Ko'rsatish";
});

/* ---------- Dashboard ---------- */
async function loadDashboard() {
  const token = localStorage.getItem(TOKEN_KEY);
  const err = $("dash-error");
  const refresh = $("refresh");
  clearError(err);
  clearDashNotice();
  $("tasks-section").hidden = true;

  if (!token) { showLogin(); return; }

  renderTokenParts(token);
  renderSession(token);
  refresh.disabled = true;
  refresh.textContent = "Tekshirilmoqda…";
  $("server-status").textContent = "Tekshirilmoqda…";
  $("server-message").textContent = "Backend bilan aloqa tekshirilmoqda.";
  $("server-indicator").classList.remove("is-offline", "is-warning");

  try {
    const res = await fetch(`${API_URL}/api/dashboard/stats`, {
      headers: { Authorization: `Bearer ${token}` }
    });

    // Backend noto‘g‘ri yoki muddati o‘tgan token uchun 401 qaytaradi.
    if (res.status === 401) {
      logout();
      showError($("error"), "Sessiya tugadi. Qayta kiring.");
      return;
    }
    if (!res.ok) {
      $("server-status").textContent = `Javob xatosi (${res.status})`;
      $("server-indicator").classList.add("is-warning");
      showError(err, `Server xatosi (${res.status}).`);
      return;
    }

    const stats = await res.json();
    accountUsername = typeof stats.foydalanuvchi === "string" ? stats.foydalanuvchi : "Foydalanuvchi";
    if (!await loadJwtInfo(token)) return;
    if (!localStorage.getItem(TOKEN_KEY)) return;
    await loadTasks();
    if (!localStorage.getItem(TOKEN_KEY)) return;
    $("tasks-section").hidden = false;
    $("welcome").textContent = `Xush kelibsiz, ${accountUsername}!`;
    $("profile-username").textContent = accountUsername;
    $("avatar-initials").textContent = Array.from(accountUsername.trim())[0]?.toLocaleUpperCase("uz-UZ") || "?";
    $("server-status").textContent = typeof stats.status === "string" ? stats.status : "Ulandi";
    $("server-message").textContent = typeof stats.tizim_xabari === "string"
      ? stats.tizim_xabari
      : "Himoyalangan API muvaffaqiyatli javob berdi.";
    $("server-time").textContent = stats.server_vaqti ? formatDate(stats.server_vaqti) : "Mavjud emas";
  } catch (e) {
    $("server-status").textContent = "Ulanish yo‘q";
    $("server-message").textContent = "Backend manzili va server holatini tekshiring.";
    $("server-indicator").classList.add("is-offline");
    showError(err, "Serverga ulanib bo‘lmadi.");
  } finally {
    refresh.disabled = false;
    refresh.textContent = "Yangilash";
  }
}

function renderSession(token) {
  clearInterval(sessionTimer);
  sessionTimer = null;

  try {
    const { payload } = decodeToken(token);
    const expiresAt = Number(payload.exp) * 1000;
    if (!Number.isFinite(expiresAt) || !payload.exp) throw new Error("Token muddati yo‘q");

    $("session-expiry").textContent = `Token muddati: ${formatDate(expiresAt)}`;
    const updateCountdown = () => {
      const remaining = expiresAt - Date.now();
      if (remaining <= 0) {
        $("session-countdown").textContent = "Sessiya muddati tugagan";
        $("session-badge").textContent = "Muddati tugagan";
        $("session-badge").classList.add("is-warning");
        clearInterval(sessionTimer);
        sessionTimer = null;
        return;
      }

      const seconds = Math.floor(remaining / 1000);
      const hours = Math.floor(seconds / 3600);
      const minutes = Math.floor((seconds % 3600) / 60);
      const leftoverSeconds = seconds % 60;
      $("session-countdown").textContent = hours
        ? `${hours} soat ${minutes} daqiqa qoldi`
        : `${minutes} daqiqa ${leftoverSeconds} soniya qoldi`;
      $("session-badge").textContent = remaining <= 5 * 60 * 1000 ? "Yaqinda tugaydi" : "Faol";
      $("session-badge").classList.toggle("is-warning", remaining <= 5 * 60 * 1000);
    };

    updateCountdown();
    if (expiresAt > Date.now()) sessionTimer = setInterval(updateCountdown, 1000);
  } catch (e) {
    $("session-countdown").textContent = "Sessiya muddati aniqlanmadi";
    $("session-expiry").textContent = "Token muddati: mavjud emas";
    $("session-badge").textContent = "Tekshirib bo‘lmadi";
    $("session-badge").classList.add("is-warning");
  }
}

function showDashNotice(text) {
  const el = $("dash-notice");
  el.textContent = text;
  el.hidden = false;
}

function clearDashNotice() {
  const el = $("dash-notice");
  el.textContent = "";
  el.hidden = true;
}

function normalizeTask(task) {
  if (!task || (typeof task.id !== "string" && typeof task.id !== "number")
    || typeof task.title !== "string" || typeof task.completed !== "boolean") return null;
  return { id: String(task.id), title: task.title, completed: task.completed };
}

function legacyTasksStorageKey() {
  return `${LEGACY_TASKS_KEY_PREFIX}${encodeURIComponent(accountUsername)}`;
}

async function taskApi(path, options = {}) {
  const token = localStorage.getItem(TOKEN_KEY);
  const headers = { ...options.headers, Authorization: `Bearer ${token}` };
  if (options.body) headers["Content-Type"] = "application/json";

  const response = await fetch(`${API_URL}/api/tasks${path}`, { ...options, headers });
  if (response.status === 401) {
    logout();
    showError($("error"), "Sessiya tugadi. Qayta kiring.");
    throw new Error("Sessiya tugadi. Qayta kiring.");
  }
  if (!response.ok) {
    const message = response.status === 404
      ? "Vazifa topilmadi yoki unga ruxsatingiz yo‘q."
      : `Vazifa so‘rovi bajarilmadi (${response.status}).`;
    throw new Error(message);
  }
  return response.status === 204 ? null : response.json();
}

async function loadTasks() {
  clearError($("task-error"));
  try {
    const result = await taskApi("");
    if (!Array.isArray(result)) throw new Error("Backend vazifalar ro‘yxatini noto‘g‘ri qaytardi.");
    tasks = result.map(normalizeTask).filter(Boolean);
    await migrateLegacyTasks();
  } catch (error) {
    tasks = [];
    showError($("task-error"), error.message || "Vazifalarni yuklab bo‘lmadi.");
  }
  renderTasks();
}

async function migrateLegacyTasks() {
  const storageKey = legacyTasksStorageKey();
  let saved;
  try {
    saved = localStorage.getItem(storageKey);
  } catch (error) {
    showError($("task-error"), "Eski vazifalarni brauzer xotirasidan o‘qib bo‘lmadi.");
    return;
  }
  if (!saved) return;

  let pending;
  try {
    pending = JSON.parse(saved);
    if (!Array.isArray(pending) || pending.some((task) => !task || typeof task.id !== "string"
      || typeof task.title !== "string" || typeof task.completed !== "boolean")) {
      throw new Error("Eski vazifalar formati noto‘g‘ri.");
    }
  } catch (error) {
    showError($("task-error"), error.message || "Eski vazifalarni o‘qib bo‘lmadi.");
    return;
  }
  if (!pending.length) {
    localStorage.removeItem(storageKey);
    return;
  }

  for (const legacyTask of [...pending].reverse()) {
    try {
      const migrated = normalizeTask(await taskApi("", {
        method: "POST",
        body: JSON.stringify({
          title: legacyTask.title,
          completed: legacyTask.completed,
          clientId: legacyTask.id
        })
      }));
      if (!migrated) throw new Error("Backend ko‘chirilgan vazifani qaytarmadi.");
      tasks.unshift(migrated);
      pending = pending.filter((task) => task.id !== legacyTask.id);
      if (pending.length) localStorage.setItem(storageKey, JSON.stringify(pending));
      else localStorage.removeItem(storageKey);
    } catch (error) {
      showError($("task-error"), error.message || "Eski vazifalarni serverga ko‘chirib bo‘lmadi.");
      return;
    }
  }
}

function renderTasks() {
  const list = $("task-list");
  const completedCount = tasks.filter((task) => task.completed).length;
  const remainingCount = tasks.length - completedCount;
  const visibleTasks = tasks.filter((task) => taskFilter === "all"
    || (taskFilter === "active" && !task.completed)
    || (taskFilter === "completed" && task.completed));

  $("task-count").textContent = `${tasks.length} ta vazifa`;
  $("task-progress").textContent = `${remainingCount} ta qolgan · ${completedCount} ta bajarilgan`;
  list.replaceChildren();

  for (const task of visibleTasks) {
    const item = document.createElement("li");
    item.classList.add("task-item");
    if (task.completed) item.classList.add("is-completed");

    const main = document.createElement("div");
    main.classList.add("task-main");
    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.checked = task.completed;
    checkbox.classList.add("task-checkbox");
    checkbox.setAttribute("aria-label", `“${task.title}” bajarildi`);
    checkbox.addEventListener("change", async () => {
      const completed = checkbox.checked;
      checkbox.disabled = true;
      clearError($("task-error"));
      try {
        const updated = normalizeTask(await taskApi(`/${encodeURIComponent(task.id)}`, {
          method: "PATCH",
          body: JSON.stringify({ completed })
        }));
        if (!updated) throw new Error("Backend vazifa holatini qaytarmadi.");
        tasks = tasks.map((itemToUpdate) => itemToUpdate.id === updated.id ? updated : itemToUpdate);
        renderTasks();
      } catch (error) {
        checkbox.checked = task.completed;
        checkbox.disabled = false;
        showError($("task-error"), error.message || "Vazifa holatini saqlab bo‘lmadi.");
      }
    });

    const title = document.createElement("span");
    title.classList.add("task-label");
    title.textContent = task.title;
    main.append(checkbox, title);

    const removeButton = document.createElement("button");
    removeButton.type = "button";
    removeButton.classList.add("task-delete");
    removeButton.textContent = "O‘chirish";
    removeButton.setAttribute("aria-label", `“${task.title}” vazifasini o‘chirish`);
    removeButton.addEventListener("click", async () => {
      removeButton.disabled = true;
      clearError($("task-error"));
      try {
        await taskApi(`/${encodeURIComponent(task.id)}`, { method: "DELETE" });
        tasks = tasks.filter((itemToKeep) => itemToKeep.id !== task.id);
        renderTasks();
      } catch (error) {
        removeButton.disabled = false;
        showError($("task-error"), error.message || "Vazifani o‘chirib bo‘lmadi.");
      }
    });

    item.append(main, removeButton);
    list.append(item);
  }

  $("task-empty").hidden = visibleTasks.length > 0;
  if (!visibleTasks.length) {
    $("task-empty").textContent = tasks.length ? "Bu filtrda vazifa yo‘q." : "Birinchi vazifangizni qo‘shing.";
  }

  for (const [filter, id] of [["all", "task-filter-all"], ["active", "task-filter-active"], ["completed", "task-filter-completed"]]) {
    const button = $(id);
    button.classList.toggle("is-active", taskFilter === filter);
    button.setAttribute("aria-pressed", String(taskFilter === filter));
  }
}

async function addTask(title) {
  const trimmedTitle = title.trim();
  if (!trimmedTitle) {
    showError($("task-error"), "Vazifa matnini kiriting.");
    return;
  }

  clearError($("task-error"));
  const submitButton = $("task-submit");
  submitButton.disabled = true;
  try {
    const created = normalizeTask(await taskApi("", {
      method: "POST",
      body: JSON.stringify({ title: trimmedTitle })
    }));
    if (!created) throw new Error("Backend yangi vazifani qaytarmadi.");
    tasks.unshift(created);
    renderTasks();
    $("task-input").value = "";
    $("task-input").focus();
  } catch (error) {
    showError($("task-error"), error.message || "Vazifani qo‘shib bo‘lmadi.");
  } finally {
    submitButton.disabled = false;
  }
}

function setTaskFilter(filter) {
  taskFilter = filter;
  renderTasks();
}

function renderTokenParts(token) {
  try {
    const { header, payload } = decodeToken(token);
    const claimText = (value) => typeof value === "string" && value ? value : "Mavjud emas";
    $("jwt-algorithm").textContent = claimText(header.alg);
    $("jwt-type").textContent = claimText(header.typ);
    $("jwt-subject").textContent = claimText(payload.sub);
    $("jwt-issuer").textContent = claimText(payload.iss);
    $("jwt-audience").textContent = Array.isArray(payload.aud)
      ? payload.aud.join(", ")
      : claimText(payload.aud);
    $("jwt-token-id").textContent = claimText(payload.jti);
    $("jwt-issued-at").textContent = formatUnix(payload.iat);
    $("jwt-expires-at").textContent = formatUnix(payload.exp);
    $("jwt-remaining").textContent = formatDuration(Number(payload.exp) - Math.floor(Date.now() / 1000));
    $("jwt-checked-at").textContent = "—";
    $("jwt-validation-badge").textContent = "Tekshirilmoqda";
    $("jwt-validation-badge").classList.add("is-warning");
    $("jwt-validation-message").textContent = "Token tarkibi o‘qildi; imzo backendda tekshirilmoqda.";
    const lines = [
      "Sarlavha (header):",
      JSON.stringify(header, null, 2),
      "",
      "Yuk (payload):",
      JSON.stringify(payload, null, 2),
    ];
    $("token-parts").textContent = lines.join("\n");
  } catch {
    $("token-parts").textContent = "Tokenni o'qib bo'lmadi.";
    markJwtUnverified("Token tarkibini o‘qib bo‘lmadi.");
  }
}

async function loadJwtInfo(token) {
  try {
    const response = await fetch(`${API_URL}/api/auth/token-info`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    if (response.status === 401) {
      logout();
      showError($("error"), "Sessiya tugadi. Qayta kiring.");
      return false;
    }
    if (!response.ok) throw new Error(`Server JWT ma’lumotini qaytarmadi (${response.status}).`);

    const info = await response.json();
    const { header, payload } = decodeToken(token);
    const audienceMatches = Array.isArray(payload.aud)
      ? payload.aud.includes(info.audience)
      : info.audience === payload.aud;
    const claimsMatch = info.subject === payload.sub
      && info.algorithm === header.alg
      && info.type === header.typ
      && info.issuer === payload.iss
      && audienceMatches
      && info.tokenId === payload.jti;
    if (info.signatureValid !== true || !claimsMatch) {
      throw new Error("Server qaytargan JWT tasdig‘i mos kelmadi.");
    }

    const claimText = (value) => typeof value === "string" && value ? value : "Mavjud emas";
    $("jwt-algorithm").textContent = claimText(info.algorithm);
    $("jwt-type").textContent = claimText(info.type);
    $("jwt-subject").textContent = claimText(info.subject);
    $("jwt-issuer").textContent = claimText(info.issuer);
    $("jwt-audience").textContent = claimText(info.audience);
    $("jwt-token-id").textContent = claimText(info.tokenId);
    $("jwt-issued-at").textContent = formatDate(info.issuedAt);
    $("jwt-expires-at").textContent = formatDate(info.expiresAt);
    $("jwt-remaining").textContent = formatDuration(info.expiresInSeconds);
    $("jwt-checked-at").textContent = formatDate(info.checkedAt);
    $("jwt-validation-badge").textContent = "Server tasdiqladi";
    $("jwt-validation-badge").classList.remove("is-warning");
    $("jwt-validation-message").textContent = "Imzo backendda tekshirildi; token hozirgi hisobga mos va haqiqiy.";
    return true;
  } catch (error) {
    markJwtUnverified(error.message || "Server JWT imzosini tasdiqlay olmadi.");
    return true;
  }
}

function markJwtUnverified(message) {
  const badge = $("jwt-validation-badge");
  badge.textContent = "Tasdiqlanmadi";
  badge.classList.add("is-warning");
  $("jwt-validation-message").textContent = message;
}

function logout() {
  localStorage.removeItem(TOKEN_KEY);
  accountUsername = "";
  tasks = [];
  taskFilter = "all";
  $("tasks-section").hidden = true;
  clearDashNotice();
  clearError($("dash-error"));
  showLogin();
}

$("logout").addEventListener("click", () => { clearError($("error")); logout(); });
$("refresh").addEventListener("click", loadDashboard);
$("copy-username").addEventListener("click", async () => {
  clearDashNotice();
  clearError($("dash-error"));
  if (!accountUsername) {
    showError($("dash-error"), "Login nomi hali yuklanmadi.");
    return;
  }

  try {
    await navigator.clipboard.writeText(accountUsername);
    showDashNotice("Login nomi nusxalandi.");
  } catch (e) {
    showError($("dash-error"), "Login nomini nusxalab bo‘lmadi.");
  }
});
$("task-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  await addTask($("task-input").value);
});
$("task-filter-all").addEventListener("click", () => setTaskFilter("all"));
$("task-filter-active").addEventListener("click", () => setTaskFilter("active"));
$("task-filter-completed").addEventListener("click", () => setTaskFilter("completed"));

/* ---------- Boshlanish ---------- */
setAuthMode("login");
if (localStorage.getItem(TOKEN_KEY)) showDashboard(); else showLogin();
