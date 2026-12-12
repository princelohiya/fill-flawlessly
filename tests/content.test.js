const test = require("node:test");
const assert = require("node:assert/strict");
const { setupContent, wait } = require("./helpers");

const BASE_PROFILE = {
  basics: {
    firstName: "Aarav",
    lastName: "Sharma",
    email: "aarav@example.com",
    phone: "+919876543210",
  },
  location: { city: "Bengaluru" },
  links: { linkedin: "https://linkedin.com/in/aarav" },
  work: { totalExperience: 4, noticePeriodDays: 30 },
};

const GENERIC_HTML = `<!doctype html><html><body>
  <form>
    <label for="fname">First name</label><input id="fname" name="firstName" />
    <label for="email">Email</label><input id="email" type="email" />
    <label for="phone">Phone</label><input id="phone" type="tel" />
    <label for="city">City</label><input id="city" />
    <label for="li">LinkedIn profile</label><input id="li" />
    <label for="notice">Notice period</label>
    <select id="notice">
      <option value="">Select</option>
      <option>Immediate</option>
      <option>15 days</option>
      <option>30 days</option>
      <option>3 months</option>
    </select>
    <label for="exp">Total experience</label>
    <select id="exp">
      <option value="">Select</option>
      <option>0-1 years</option>
      <option>1-3 years</option>
      <option>3-5 years</option>
      <option>5+ years</option>
    </select>
    <input type="search" name="q" placeholder="Search jobs" />
    <input type="password" name="password" />
    <input id="prefilled" name="address" value="already here" />
  </form>
</body></html>`;

test("fills text fields and picks dropdowns by value, not index", async () => {
  const { doc, fill } = setupContent({ html: GENERIC_HTML, profile: BASE_PROFILE });
  const result = await fill();

  assert.equal(doc.getElementById("fname").value, "Aarav");
  assert.equal(doc.getElementById("email").value, "aarav@example.com");
  assert.equal(doc.getElementById("phone").value, "+919876543210");
  assert.equal(doc.getElementById("city").value, "Bengaluru");
  assert.equal(doc.getElementById("li").value, "https://linkedin.com/in/aarav");

  assert.equal(doc.getElementById("notice").value, "30 days");
  assert.equal(doc.getElementById("exp").value, "3-5 years");

  assert.equal(doc.querySelector("input[type='search']").value, "");
  assert.equal(doc.querySelector("input[type='password']").value, "");
  assert.equal(doc.getElementById("prefilled").value, "already here");

  assert.ok(result.filled >= 7, `expected at least 7 fields, got ${result.filled}`);
  assert.equal(result.scanned >= result.filled, true);
});

test("fills yes/no radio groups and undoes them", async () => {
  const html = `<!doctype html><html><body><form>
    <fieldset>
      <legend>Are you willing to relocate?</legend>
      <label><input type="radio" name="relocate" value="Yes" /> Yes</label>
      <label><input type="radio" name="relocate" value="No" /> No</label>
    </fieldset>
  </form></body></html>`;

  const { doc, fill, widget } = setupContent({
    html,
    profile: { work: { willingRelocate: "Yes" } },
  });

  await fill();
  const radios = [...doc.querySelectorAll("input[name='relocate']")];
  assert.equal(radios[0].checked, true);
  assert.equal(radios[1].checked, false);

  const undo = widget().shadowRoot.querySelector(".undo");
  assert.ok(undo, "undo button should be rendered");
  undo.click();
  assert.equal(radios[0].checked, false, "undo should clear the radio when nothing was selected");
});

test("attaches the stored resume to the CV upload only", async () => {
  const html = `<!doctype html><html><body><form>
    <label for="photo">Profile photo</label>
    <input id="photo" type="file" accept="image/*" />
    <label for="cv">Upload resume</label>
    <input id="cv" type="file" accept=".pdf,.doc" />
  </form></body></html>`;

  const { doc, fill } = setupContent({
    html,
    profile: BASE_PROFILE,
    resume: {
      name: "Aarav-Sharma.pdf",
      type: "application/pdf",
      size: 2048,
      dataUrl: "data:application/pdf;base64,JVBERi0xLjQK",
    },
  });

  const result = await fill();
  assert.equal(result.resumeAttached, true);

  const cv = doc.getElementById("cv");
  assert.equal(cv.files.length, 1);
  assert.equal(cv.files[0].name, "Aarav-Sharma.pdf");
  assert.equal(cv.files[0].type, "application/pdf");
  assert.equal(doc.getElementById("photo").files, null);
});

test("answers free-text screening questions about experience, stack, joining and salary", async () => {
  const html = `<!doctype html><html><body><form>
    <label for="exp">How many years of Full Stack Development experience do you have?</label>
    <input id="exp" />
    <label for="tech">Which technologies have you worked with?</label>
    <textarea id="tech"></textarea>
    <label for="join">How soon can you join?</label>
    <input id="join" />
    <label for="salary">Please mention your current monthly salary and your expected monthly salary.</label>
    <input id="salary" />
  </form></body></html>`;

  const { doc, fill } = setupContent({
    html,
    profile: {
      work: {
        totalExperience: 1,
        noticePeriodDays: 0,
        noticePeriodLabel: "Immediately",
        currentCtc: 25,
        expectedCtc: 35,
      },
      text: {
        skills:
          "React, node.js, python, mySQL, mongoDB, AWS, NextJS, Cloudflare workers, Express.js, NestJS, Hono, WebSockets",
      },
    },
  });

  const result = await fill();
  assert.equal(doc.getElementById("exp").value, "1");
  assert.equal(
    doc.getElementById("tech").value,
    "React, node.js, python, mySQL, mongoDB, AWS, NextJS, Cloudflare workers, Express.js, NestJS, Hono, WebSockets"
  );
  assert.equal(doc.getElementById("join").value, "Immediately");
  assert.equal(doc.getElementById("salary").value, "Current: 25, Expected: 35");
  assert.equal(result.filled, 4);
});

test("skips the resume when the profile has none", async () => {
  const html = `<!doctype html><html><body><form>
    <label for="cv">Upload resume</label><input id="cv" type="file" />
  </form></body></html>`;
  const { fill } = setupContent({ html, profile: BASE_PROFILE });
  const result = await fill();
  assert.equal(result.resumeAttached, false);
});

test("LinkedIn: pairs a number field with its day/month/year select", async () => {
  const html = `<!doctype html><html><body><form>
    <fieldset>
      <legend>Notice period</legend>
      <div>
        <label for="np">Notice period</label>
        <input id="np" type="number" />
        <select id="np-unit">
          <option>Day(s)</option>
          <option>Month(s)</option>
          <option>Year(s)</option>
        </select>
      </div>
    </fieldset>
  </form></body></html>`;

  const { doc, fill } = setupContent({
    html,
    url: "https://www.linkedin.com/jobs/view/123",
    profile: { work: { noticePeriodDays: 30 } },
  });

  await fill();
  assert.equal(doc.getElementById("np").value, "30");
  assert.equal(doc.getElementById("np-unit").value, "Day(s)");
});

test("Naukri: leaves lakh-based CTC alone and scales rupee-per-annum CTC", async () => {
  const html = `<!doctype html><html><body><form>
    <label for="ctc">Current CTC</label>
    <input id="ctc" type="number" />
    <label for="annual">Current CTC (INR per annum)</label>
    <input id="annual" type="number" />
  </form></body></html>`;

  const { doc, fill } = setupContent({
    html,
    url: "https://www.naukri.com/job-listings-1",
    profile: { work: { currentCtc: 12 } },
  });

  await fill();
  assert.equal(doc.getElementById("ctc").value, "12");
  assert.equal(doc.getElementById("annual").value, "1200000");
});

test("Wellfound: fills role=radio widgets, and only on supported sites", async () => {
  const html = `<!doctype html><html><body><form>
    <div role="radiogroup" aria-label="Are you willing to relocate?">
      <button type="button" role="radio" aria-checked="false">Yes</button>
      <button type="button" role="radio" aria-checked="false">No</button>
    </div>
  </form></body></html>`;

  const wellfound = setupContent({
    html,
    url: "https://wellfound.com/jobs/123",
    profile: { work: { willingRelocate: "Yes" } },
  });
  const radios = [...wellfound.doc.querySelectorAll("[role='radio']")];
  // Emulate the site's own widget behaviour when a radio is clicked.
  wellfound.doc.addEventListener("click", (e) => {
    const radio = e.target.closest("[role='radio']");
    if (!radio) return;
    for (const other of radios) other.setAttribute("aria-checked", "false");
    radio.setAttribute("aria-checked", "true");
  });
  const [yes, no] = radios;
  await wellfound.fill();
  assert.equal(yes.getAttribute("aria-checked"), "true");
  assert.equal(no.getAttribute("aria-checked"), "false");

  const other = setupContent({
    html,
    url: "https://careers.example.com/apply",
    profile: { work: { willingRelocate: "Yes" } },
  });
  const [otherYes] = other.doc.querySelectorAll("[role='radio']");
  await other.fill();
  assert.equal(otherYes.getAttribute("aria-checked"), "false");
});

test("undo restores text, select and radio values", async () => {
  const html = `<!doctype html><html><body><form>
    <label for="fname">First name</label><input id="fname" />
    <label for="notice">Notice period</label>
    <select id="notice"><option value="">Select</option><option>15 days</option><option>30 days</option></select>
  </form></body></html>`;

  const { doc, fill, widget } = setupContent({ html, profile: BASE_PROFILE });
  await fill();
  assert.equal(doc.getElementById("fname").value, "Aarav");
  assert.equal(doc.getElementById("notice").value, "30 days");

  widget().shadowRoot.querySelector(".undo").click();
  assert.equal(doc.getElementById("fname").value, "");
  assert.equal(doc.getElementById("notice").value, "");

  await wait();
});

test("overwriteFilled lets the fill replace existing values", async () => {
  const html = `<!doctype html><html><body><form>
    <label for="fname">First name</label><input id="fname" value="Someone" />
  </form></body></html>`;

  const { doc, fill } = setupContent({
    html,
    profile: BASE_PROFILE,
    settings: { overwriteFilled: true },
  });

  await fill();
  assert.equal(doc.getElementById("fname").value, "Aarav");
});

test("returns a fill report with filled, missingProfile and unmatched fields", async () => {
  const html = `<!doctype html><html><head><title>Frontend Engineer - Acme Corp</title></head><body><form>
    <label for="fname">First name</label><input id="fname" />
    <label for="gh">GitHub profile</label><input id="gh" />
    <label for="heard">How did you hear about us?</label><input id="heard" />
    <label for="cv">Upload resume</label><input id="cv" type="file" accept=".pdf" />
  </form></body></html>`;

  const { fill, sendMessage, widget, runtimeMessages } = setupContent({
    html,
    profile: { basics: { firstName: "Aarav" } },
  });

  const result = await fill();
  assert.equal(result.filled, 1);
  assert.equal(result.report.filled.length, 1);
  assert.equal(result.report.filled[0].key, "firstName");

  const missingPaths = result.report.missingProfile.map((m) => m.path);
  assert.ok(missingPaths.includes("links.github"), "should report missing GitHub profile field");
  assert.ok(missingPaths.includes("resume"), "should report missing resume");

  assert.equal(result.report.unmatched.length, 1);
  assert.equal(result.report.unmatched[0].fieldLabel, "How did you hear about us?");

  const hintBtn = widget().shadowRoot.querySelector(".hint");
  assert.equal(hintBtn.hidden, false);
  hintBtn.click();
  assert.equal(runtimeMessages.length, 1);
  assert.equal(runtimeMessages[0].type, "OPEN_OPTIONS");
  assert.equal(runtimeMessages[0].focus, "links.github");

  const last = await sendMessage({ type: "GET_LAST_REPORT" });
  assert.equal(last.missingProfile.length, 2);
});

test("context menu fill targets the right-clicked element and supports undo", async () => {
  const html = `<!doctype html><html><body><form>
    <label for="custom">Special reference link</label><input id="custom" />
    <label for="role">Decision</label>
    <select id="role"><option value="">Choose</option><option value="Yes">Yes</option><option value="No">No</option></select>
  </form></body></html>`;

  const { doc, window, sendMessage, widget } = setupContent({
    html,
    profile: BASE_PROFILE,
  });

  const custom = doc.getElementById("custom");
  custom.dispatchEvent(new window.MouseEvent("contextmenu", { bubbles: true }));
  const res1 = await sendMessage({
    type: "FILL_FOCUSED",
    fieldKey: "linkedin",
    value: "https://linkedin.com/in/aarav",
  });
  assert.equal(res1.ok, true);
  assert.equal(custom.value, "https://linkedin.com/in/aarav");

  widget().shadowRoot.querySelector(".undo").click();
  assert.equal(custom.value, "", "undo should clear context-filled input");

  const sel = doc.getElementById("role");
  sel.dispatchEvent(new window.MouseEvent("contextmenu", { bubbles: true }));
  const res2 = await sendMessage({
    type: "FILL_FOCUSED",
    fieldKey: "willingRelocate",
    value: "Yes",
  });
  assert.equal(res2.ok, true);
  assert.equal(sel.value, "Yes");
});

test("logs filled applications locally, deduplicates multi-step fills, and removes on undo", async () => {
  const html = `<!doctype html><html><head><title>Staff Engineer at BetaLabs</title></head><body><form>
    <label for="fname">First name</label><input id="fname" />
  </form></body></html>`;

  const { fill, store, widget } = setupContent({
    html,
    url: "https://jobs.example.com/apply/123?utm_source=linkedin",
    profile: BASE_PROFILE,
  });

  await fill();
  assert.equal(store.store.applicationLog.length, 1);
  assert.equal(store.store.applicationLog[0].jobTitle, "Staff Engineer");
  assert.equal(store.store.applicationLog[0].company, "BetaLabs");
  assert.equal(store.store.applicationLog[0].status, "Applied");

  // Second fill on same posting (with different UTM param) updates instead of duplicating.
  await fill();
  assert.equal(store.store.applicationLog.length, 1);

  // Undo removes the newly created log entry.
  const firstRun = setupContent({
    html,
    url: "https://jobs.example.com/apply/999",
    profile: BASE_PROFILE,
  });
  await firstRun.fill();
  assert.equal(firstRun.store.store.applicationLog.length, 1);
  firstRun.widget().shadowRoot.querySelector(".undo").click();
  await wait(20);
  assert.equal(firstRun.store.store.applicationLog.length, 0);

  // Respects trackApplications: false.
  const disabledRun = setupContent({
    html,
    profile: BASE_PROFILE,
    settings: { trackApplications: false },
  });
  await disabledRun.fill();
  assert.equal(disabledRun.store.store.applicationLog.length, 0);
});
