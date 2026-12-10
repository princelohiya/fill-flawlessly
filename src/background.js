/* Fill Flawlessly service worker: keyboard shortcut, context menus, options navigation, first-run setup. */

const MENU_GROUPS = [
  {
    id: "basics",
    title: "Basics",
    fields: [
      { key: "fullName", label: "Full name", path: "basics.fullName" },
      { key: "firstName", label: "First name", path: "basics.firstName" },
      { key: "lastName", label: "Last name", path: "basics.lastName" },
      { key: "email", label: "Email", path: "basics.email" },
      { key: "phone", label: "Phone", path: "basics.phone" },
      { key: "countryCode", label: "Country code", path: "basics.countryCode" },
      { key: "dob", label: "Date of birth", path: "basics.dob" },
      { key: "gender", label: "Gender", path: "basics.gender" },
    ],
  },
  {
    id: "location",
    title: "Location",
    fields: [
      { key: "address", label: "Address", path: "location.address" },
      { key: "city", label: "City", path: "location.city" },
      { key: "state", label: "State", path: "location.state" },
      { key: "postalCode", label: "Postal code", path: "location.postalCode" },
      { key: "country", label: "Country", path: "location.country" },
      { key: "nationality", label: "Nationality", path: "location.nationality" },
    ],
  },
  {
    id: "links",
    title: "Links",
    fields: [
      { key: "linkedin", label: "LinkedIn", path: "links.linkedin" },
      { key: "github", label: "GitHub", path: "links.github" },
      { key: "portfolio", label: "Portfolio / website", path: "links.portfolio" },
      { key: "twitter", label: "X / Twitter", path: "links.twitter" },
    ],
  },
  {
    id: "work",
    title: "Work",
    fields: [
      { key: "currentCompany", label: "Current company", path: "work.currentCompany" },
      { key: "currentTitle", label: "Current title", path: "work.currentTitle" },
      { key: "totalExperience", label: "Total experience", path: "work.totalExperience" },
      { key: "relevantExperience", label: "Relevant experience", path: "work.relevantExperience" },
      { key: "currentCtc", label: "Current CTC", path: "work.currentCtc" },
      { key: "expectedCtc", label: "Expected CTC", path: "work.expectedCtc" },
      { key: "noticePeriod", label: "Notice period", path: "work.noticePeriod" },
      { key: "availableFrom", label: "Available from", path: "work.availableFrom" },
      { key: "willingRelocate", label: "Willing to relocate", path: "work.willingRelocate" },
      { key: "workAuth", label: "Work authorisation", path: "work.workAuth" },
    ],
  },
  {
    id: "education",
    title: "Education",
    fields: [
      { key: "degree", label: "Degree", path: "education.degree" },
      { key: "college", label: "College", path: "education.college" },
      { key: "gradYear", label: "Graduation year", path: "education.gradYear" },
      { key: "cgpa", label: "CGPA / percentage", path: "education.cgpa" },
    ],
  },
  {
    id: "about",
    title: "About you",
    fields: [
      { key: "skills", label: "Key skills", path: "text.skills" },
      { key: "summary", label: "Summary", path: "text.summary" },
    ],
  },
];

const FIELD_BY_KEY = new Map(MENU_GROUPS.flatMap((g) => g.fields.map((f) => [f.key, f])));

function getPath(obj, path) {
  return path.split(".").reduce((o, k) => (o == null ? undefined : o[k]), obj);
}

function resolveFieldValue(profile, key) {
  if (!profile || typeof profile !== "object") return "";
  if (key === "fullName") {
    const explicit = getPath(profile, "basics.fullName");
    if (explicit) return String(explicit).trim();
    return [getPath(profile, "basics.firstName"), getPath(profile, "basics.lastName")]
      .filter(Boolean)
      .map((v) => String(v).trim())
      .join(" ");
  }
  if (key === "noticePeriod") {
    const label = getPath(profile, "work.noticePeriodLabel");
    if (label) return String(label).trim();
    const days = getPath(profile, "work.noticePeriodDays");
    return days != null && days !== "" ? String(days) : "";
  }
  const field = FIELD_BY_KEY.get(key);
  if (!field) return "";
  const v = getPath(profile, field.path);
  return v == null || v === "" ? "" : String(v).trim();
}

function previewText(value, max = 26) {
  const s = String(value || "").replace(/\s+/g, " ").trim();
  if (s.length <= max) return s;
  return `${s.slice(0, max - 1)}…`;
}

function createMenuItem(props) {
  return new Promise((resolve) => {
    chrome.contextMenus.create(props, () => {
      // Ignore runtime.lastError if a duplicate or teardown occurs during rapid reloads.
      void chrome.runtime?.lastError;
      resolve();
    });
  });
}

function removeAllMenus() {
  return new Promise((resolve) => {
    chrome.contextMenus.removeAll(() => {
      void chrome.runtime?.lastError;
      resolve();
    });
  });
}

let menuRebuildQueue = Promise.resolve();
function rebuildContextMenus() {
  if (!chrome.contextMenus) return Promise.resolve();
  menuRebuildQueue = menuRebuildQueue
    .then(async () => {
      const { profile = {} } = await chrome.storage.local.get("profile");
      await removeAllMenus();

      await createMenuItem({
        id: "fill-flawlessly-root",
        title: "Fill Flawlessly — Fill field",
        contexts: ["editable"],
      });

      await createMenuItem({
        id: "fill-flawlessly-fill-all",
        parentId: "fill-flawlessly-root",
        title: "⚡ Fill entire form",
        contexts: ["editable"],
      });

      await createMenuItem({
        id: "fill-flawlessly-sep-top",
        parentId: "fill-flawlessly-root",
        type: "separator",
        contexts: ["editable"],
      });

      for (const group of MENU_GROUPS) {
        await createMenuItem({
          id: `fill-flawlessly-group-${group.id}`,
          parentId: "fill-flawlessly-root",
          title: group.title,
          contexts: ["editable"],
        });

        for (const field of group.fields) {
          const val = resolveFieldValue(profile, field.key);
          const title = val ? `${field.label}: ${previewText(val)}` : `${field.label} (empty)`;
          await createMenuItem({
            id: `fill-flawlessly-field:${field.key}`,
            parentId: `fill-flawlessly-group-${group.id}`,
            title,
            enabled: Boolean(val),
            contexts: ["editable"],
          });
        }
      }

      await createMenuItem({
        id: "fill-flawlessly-sep-bottom",
        parentId: "fill-flawlessly-root",
        type: "separator",
        contexts: ["editable"],
      });

      await createMenuItem({
        id: "fill-flawlessly-open-options",
        parentId: "fill-flawlessly-root",
        title: "Edit profile…",
        contexts: ["editable"],
      });
    })
    .catch(() => {});
  return menuRebuildQueue;
}

async function openOptionsTarget({ tab = "", focus = "" } = {}) {
  const base = chrome.runtime.getURL("src/options.html");
  const params = new URLSearchParams();
  if (focus) params.set("focus", focus);
  const query = params.toString() ? `?${params.toString()}` : "";
  const hash = tab ? `#${tab}` : "";
  const targetUrl = `${base}${query}${hash}`;

  if (chrome.tabs?.query && chrome.tabs?.update) {
    try {
      const existing = await chrome.tabs.query({ url: `${base}*` });
      if (existing && existing.length && existing[0].id != null) {
        await chrome.tabs.update(existing[0].id, { active: true, url: targetUrl });
        return;
      }
    } catch {
      // Fallback to creating a new tab below.
    }
  }
  if (chrome.tabs?.create && (query || hash)) {
    await chrome.tabs.create({ url: targetUrl });
    return;
  }
  chrome.runtime.openOptionsPage();
}

chrome.commands.onCommand.addListener(async (command) => {
  if (command !== "autofill-page") return;
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab || tab.id == null) return;
  try {
    await chrome.tabs.sendMessage(tab.id, { type: "AUTOFILL" });
  } catch {
    // Page has no content script (chrome://, web store, etc.) — nothing to do.
  }
});

chrome.runtime.onInstalled.addListener(({ reason }) => {
  if (reason === "install") {
    chrome.runtime.openOptionsPage();
  }
  rebuildContextMenus();
});

if (chrome.runtime.onStartup) {
  chrome.runtime.onStartup.addListener(() => {
    rebuildContextMenus();
  });
}

if (chrome.storage?.onChanged) {
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === "local" && changes.profile) {
      rebuildContextMenus();
    }
  });
}

if (chrome.contextMenus?.onClicked) {
  chrome.contextMenus.onClicked.addListener(async (info, tab) => {
    const id = String(info.menuItemId || "");
    if (id === "fill-flawlessly-open-options") {
      await openOptionsTarget();
      return;
    }
    if (!tab || tab.id == null) return;

    if (id === "fill-flawlessly-fill-all") {
      try {
        await chrome.tabs.sendMessage(tab.id, { type: "AUTOFILL" });
      } catch {
        // Ignore pages without content script.
      }
      return;
    }

    if (id.startsWith("fill-flawlessly-field:")) {
      const fieldKey = id.slice("fill-flawlessly-field:".length);
      const { profile = {} } = await chrome.storage.local.get("profile");
      const value = resolveFieldValue(profile, fieldKey);
      if (!value) return;
      const sendOpts = typeof info.frameId === "number" ? { frameId: info.frameId } : undefined;
      try {
        await chrome.tabs.sendMessage(
          tab.id,
          { type: "FILL_FOCUSED", fieldKey, value },
          sendOpts
        );
      } catch {
        // Ignore unreachable frames.
      }
    }
  });
}

chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  if (!msg || typeof msg !== "object") return false;
  if (msg.type === "OPEN_OPTIONS") {
    openOptionsTarget({ tab: msg.tab || "", focus: msg.focus || "" })
      .then(() => sendResponse({ ok: true }))
      .catch(() => sendResponse({ ok: false }));
    return true;
  }
  return false;
});
