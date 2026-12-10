/* Shared jsdom harness for the FormPilot tests. */
const fs = require("fs");
const path = require("path");
const { JSDOM } = require("jsdom");

const root = path.join(__dirname, "..");
const read = (rel) => fs.readFileSync(path.join(root, rel), "utf8");

function stubVisibility(window) {
  // jsdom always reports empty client rects, which would hide every field.
  window.Element.prototype.getClientRects = function getClientRects() {
    return [{ x: 0, y: 0, width: 200, height: 24, top: 0, left: 0, right: 200, bottom: 24 }];
  };
  window.Element.prototype.getBoundingClientRect = function getBoundingClientRect() {
    return { x: 0, y: 0, width: 200, height: 24, top: 0, left: 0, right: 200, bottom: 24 };
  };
}

function memoryStore(initial) {
  const store = { ...initial };
  return {
    store,
    get: async (keys) => {
      const out = {};
      const list =
        typeof keys === "string"
          ? [keys]
          : Array.isArray(keys)
            ? keys
            : Object.keys(keys && typeof keys === "object" ? keys : store);
      for (const key of list) {
        if (store[key] !== undefined) out[key] = store[key];
      }
      return out;
    },
    set: async (obj) => {
      Object.assign(store, obj);
    },
    remove: async (key) => {
      delete store[key];
    },
  };
}

function setupContent({ html, url = "https://example.com/apply", profile = {}, settings = {}, resume = null }) {
  const dom = new JSDOM(html, { url, runScripts: "outside-only", pretendToBeVisual: true });
  const { window } = dom;
  stubVisibility(window);

  // jsdom has no editable FileList; the extension falls back to assigning `files`.
  Object.defineProperty(window.HTMLInputElement.prototype, "files", {
    configurable: true,
    get() {
      return this._files || null;
    },
    set(value) {
      this._files = value;
    },
  });

  window.DataTransfer = class DataTransfer {
    constructor() {
      this._items = [];
      this.items = { add: (file) => this._items.push(file) };
    }
    get files() {
      const files = this._items.slice();
      files.item = (i) => files[i] || null;
      return files;
    }
  };

  const store = memoryStore({ profile, settings, resume });
  const listeners = [];
  window.chrome = {
    storage: {
      local: { get: store.get, set: store.set, remove: store.remove },
      onChanged: { addListener() {} },
    },
    runtime: { onMessage: { addListener: (fn) => listeners.push(fn) } },
  };

  window.eval(read("src/content.js"));

  const fill = () =>
    new Promise((resolve) => {
      let answered = false;
      for (const fn of listeners) {
        fn({ type: "AUTOFILL" }, {}, (result) => {
          if (answered) return;
          answered = true;
          resolve(result);
        });
      }
    });

  const widget = () => window.document.getElementById("__formpilot_host");

  return { dom, window, doc: window.document, fill, store, widget };
}

function setupOptions({ profile = {}, settings = {}, resume = null, url = "https://example.com/options" } = {}) {
  const dom = new JSDOM(read("src/options.html"), {
    url,
    runScripts: "outside-only",
    pretendToBeVisual: true,
  });
  const { window } = dom;
  stubVisibility(window);

  const store = memoryStore({ profile, settings, resume });
  window.chrome = {
    storage: {
      local: { get: store.get, set: store.set, remove: store.remove },
      onChanged: { addListener() {} },
    },
    tabs: { create() {} },
  };
  Object.defineProperty(window.HTMLInputElement.prototype, "files", {
    configurable: true,
    get() {
      return this._files || null;
    },
    set(value) {
      this._files = value;
    },
  });

  window.alert = () => {};
  window.confirm = () => true;
  window.URL.createObjectURL = () => "blob:formpilot";
  window.URL.revokeObjectURL = () => {};

  window.eval(read("src/options.js"));
  window.document.dispatchEvent(new window.Event("DOMContentLoaded"));
  return { dom, window, doc: window.document, store };
}

const wait = (ms = 10) => new Promise((r) => setTimeout(r, ms));

module.exports = { read, setupContent, setupOptions, wait };
