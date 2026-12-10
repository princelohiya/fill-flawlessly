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

async function init() {
  const { profile = {}, settings = {}, resume = null } = await chrome.storage.local.get([
    "profile",
    "settings",
    "resume",
  ]);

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

  $("resumeStatus").textContent = resume && resume.dataUrl
    ? `${resume.name || "Resume"} (${Math.round((resume.size || 0) / 1024)} KB)`
    : "Not attached";

  $("showButton").checked = settings.showFloatingButton !== false;

  $("showButton").addEventListener("change", async (e) => {
    const { settings: current = {} } = await chrome.storage.local.get("settings");
    await chrome.storage.local.set({
      settings: { ...current, showFloatingButton: e.target.checked },
    });
  });

  $("edit").addEventListener("click", () => chrome.runtime.openOptionsPage());

  $("fill").addEventListener("click", fill);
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
    } else if (result.filled === 0) {
      status.className = "status warn";
      status.textContent = result.scanned
        ? "No matching fields found on this step."
        : "No form fields detected on this page.";
    } else {
      const extra = [];
      if (result.resumeAttached) extra.push("resume attached");
      status.className = "status ok";
      status.textContent =
        `Filled ${result.filled} field${result.filled === 1 ? "" : "s"}` +
        (extra.length ? ` • ${extra.join(", ")}` : "") +
        ". Review before submitting.";
    }
  } catch (err) {
    status.className = "status warn";
    status.textContent = "Can't run on this page (browser pages are blocked).";
  } finally {
    button.disabled = false;
  }
}

document.addEventListener("DOMContentLoaded", init);
