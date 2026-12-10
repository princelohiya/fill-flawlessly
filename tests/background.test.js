const test = require("node:test");
const assert = require("node:assert/strict");
const vm = require("node:vm");
const { read, wait } = require("./helpers");

function setupBackground({ profile = {} } = {}) {
  const store = { profile };
  const menus = [];
  const sentTabMessages = [];
  const createdTabs = [];
  const updatedTabs = [];
  const listeners = {
    installed: [],
    menuClicked: [],
    runtimeMessage: [],
    storageChanged: [],
  };

  const chrome = {
    storage: {
      local: {
        get: async (key) => ({ [key]: store[key] }),
        set: async (obj) => Object.assign(store, obj),
      },
      onChanged: { addListener: (fn) => listeners.storageChanged.push(fn) },
    },
    contextMenus: {
      removeAll: (cb) => {
        menus.length = 0;
        if (cb) cb();
      },
      create: (props, cb) => {
        menus.push(props);
        if (cb) cb();
      },
      onClicked: { addListener: (fn) => listeners.menuClicked.push(fn) },
    },
    commands: { onCommand: { addListener() {} } },
    tabs: {
      query: async (q) => (q && q.url ? [] : [{ id: 7 }]),
      sendMessage: async (tabId, msg, opts) => {
        sentTabMessages.push({ tabId, msg, opts });
        return { ok: true };
      },
      create: async (opts) => createdTabs.push(opts),
      update: async (id, opts) => updatedTabs.push({ id, opts }),
    },
    runtime: {
      lastError: null,
      getURL: (p) => `chrome-extension://test/${p}`,
      openOptionsPage: () => createdTabs.push({ url: "options" }),
      onInstalled: { addListener: (fn) => listeners.installed.push(fn) },
      onStartup: { addListener() {} },
      onMessage: { addListener: (fn) => listeners.runtimeMessage.push(fn) },
    },
  };

  const context = {
    chrome,
    URLSearchParams,
    Map,
    Promise,
    console,
  };
  vm.runInNewContext(read("src/background.js"), context);

  return { store, menus, sentTabMessages, createdTabs, updatedTabs, listeners };
}

test("background builds context menus from profile and dispatches FILL_FOCUSED to frameId", async () => {
  const bg = setupBackground({
    profile: {
      basics: { firstName: "Aarav", lastName: "Sharma", email: "aarav@example.com" },
      links: { linkedin: "https://linkedin.com/in/aarav" },
    },
  });

  bg.listeners.installed.forEach((fn) => fn({ reason: "update" }));
  await wait(30);

  const root = bg.menus.find((m) => m.id === "fill-flawlessly-root");
  assert.ok(root, "root context menu created");

  const fullNameItem = bg.menus.find((m) => m.id === "fill-flawlessly-field:fullName");
  assert.ok(fullNameItem);
  assert.equal(fullNameItem.enabled, true);
  assert.match(fullNameItem.title, /Aarav Sharma/);

  const githubItem = bg.menus.find((m) => m.id === "fill-flawlessly-field:github");
  assert.ok(githubItem);
  assert.equal(githubItem.enabled, false);

  await bg.listeners.menuClicked[0](
    { menuItemId: "fill-flawlessly-field:linkedin", frameId: 12 },
    { id: 42 }
  );
  assert.equal(bg.sentTabMessages.length, 1);
  assert.deepStrictEqual(JSON.parse(JSON.stringify(bg.sentTabMessages[0])), {
    tabId: 42,
    msg: {
      type: "FILL_FOCUSED",
      fieldKey: "linkedin",
      value: "https://linkedin.com/in/aarav",
    },
    opts: { frameId: 12 },
  });
});

test("background OPEN_OPTIONS opens focus and tracker URLs", async () => {
  const bg = setupBackground();
  await new Promise((resolve) => {
    bg.listeners.runtimeMessage[0](
      { type: "OPEN_OPTIONS", focus: "basics.phone" },
      {},
      resolve
    );
  });

  assert.equal(bg.createdTabs.length, 1);
  assert.equal(
    bg.createdTabs[0].url,
    "chrome-extension://test/src/options.html?focus=basics.phone"
  );
});
