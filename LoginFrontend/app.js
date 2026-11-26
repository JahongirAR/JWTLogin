// Backend manzili (LoginBackend ishlab turgan joy)
const API_URL = "http://localhost:8080";
const TOKEN_KEY = "jwt_token";
const TASKS_KEY_PREFIX = "jwt_tasks_";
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
    loadTasks();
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

function taskStorageKey() {
  return `${TASKS_KEY_PREFIX}${encodeURIComponent(accountUsername)}`;
}

function loadTasks() {
  try {
    const saved = localStorage.getItem(taskStorageKey());
    const parsed = saved ? JSON.parse(saved) : [];
    tasks = Array.isArray(parsed)
      ? parsed.filter((task) => task && typeof task.id === "string" && typeof task.title === "string" && typeof task.completed === "boolean")
      : [];
  } catch (e) {
    tasks = [];
  }
  renderTasks();
}

function saveTasks() {
  try {
    localStorage.setItem(taskStorageKey(), JSON.stringify(tasks));
    return true;
  } catch (e) {
    showError($("task-error"), "Vazifalarni saqlab bo‘lmadi. Brauzer xotirasini tekshiring.");
    return false;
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
    checkbox.addEventListener("change", () => {
      task.completed = checkbox.checked;
      saveTasks();
      renderTasks();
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
    removeButton.addEventListener("click", () => {
      tasks = tasks.filter((itemToKeep) => itemToKeep.id !== task.id);
      saveTasks();
      renderTasks();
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

function addTask(title) {
  const trimmedTitle = title.trim();
  if (!trimmedTitle) {
    showError($("task-error"), "Vazifa matnini kiriting.");
    return;
  }

  clearError($("task-error"));
  tasks.unshift({ id: `${Date.now()}-${Math.random().toString(36).slice(2)}`, title: trimmedTitle, completed: false });
  saveTasks();
  renderTasks();
  $("task-input").value = "";
  $("task-input").focus();
}

function setTaskFilter(filter) {
  taskFilter = filter;
  renderTasks();
}

function renderTokenParts(token) {
  try {
    const { header, payload, signature } = decodeToken(token);
    const lines = [
      "Sarlavha (header):",
      JSON.stringify(header, null, 2),
      "",
      "Yuk (payload):",
      JSON.stringify(payload, null, 2),
      "",
      `Berilgan vaqt: ${formatUnix(payload.iat)}`,
      `Amal qilish muddati: ${formatUnix(payload.exp)}`,
      "",
      "Imzo (signature):",
      signature
    ];
    $("token-parts").textContent = lines.join("\n");
  } catch {
    $("token-parts").textContent = "Tokenni o'qib bo'lmadi.";
  }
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
$("task-form").addEventListener("submit", (e) => {
  e.preventDefault();
  addTask($("task-input").value);
});
$("task-filter-all").addEventListener("click", () => setTaskFilter("all"));
$("task-filter-active").addEventListener("click", () => setTaskFilter("active"));
$("task-filter-completed").addEventListener("click", () => setTaskFilter("completed"));

/* ---------- Boshlanish ---------- */
setAuthMode("login");
if (localStorage.getItem(TOKEN_KEY)) showDashboard(); else showLogin();
