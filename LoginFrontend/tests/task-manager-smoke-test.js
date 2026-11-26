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

function makeToken() {
  const header = Buffer.from(JSON.stringify({ alg: "HS256" })).toString("base64url");
  const payload = Buffer.from(JSON.stringify({ exp: Math.floor(Date.now() / 1000) + 3600 })).toString("base64url");
  return `${header}.${payload}.signature`;
}

async function createPage(username, storage) {
  const elements = new Map();
  storage.set("jwt_token", makeToken());
  const getElement = (id) => {
    if (!elements.has(id)) elements.set(id, new Element(id));
    return elements.get(id);
  };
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
    fetch: async () => ({
      ok: true,
      status: 200,
      json: async () => ({ foydalanuvchi: username, status: "Faol" })
    })
  };

  vm.runInNewContext(fs.readFileSync(path.join(__dirname, "..", "app.js"), "utf8"), context);
  await new Promise((resolve) => setImmediate(resolve));
  return { elements };
}

async function main() {
  const html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");
  for (const id of ["tasks-section", "task-form", "task-input", "task-list", "task-count", "task-empty"]) {
    assert.match(html, new RegExp(`id="${id}"`), `Missing task UI element: ${id}`);
  }

  const storage = new Map();
  const alice = await createPage("alice", storage);
  const form = alice.elements.get("task-form");
  const input = alice.elements.get("task-input");

  assert.equal(alice.elements.get("tasks-section").hidden, false);
  assert.equal(alice.elements.get("task-list").children.length, 0);

  input.value = "Read a book";
  form.listeners.submit({ preventDefault() {} });
  assert.equal(alice.elements.get("task-list").children.length, 1);
  assert.match(alice.elements.get("task-count").textContent, /1/);

  let task = alice.elements.get("task-list").children[0];
  const checkbox = task.children[0].children[0];
  checkbox.checked = true;
  checkbox.listeners.change({ target: checkbox });
  assert.match(alice.elements.get("task-progress").textContent, /0 ta qolgan/);

  alice.elements.get("task-filter-active").listeners.click();
  assert.equal(alice.elements.get("task-list").children.length, 0);
  assert.equal(alice.elements.get("task-empty").hidden, false);
  alice.elements.get("task-filter-completed").listeners.click();
  assert.equal(alice.elements.get("task-list").children.length, 1);

  alice.elements.get("task-filter-all").listeners.click();
  input.value = "<img src=x onerror=alert(1)>";
  form.listeners.submit({ preventDefault() {} });
  task = alice.elements.get("task-list").children[1];
  assert.equal(task.children[0].children[1].textContent, "<img src=x onerror=alert(1)>");
  task.children[1].listeners.click();
  assert.equal(alice.elements.get("task-list").children.length, 1);

  input.value = "   ";
  form.listeners.submit({ preventDefault() {} });
  assert.equal(alice.elements.get("task-list").children.length, 1);
  assert.equal(alice.elements.get("task-error").hidden, false);

  const bob = await createPage("bob", storage);
  assert.equal(bob.elements.get("task-list").children.length, 0);
  const aliceReloaded = await createPage("alice", storage);
  assert.equal(aliceReloaded.elements.get("task-list").children.length, 1);
  assert.equal(aliceReloaded.elements.get("task-list").children[0].children[0].children[1].textContent, "Read a book");

  console.log("Task manager smoke test passed");
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});