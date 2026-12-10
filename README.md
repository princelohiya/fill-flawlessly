# Fill Flawlessly — job application autofill

A tiny Chrome extension (Manifest V3, vanilla JS, no build step) that fills job application
forms from a profile you save once: name, email, phone, location, LinkedIn/GitHub/portfolio
links, common screening dropdowns, and your resume file.

Works on LinkedIn, Naukri, Wellfound, Instahyre, Google Forms, Typeform, and arbitrary
company career pages because it matches fields by autocomplete hints, name, id, placeholder,
aria-label and visible label text rather than hard-coding selectors per site. LinkedIn, Naukri
and Wellfound additionally get a small site layer (see [Site handlers](#site-handlers)).

## Install

1. Open `chrome://extensions`.
2. Turn on **Developer mode** (top right).
3. Click **Load unpacked** and select this folder (`Autofill-freebuff`).
4. The profile page opens automatically on first install. Fill it in and click **Save profile**.
   Add a resume PDF in the **Resume** card.

No API keys, accounts or network calls — everything lives in `chrome.storage.local`.

## Use it

Three equivalent triggers (plus right-click single-field fill):

- Click the floating **⚡ Fill form** button (bottom-right) — it only appears on pages that
  contain form fields.
- Click the Fill Flawlessly toolbar icon → **Fill this form** (also shows a Fill Report with missing
  profile hints and unmatched fields).
- Press **Alt + Shift + F** anywhere (remap at `chrome://extensions/shortcuts`).
- Right-click any editable input → **Fill Flawlessly — Fill field** to insert a specific saved value.

The button stays visible across multi-step flows (LinkedIn Easy Apply, Naukri's multi-page
forms), so just click it again on each step. After filling, a toast reports how many fields
were filled, flags any matched fields missing from your profile, and offers **Undo** to restore
the previous values. Filled applications are also recorded locally in the **Application Log** tab
on the options page (with status tracking, notes, and CSV export).

## What it fills

| Group | Fields |
| --- | --- |
| Basics | first/last/full name, email, phone, dial code, DOB, gender |
| Location | address, city, state, postal code, country, nationality |
| Links | LinkedIn, GitHub, portfolio/website, X/Twitter |
| Work | current company & title, total/relevant experience, current & expected CTC, notice period, availability, relocation, work authorisation |
| Education | degree, college, graduation year, CGPA/percentage |
| Text | key skills, short summary |
| Resume | attaches the saved file to a resume/CV file input |

Dropdowns and range selects are handled by value, not position:

- **Notice period** — matches “Immediate”, “15 days”, “1 month”, “2 months”, or anything with
  numbers, picking the closest option to your saved days.
- **Experience / CTC** — parses ranges like “3–5 years”, “5+ years”, “10–15 LPA” and picks the
  band that contains your number.
- **Yes/No radios and selects** — relocation and work authorisation, plus gender and country.
- ARIA comboboxes (custom dropdowns) are opened by typing, then the matching option is clicked.

## Site handlers

`SITE_RULES` in `src/content.js` adds host-specific behaviour on top of the generic matcher,
so nothing is lost on other sites:

| Site | Extra handling |
| --- | --- |
| LinkedIn | Recognises Easy Apply wording (“How soon can you start?”, “City (current)”), pairs number inputs with their Day/Month/Year unit select, fills `role="radio"` yes/no widgets |
| Naukri | Same unit pairing, converts lakh-based CTC to rupees when a field asks for INR per annum or annual salary, recognises “Notice period (in days)”, `role="radio"` widgets |
| Wellfound | Recognises “Where are you currently based?”, “When can you start?”, portfolio/website wording, `role="radio"` widgets |

Anything the generic engine can't place on those sites still falls through to normal matching.
If a page still misbehaves, add its wording to the site's `aliases` list.

## Behaviour rules

- Hidden, disabled, readonly, password, checkbox, search and OTP fields are never touched.
- Fields that already contain text are left alone unless **Overwrite filled fields** is enabled.
- Resume is only attached to a file input that looks like a resume/CV upload, never a cover
  letter or photo.
- Filled fields are briefly outlined (optional) so you can review before submitting.

Settings live in `chrome://extensions` → Fill Flawlessly → Extension options: floating button on/off,
overwrite fills, auto-attach resume, highlight fills, theme (system/light/dark), plus a search
box that filters the profile fields by name.

## Backup

The options page has **Export backup** / **Import backup**. The JSON file contains the profile,
settings and resume, so you can move everything to another browser profile or machine.
Importing replaces the current profile and accepts either a Fill Flawlessly backup or a bare profile
object; files without any profile section are rejected without touching your data.

## Development

The extension itself has no build step. The `package.json` here only exists for tests and
packaging:

```bash
npm install      # jsdom, dev only
npm test         # 25 jsdom tests: matching, fills, dropdowns, undo, site handlers, fill report,
                 # context-menu fill, application log, options page, popup
npm run package  # builds dist/fill-flawlessly-<version>.zip for the Chrome Web Store
npm run icons    # regenerates icons/icon{16,32,48,128}.png
```

Store copy and permission justifications are in `store/listing.md`; the privacy statement is
`PRIVACY.md`.

## Structure

```
manifest.json        MV3 manifest (storage, contextMenus, all-site content script, shortcut, icons)
icons/               generated PNG icons (16/32/48/128)
src/background.js    keyboard shortcut, context menus, first-run options page
src/content.js       field matching, site rules, filling, dropdown/range logic, floating button,
                     fill report, single-field fill, undo
src/options.html/css/js  profile, resume upload, application log, backup, theme, search, behaviour settings
src/popup.html/js    toolbar popup with fill trigger, fill report, profile status
tests/               jsdom test suite (not shipped in the zip)
tools/               icon generator + zip packager (not shipped)
store/               Chrome Web Store listing copy (not shipped)
```

## Known limits

- Fields inside closed shadow DOM or cross-origin iframes that block content scripts won't be
  detected.
- Site-specific widgets that never expose an `<input>`/`<select>` (e.g. some Workday
  date pickers, file-drop areas) are skipped.
- The site handlers are heuristic: they target each site's current wording and markup, so a
  redesign can require a small update to `SITE_RULES`.
- “Confirm email” style duplicate fields are filled with the same value, which is correct.
- Profile data is unencrypted in extension storage; use it on a browser profile you trust.

## Adding a field

Add a definition to the `FIELDS` array in `src/content.js` (regex patterns plus a
`get(profile)` getter) and a matching input in the `SECTIONS` schema in `src/options.js`.
Custom Q&A / AI-generated answers are intentionally not part of this version.
