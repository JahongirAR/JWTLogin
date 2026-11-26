// Backend manzili (LoginBackend ishlab turgan joy)
const API_URL = "http://localhost:8080";
const TOKEN_KEY = "jwt_token";

const $ = (id) => document.getElementById(id);
const viewLogin = $("view-login");
const viewDash = $("view-dashboard");

/* ---------- Yordamchilar ---------- */
function showError(el, text) { el.textContent = text; el.hidden = false; }
function clearError(el) { el.textContent = ""; el.hidden = true; }

function b64urlDecode(str) {
  str = str.replace(/-/g, "+").replace(/_/g, "/");
  while (str.length % 4) str += "=";
  return decodeURIComponent(escape(atob(str)));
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
  $("password").focus();
}

function showDashboard() {
  viewLogin.hidden = true;
  viewDash.hidden = false;
  loadDashboard();
}

/* ---------- Login ---------- */
$("login-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const error = $("error");
  const btn = $("submit");
  clearError(error);

  const username = $("username").value.trim();
  const password = $("password").value;
  if (!username || !password) {
    showError(error, "Login va parolni kiriting.");
    return;
  }

  btn.disabled = true;
  btn.textContent = "Tekshirilmoqda...";

  try {
    const res = await fetch(`${API_URL}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username, password })
    });

    if (res.status === 401) {
      showError(error, "Login yoki parol noto'g'ri.");
      return;
    }
    if (!res.ok) {
      showError(error, `Server xatosi (${res.status}). Qayta urinib ko'ring.`);
      return;
    }

    const data = await res.json();
    localStorage.setItem(TOKEN_KEY, data.token);
    showDashboard();
  } catch (err) {
    showError(error, "Serverga ulanib bo'lmadi. Backend 8080-portda ishlayotganini tekshiring.");
  } finally {
    btn.disabled = false;
    btn.textContent = "Kirish";
  }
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

    // Token yo'q, noto'g'ri yoki muddati o'tgan bo'lsa backend 403 qaytaradi
    if (res.status === 401 || res.status === 403) {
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
  showLogin();
}

$("logout").addEventListener("click", () => { clearError($("error")); logout(); });
$("refresh").addEventListener("click", loadDashboard);

/* ---------- Boshlanish ---------- */
if (localStorage.getItem(TOKEN_KEY)) showDashboard(); else showLogin();
