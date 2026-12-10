/* FormPilot content script — matches form fields to a saved profile and fills them. */
(() => {
  if (window.__formPilotLoaded) return;
  window.__formPilotLoaded = true;

  const TOP = window === window.top;
  const state = {
    profile: {},
    settings: {},
    resume: null,
    loaded: false,
    running: false,
  };
  let undoEntries = [];

  /* ------------------------------------------------------------------ utils */

  const norm = (s) =>
    String(s == null ? "" : s)
      .toLowerCase()
      .replace(/[\s_\-–—\/\\.,:;()+*#\[\]]+/g, " ")
      .trim();

  const clean = (s) => String(s == null ? "" : s).replace(/\s+/g, " ").trim();
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  const getPath = (obj, path) =>
    path.split(".").reduce((o, k) => (o == null ? undefined : o[k]), obj);

  const val = (path) => (p) => {
    const v = getPath(p, path);
    return v == null || v === "" ? "" : v;
  };

  function isVisible(el) {
    if (!el || !el.getClientRects().length) return false;
    const cs = getComputedStyle(el);
    return cs.visibility !== "hidden" && cs.display !== "none" && cs.opacity !== "0";
  }

  function setNativeValue(el, value) {
    const proto =
      el.tagName === "TEXTAREA" ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
    const desc = Object.getOwnPropertyDescriptor(proto, "value");
    if (desc && desc.set) desc.set.call(el, value);
    else el.value = value;
    el.dispatchEvent(new Event("input", { bubbles: true }));
    el.dispatchEvent(new Event("change", { bubbles: true }));
  }

  function setSelectValue(el, value) {
    const desc = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, "value");
    if (desc && desc.set) desc.set.call(el, value);
    else el.value = value;
    el.dispatchEvent(new Event("input", { bubbles: true }));
    el.dispatchEvent(new Event("change", { bubbles: true }));
  }

  function labelText(el) {
    const parts = [];
    if (el.labels && el.labels.length) {
      for (const l of el.labels) parts.push(l.innerText || l.textContent);
    }
    const labelledBy = el.getAttribute && el.getAttribute("aria-labelledby");
    if (labelledBy) {
      for (const id of labelledBy.split(/\s+/)) {
        const n = document.getElementById(id);
        if (n) parts.push(n.innerText || n.textContent);
      }
    }
    if (!parts.length) {
      const wrap = el.closest && el.closest("label");
      if (wrap) parts.push(wrap.innerText || wrap.textContent);
    }
    if (!parts.length) {
      const prev = el.previousElementSibling;
      if (prev && (prev.innerText || "").length < 120) parts.push(prev.innerText);
    }
    return clean(parts.join(" ")).slice(0, 180);
  }

  /* ----------------------------------------------------------- field schema */

  const FIELDS = [
    {
      key: "firstName",
      ac: ["given-name"],
      re: [/first\s*name/, /given\s*name/, /\bfname\b/, /^first$/, /\bfirst\b.*\bname\b/],
      get: val("basics.firstName"),
    },
    {
      key: "lastName",
      ac: ["family-name"],
      re: [/last\s*name/, /sur\s*name/, /family\s*name/, /\blname\b/, /^last$/, /\blast\b.*\bname\b/],
      get: val("basics.lastName"),
    },
    {
      key: "fullName",
      ac: ["name"],
      re: [/full\s*name/, /your\s*name/, /candidate\s*name/, /legal\s*name/, /^name$/],
      negative: /company|organi[sz]ation|school|college|user|father|mother|project|file|bank|account|middle|first|last/,
      get: (p) =>
        p.basics && p.basics.fullName
          ? p.basics.fullName
          : [p.basics && p.basics.firstName, p.basics && p.basics.lastName]
              .filter(Boolean)
              .join(" "),
    },
    { key: "email", ac: ["email"], re: [/e\s*mail/], get: val("basics.email") },
    {
      key: "countryCode",
      kind: "dial",
      re: [/country\s*(code|dial)/, /dial\s*code/, /\bisd\b/, /phone\s*code/],
      get: val("basics.countryCode"),
    },
    {
      key: "phone",
      ac: ["tel", "tel-national"],
      re: [/phone/, /mobile/, /contact\s*(number|no)/, /whatsapp/, /\btel\b/],
      negative: /country\s*code|dial\s*code|phone\s*code|\botp\b/,
      get: val("basics.phone"),
    },
    {
      key: "address",
      ac: ["street-address", "address-line1"],
      re: [/street/, /address\s*(line|1|2)?/, /^address$/],
      negative: /e\s*mail|url|linkedin|github|website|city|postal|code|ip\b|mac\b|wallet/,
      get: val("location.address"),
    },
    {
      key: "city",
      ac: ["address-level2"],
      re: [/\bcity\b/, /\btown\b/, /current\s*location/, /^location$/],
      get: val("location.city"),
    },
    {
      key: "state",
      ac: ["address-level1"],
      re: [/\bstate\b/, /province/, /\bregion\b/],
      negative: /statement|estate/,
      get: val("location.state"),
    },
    {
      key: "postalCode",
      ac: ["postal-code"],
      re: [/zip/, /postal/, /pin\s*code/, /pincode/],
      get: val("location.postalCode"),
    },
    {
      key: "country",
      ac: ["country", "country-name"],
      re: [/\bcountry\b/, /\bnation\b/],
      negative: /code|nationality/,
      get: val("location.country"),
    },
    {
      key: "nationality",
      re: [/nationality/, /citizenship/],
      get: val("location.nationality"),
    },
    { key: "linkedin", re: [/linked\s*in/], get: val("links.linkedin") },
    { key: "github", re: [/git\s*hub/], get: val("links.github") },
    {
      key: "portfolio",
      re: [/portfolio/, /personal\s*(web|site)/, /\bwebsite\b/, /web\s*site/, /homepage/, /\bblog\b/, /dribbble/, /behance/],
      get: val("links.portfolio"),
    },
    { key: "twitter", re: [/twitter/], get: val("links.twitter") },
    {
      key: "genericUrl",
      weak: true,
      re: [/profile\s*url/, /\burl\b/, /\blink\b/],
      negative: /linked\s*in|git\s*hub|twitter|website|portfolio|company|video/,
      get: (p) => (p.links && p.links.portfolio) || "",
    },
    {
      key: "currentCompany",
      ac: ["organization"],
      re: [/current\s*(company|employer|organi[sz]ation)/, /company\s*(name)?/, /employer/, /organi[sz]ation\s*name/],
      negative: /notice|type|size|industry/,
      get: val("work.currentCompany"),
    },
    {
      key: "currentTitle",
      re: [/job\s*title/, /designation/, /current\s*(role|title|position)/, /\bposition\b/, /^role$/],
      negative: /company|notice/,
      get: val("work.currentTitle"),
    },
    {
      key: "totalExperience",
      kind: "years",
      re: [/total\s*(experience|exp)/, /years?\s*of\s*(work\s*)?experience/, /experience\s*\(?(in\s*)?years/, /work\s*experience/, /overall\s*experience/],
      get: val("work.totalExperience"),
    },
    {
      key: "relevantExperience",
      kind: "years",
      weak: true,
      re: [/relevant\s*(experience|exp)/, /experience\s*in\s*(this|the)\s*(role|field)/],
      get: val("work.relevantExperience"),
    },
    {
      key: "currentCtc",
      kind: "money",
      re: [/current\s*(ctc|salary|compensation|package)/, /present\s*(ctc|salary)/, /\bctc\b/, /\bsalary\b/],
      negative: /expected|desired/,
      get: val("work.currentCtc"),
    },
    {
      key: "expectedCtc",
      kind: "money",
      re: [/expected\s*(ctc|salary|compensation|package)/, /desired\s*(ctc|salary|pay)/, /salary\s*expectation/],
      get: val("work.expectedCtc"),
    },
    {
      key: "noticePeriod",
      kind: "days",
      re: [/notice\s*period/, /notice\s*days/, /joining\s*(time|period)/, /availability\s*to\s*join/, /when\s*can\s*you\s*(join|start)/],
      get: (p) =>
        (p.work && p.work.noticePeriodLabel) ||
        (p.work && p.work.noticePeriodDays != null && p.work.noticePeriodDays !== ""
          ? String(p.work.noticePeriodDays)
          : ""),
      number: (p) => Number((p.work && p.work.noticePeriodDays) || 0),
    },
    {
      key: "availableFrom",
      weak: true,
      re: [/available\s*from/, /start\s*date/, /joining\s*date/],
      get: val("work.availableFrom"),
    },
    {
      key: "willingRelocate",
      bool: true,
      re: [/will(ing)?\s*to\s*relocate/, /open\s*to\s*relocat/, /relocat/],
      get: val("work.willingRelocate"),
    },
    {
      key: "workAuth",
      bool: true,
      re: [/authori[sz]ed\s*to\s*work/, /legally\s*(allowed|eligible|authori)/, /work\s*(permit|authori[sz]ation)/, /visa\s*(status|type)?/],
      get: val("work.workAuth"),
    },
    { key: "gender", re: [/\bgender\b/, /\bsex\b/], get: val("basics.gender") },
    {
      key: "degree",
      re: [/\bdegree\b/, /qualification/, /highest\s*education/, /education\s*level/],
      get: val("education.degree"),
    },
    {
      key: "college",
      re: [/college/, /university/, /institute/, /school\s*name/, /institution/],
      get: val("education.college"),
    },
    {
      key: "gradYear",
      re: [/graduation\s*(year|date)/, /year\s*of\s*(passing|graduation|completion)/, /pass\s*out/],
      get: val("education.gradYear"),
    },
    { key: "cgpa", re: [/\bcgpa\b/, /\bgpa\b/, /percentage/, /\bmarks\b/], get: val("education.cgpa") },
    {
      key: "skills",
      re: [/\bskills?\b/, /technologies/, /tech\s*stack/],
      get: val("text.skills"),
    },
    {
      key: "summary",
      re: [/\bsummary\b/, /about\s*(yourself|you)/, /profile\s*(summary|description)/, /\bobjective\b/],
      get: val("text.summary"),
    },
  ];

  const DEF_BY_KEY = new Map(FIELDS.map((d) => [d.key, d]));

  /* --------------------------------------------------------- site profiles */

  // Per-site tuning: extra question wording used by each job site, plus the
  // behaviours those sites need (number+unit pairs, CTC in rupees, custom
  // role="radio" widgets). Generic matching still runs everywhere else.
  const SITE_RULES = [
    {
      id: "linkedin",
      hosts: [/(^|\.)linkedin\.com$/i],
      aliases: [
        { key: "city", re: [/city\s*\(current\)/, /current\s*city/, /location\s*\(city\)/] },
        { key: "city", re: [/^city$/] },
        { key: "totalExperience", re: [/years?\s+of\s+experience\s+in\s+this\s+role/] },
        { key: "noticePeriod", re: [/how\s+soon\s+can\s+you\s+start/, /when\s+can\s+you\s+start/] },
        { key: "workAuth", re: [/legally\s+authori[sz]ed\s+to\s+work/] },
      ],
      units: true,
      currency: "INR",
      customRadios: true,
    },
    {
      id: "naukri",
      hosts: [/(^|\.)naukri\.com$/i],
      aliases: [
        { key: "currentCtc", re: [/current\s*ctc\s*\(?in\s*lakhs?\)?/, /current\s*salary\s*\(inr\)/] },
        { key: "expectedCtc", re: [/expected\s*ctc\s*\(?in\s*lakhs?\)?/, /expected\s*salary\s*\(inr\)/] },
        { key: "noticePeriod", re: [/notice\s*period\s*\(?in\s*days?\)?/, /notice\s*period\s*\(?in\s*months?\)?/] },
        { key: "city", re: [/current\s*location/, /^location$/] },
        { key: "totalExperience", re: [/total\s*experience\s*\(?in\s*years?\)?/] },
      ],
      units: true,
      currency: "INR",
      customRadios: true,
    },
    {
      id: "wellfound",
      hosts: [/(^|\.)wellfound\.com$/i],
      aliases: [
        { key: "city", re: [/where\s+are\s+you\s+(currently\s+)?based/, /current\s*location/] },
        { key: "noticePeriod", re: [/when\s+can\s+you\s+start/, /notice\s+period/] },
        { key: "portfolio", re: [/personal\s+(web)?site/, /portfolio/, /website/] },
        { key: "linkedin", re: [/linked\s*in/] },
      ],
      units: false,
      customRadios: true,
    },
  ];

  let currentSite = null;

  function activeSite() {
    const host = (typeof location !== "undefined" && location.hostname) || "";
    return SITE_RULES.find((rule) => rule.hosts.some((rx) => rx.test(host))) || null;
  }

  const SOURCE_WEIGHTS = [
    ["name", 70],
    ["id", 62],
    ["aria", 52],
    ["label", 48],
    ["placeholder", 46],
  ];

  function buildHay(el) {
    const ac = (el.getAttribute("autocomplete") || "").toLowerCase();
    return {
      ac,
      acTokens: ac.split(/\s+/),
      name: (el.getAttribute("name") || "").toLowerCase(),
      id: (el.id || "").toLowerCase(),
      aria: (el.getAttribute("aria-label") || "").toLowerCase(),
      placeholder: (el.getAttribute("placeholder") || "").toLowerCase(),
      label: labelText(el).toLowerCase(),
      type: (el.type || "").toLowerCase(),
    };
  }

  function scoreField(el, def, hay) {
    if (def.negative) {
      for (const k of ["name", "id", "aria", "placeholder", "label"]) {
        if (hay[k] && def.negative.test(hay[k])) return 0;
      }
    }

    // Site-specific question wording wins over the generic patterns.
    if (currentSite) {
      for (const alias of currentSite.aliases) {
        if (alias.key !== def.key) continue;
        if (["label", "aria", "placeholder"].some((k) => hay[k] && alias.re.some((rx) => rx.test(hay[k])))) {
          return 96;
        }
      }
    }

    let best = 0;
    let sources = 0;

    if (def.ac && def.ac.some((a) => hay.acTokens.includes(a))) {
      best = 100;
      sources++;
    }

    for (const [src, weight] of SOURCE_WEIGHTS) {
      const v = hay[src];
      if (!v) continue;
      if (def.re.some((rx) => rx.test(v))) {
        sources++;
        if (weight > best) best = weight;
      }
    }

    // Type hints help unlabelled inputs on custom career pages.
    const t = hay.type;
    if (t === "email" && def.key === "email" && !best) {
      best = 60;
      sources++;
    } else if (t === "tel" && def.key === "phone" && !best) {
      best = 58;
      sources++;
    } else if (t === "url" && def.key === "genericUrl" && !best) {
      best = 40;
      sources++;
    }

    if (!best) return 0;
    let score = best + Math.max(0, sources - 1) * 10;
    if (def.weak) score -= 14;
    return score;
  }

  function bestMatch(el) {
    const hay = buildHay(el);
    let winner = null;
    let winnerScore = 0;
    for (const def of FIELDS) {
      const score = scoreField(el, def, hay);
      if (score > winnerScore) {
        winner = def;
        winnerScore = score;
      }
    }
    return winnerScore >= 40 ? { def: winner, score: winnerScore } : null;
  }

  /* ------------------------------------------------------------ candidates */

  const SKIP_NAME = /search|query|^q$|captcha|otp|coupon|promo|newsletter|subscribe/i;

  function collectCandidates() {
    const out = [];
    const nodes = document.querySelectorAll("input, textarea, select");
    for (const el of nodes) {
      if (out.length >= 5000) break;
      if (el.dataset.formpilotSkip !== undefined) continue;
      if (el.closest("[data-formpilot-skip]")) continue;
      if (el.disabled || el.readOnly) continue;
      const type = (el.getAttribute("type") || "text").toLowerCase();
      if (el.tagName === "INPUT") {
        if (["hidden", "password", "file", "submit", "button", "reset", "image", "checkbox", "radio", "range", "color", "search", "time", "week", "month"].includes(type)) continue;
        if (type === "text" && el.maxLength > 0 && el.maxLength < 2) continue;
      }
      if (el.closest("form[role='search'], [role='search']")) continue;
      if (SKIP_NAME.test(el.getAttribute("name") || "") || SKIP_NAME.test(el.id || "")) continue;
      if (el.tagName === "SELECT" && el.options.length < 2) continue;
      if (!isVisible(el)) continue;
      out.push(el);
    }
    return out;
  }

  function collectRadioGroups() {
    const groups = new Map();
    for (const el of document.querySelectorAll("input[type='radio']")) {
      if (el.disabled || !isVisible(el)) continue;
      const name = el.name || el.id;
      if (!name) continue;
      if (!groups.has(name)) groups.set(name, []);
      groups.get(name).push(el);
    }
    return [...groups.values()];
  }

  function groupHay(group) {
    const first = group[0];
    const fieldset = first.closest("fieldset");
    const legend = fieldset ? clean(fieldset.querySelector("legend")?.innerText || "") : "";
    const question = clean(
      first.closest("[role='radiogroup']")?.getAttribute("aria-label") || ""
    );
    return {
      name: (first.getAttribute("name") || "").toLowerCase(),
      id: (first.id || "").toLowerCase(),
      aria: question.toLowerCase(),
      label: (legend || labelText(first)).toLowerCase(),
    };
  }

  function bestGroupMatch(group) {
    return matchGroupHay(groupHay(group));
  }

  function matchGroupHay(hay) {
    let winner = null;
    let winnerScore = 0;
    for (const def of FIELDS) {
      if (def.negative) {
        if (["name", "id", "aria", "label"].some((k) => hay[k] && def.negative.test(hay[k]))) continue;
      }
      let score = 0;
      if (currentSite) {
        for (const alias of currentSite.aliases) {
          if (alias.key === def.key && ["aria", "label"].some((k) => hay[k] && alias.re.some((rx) => rx.test(hay[k])))) {
            score = 96;
          }
        }
      }
      for (const [src, weight] of [["name", 70], ["id", 62], ["aria", 52], ["label", 48]]) {
        if (hay[src] && def.re.some((rx) => rx.test(hay[src]))) score = Math.max(score, weight);
      }
      if (score > winnerScore) {
        winner = def;
        winnerScore = score;
      }
    }
    return winnerScore >= 40 ? winner : null;
  }

  /* ------------------------------------------------------------------ state */

  function isFilled(el) {
    if (el.tagName === "SELECT") {
      const opt = el.options[el.selectedIndex];
      return !!opt && String(opt.value).trim() !== "" && !opt.disabled;
    }
    return String(el.value || "").trim() !== "";
  }

  /* ------------------------------------------------------------- filling */

  function fillText(el, value) {
    const type = (el.getAttribute("type") || "").toLowerCase();
    let v = value;

    if (type === "date") {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) return false;
    } else if (type === "number" || el.getAttribute("inputmode") === "numeric") {
      const n = parseFloat(String(v).replace(/[^0-9.\-]/g, ""));
      if (!isFinite(n)) return false;
      v = String(n);
    } else if (type === "email") {
      if (!/@/.test(v)) return false;
    }

    undoEntries.push({ kind: "value", el, prev: el.value });
    setNativeValue(el, v);
    return true;
  }

  function parseSpan(text, kind) {
    const t = norm(text);
    if (!t) return null;
    if (kind === "days" && /immediate|asap|right away|serving notice/.test(t)) {
      return { min: 0, max: 0 };
    }
    const nums = (t.match(/\d+(?:\.\d+)?/g) || []).map(Number);
    if (!nums.length) return null;

    let mult = 1;
    if (kind === "days") {
      if (/month/.test(t)) mult = 30;
      else if (/week/.test(t)) mult = 7;
      else if (/year/.test(t)) mult = 365;
    }

    const a = nums[0] * mult;
    const b = nums.length > 1 ? nums[1] * mult : null;
    const low = Math.min(...(b == null ? [a] : [a, b]));
    const high = Math.max(...(b == null ? [a] : [a, b]));

    let min = low;
    let max = high;
    if (b == null) {
      if (/\d\s*\+|more than|above|over/.test(t) || /plus/.test(t)) max = Infinity;
      if (/less than|below|under|up to|upto|at most/.test(t)) min = 0;
    }
    return { min, max };
  }

  function spanDistance(span, target) {
    if (span.min <= target && target <= span.max) return 0;
    return target < span.min ? span.min - target : target - span.max;
  }

  function pickNumericOption(el, target, kind) {
    let best = null;
    let bestDist = Infinity;
    for (const opt of el.options) {
      if (opt.disabled) continue;
      const text = `${opt.textContent || ""} ${opt.value || ""}`;
      const span = parseSpan(text, kind);
      if (!span) continue;
      const dist = spanDistance(span, target);
      if (dist < bestDist) {
        bestDist = dist;
        best = opt;
      }
    }
    return best;
  }

  function pickTextOption(el, desired) {
    const d = norm(desired);
    if (!d) return null;
    const options = [...el.options].filter(
      (o) => !o.disabled && String(o.value).trim() !== ""
    );
    if (!options.length) return null;

    const usable = options.filter((o) => !/^(select|choose|please|--|- )/.test(norm(o.textContent)));

    let pick = usable.find((o) => norm(o.textContent) === d);
    if (pick) return pick;
    pick = usable.find((o) => norm(o.value) === d);
    if (pick) return pick;
    if (d.length >= 2) {
      pick = usable.find((o) => norm(o.textContent).includes(d));
      if (pick) return pick;
    }
    // All words of the desired value appear in the option text.
    const words = d.split(" ").filter(Boolean);
    pick = usable.find((o) => {
      const t = norm(o.textContent);
      return words.length > 0 && words.every((w) => t.includes(w));
    });
    return pick || null;
  }

  function fillSelect(el, def) {
    const desired = String(def.get(state.profile)).trim();
    if (!desired) return false;

    let option = null;

    if (def.kind === "days") {
      const target = Number(def.number ? def.number(state.profile) : 0);
      option = pickNumericOption(el, isFinite(target) ? target : 0, "days");
      if (!option) option = pickTextOption(el, desired);
    } else if (def.kind === "years" || def.kind === "money") {
      const target = parseFloat(String(desired).replace(/[^0-9.]/g, ""));
      if (isFinite(target)) option = pickNumericOption(el, target, def.kind);
      if (!option) option = pickTextOption(el, desired);
    } else if (def.kind === "dial") {
      const d = norm(desired);
      const country = norm(getPath(state.profile, "location.country"));
      const options = [...el.options].filter((o) => !o.disabled && o.value !== "");
      option =
        (country &&
          options.find((o) => norm(o.textContent).includes(country))) ||
        options.find((o) => norm(o.textContent).includes(d) || norm(o.value) === d) ||
        null;
    } else {
      option = pickTextOption(el, desired);
    }

    if (!option) return false;
    if (String(option.value) === String(el.value) && el.selectedIndex === option.index) return false;

    undoEntries.push({ kind: "select", el, prev: el.value });
    setSelectValue(el, option.value);
    return true;
  }

  function isCombobox(el) {
    return (
      el.tagName === "INPUT" &&
      (el.getAttribute("role") === "combobox" ||
        (el.getAttribute("aria-haspopup") || "").toLowerCase() === "listbox")
    );
  }

  async function tryCombobox(el, value) {
    const prev = el.value;
    el.focus();
    setNativeValue(el, value);
    await sleep(240);

    const opts = [...document.querySelectorAll("[role='option'], [role='listbox'] li, [role='listbox'] [data-value]")]
      .filter((o) => o.tagName !== "INPUT" && isVisible(o))
      .map((o) => ({ el: o, text: norm(o.textContent || o.getAttribute("aria-label") || "") }))
      .filter((o) => o.text);

    const d = norm(value);
    const hit =
      opts.find((o) => o.text === d) ||
      opts.find((o) => d.length >= 2 && o.text.includes(d)) ||
      null;

    if (hit) {
      for (const type of ["pointerdown", "mousedown", "mouseup", "click"]) {
        hit.el.dispatchEvent(
          type === "click"
            ? new MouseEvent("click", { bubbles: true, cancelable: true, view: window })
            : new MouseEvent(type, { bubbles: true, cancelable: true, view: window })
        );
      }
      return true;
    }

    setNativeValue(el, prev);
    return false;
  }

  function fillRadioGroup(group, desired) {
    const d = norm(desired);
    if (!d) return false;

    const matches = group.map((radio) => {
      const label = norm(labelText(radio) || radio.value || "");
      const value = norm(radio.value || "");
      let score = 0;
      if (label === d) score = 100;
      else if (value === d) score = 90;
      else if (label.startsWith(d) && d.length >= 2) score = 70;
      else if (d.startsWith("yes") && label === "yes") score = 100;
      return { radio, score };
    });

    const best = matches.sort((a, b) => b.score - a.score)[0];
    if (!best || best.score < 70) return false;
    if (best.radio.checked) return false;

    const previous = group.find((r) => r.checked) || null;
    undoEntries.push({ kind: "radio", el: best.radio, prev: previous });
    best.radio.click();
    return true;
  }

  /* --------------------------------------------------- site-specific extras */

  // LinkedIn/Naukri pair a number input with a "Day(s) / Month(s) / Year(s)"
  // select. Fill the number, then keep the unit consistent with it.
  function findUnitSelect(el) {
    const scope = el.closest("fieldset, li, section, div") || el.parentElement;
    if (!scope) return null;
    for (const sel of scope.querySelectorAll("select")) {
      if (sel === el || sel.disabled) continue;
      const texts = [...sel.options].map((o) => norm(o.textContent)).join(" ");
      if (/\b(day|days|month|months|year|years)\b/.test(texts)) return sel;
    }
    return null;
  }

  function fillUnitSelect(el, def) {
    if (!def.kind || (def.kind !== "days" && def.kind !== "years")) return;
    const sel = findUnitSelect(el);
    if (!sel) return;
    const want = def.kind === "days" ? /^day/ : /^year/;
    const option = [...sel.options].find((o) => want.test(norm(o.textContent)));
    if (!option || option.disabled) return;
    if (String(option.value) === String(sel.value)) return;
    undoEntries.push({ kind: "select", el: sel, prev: sel.value });
    setSelectValue(sel, option.value);
  }

  // Profile CTC is stored in lakhs (LPA). Forms that ask for rupees per annum
  // need the number scaled up; forms that say "lakhs" already match.
  function scaleMoney(el, value) {
    if (!currentSite || currentSite.currency !== "INR") return value;
    const n = parseFloat(String(value).replace(/[^0-9.]/g, ""));
    if (!isFinite(n)) return value;
    const label = `${labelText(el)} ${el.getAttribute("placeholder") || ""}`.toLowerCase();
    if (/lakh|lpa|crore/.test(label)) return String(n);
    if (/per\s*annum|annual|yearly|p\.?\s*a\.?|inr|₹|rupee/.test(label)) {
      return String(Math.round(n * 100000));
    }
    return value;
  }

  function customRadioGroups() {
    const map = new Map();
    for (const radio of document.querySelectorAll("[role='radio']")) {
      if (!isVisible(radio)) continue;
      const owner = radio.closest("[role='radiogroup'], fieldset") || radio.parentElement;
      if (!owner) continue;
      if (!map.has(owner)) map.set(owner, []);
      map.get(owner).push(radio);
    }
    return [...map.values()].filter((group) => group.length > 1);
  }

  function customRadioHay(group) {
    const first = group[0];
    const owner = first.closest("[role='radiogroup'], fieldset") || first.parentElement;
    let legend = "";
    let labelled = "";
    if (owner) {
      if (owner.tagName === "FIELDSET") legend = clean(owner.querySelector("legend")?.innerText || "");
      const lb = owner.getAttribute("aria-labelledby");
      if (lb) {
        labelled = clean(
          lb.split(/\s+/).map((id) => document.getElementById(id)?.innerText || "").join(" ")
        );
      }
    }
    const aria = [owner?.getAttribute("aria-label") || "", labelled].join(" ").toLowerCase();
    const label = (legend || clean(owner?.innerText || "").slice(0, 220)).toLowerCase();
    return { name: "", id: "", aria, label };
  }

  const customChecked = (radio) =>
    radio.getAttribute("aria-checked") === "true" ||
    radio.dataset.state === "checked" ||
    radio.classList.contains("selected");

  function fillCustomRadioGroup(group, desired) {
    const d = norm(desired);
    if (!d) return false;
    const scored = group
      .map((radio) => {
        const text = norm(
          radio.getAttribute("aria-label") || labelText(radio) || radio.textContent || ""
        );
        let score = 0;
        if (text === d) score = 100;
        else if (text.startsWith(d) && d.length >= 2) score = 70;
        else if (d.startsWith("yes") && text === "yes") score = 100;
        return { radio, score };
      })
      .sort((a, b) => b.score - a.score);

    const best = scored[0];
    if (!best || best.score < 70) return false;
    if (customChecked(best.radio)) return false;

    const previous = group.find(customChecked) || null;
    undoEntries.push({ kind: "clickRadio", el: best.radio, prev: previous });
    best.radio.click();
    return true;
  }

  /* --------------------------------------------------------------- resume */

  function dataUrlToBlob(dataUrl) {
    const [head, body] = String(dataUrl).split(",");
    const mime = (head.match(/data:([^;]+)/) || [])[1] || "application/pdf";
    const isBase64 = /;base64/i.test(head);
    if (!isBase64) {
      return new Blob([decodeURIComponent(body)], { type: mime });
    }
    const bin = atob(body);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new Blob([bytes], { type: mime });
  }

  function attachResume(resume) {
    const inputs = [...document.querySelectorAll("input[type='file']")];
    if (!inputs.length) return false;

    let best = null;
    let bestScore = 0;
    for (const el of inputs) {
      if (el.disabled) continue;
      if (el.files && el.files.length) continue;
      const accept = (el.getAttribute("accept") || "").toLowerCase();
      const hay = `${labelText(el)} ${el.getAttribute("name") || ""} ${el.id || ""} ${el.getAttribute("aria-label") || ""}`.toLowerCase();
      let score = 0;
      if (accept.includes("pdf") || accept.includes("doc")) score += 40;
      if (/resume|c\.v\.|\bcv\b|curriculum/.test(hay)) score += 60;
      if (/cover\s*letter/.test(hay)) score -= 100;
      if (!isVisible(el)) score += 5;
      if (score > bestScore) {
        bestScore = score;
        best = el;
      }
    }
    if (!best || bestScore < 40) return false;

    try {
      const blob = dataUrlToBlob(resume.dataUrl);
      const file = new File([blob], resume.name || "Resume.pdf", {
        type: resume.type || blob.type || "application/pdf",
      });
      const dt = new DataTransfer();
      dt.items.add(file);
      const desc = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "files");
      if (desc && desc.set) desc.set.call(best, dt.files);
      else best.files = dt.files;
      best.dispatchEvent(new Event("input", { bubbles: true }));
      best.dispatchEvent(new Event("change", { bubbles: true }));
      return true;
    } catch {
      return false;
    }
  }

  /* --------------------------------------------------------------- render */

  function highlight(el) {
    if (state.settings.highlightFilled === false) return;
    const prevOutline = el.style.outline;
    const prevOffset = el.style.outlineOffset;
    el.style.outline = "2px solid rgba(79, 70, 229, 0.55)";
    el.style.outlineOffset = "1px";
    setTimeout(() => {
      el.style.outline = prevOutline;
      el.style.outlineOffset = prevOffset;
    }, 1600);
  }

  function undoFill() {
    for (const entry of undoEntries.slice().reverse()) {
      if (entry.kind === "value") {
        setNativeValue(entry.el, entry.prev);
      } else if (entry.kind === "select") {
        setSelectValue(entry.el, entry.prev);
      } else if (entry.kind === "radio") {
        if (entry.prev && entry.prev.isConnected) {
          entry.prev.click();
        } else if (entry.el && entry.el.isConnected) {
          entry.el.checked = false;
          entry.el.dispatchEvent(new Event("change", { bubbles: true }));
        }
      } else if (entry.kind === "clickRadio") {
        if (entry.prev && entry.prev.isConnected) entry.prev.click();
        else if (entry.el && entry.el.isConnected) entry.el.setAttribute("aria-checked", "false");
      }
    }
    undoEntries = [];
  }

  async function runFill() {
    if (state.running) return null;
    state.running = true;
    try {
      await ensureData();
      const settings = state.settings || {};
      currentSite = activeSite();
      undoEntries = [];

      let filled = 0;
      let resumeAttached = false;

      const candidates = collectCandidates();

      for (const el of candidates) {
        if (!settings.overwriteFilled && isFilled(el)) continue;
        const match = bestMatch(el);
        if (!match) continue;
        const value = String(match.def.get(state.profile) ?? "").trim();
        if (!value) continue;
        const text = el.tagName === "SELECT" ? value : scaleMoney(el, value);

        let ok = false;
        if (el.tagName === "SELECT") {
          ok = fillSelect(el, match.def);
        } else if (isCombobox(el)) {
          ok = await tryCombobox(el, text);
        } else {
          ok = fillText(el, text);
          if (ok && currentSite && currentSite.units) fillUnitSelect(el, match.def);
        }
        if (ok) {
          filled++;
          highlight(el);
        }
      }

      for (const group of collectRadioGroups()) {
        const def = bestGroupMatch(group);
        if (!def) continue;
        if (!settings.overwriteFilled && group.some((r) => r.checked)) continue;
        const value = String(def.get(state.profile) ?? "").trim();
        if (!value) continue;
        if (fillRadioGroup(group, value)) filled++;
      }

      if (currentSite && currentSite.customRadios) {
        for (const group of customRadioGroups()) {
          const def = matchGroupHay(customRadioHay(group));
          if (!def) continue;
          if (!settings.overwriteFilled && group.some(customChecked)) continue;
          const value = String(def.get(state.profile) ?? "").trim();
          if (!value) continue;
          if (fillCustomRadioGroup(group, value)) filled++;
        }
      }

      if (settings.attachResume !== false && state.resume && state.resume.dataUrl) {
        resumeAttached = attachResume(state.resume);
      }

      if (TOP) {
        if (filled || resumeAttached) {
          const bits = [];
          if (filled) bits.push(`${filled} field${filled === 1 ? "" : "s"} filled`);
          if (resumeAttached) bits.push("resume attached");
          showToast(bits.join(" • "), true);
        } else {
          showToast("No matching fields on this step", false);
        }
      }

      return { filled, scanned: candidates.length, resumeAttached };
    } catch (err) {
      if (TOP) showToast("Autofill failed on this page", false);
      return { filled: 0, scanned: 0, resumeAttached: false, error: String(err) };
    } finally {
      state.running = false;
      updatePillVisibility();
    }
  }

  /* ---------------------------------------------------------------- widget */

  let widget = null;

  function createWidget() {
    if (!TOP || widget) return;
    const host = document.createElement("div");
    host.id = "__formpilot_host";
    host.style.cssText =
      "position:fixed;z-index:2147483647;right:20px;bottom:20px;display:none;";
    host.setAttribute("data-formpilot-skip", "");

    const root = host.attachShadow({ mode: "open" });
    root.innerHTML = `
      <style>
        :host { all: initial; }
        .wrap { display:flex; flex-direction:column; align-items:flex-end; gap:10px;
          font:13px/1.4 -apple-system,"Segoe UI",Roboto,Arial,sans-serif; }
        .btn { display:inline-flex; align-items:center; gap:7px; border:0; cursor:pointer;
          padding:11px 16px; border-radius:999px; color:#fff; font:inherit; font-weight:600;
          background:linear-gradient(135deg,#6366f1,#4f46e5);
          box-shadow:0 6px 18px rgba(79,70,229,.35); transition:transform .15s, box-shadow .15s; }
        .btn:hover { transform:translateY(-1px); box-shadow:0 9px 22px rgba(79,70,229,.42); }
        .btn[disabled] { opacity:.75; cursor:progress; }
        .toast { display:flex; align-items:center; gap:12px; max-width:300px;
          background:#111827; color:#f9fafb; padding:10px 12px; border-radius:10px;
          box-shadow:0 10px 26px rgba(0,0,0,.28); font-size:12.5px; }
        .toast[hidden] { display:none; }
        .toast .undo { border:0; background:transparent; color:#a5b4fc; font:inherit;
          font-weight:700; cursor:pointer; padding:0; }
        .toast .undo:hover { color:#c7d2fe; text-decoration:underline; }
        .toast .close { border:0; background:transparent; color:#9ca3af; cursor:pointer;
          font:inherit; font-size:14px; padding:0 0 0 2px; line-height:1; }
      </style>
      <div class="wrap">
        <div class="toast" hidden>
          <span class="msg"></span>
          <button class="undo" hidden>Undo</button>
          <button class="close" title="Dismiss">✕</button>
        </div>
        <button class="btn" title="FormPilot: autofill this form (Alt+Shift+F)">
          <span aria-hidden="true">⚡</span> Fill form
        </button>
      </div>`;

    document.documentElement.appendChild(host);

    const btn = root.querySelector(".btn");
    const toast = root.querySelector(".toast");
    const msg = root.querySelector(".msg");
    const undoBtn = root.querySelector(".undo");
    const closeBtn = root.querySelector(".close");
    let hideTimer = null;

    btn.addEventListener("click", async () => {
      if (btn.disabled) return;
      const original = btn.innerHTML;
      btn.disabled = true;
      btn.innerHTML = `<span aria-hidden="true">⏳</span> Filling…`;
      await runFill();
      btn.disabled = false;
      btn.innerHTML = original;
    });

    undoBtn.addEventListener("click", () => {
      undoFill();
      toast.hidden = true;
      updatePillVisibility();
    });

    closeBtn.addEventListener("click", () => {
      toast.hidden = true;
    });

    widget = {
      host,
      btn,
      toast,
      msg,
      undoBtn,
      showToast(text, canUndo) {
        msg.textContent = text;
        undoBtn.hidden = !canUndo;
        toast.hidden = false;
        host.style.display = "block";
        clearTimeout(hideTimer);
        hideTimer = setTimeout(() => {
          toast.hidden = true;
          updatePillVisibility();
        }, canUndo ? 12000 : 4000);
      },
    };
  }

  function showToast(text, canUndo) {
    if (!TOP) return;
    createWidget();
    if (widget) widget.showToast(text, canUndo);
  }

  function updatePillVisibility() {
    if (!TOP) return;
    createWidget();
    if (!widget) return;
    if (state.settings.showFloatingButton === false) {
      widget.host.style.display = "none";
      return;
    }
    const hasFields = collectCandidates().length > 0;
    const toastShowing = widget.toast && !widget.toast.hidden;
    widget.host.style.display =
      hasFields || toastShowing ? "block" : "none";
  }

  let observerTimer = null;
  function startObserver() {
    if (!TOP || typeof MutationObserver === "undefined") return;
    const observer = new MutationObserver(() => {
      clearTimeout(observerTimer);
      observerTimer = setTimeout(updatePillVisibility, 1200);
    });
    observer.observe(document.body || document.documentElement, {
      childList: true,
      subtree: true,
    });
  }

  /* ------------------------------------------------------------------ boot */

  async function ensureData() {
    if (state.loaded) return;
    try {
      const stored = await chrome.storage.local.get(["profile", "settings", "resume"]);
      state.profile = stored.profile || {};
      state.settings = stored.settings || {};
      state.resume = stored.resume || null;
    } catch {
      state.profile = {};
      state.settings = {};
    }
    state.loaded = true;
  }

  chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
    if (!msg || msg.type !== "AUTOFILL") return false;
    runFill().then((result) => sendResponse(result));
    return true;
  });

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== "local") return;
    if (changes.profile) state.profile = changes.profile.newValue || {};
    if (changes.settings) state.settings = changes.settings.newValue || {};
    if (changes.resume) state.resume = changes.resume.newValue || null;
    if (changes.settings) updatePillVisibility();
  });

  (async () => {
    await ensureData();
    if (TOP) {
      createWidget();
      updatePillVisibility();
      startObserver();
      setTimeout(updatePillVisibility, 1500);
      setTimeout(updatePillVisibility, 4000);
    }
  })();
})();
