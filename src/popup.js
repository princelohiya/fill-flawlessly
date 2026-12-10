const $ = (id) => document.getElementById(id);

const REQUIRED_PROFILE_FIELDS = [
  "basics.firstName",
  "basics.lastName",
  "basics.email",
  "basics.phone",
];

function getPath(obj, path) {
  return path.split(".").reduce((o, k) => (o == null ? undefined : o[k]), obj);
}

function openOptions(opts = {}) {
  if (chrome.runtime?.sendMessage) {
    chrome.runtime.sendMessage({ type: "OPEN_OPTIONS", ...opts }).catch(() => {
      chrome.runtime.openOptionsPage();
    });
  } else {
    chrome.runtime.openOptionsPage();
  }
}

function renderReport(report) {
  const box = $("reportBox");
  if (!report) {
    box.hidden = true;
    return;
  }

  const filled = Array.isArray(report.filled) ? report.filled : [];
  const missing = Array.isArray(report.missingProfile) ? report.missingProfile : [];
  const unmatched = Array.isArray(report.unmatched) ? report.unmatched : [];
  const skipped = Number(report.skippedFilled) || 0;

  if (!filled.length && !missing.length && !unmatched.length && !skipped) {
    box.hidden = true;
    return;
  }

  box.hidden = false;

  const stats = $("reportStats");
  stats.textContent = "";
  const addPill = (text, cls = "") => {
    const span = document.createElement("span");
    span.className = `stat-pill${cls ? ` ${cls}` : ""}`;
    span.textContent = text;
    stats.appendChild(span);
  };
  addPill(`${filled.length} filled`);
  if (missing.length) addPill(`${missing.length} missing in profile`, "warn");
  if (unmatched.length) addPill(`${unmatched.length} unmatched`);
  if (skipped) addPill(`${skipped} kept`);

  const missingBox = $("missingBox");
  const missingList = $("missingList");
  missingList.textContent = "";
  if (missing.length) {
    missingBox.hidden = false;
    for (const item of missing) {
      const li = document.createElement("li");
      li.className = "missing-item";
      const label = document.createElement("span");
      label.textContent = item.label || item.key;
      label.title = item.fieldLabel ? `Matched page field: ${item.fieldLabel}` : "";
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "mini-link";
      btn.textContent = "Add →";
      btn.addEventListener("click", () => openOptions({ focus: item.path || "" }));
      li.append(label, btn);
      missingList.appendChild(li);
    }
  } else {
    missingBox.hidden = true;
  }

  const details = $("reportDetails");
  const filledSection = $("filledSection");
  const filledList = $("filledList");
  const unmatchedSection = $("unmatchedSection");
  const unmatchedList = $("unmatchedList");
  filledList.textContent = "";
  unmatchedList.textContent = "";

  if (filled.length) {
    filledSection.hidden = false;
    for (const item of filled) {
      const li = document.createElement("li");
      li.textContent = item.fieldLabel ? `${item.label} (${item.fieldLabel})` : item.label;
      filledList.appendChild(li);
    }
  } else {
    filledSection.hidden = true;
  }

  if (unmatched.length) {
    unmatchedSection.hidden = false;
    for (const item of unmatched) {
      const li = document.createElement("li");
      li.textContent = `${item.fieldLabel} [${item.type || "text"}]`;
      unmatchedList.appendChild(li);
    }
  } else {
    unmatchedSection.hidden = true;
  }

  details.hidden = !filled.length && !unmatched.length;
}

function updateLogCount(log) {
  const count = Array.isArray(log) ? log.length : 0;
  $("logStatus").textContent = `${count} logged`;
}

async function init() {
  const manifest = chrome.runtime?.getManifest?.();
  if (manifest && manifest.version) {
    $("versionBadge").textContent = `v${manifest.version}`;
  }

  const { profile = {}, settings = {}, resume = null, applicationLog = [] } =
    await chrome.storage.local.get(["profile", "settings", "resume", "applicationLog"]);

  const filled = REQUIRED_PROFILE_FIELDS.filter((p) => {
    const v = getPath(profile, p);
    return v !== undefined && v !== null && String(v).trim() !== "";
  }).length;

  $("profileStatus").textContent =
    filled === REQUIRED_PROFILE_FIELDS.length
      ? "Ready"
      : filled > 0
      ? `${filled}/${REQUIRED_PROFILE_FIELDS.length} key fields set`
      : "Not set up";

  $("resumeStatus").textContent =
    resume && resume.dataUrl
      ? `${resume.name || "Resume"} (${Math.round((resume.size || 0) / 1024)} KB)`
      : "Not attached";

  updateLogCount(applicationLog);

  $("showButton").checked = settings.showFloatingButton !== false;

  $("showButton").addEventListener("change", async (e) => {
    const { settings: current = {} } = await chrome.storage.local.get("settings");
    await chrome.storage.local.set({
      settings: { ...current, showFloatingButton: e.target.checked },
    });
  });

  $("edit").addEventListener("click", () => openOptions());
  $("openTracker").addEventListener("click", () => openOptions({ tab: "tracker" }));
  $("logCurrent").addEventListener("click", logCurrentPage);
  $("fill").addEventListener("click", fill);

  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (tab && tab.id != null) {
      const lastReport = await chrome.tabs.sendMessage(tab.id, { type: "GET_LAST_REPORT" });
      if (lastReport) renderReport(lastReport);
    }
  } catch {
    // Tab may not have a content script yet.
  }
}

async function logCurrentPage() {
  const status = $("status");
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab || tab.id == null) throw new Error("No active tab.");

    let meta = null;
    try {
      meta = await chrome.tabs.sendMessage(tab.id, { type: "GET_PAGE_META" });
    } catch {
      const u = tab.url || "";
      let host = "";
      try {
        host = new URL(u).hostname.replace(/^www\./, "");
      } catch {}
      meta = {
        url: u,
        normalizedUrl: u.split("#")[0],
        host,
        jobTitle: tab.title || "Job Application",
        company: host || "Unknown",
      };
    }

    const { applicationLog = [] } = await chrome.storage.local.get("applicationLog");
    const list = Array.isArray(applicationLog) ? applicationLog.slice() : [];
    const now = new Date().toISOString();
    const existingIdx = list.findIndex(
      (item) => item && item.normalizedUrl && item.normalizedUrl === meta.normalizedUrl
    );
    if (existingIdx >= 0) {
      list[existingIdx] = { ...list[existingIdx], updatedAt: now };
      status.className = "status ok";
      status.textContent = "Updated existing application log entry.";
    } else {
      list.unshift({
        id: `app_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`,
        url: meta.url || tab.url || "",
        normalizedUrl: meta.normalizedUrl || tab.url || "",
        host: meta.host || "",
        company: meta.company || "Unknown",
        jobTitle: meta.jobTitle || "Job Application",
        status: "Applied",
        fieldsFilled: 0,
        resumeName: "",
        notes: "",
        createdAt: now,
        updatedAt: now,
      });
      if (list.length > 500) list.length = 500;
      status.className = "status ok";
      status.textContent = `Logged "${meta.jobTitle}" at ${meta.company}.`;
    }
    await chrome.storage.local.set({ applicationLog: list });
    updateLogCount(list);
  } catch {
    status.className = "status warn";
    status.textContent = "Could not log this tab.";
  }
}

async function fill() {
  const button = $("fill");
  const status = $("status");
  button.disabled = true;
  status.className = "status";
  status.textContent = "Filling…";

  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab || tab.id == null) throw new Error("No active tab.");

    const result = await chrome.tabs.sendMessage(tab.id, { type: "AUTOFILL" });

    if (!result) {
      status.className = "status warn";
      status.textContent = "No response from this page. Try reloading it.";
    } else if (result.filled === 0 && !result.resumeAttached) {
      status.className = "status warn";
      const missingCount = result.report?.missingProfile?.length || 0;
      status.textContent = missingCount
        ? `${missingCount} matched field${missingCount === 1 ? "" : "s"} missing in your profile.`
        : result.scanned
        ? "No matching fields found on this step."
        : "No form fields detected on this page.";
    } else {
      const extra = [];
      if (result.resumeAttached) extra.push("resume attached");
      const missingCount = result.report?.missingProfile?.length || 0;
      if (missingCount) extra.push(`${missingCount} missing in profile`);
      status.className = "status ok";
      status.textContent =
        `Filled ${result.filled} field${result.filled === 1 ? "" : "s"}` +
        (extra.length ? ` • ${extra.join(", ")}` : "") +
        ". Review before submitting.";
    }

    if (result && result.report) {
      renderReport(result.report);
    }

    const { applicationLog = [] } = await chrome.storage.local.get("applicationLog");
    updateLogCount(applicationLog);
  } catch {
    status.className = "status warn";
    status.textContent = "Can't run on this page (browser pages are blocked).";
  } finally {
    button.disabled = false;
  }
}

document.addEventListener("DOMContentLoaded", init);
