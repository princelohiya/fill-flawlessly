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
const LOG_STATUSES = ["Saved", "Applied", "Interviewing", "Offer", "Rejected"];

const $ = (sel) => document.querySelector(sel);

const escapeAttr = (s) =>
  String(s).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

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
  const placeholder = escapeAttr(f.placeholder || "");
  const label = escapeAttr(f.label || "");
  const sub = f.sub ? ` <span class="sub">${escapeAttr(f.sub)}</span>` : "";
  let control = "";

  if (type === "textarea") {
    control = `<textarea ${attrs} rows="4" placeholder="${placeholder}"></textarea>`;
  } else if (type === "select") {
    const options = (f.options || [])
      .map((o) => {
        const value = escapeAttr(typeof o === "string" ? o : o.value);
        const optLabel = escapeAttr(typeof o === "string" ? o || "—" : o.label);
        return `<option value="${value}">${optLabel}</option>`;
      })
      .join("");
    control = `<select ${attrs}>${options}</select>`;
  } else {
    control = `<input type="${type}" ${attrs} placeholder="${placeholder}" />`;
  }

  return `<div class="field ${f.full ? "full" : ""}" data-search="${searchText}">
    <label for="${f.path}">${label}${sub}</label>
    ${control}
  </div>`;
}

function render() {
  $("#sections").innerHTML = SECTIONS.map(
    (section) => `<section class="card" data-searchable>
      <div class="card-head">
        <h2>${escapeAttr(section.title)}</h2>
        <p class="hint">${escapeAttr(section.hint)}</p>
      </div>
      <div class="grid">${section.fields.map(fieldHtml).join("")}</div>
    </section>`
  ).join("");
}

let cachedLog = [];

async function load() {
  const { profile = {}, settings = {}, resume = null, applicationLog = [] } =
    await chrome.storage.local.get(["profile", "settings", "resume", "applicationLog"]);

  document.querySelectorAll("[data-path]").forEach((el) => {
    const v = getPath(profile, el.dataset.path);
    el.value = v === undefined || v === null ? "" : v;
  });

  $("#theme").value = settings.theme || "system";
  $("#showFloatingButton").checked = settings.showFloatingButton !== false;
  $("#overwriteFilled").checked = settings.overwriteFilled === true;
  $("#attachResume").checked = settings.attachResume !== false;
  $("#highlightFilled").checked = settings.highlightFilled !== false;
  $("#trackApplications").checked = settings.trackApplications !== false;

  renderResume(resume);
  updateCounts(profile);
  cachedLog = Array.isArray(applicationLog) ? applicationLog : [];
  renderApplicationLog(cachedLog);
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
    trackApplications: $("#trackApplications").checked,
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
  const { profile = {}, settings = {}, resume = null, applicationLog = [] } =
    await chrome.storage.local.get(["profile", "settings", "resume", "applicationLog"]);

  const payload = {
    app: "Fill Flawlessly",
    version: 2,
    exportedAt: new Date().toISOString(),
    profile,
    settings,
    resume,
    applicationLog,
  };

  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `fill-flawlessly-backup-${new Date().toISOString().slice(0, 10)}.json`;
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

// Accepts both a full Fill Flawlessly backup and a bare profile object.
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
  for (const key of [
    "showFloatingButton",
    "overwriteFilled",
    "attachResume",
    "highlightFilled",
    "trackApplications",
  ]) {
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
  } else if (data.app === "Fill Flawlessly" && data.resume === null) {
    resume = null;
  }

  const hasApplicationLog = Array.isArray(data.applicationLog);
  const applicationLog = hasApplicationLog
    ? data.applicationLog
        .filter((e) => e && typeof e === "object")
        .slice(0, 500)
        .map((e) => ({
          id: String(e.id || `app_${Math.random().toString(36).slice(2, 8)}`),
          url: String(e.url || ""),
          normalizedUrl: String(e.normalizedUrl || e.url || ""),
          host: String(e.host || ""),
          company: String(e.company || "Unknown"),
          jobTitle: String(e.jobTitle || "Job Application"),
          status: LOG_STATUSES.includes(e.status) ? e.status : "Applied",
          fieldsFilled: Number(e.fieldsFilled) || 0,
          resumeName: String(e.resumeName || ""),
          notes: String(e.notes || ""),
          createdAt: String(e.createdAt || new Date().toISOString()),
          updatedAt: String(e.updatedAt || e.createdAt || new Date().toISOString()),
        }))
    : undefined;

  return { profile, settings, resume, hasSettings: !!data.settings, applicationLog, hasApplicationLog };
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
    alert("That file doesn't look like a Fill Flawlessly backup — no profile sections found.");
    return;
  }

  if (!confirm("Replace the current profile with the contents of this file?")) return;

  await chrome.storage.local.set({ profile: payload.profile });
  if (payload.hasSettings) await chrome.storage.local.set({ settings: payload.settings });
  if (payload.resume === null) await chrome.storage.local.remove("resume");
  else if (payload.resume) await chrome.storage.local.set({ resume: payload.resume });
  if (payload.hasApplicationLog) {
    await chrome.storage.local.set({ applicationLog: payload.applicationLog });
  }

  await load();
  const current = await chrome.storage.local.get(["settings"]);
  applyTheme((current.settings && current.settings.theme) || "system");
  save();
  backupMessage("Backup imported.");
}

/* ---------------------------- application log --------------------------- */

function isSafeHttpUrl(url) {
  try {
    const u = new URL(url);
    return u.protocol === "http:" || u.protocol === "https:";
  } catch {
    return false;
  }
}

function updateLogStats(log) {
  const list = Array.isArray(log) ? log : [];
  $("#logBadge").textContent = String(list.length);
  $("#statTotal").textContent = String(list.length);
  $("#statApplied").textContent = String(list.filter((e) => e.status === "Applied").length);
  $("#statInterviewing").textContent = String(
    list.filter((e) => e.status === "Interviewing").length
  );
  $("#statOffers").textContent = String(list.filter((e) => e.status === "Offer").length);
}

function renderApplicationLog(log) {
  const list = Array.isArray(log) ? log : [];
  updateLogStats(list);

  const q = ($("#logSearch")?.value || "").trim().toLowerCase();
  const statusFilter = $("#logStatusFilter")?.value || "all";

  const filtered = list.filter((entry) => {
    if (!entry) return false;
    if (statusFilter !== "all" && entry.status !== statusFilter) return false;
    if (!q) return true;
    const hay = [entry.company, entry.jobTitle, entry.host, entry.notes, entry.url]
      .filter(Boolean)
      .join(" ")
      .toLowerCase();
    return hay.includes(q);
  });

  const container = $("#logList");
  const empty = $("#logEmpty");
  container.textContent = "";

  if (!filtered.length) {
    empty.hidden = false;
    empty.textContent = list.length
      ? "No logged applications match that filter."
      : "No applications logged yet. Autofill a job application or click “+ Add entry”.";
    return;
  }
  empty.hidden = true;

  for (const entry of filtered) {
    const row = document.createElement("div");
    row.className = "log-row";
    row.dataset.id = entry.id;

    const main = document.createElement("div");
    main.className = "log-main";

    const titleEl = isSafeHttpUrl(entry.url)
      ? document.createElement("a")
      : document.createElement("span");
    titleEl.className = "log-title";
    titleEl.textContent = entry.jobTitle || "Job Application";
    if (titleEl.tagName === "A") {
      titleEl.href = entry.url;
      titleEl.target = "_blank";
      titleEl.rel = "noopener noreferrer";
    }

    const meta = document.createElement("div");
    meta.className = "log-meta";
    const dateStr = (entry.updatedAt || entry.createdAt || "").slice(0, 10);
    const bits = [entry.company || entry.host || "Unknown", dateStr];
    if (entry.fieldsFilled) bits.push(`${entry.fieldsFilled} fields`);
    if (entry.resumeName) bits.push(entry.resumeName);
    meta.textContent = bits.filter(Boolean).join(" • ");

    main.append(titleEl, meta);

    const statusSel = document.createElement("select");
    statusSel.className = "log-status";
    statusSel.setAttribute("aria-label", `Status for ${entry.jobTitle || "application"}`);
    for (const st of LOG_STATUSES) {
      const opt = document.createElement("option");
      opt.value = st;
      opt.textContent = st;
      statusSel.appendChild(opt);
    }
    statusSel.value = LOG_STATUSES.includes(entry.status) ? entry.status : "Applied";
    statusSel.addEventListener("change", () =>
      updateLogEntry(entry.id, { status: statusSel.value })
    );

    const notesInput = document.createElement("input");
    notesInput.type = "text";
    notesInput.className = "log-notes";
    notesInput.placeholder = "Add note…";
    notesInput.value = entry.notes || "";
    notesInput.setAttribute("aria-label", `Notes for ${entry.jobTitle || "application"}`);
    notesInput.addEventListener("change", () =>
      updateLogEntry(entry.id, { notes: notesInput.value.trim() })
    );

    const delBtn = document.createElement("button");
    delBtn.type = "button";
    delBtn.className = "log-del";
    delBtn.textContent = "✕";
    delBtn.title = "Remove entry";
    delBtn.addEventListener("click", () => deleteLogEntry(entry.id));

    row.append(main, statusSel, notesInput, delBtn);
    container.appendChild(row);
  }
}

async function updateLogEntry(id, patch) {
  const { applicationLog = [] } = await chrome.storage.local.get("applicationLog");
  const next = (Array.isArray(applicationLog) ? applicationLog : []).map((entry) =>
    entry && entry.id === id
      ? { ...entry, ...patch, updatedAt: new Date().toISOString() }
      : entry
  );
  cachedLog = next;
  await chrome.storage.local.set({ applicationLog: next });
  updateLogStats(next);
}

async function deleteLogEntry(id) {
  const { applicationLog = [] } = await chrome.storage.local.get("applicationLog");
  const next = (Array.isArray(applicationLog) ? applicationLog : []).filter(
    (entry) => entry && entry.id !== id
  );
  cachedLog = next;
  await chrome.storage.local.set({ applicationLog: next });
  renderApplicationLog(next);
}

async function clearApplicationLog() {
  if (!cachedLog.length) return;
  if (!confirm("Clear all logged applications? This cannot be undone.")) return;
  cachedLog = [];
  await chrome.storage.local.set({ applicationLog: [] });
  renderApplicationLog([]);
}

function csvCell(val) {
  const raw = String(val == null ? "" : val);
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return `"${safe.replace(/"/g, '""')}"`;
}

function exportLogCsv() {
  const headers = ["Date", "Company", "Role", "Status", "Fields Filled", "Resume", "URL", "Notes"];
  const rows = cachedLog.map((e) => [
    (e.updatedAt || e.createdAt || "").slice(0, 10),
    e.company || "",
    e.jobTitle || "",
    e.status || "Applied",
    e.fieldsFilled || 0,
    e.resumeName || "",
    e.url || "",
    e.notes || "",
  ]);
  const csv = [headers, ...rows].map((r) => r.map(csvCell).join(",")).join("\r\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `fill-flawlessly-applications-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

async function addManualLogEntry(e) {
  e.preventDefault();
  const company = $("#logNewCompany").value.trim();
  const jobTitle = $("#logNewTitle").value.trim();
  const url = $("#logNewUrl").value.trim();
  const status = $("#logNewStatus").value;
  if (!company || !jobTitle) return;

  let host = "";
  try {
    if (url) host = new URL(url).hostname.replace(/^www\./, "");
  } catch {}

  const now = new Date().toISOString();
  const entry = {
    id: `app_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`,
    url,
    normalizedUrl: url ? url.split("#")[0] : "",
    host,
    company,
    jobTitle,
    status: LOG_STATUSES.includes(status) ? status : "Applied",
    fieldsFilled: 0,
    resumeName: "",
    notes: "",
    createdAt: now,
    updatedAt: now,
  };

  const { applicationLog = [] } = await chrome.storage.local.get("applicationLog");
  const next = [entry, ...(Array.isArray(applicationLog) ? applicationLog : [])].slice(0, 500);
  cachedLog = next;
  await chrome.storage.local.set({ applicationLog: next });
  renderApplicationLog(next);
  $("#logAddForm").reset();
  $("#logAddForm").hidden = true;
}

/* ----------------------------- tabs & focus ----------------------------- */

function switchTab(tab) {
  const isTracker = tab === "tracker";
  $("#profileView").hidden = isTracker;
  $("#profileActions").hidden = isTracker;
  $("#trackerView").hidden = !isTracker;
  $("#tabProfile").classList.toggle("active", !isTracker);
  $("#tabTracker").classList.toggle("active", isTracker);
}

function focusFieldPath(path) {
  if (!path) return;
  switchTab("profile");
  if ($("#search").value) {
    $("#search").value = "";
    applySearch("");
  }
  const el = path === "resume" ? $("#resumePick") : document.getElementById(path);
  if (!el) return;
  el.scrollIntoView?.({ behavior: "smooth", block: "center" });
  el.focus?.();
  el.classList.add("focus-ring");
  setTimeout(() => el.classList.remove("focus-ring"), 2600);
}

function applyUrlTarget() {
  try {
    const url = new URL(location.href);
    const focus = url.searchParams.get("focus");
    if (focus) {
      focusFieldPath(focus);
      return;
    }
    if (url.hash === "#tracker") {
      switchTab("tracker");
    } else if (url.hash === "#profile") {
      switchTab("profile");
    }
  } catch {
    // Ignore non-standard URLs in tests.
  }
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

  const manifest = chrome.runtime?.getManifest?.();
  if (manifest && manifest.version) {
    $("#versionFooter").textContent = `Fill Flawlessly v${manifest.version} — local-only autofill.`;
  }

  render();
  await load();
  applyTheme($("#theme").value);
  applyUrlTarget();

  $("#tabProfile").addEventListener("click", () => switchTab("profile"));
  $("#tabTracker").addEventListener("click", () => switchTab("tracker"));
  window.addEventListener("hashchange", applyUrlTarget);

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

  $("#logSearch").addEventListener("input", () => renderApplicationLog(cachedLog));
  $("#logStatusFilter").addEventListener("change", () => renderApplicationLog(cachedLog));
  $("#logExportCsv").addEventListener("click", exportLogCsv);
  $("#logClear").addEventListener("click", clearApplicationLog);
  $("#logAddToggle").addEventListener("click", () => {
    $("#logAddForm").hidden = !$("#logAddForm").hidden;
  });
  $("#logAddCancel").addEventListener("click", () => {
    $("#logAddForm").reset();
    $("#logAddForm").hidden = true;
  });
  $("#logAddForm").addEventListener("submit", addManualLogEntry);

  $("#shortcutLink").addEventListener("click", (e) => {
    e.preventDefault();
    chrome.tabs.create({ url: "chrome://extensions/shortcuts" });
  });

  if (chrome.storage?.onChanged) {
    chrome.storage.onChanged.addListener((changes, area) => {
      if (area === "local" && changes.applicationLog) {
        cachedLog = Array.isArray(changes.applicationLog.newValue)
          ? changes.applicationLog.newValue
          : [];
        renderApplicationLog(cachedLog);
      }
    });
  }

  document.addEventListener("keydown", (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
      e.preventDefault();
      save();
    }
  });
});
