const test = require("node:test");
const assert = require("node:assert/strict");
const { setupOptions, wait } = require("./helpers");

const SAVED_PROFILE = {
  basics: { firstName: "Aarav", email: "aarav@example.com" },
  work: { totalExperience: 4, currentCtc: 12 },
  links: { linkedin: "https://linkedin.com/in/aarav" },
};

test("renders the profile form and loads saved values", async () => {
  const { doc } = setupOptions({ profile: SAVED_PROFILE });
  await wait(20);

  assert.ok(doc.querySelectorAll("[data-path]").length >= 25, "all schema fields render");
  assert.equal(doc.getElementById("basics.firstName").value, "Aarav");
  assert.equal(doc.getElementById("work.totalExperience").value, "4");
  assert.equal(doc.getElementById("links.linkedin").value, "https://linkedin.com/in/aarav");
});

test("saves the profile with numbers and settings", async () => {
  const { doc, store } = setupOptions({ profile: {} });
  await wait(20);

  doc.getElementById("basics.firstName").value = "Neha";
  doc.getElementById("basics.lastName").value = "Verma";
  doc.getElementById("basics.email").value = "neha@example.com";
  doc.getElementById("work.totalExperience").value = "6";
  doc.getElementById("theme").value = "dark";
  doc.getElementById("overwriteFilled").checked = true;
  doc.getElementById("save").click();
  await wait(20);

  assert.equal(store.store.profile.basics.firstName, "Neha");
  assert.equal(store.store.profile.work.totalExperience, 6);
  assert.equal(store.store.settings.overwriteFilled, true);
  assert.equal(store.store.settings.theme, "dark");
  assert.equal(doc.getElementById("fieldCount").textContent, "3/4 key fields set");
});

test("filters fields with the search box", async () => {
  const { doc, window } = setupOptions({ profile: SAVED_PROFILE });
  await wait(20);

  const search = doc.getElementById("search");
  search.value = "linkedin";
  search.dispatchEvent(new window.Event("input"));
  await wait(10);

  const sections = [...doc.querySelectorAll("[data-searchable]")];
  assert.equal(sections.filter((s) => !s.hidden).length, 1, "only the Links section stays visible");
  const visibleFields = [...doc.querySelectorAll(".field")].filter((f) => !f.hidden);
  assert.equal(visibleFields.length, 1);
  assert.equal(doc.getElementById("noResults").hidden, true);

  search.value = "zzzz-no-such-field";
  search.dispatchEvent(new window.Event("input"));
  await wait(10);
  assert.equal(doc.getElementById("noResults").hidden, false);
});

test("exports a backup file", async () => {
  const { doc, window } = setupOptions({ profile: SAVED_PROFILE });
  await wait(20);

  let clicked = false;
  window.HTMLAnchorElement.prototype.click = function click() {
    clicked = true;
    assert.match(this.download, /^fill-flawlessly-backup-\d{4}-\d{2}-\d{2}\.json$/);
  };

  doc.getElementById("backupExport").click();
  await wait(20);

  assert.equal(clicked, true);
  assert.equal(doc.getElementById("backupMeta").textContent, "Backup downloaded.");
});

test("imports a backup into storage and the form", async () => {
  const { doc, window, store } = setupOptions({ profile: {} });
  await wait(20);

  const backup = {
    app: "Fill Flawlessly",
    version: 1,
    profile: { basics: { firstName: "Imported", email: "import@example.com" }, work: {} },
    settings: { theme: "dark", attachResume: false },
  };

  const input = doc.getElementById("backupInput");
  input.files = [new window.File([JSON.stringify(backup)], "backup.json", { type: "application/json" })];
  input.dispatchEvent(new window.Event("change"));
  await wait(200);

  assert.equal(store.store.profile.basics.firstName, "Imported");
  assert.equal(doc.getElementById("basics.firstName").value, "Imported");
  assert.equal(doc.getElementById("basics.email").value, "import@example.com");
  assert.equal(doc.getElementById("basics.lastName").value, "", "fields missing from the backup are cleared");
  assert.equal(documentTheme(doc), "dark");
  assert.equal(doc.getElementById("attachResume").checked, false);
});

test("rejects files that are not backups", async () => {
  const { doc, window, store } = setupOptions({ profile: { basics: { firstName: "Keep" } } });
  await wait(20);

  const input = doc.getElementById("backupInput");
  input.files = [new window.File([JSON.stringify({ hello: "world" })], "random.json")];
  input.dispatchEvent(new window.Event("change"));
  await wait(200);

  assert.equal(store.store.profile.basics.firstName, "Keep");
  assert.equal(doc.getElementById("backupMeta").textContent, "");
});

test("theme select persists and applies", async () => {
  const { doc, window, store } = setupOptions({ profile: {} });
  await wait(20);

  const theme = doc.getElementById("theme");
  theme.value = "dark";
  theme.dispatchEvent(new window.Event("change"));
  await wait(20);
  assert.equal(documentTheme(doc), "dark");
  assert.equal(store.store.settings.theme, "dark");

  theme.value = "system";
  theme.dispatchEvent(new window.Event("change"));
  await wait(20);
  assert.equal(doc.documentElement.hasAttribute("data-theme"), false);
});

function documentTheme(doc) {
  return doc.documentElement.getAttribute("data-theme");
}

test("application log renders, updates status/notes, adds manual entries and exports CSV", async () => {
  const sampleLog = [
    {
      id: "app_1",
      url: "https://boards.greenhouse.io/acme/jobs/1",
      normalizedUrl: "https://boards.greenhouse.io/acme/jobs/1",
      host: "boards.greenhouse.io",
      company: "Acme Corp",
      jobTitle: "Frontend Engineer",
      status: "Applied",
      fieldsFilled: 6,
      resumeName: "Aarav.pdf",
      notes: "",
      createdAt: "2026-12-01T10:00:00.000Z",
      updatedAt: "2026-12-01T10:00:00.000Z",
    },
  ];

  const { doc, window, store } = setupOptions({
    profile: SAVED_PROFILE,
    applicationLog: sampleLog,
    url: "https://example.com/options#tracker",
  });
  await wait(20);

  assert.equal(doc.getElementById("trackerView").hidden, false);
  assert.equal(doc.getElementById("profileView").hidden, true);
  assert.equal(doc.getElementById("statTotal").textContent, "1");
  assert.equal(doc.getElementById("statApplied").textContent, "1");

  const statusSel = doc.querySelector(".log-status");
  statusSel.value = "Interviewing";
  statusSel.dispatchEvent(new window.Event("change"));
  await wait(20);
  assert.equal(store.store.applicationLog[0].status, "Interviewing");
  assert.equal(doc.getElementById("statInterviewing").textContent, "1");

  const notesInput = doc.querySelector(".log-notes");
  notesInput.value = "Recruiter call Friday";
  notesInput.dispatchEvent(new window.Event("change"));
  await wait(20);
  assert.equal(store.store.applicationLog[0].notes, "Recruiter call Friday");

  doc.getElementById("logAddToggle").click();
  doc.getElementById("logNewCompany").value = "BetaLabs";
  doc.getElementById("logNewTitle").value = "UI Engineer";
  doc.getElementById("logNewUrl").value = "https://betalabs.io/jobs/2";
  doc.getElementById("logAddForm").dispatchEvent(new window.Event("submit"));
  await wait(20);
  assert.equal(store.store.applicationLog.length, 2);

  let csvClicked = false;
  window.HTMLAnchorElement.prototype.click = function click() {
    csvClicked = true;
    assert.match(this.download, /^fill-flawlessly-applications-\d{4}-\d{2}-\d{2}\.csv$/);
  };
  doc.getElementById("logExportCsv").click();
  assert.equal(csvClicked, true);

  doc.getElementById("logClear").click();
  await wait(20);
  assert.equal(store.store.applicationLog.length, 0);
});

test("focus query param switches to profile tab and focuses missing field", async () => {
  const { doc } = setupOptions({
    profile: SAVED_PROFILE,
    url: "https://example.com/options?focus=links.github",
  });
  await wait(20);

  assert.equal(doc.getElementById("profileView").hidden, false);
  assert.equal(doc.activeElement.id, "links.github");
  assert.equal(doc.getElementById("links.github").classList.contains("focus-ring"), true);
});
