/* FormPilot service worker: keyboard shortcut + first-run setup. */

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
});
