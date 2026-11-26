// Backend manzili (LoginBackend ishlab turgan joy)
const API_URL = "http://localhost:8080";
const TOKEN_KEY = "jwt_token";
let authMode = "login";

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

function formatUnix(sec) { return new Date(sec * 1000).toLocaleString("uz-UZ"); }

/* ---------- Ekranlar ---------- */
function showLogin() {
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
  clearError(err);

  if (!token) { showLogin(); return; }

  renderTokenParts(token);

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
      showError(err, `Server xatosi (${res.status}).`);
      return;
    }

    const stats = await res.json();
    $("welcome").textContent = `Xush kelibsiz, ${stats.foydalanuvchi}.`;

    const labels = {
      foydalanuvchi: "Foydalanuvchi",
      status: "Holat",
      tizim_xabari: "Tizim xabari",
      server_vaqti: "Server vaqti"
    };
    const dl = $("stats");
    dl.replaceChildren();
    for (const [key, label] of Object.entries(labels)) {
      if (!(key in stats)) continue;
      const row = document.createElement("div");
      const dt = document.createElement("dt");
      const dd = document.createElement("dd");
      dt.textContent = label;
      dd.textContent = key === "server_vaqti"
        ? new Date(stats[key]).toLocaleString("uz-UZ")
        : stats[key];
      row.append(dt, dd);
      dl.append(row);
    }
  } catch (e) {
    showError(err, "Serverga ulanib bo'lmadi.");
  }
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
  clearError($("dash-error"));
  showLogin();
}

$("logout").addEventListener("click", () => { clearError($("error")); logout(); });
$("refresh").addEventListener("click", loadDashboard);

/* ---------- Boshlanish ---------- */
setAuthMode("login");
if (localStorage.getItem(TOKEN_KEY)) showDashboard(); else showLogin();
