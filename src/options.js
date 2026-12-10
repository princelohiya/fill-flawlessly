const SECTIONS = [
  {
    title: "Basics",
    hint: "Name, contact details and personal info used across applications.",
    fields: [
      { path: "basics.firstName", label: "First name", type: "text", placeholder: "Aarav" },
      { path: "basics.lastName", label: "Last name", type: "text", placeholder: "Sharma" },
      { path: "basics.email", label: "Email", type: "email", placeholder: "aarav@example.com" },
      {
        path: "basics.phone",
        label: "Phone",
        type: "tel",
        placeholder: "+91 98765 43210",
      },
      {
        path: "basics.countryCode",
        label: "Country / dial code",
        type: "text",
        placeholder: "+91",
        sub: "Used for country-code dropdowns",
      },
      { path: "basics.dob", label: "Date of birth", type: "date" },
      {
        path: "basics.gender",
        label: "Gender",
        type: "select",
        options: ["", "Male", "Female", "Non-binary", "Prefer not to say", "Other"],
      },
    ],
  },
  {
    title: "Location",
    hint: "City, state and country fields, plus address details if a form asks.",
    fields: [
      { path: "location.address", label: "Address", type: "text", placeholder: "12 MG Road", full: true },
      { path: "location.city", label: "City", type: "text", placeholder: "Bengaluru" },
      { path: "location.state", label: "State / province", type: "text", placeholder: "Karnataka" },
      { path: "location.postalCode", label: "PIN / postal code", type: "text", placeholder: "560001" },
      { path: "location.country", label: "Country", type: "text", placeholder: "India" },
      { path: "location.nationality", label: "Nationality", type: "text", placeholder: "Indian" },
    ],
  },
  {
    title: "Links",
    hint: "Profile URLs. Leave any blank to skip those fields.",
    fields: [
      { path: "links.linkedin", label: "LinkedIn", type: "url", placeholder: "https://linkedin.com/in/…" },
      { path: "links.github", label: "GitHub", type: "url", placeholder: "https://github.com/…" },
      { path: "links.portfolio", label: "Portfolio / website", type: "url", placeholder: "https://…" },
      { path: "links.twitter", label: "X / Twitter", type: "url", placeholder: "https://x.com/…" },
    ],
  },
  {
    title: "Work",
    hint: "Employment details and the dropdown answers recruiters always ask for.",
    fields: [
      { path: "work.currentCompany", label: "Current company", type: "text", placeholder: "Acme Corp" },
      { path: "work.currentTitle", label: "Current title", type: "text", placeholder: "Frontend Engineer" },
      {
        path: "work.totalExperience",
        label: "Total experience (years)",
        type: "number",
        placeholder: "4",
        sub: "Matches “1–3 years” style dropdowns",
      },
      { path: "work.relevantExperience", label: "Relevant experience (years)", type: "number", placeholder: "3" },
      {
        path: "work.currentCtc",
        label: "Current CTC",
        type: "number",
        placeholder: "12",
        sub: "Number only — use LPA for India, thousands for USD forms",
      },
      {
        path: "work.expectedCtc",
        label: "Expected CTC",
        type: "number",
        placeholder: "18",
        sub: "Same unit as current CTC",
      },
      {
        path: "work.noticePeriodDays",
        label: "Notice period (days)",
        type: "number",
        placeholder: "30",
        sub: "0 = immediate",
      },
      {
        path: "work.noticePeriodLabel",
        label: "Notice period text",
        type: "text",
        placeholder: "Immediate",
        sub: "Optional override for text fields",
      },
      { path: "work.availableFrom", label: "Available from", type: "date" },
      {
        path: "work.willingRelocate",
        label: "Willing to relocate",
        type: "select",
        options: ["", "Yes", "No"],
      },
      {
        path: "work.workAuth",
        label: "Work authorisation",
        type: "text",
        placeholder: "Yes — Indian citizen, no sponsorship needed",
        full: true,
      },
    ],
  },
  {
    title: "Education",
    hint: "Degree details for forms that ask for them.",
    fields: [
      { path: "education.degree", label: "Highest degree", type: "text", placeholder: "B.Tech, Computer Science" },
      { path: "education.college", label: "College / university", type: "text", placeholder: "VIT Vellore" },
      { path: "education.gradYear", label: "Graduation year", type: "text", placeholder: "2021" },
      { path: "education.cgpa", label: "CGPA / percentage", type: "text", placeholder: "8.4" },
    ],
  },
  {
    title: "About you",
    hint: "Skills and summary text for fields that ask for a short description.",
    fields: [
      { path: "text.skills", label: "Key skills", type: "text", placeholder: "React, TypeScript, Node.js, AWS", full: true },
      {
        path: "text.summary",
        label: "Short professional summary",
        type: "textarea",
        placeholder: "Frontend engineer with 4 years of experience building…",
        full: true,
      },
    ],
  },
];

const KEY_FIELDS = ["basics.firstName", "basics.lastName", "basics.email", "basics.phone"];

const $ = (sel) => document.querySelector(sel);

const escapeAttr = (s) =>
  String(s).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");

function getPath(obj, path) {
  return path.split(".").reduce((o, k) => (o == null ? undefined : o[k]), obj);
}

function setPath(obj, path, value) {
  const keys = path.split(".");
  let cur = obj;
  keys.forEach((k, i) => {
    if (i === keys.length - 1) cur[k] = value;
    else {
      if (typeof cur[k] !== "object" || cur[k] === null) cur[k] = {};
      cur = cur[k];
    }
  });
}

function fieldHtml(f) {
  const type = f.type || "text";
  const attrs = `id="${f.path}" data-path="${f.path}" data-kind="${type}"`;
  const searchText = escapeAttr(
    [f.label, f.sub, f.placeholder, f.path, type].filter(Boolean).join(" ").toLowerCase()
  );
  let control = "";

  if (type === "textarea") {
    control = `<textarea ${attrs} rows="4" placeholder="${f.placeholder || ""}"></textarea>`;
  } else if (type === "select") {
    const options = (f.options || [])
      .map((o) => {
        const value = typeof o === "string" ? o : o.value;
        const label = typeof o === "string" ? o || "—" : o.label;
        return `<option value="${value}">${label}</option>`;
      })
      .join("");
    control = `<select ${attrs}>${options}</select>`;
  } else {
    control = `<input type="${type}" ${attrs} placeholder="${f.placeholder || ""}" />`;
  }

  return `<div class="field ${f.full ? "full" : ""}" data-search="${searchText}">
    <label for="${f.path}">${f.label}${f.sub ? ` <span class="sub">${f.sub}</span>` : ""}</label>
    ${control}
  </div>`;
}

function render() {
  $("#sections").innerHTML = SECTIONS.map(
    (section) => `<section class="card" data-searchable>
      <div class="card-head">
        <h2>${section.title}</h2>
        <p class="hint">${section.hint}</p>
      </div>
      <div class="grid">${section.fields.map(fieldHtml).join("")}</div>
    </section>`
  ).join("");
}

async function load() {
  const { profile = {}, settings = {}, resume = null } = await chrome.storage.local.get([
    "profile",
    "settings",
    "resume",
  ]);

  document.querySelectorAll("[data-path]").forEach((el) => {
    const v = getPath(profile, el.dataset.path);
    el.value = v === undefined || v === null ? "" : v;
  });

  $("#theme").value = settings.theme || "system";
  $("#showFloatingButton").checked = settings.showFloatingButton !== false;
  $("#overwriteFilled").checked = settings.overwriteFilled === true;
  $("#attachResume").checked = settings.attachResume !== false;
  $("#highlightFilled").checked = settings.highlightFilled !== false;

  renderResume(resume);
  updateCounts(profile);
}

function collectProfile() {
  const profile = { basics: {}, location: {}, links: {}, work: {}, education: {}, text: {} };
  document.querySelectorAll("[data-path]").forEach((el) => {
    const kind = el.dataset.kind;
    let value = el.value;
    if (typeof value === "string") value = value.trim();
    if (kind === "number") value = value === "" ? "" : Number(value);
    setPath(profile, el.dataset.path, value);
  });
  return profile;
}

function updateCounts(profile) {
  const set = KEY_FIELDS.filter((p) => {
    const v = getPath(profile, p);
    return v !== undefined && v !== null && String(v).trim() !== "";
  }).length;
  $("#fieldCount").textContent = `${set}/${KEY_FIELDS.length} key fields set`;
}

let saveTimer = null;
async function save() {
  const profile = collectProfile();
  const settings = {
    showFloatingButton: $("#showFloatingButton").checked,
    overwriteFilled: $("#overwriteFilled").checked,
    attachResume: $("#attachResume").checked,
    highlightFilled: $("#highlightFilled").checked,
    theme: $("#theme").value,
  };

  await chrome.storage.local.set({ profile, settings });

  updateCounts(profile);
  const state = $("#saveState");
  state.textContent = "Saved ✓";
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    state.textContent = "";
  }, 2200);
}

/* ------------------------------- resume ------------------------------- */

function formatSize(bytes) {
  if (!bytes) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function renderResume(resume) {
  const has = !!(resume && resume.dataUrl);
  $("#resumeName").textContent = has ? resume.name || "Resume file" : "No resume attached";
  $("#resumeMeta").textContent = has
    ? `${formatSize(resume.size)} • ${resume.type || "application/pdf"}`
    : "PDF recommended. Stored locally.";
  $("#resumeClear").hidden = !has;
}

async function handleResumeFile(file) {
  if (!file) return;
  if (file.size > 10 * 1024 * 1024) {
    alert("That file is over 10 MB. Please attach a smaller resume.");
    return;
  }

  const dataUrl = await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  }).catch(() => null);

  if (!dataUrl) {
    alert("Could not read that file. Try another PDF.");
    return;
  }

  const resume = {
    name: file.name,
    type: file.type || "application/pdf",
    size: file.size,
    dataUrl,
  };
  await chrome.storage.local.set({ resume });
  renderResume(resume);
}

/* -------------------------------- backup -------------------------------- */

const BACKUP_SECTIONS = ["basics", "location", "links", "work", "education", "text"];

let backupMsgTimer = null;
function backupMessage(text) {
  $("#backupMeta").textContent = text;
  clearTimeout(backupMsgTimer);
  backupMsgTimer = setTimeout(() => {
    $("#backupMeta").textContent = "";
  }, 5000);
}

async function exportBackup() {
  const { profile = {}, settings = {}, resume = null } = await chrome.storage.local.get([
    "profile",
    "settings",
    "resume",
  ]);

  const payload = {
    app: "FormPilot",
    version: 1,
    exportedAt: new Date().toISOString(),
    profile,
    settings,
    resume,
  };

  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `formpilot-backup-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
  backupMessage("Backup downloaded.");
}

function readFileText(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(reader.error);
    reader.readAsText(file);
  });
}

// Accepts both a full FormPilot backup and a bare profile object.
function normalizeBackup(data) {
  if (!data || typeof data !== "object" || Array.isArray(data)) return null;

  const source = data.profile && typeof data.profile === "object" ? data.profile : data;
  const hasSection = BACKUP_SECTIONS.some(
    (key) => source[key] && typeof source[key] === "object"
  );
  if (!hasSection) return null;

  const profile = {};
  for (const key of BACKUP_SECTIONS) {
    profile[key] = source[key] && typeof source[key] === "object" ? source[key] : {};
  }

  const rawSettings = data.settings && typeof data.settings === "object" ? data.settings : {};
  const settings = {};
  for (const key of ["showFloatingButton", "overwriteFilled", "attachResume", "highlightFilled"]) {
    if (rawSettings[key] !== undefined) settings[key] = rawSettings[key] === true;
  }
  if (["system", "light", "dark"].includes(rawSettings.theme)) settings.theme = rawSettings.theme;

  let resume;
  if (data.resume && typeof data.resume.dataUrl === "string" && data.resume.dataUrl.startsWith("data:")) {
    resume = {
      name: String(data.resume.name || "Resume.pdf"),
      type: String(data.resume.type || "application/pdf"),
      size: Number(data.resume.size) || 0,
      dataUrl: data.resume.dataUrl,
    };
  } else if (data.app === "FormPilot" && data.resume === null) {
    resume = null;
  }

  return { profile, settings, resume, hasSettings: !!data.settings };
}

async function importBackup(file) {
  if (!file) return;
  let data;
  try {
    data = JSON.parse(await readFileText(file));
  } catch {
    alert("That file isn't valid JSON.");
    return;
  }

  const payload = normalizeBackup(data);
  if (!payload) {
    alert("That file doesn't look like a FormPilot backup — no profile sections found.");
    return;
  }

  if (!confirm("Replace the current profile with the contents of this file?")) return;

  await chrome.storage.local.set({ profile: payload.profile });
  if (payload.hasSettings) await chrome.storage.local.set({ settings: payload.settings });
  if (payload.resume === null) await chrome.storage.local.remove("resume");
  else if (payload.resume) await chrome.storage.local.set({ resume: payload.resume });

  await load();
  const current = await chrome.storage.local.get(["settings"]);
  applyTheme((current.settings && current.settings.theme) || "system");
  save();
  backupMessage("Backup imported.");
}

/* --------------------------------- theme -------------------------------- */

function applyTheme(theme) {
  if (!theme || theme === "system") delete document.documentElement.dataset.theme;
  else document.documentElement.dataset.theme = theme;
}

async function onThemeChange() {
  const theme = $("#theme").value;
  applyTheme(theme);
  const { settings = {} } = await chrome.storage.local.get("settings");
  await chrome.storage.local.set({ settings: { ...settings, theme } });
}

/* -------------------------------- search -------------------------------- */

function applySearch(rawTerm) {
  const q = rawTerm.trim().toLowerCase();
  let shown = 0;

  document.querySelectorAll("[data-searchable]").forEach((section) => {
    let hits = 0;
    section.querySelectorAll(".field").forEach((field) => {
      const hit = !q || (field.dataset.search || "").includes(q);
      field.hidden = !hit;
      if (hit) hits++;
    });
    section.hidden = !!q && hits === 0;
    shown += hits;
  });

  document.querySelectorAll("[data-static]").forEach((el) => {
    el.hidden = !!q;
  });

  $("#noResults").hidden = !q || shown > 0;
  if (q) $("#fieldCount").textContent = `${shown} matching field${shown === 1 ? "" : "s"}`;
  else updateCounts(collectProfile());
}

/* --------------------------------- init -------------------------------- */

let initialized = false;
document.addEventListener("DOMContentLoaded", async () => {
  if (initialized) return;
  initialized = true;
  render();
  await load();
  applyTheme($("#theme").value);

  $("#save").addEventListener("click", save);

  $("#search").addEventListener("input", (e) => applySearch(e.target.value));
  $("#theme").addEventListener("change", onThemeChange);

  $("#backupExport").addEventListener("click", exportBackup);
  $("#backupImport").addEventListener("click", () => $("#backupInput").click());
  $("#backupInput").addEventListener("change", async (e) => {
    const file = e.target.files && e.target.files[0];
    e.target.value = "";
    await importBackup(file);
  });

  $("#resumeInput").addEventListener("change", async (e) => {
    const file = e.target.files && e.target.files[0];
    await handleResumeFile(file);
    e.target.value = "";
  });

  $("#resumeClear").addEventListener("click", async () => {
    await chrome.storage.local.remove("resume");
    renderResume(null);
  });

  $("#shortcutLink").addEventListener("click", (e) => {
    e.preventDefault();
    chrome.tabs.create({ url: "chrome://extensions/shortcuts" });
  });

  document.addEventListener("keydown", (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
      e.preventDefault();
      save();
    }
  });

});
