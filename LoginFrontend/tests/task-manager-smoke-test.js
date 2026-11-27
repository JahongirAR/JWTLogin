const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

class Element {
  constructor(id = "") {
    this.id = id;
    this.textContent = "";
    this.hidden = false;
    this.value = "";
    this.disabled = false;
    this.checked = false;
    this.listeners = {};
    this.children = [];
    this.attributes = {};
    this.classes = new Set();
    this.classList = {
      add: (...names) => names.forEach((name) => this.classes.add(name)),
      remove: (...names) => names.forEach((name) => this.classes.delete(name)),
      toggle: (name, force) => force ? this.classes.add(name) : this.classes.delete(name)
    };
  }

  addEventListener(name, callback) { this.listeners[name] = callback; }
  append(...elements) { this.children.push(...elements); }
  replaceChildren(...elements) { this.children = [...elements]; }
  setAttribute(name, value) { this.attributes[name] = String(value); }
  focus() {}
}

function makeToken(username) {
  const header = Buffer.from(JSON.stringify({ alg: "HS256", typ: "JWT" })).toString("base64url");
  const payload = Buffer.from(JSON.stringify({
    sub: username,
    iss: "jwt-login",
    aud: "jwt-login-frontend",
    jti: "test-token-id",
    iat: Math.floor(Date.now() / 1000),
    exp: Math.floor(Date.now() / 1000) + 3600
  })).toString("base64url");
  return `${header}.${payload}.signature`;
}

async function createPage(username, storage, serverTasks, tokenInfoOverrides = {}) {
  const elements = new Map();
  const html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");
  storage.set("jwt_token", makeToken(username));
  const tokenInfo = {
    signatureValid: true,
    algorithm: "HS256",
    type: "JWT",
    subject: username,
    issuer: "jwt-login",
    audience: "jwt-login-frontend",
    tokenId: "test-token-id",
    issuedAt: new Date().toISOString(),
    expiresAt: new Date(Date.now() + 3600000).toISOString(),
    checkedAt: new Date().toISOString(),
    expiresInSeconds: 3600,
    ...tokenInfoOverrides
  };
  let nextTaskId = 1;
  const getElement = (id) => {
    if (!elements.has(id)) elements.set(id, new Element(id));
    return elements.get(id);
  };
  for (const [, id] of html.matchAll(/id="([^"]+)"/g)) getElement(id);
  const context = {
    document: { getElementById: getElement, createElement: () => new Element() },
    localStorage: {
      getItem: (key) => storage.get(key) ?? null,
      setItem: (key, value) => storage.set(key, value),
      removeItem: (key) => storage.delete(key)
    },
    navigator: { clipboard: { writeText: async () => {} } },
    atob: (value) => Buffer.from(value, "base64").toString("binary"),
    TextDecoder,
    Uint8Array,
    Date,
    setInterval: () => 1,
    clearInterval: () => {},
    fetch: async (url, options = {}) => {
      const method = options.method || "GET";
      if (url === "http://localhost:8080/api/dashboard/stats") {
        return { ok: true, status: 200, json: async () => ({ foydalanuvchi: username, status: "Faol" }) };
      }
      if (url === "http://localhost:8080/api/auth/token-info") {
        assert.equal(options.headers.Authorization, `Bearer ${storage.get("jwt_token")}`);
        return {
          ok: true,
          status: 200,
          json: async () => tokenInfo
        };
      }

      assert.equal(options.headers.Authorization, `Bearer ${storage.get("jwt_token")}`);
      const accountTasks = serverTasks.get(username) || [];
      serverTasks.set(username, accountTasks);
      const publicTask = ({ id, title, completed }) => ({ id, title, completed });
      if (url === "http://localhost:8080/api/tasks" && method === "GET") {
        return { ok: true, status: 200, json: async () => accountTasks.map(publicTask) };
      }
      if (url === "http://localhost:8080/api/tasks" && method === "POST") {
        const request = JSON.parse(options.body);
        const existing = request.clientId
          ? accountTasks.find((task) => task.clientId === request.clientId)
          : null;
        if (existing) return { ok: true, status: 200, json: async () => publicTask(existing) };
        const task = {
          id: String(nextTaskId++),
          title: request.title,
          completed: Boolean(request.completed),
          clientId: request.clientId
        };
        accountTasks.unshift(task);
        return { ok: true, status: 201, json: async () => publicTask(task) };
      }

      const taskId = decodeURIComponent(url.split("/").at(-1));
      const taskIndex = accountTasks.findIndex((task) => task.id === taskId);
      if (taskIndex === -1) return { ok: false, status: 404, json: async () => ({}) };
      if (method === "PATCH") {
        accountTasks[taskIndex].completed = JSON.parse(options.body).completed;
        return { ok: true, status: 200, json: async () => publicTask(accountTasks[taskIndex]) };
      }
      if (method === "DELETE") {
        accountTasks.splice(taskIndex, 1);
        return { ok: true, status: 204, json: async () => null };
      }
      return { ok: false, status: 405, json: async () => ({}) };
    }
  };

  vm.runInNewContext(fs.readFileSync(path.join(__dirname, "..", "app.js"), "utf8"), context);
  await new Promise((resolve) => setImmediate(resolve));
  return { elements };
}

async function main() {
  const html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");
  for (const id of ["tasks-section", "task-form", "task-input", "task-submit", "task-list", "task-count", "task-empty"]) {
    assert.match(html, new RegExp(`id="${id}"`), `Missing task UI element: ${id}`);
  }

  const storage = new Map();
  const serverTasks = new Map();
  const alice = await createPage("alice", storage, serverTasks);
  const form = alice.elements.get("task-form");
  const input = alice.elements.get("task-input");

  assert.equal(alice.elements.get("tasks-section").hidden, false);
  assert.equal(alice.elements.get("task-list").children.length, 0);
  assert.equal(alice.elements.get("jwt-validation-badge").textContent, "Server tasdiqladi");
  assert.equal(alice.elements.get("jwt-algorithm").textContent, "HS256");
  assert.equal(alice.elements.get("jwt-subject").textContent, "alice");
  assert.equal(alice.elements.get("jwt-issuer").textContent, "jwt-login");
  assert.equal(alice.elements.get("jwt-audience").textContent, "jwt-login-frontend");
  assert.equal(alice.elements.get("jwt-token-id").textContent, "test-token-id");
  assert.doesNotMatch(alice.elements.get("token-parts").textContent, /signature/);

  const unverified = await createPage("unverified", new Map(), new Map(), { signatureValid: false });
  assert.equal(unverified.elements.get("jwt-validation-badge").textContent, "Tasdiqlanmadi");
  const mismatchedClaims = await createPage("mismatched", new Map(), new Map(), { issuer: "unexpected-issuer" });
  assert.equal(mismatchedClaims.elements.get("jwt-validation-badge").textContent, "Tasdiqlanmadi");

  input.value = "Read a book";
  await form.listeners.submit({ preventDefault() {} });
  assert.equal(alice.elements.get("task-list").children.length, 1);
  assert.match(alice.elements.get("task-count").textContent, /1/);
  assert.equal(serverTasks.get("alice")[0].title, "Read a book");

  let task = alice.elements.get("task-list").children[0];
  const checkbox = task.children[0].children[0];
  checkbox.checked = true;
  await checkbox.listeners.change({ target: checkbox });
  assert.match(alice.elements.get("task-progress").textContent, /0 ta qolgan/);
  assert.equal(serverTasks.get("alice")[0].completed, true);

  alice.elements.get("task-filter-active").listeners.click();
  assert.equal(alice.elements.get("task-list").children.length, 0);
  assert.equal(alice.elements.get("task-empty").hidden, false);
  alice.elements.get("task-filter-completed").listeners.click();
  assert.equal(alice.elements.get("task-list").children.length, 1);

  alice.elements.get("task-filter-all").listeners.click();
  input.value = "<img src=x onerror=alert(1)>";
  await form.listeners.submit({ preventDefault() {} });
  task = alice.elements.get("task-list").children[0];
  assert.equal(task.children[0].children[1].textContent, "<img src=x onerror=alert(1)>");
  await task.children[1].listeners.click();
  assert.equal(alice.elements.get("task-list").children.length, 1);
  assert.equal(serverTasks.get("alice").length, 1);

  input.value = "   ";
  await form.listeners.submit({ preventDefault() {} });
  assert.equal(alice.elements.get("task-list").children.length, 1);
  assert.equal(alice.elements.get("task-error").hidden, false);

  const bob = await createPage("bob", storage, serverTasks);
  assert.equal(bob.elements.get("task-list").children.length, 0);
  assert.equal(serverTasks.get("bob").length, 0);
  const aliceReloaded = await createPage("alice", storage, serverTasks);
  assert.equal(aliceReloaded.elements.get("task-list").children.length, 1);
  assert.equal(aliceReloaded.elements.get("task-list").children[0].children[0].children[1].textContent, "Read a book");
  assert.equal(storage.has("jwt_tasks_alice"), false);

  const legacyStorage = new Map([[
    "jwt_tasks_legacy",
    JSON.stringify([{ id: "old-task-1", title: "Old saved task", completed: true }])
  ]]);
  const legacyServerTasks = new Map();
  const migratedPage = await createPage("legacy", legacyStorage, legacyServerTasks);
  assert.equal(migratedPage.elements.get("task-list").children.length, 1);
  assert.equal(migratedPage.elements.get("task-list").children[0].children[0].children[1].textContent, "Old saved task");
  assert.equal(legacyServerTasks.get("legacy")[0].completed, true);
  assert.equal(legacyStorage.has("jwt_tasks_legacy"), false);

  console.log("Task manager smoke test passed");
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});