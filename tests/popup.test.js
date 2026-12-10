const test = require("node:test");
const assert = require("node:assert/strict");
const { setupPopup, wait } = require("./helpers");

test("popup renders fill report, missing profile hints, and navigates to missing field", async () => {
  const report = {
    filled: [{ key: "firstName", label: "First name", fieldLabel: "First Name" }],
    missingProfile: [
      { key: "github", path: "links.github", label: "GitHub", fieldLabel: "GitHub URL" },
    ],
    unmatched: [{ fieldLabel: "Referral code", type: "text" }],
    skippedFilled: 0,
    resumeAttached: false,
  };

  const { doc, runtimeMessages } = setupPopup({
    profile: { basics: { firstName: "Aarav" } },
    applicationLog: [{ id: "1" }],
    onTabMessage: async (_tabId, msg) => {
      if (msg.type === "AUTOFILL") {
        return { filled: 1, scanned: 3, resumeAttached: false, report };
      }
      return null;
    },
  });

  await wait(20);
  assert.equal(doc.getElementById("logStatus").textContent, "1 logged");

  doc.getElementById("fill").click();
  await wait(30);

  assert.equal(doc.getElementById("reportBox").hidden, false);
  assert.equal(doc.getElementById("missingBox").hidden, false);
  assert.match(doc.getElementById("missingList").textContent, /GitHub/);
  assert.match(doc.getElementById("filledList").textContent, /First name/);
  assert.match(doc.getElementById("unmatchedList").textContent, /Referral code/);

  doc.querySelector(".mini-link").click();
  assert.equal(runtimeMessages.length, 1);
  assert.deepStrictEqual(JSON.parse(JSON.stringify(runtimeMessages[0])), {
    type: "OPEN_OPTIONS",
    focus: "links.github",
  });
});

test("popup can manually log the current tab", async () => {
  const { doc, store } = setupPopup({
    onTabMessage: async (_tabId, msg) => {
      if (msg.type === "GET_PAGE_META") {
        return {
          url: "https://jobs.lever.co/acme/123",
          normalizedUrl: "https://jobs.lever.co/acme/123",
          host: "jobs.lever.co",
          company: "Acme",
          jobTitle: "Backend Engineer",
        };
      }
      return null;
    },
  });

  await wait(20);
  doc.getElementById("logCurrent").click();
  await wait(30);

  assert.equal(store.store.applicationLog.length, 1);
  assert.equal(store.store.applicationLog[0].company, "Acme");
  assert.equal(store.store.applicationLog[0].jobTitle, "Backend Engineer");
  assert.equal(doc.getElementById("logStatus").textContent, "1 logged");
});
