# Fill Flawlessly — Architecture & Data Flow

This document summarizes the core features, local storage schema, runtime messaging, and autofill execution flow of **Fill Flawlessly** (Manifest V3 Chrome Extension).

## Core Components

- **[manifest.json](manifest.json)**: MV3 extension configuration (`storage`, `unlimitedStorage`, `contextMenus`, `<all_urls>` content script across `all_frames`, `Alt+Shift+F` shortcut).
- **[src/options.js](src/options.js)**: Profile editor (`SECTIONS`), resume PDF upload (stored as `dataUrl` via `FileReader`), JSON backup export/import (`normalizeBackup`), Application Log viewer/editor/CSV exporter (`exportLogCsv`), field search, and theme settings.
- **[src/background.js](src/background.js)**: MV3 service worker handling `autofill-page` keyboard commands, dynamic `"Fill Flawlessly — Fill field"` context menus rebuilt on `profile` changes, first-install options launch, and `OPEN_OPTIONS` tab routing.
- **[src/popup.js](src/popup.js)**: Toolbar popup showing profile/resume/log readiness, floating button toggle, `AUTOFILL` trigger, manual `GET_PAGE_META` logging, and the `GET_LAST_REPORT` fill report.
- **[src/content.js](src/content.js)**: All-frames content script with a Shadow DOM floating button/toast widget (top frame only), `FIELDS` + `SITE_RULES` (LinkedIn, Naukri, Wellfound) scoring engine, multi-widget fillers (`input`/`textarea`, `select`, ARIA `combobox`, native & custom `role="radio"`, resume `DataTransfer` attach), `applicationLog` auto-recorder, and `undoFill()`.

---

## 1. Core Features & Extension Architecture

```mermaid
flowchart LR
    subgraph Storage["chrome.storage.local"]
        S_PROF["profile (basics, location, links, work, education, text)"]
        S_SET["settings (floating button, overwrite, attach resume, highlight, track, theme)"]
        S_RES["resume (name, type, size, dataUrl)"]
        S_LOG["applicationLog (up to 500 job entries)"]
    end

    subgraph Options["src/options.js (Options Page)"]
        O_PROF["Profile Editor & Field Search"]
        O_RES["Resume PDF Upload (FileReader -> dataUrl)"]
        O_BACK["JSON Backup Export / Import (normalizeBackup)"]
        O_TRACK["Application Log (filter, status, notes, CSV export)"]
    end

    subgraph Background["src/background.js (Service Worker)"]
        B_CMD["Shortcut Listener (Alt+Shift+F)"]
        B_MENU["Dynamic Context Menus (Fill Flawlessly — Fill field)"]
        B_NAV["Options Tab Router (OPEN_OPTIONS)"]
    end

    subgraph Popup["src/popup.js (Toolbar Popup)"]
        P_STAT["Profile, Resume & Log Status"]
        P_FILL["Fill Form & Manual Log Trigger"]
        P_REP["Fill Report (filled, missingProfile, unmatched)"]
    end

    subgraph Content["src/content.js (All-URLs Content Script)"]
        C_UI["Shadow DOM Floating Button & Toast (TOP frame)"]
        C_ENGINE["Matcher & Filler Engine (FIELDS + SITE_RULES)"]
        C_UNDO["Undo Stack & Highlighting"]
    end

    PAGE["Active Webpage DOM (inputs, selects, comboboxes, radios, file inputs)"]

    O_PROF <--> S_PROF
    O_PROF <--> S_SET
    O_RES <--> S_RES
    O_BACK <--> Storage
    O_TRACK <--> S_LOG

    S_PROF -->|"rebuilds menus via storage.onChanged"| B_MENU
    S_PROF -->|"status check"| P_STAT
    S_RES -->|"status check"| P_STAT
    S_LOG -->|"count & updates"| P_STAT
    S_SET <-->|"showFloatingButton toggle"| P_STAT

    B_CMD -->|"AUTOFILL"| C_ENGINE
    B_MENU -->|"AUTOFILL or FILL_FOCUSED"| C_ENGINE
    B_NAV -->|"opens/focuses tab"| Options

    P_FILL -->|"AUTOFILL / GET_PAGE_META"| C_ENGINE
    C_ENGINE -->|"lastReport"| P_REP
    P_REP -->|"OPEN_OPTIONS with focus"| B_NAV

    Storage <-->|"reads profile/settings/resume & writes log"| Content
    C_UI -->|"triggers runFill / undoFill / OPEN_OPTIONS"| C_ENGINE
    C_ENGINE <-->|"scans, scores, fills, dispatches input/change"| PAGE
    C_UNDO -->|"restores previous DOM & log state"| PAGE
```

---

## 2. Autofill Matching, Filling & Undo Pipeline (`src/content.js`)

```mermaid
flowchart TD
    TRIG["Trigger: Floating Button, Popup, Alt+Shift+F, or Context Menu"] --> GUARD{"state.running?"}
    GUARD -- "Yes" --> EXIT["Return null"]
    GUARD -- "No" --> LOAD["ensureData() & activeSite() check (linkedin, naukri, wellfound)"]

    LOAD --> SCAN["collectCandidates(): visible enabled input, textarea, select"]
    SCAN --> LOOP["For each candidate element"]

    LOOP --> MATCH["bestMatch(el): score >= 40 using negative regex, SITE_RULES aliases, autocomplete, name/id/aria/label/placeholder, type"]
    MATCH -- "No match" --> UNMATCH["Record in unmatched (up to 25)"]
    MATCH -- "Matched" --> FILLED_CHK{"Already filled and !overwriteFilled?"}
    FILLED_CHK -- "Yes" --> SKIP["Increment skippedFilled"]
    FILLED_CHK -- "No" --> VAL_CHK{"Value present in profile?"}
    VAL_CHK -- "Empty" --> MISS["Add to missingMap (missingProfile)"]
    VAL_CHK -- "Present" --> KIND{"Control type"}

    KIND -- "SELECT" --> F_SEL["fillSelect(): numeric span/closest match (days, years, money, dial) or text match"]
    KIND -- "role=combobox / listbox" --> F_CMB["tryCombobox(): type value, wait 240ms, click matching option"]
    KIND -- "INPUT / TEXTAREA" --> F_TXT["scaleMoney() (LPA to INR if needed) -> fillText() -> fillUnitSelect() (Day/Month/Year)"]

    F_SEL & F_CMB & F_TXT --> OK_CHK{"Filled?"}
    OK_CHK -- "Yes" --> REC_F["Push undoEntry, increment filled, highlight(el), add to filledReport"]

    REC_F --> RADIOS["collectRadioGroups() & site customRadioGroups() ([role='radio'])"]
    RADIOS --> R_FILL["bestGroupMatch / matchGroupHay -> fillRadioGroup / fillCustomRadioGroup"]

    R_FILL --> RES_CHK{"settings.attachResume !== false & resume.dataUrl exists?"}
    RES_CHK -- "No resume saved" --> MISS_RES["Add resume hint to missingMap"]
    RES_CHK -- "Yes" --> F_RES["findResumeInput() (excludes cover letter) -> attachResume() via DataTransfer"]

    F_RES --> LOG_CHK{"TOP frame & trackApplications !== false & any filled/attached?"}
    LOG_CHK -- "Yes" --> LOG_SAVE["recordApplicationLog(): extractJobMetadata() -> upsert applicationLog (dedup by normalizedUrl or 12h match)"]
    LOG_CHK -- "No" --> REPORT
    LOG_SAVE --> REPORT["Build state.lastReport & showToast() with Undo / Complete hints"]

    REPORT --> UNDO_ACT{"User clicks Undo?"}
    UNDO_ACT -- "Yes" --> UNDO_RUN["undoFill(): reverse undoEntries to restore inputs, selects, radios, files, and applicationLog"]
```

---

## 3. Cross-Component Messaging & Reactive Storage Sync

```mermaid
sequenceDiagram
    actor User
    participant Popup as "popup.js"
    participant Bg as "background.js"
    participant Content as "content.js"
    participant Store as "chrome.storage.local"
    participant Opts as "options.js"

    Note over Bg,Opts: Profile & Storage Synchronization
    User->>Opts: Edit profile / upload resume / save
    Opts->>Store: set(profile, settings, resume)
    Store-->>Bg: storage.onChanged (profile)
    Bg->>Bg: rebuildContextMenus() per field value
    Store-->>Content: storage.onChanged (profile, settings, resume)
    Content->>Content: updatePillVisibility()

    Note over User,Content: Popup Open & Autofill Flow
    User->>Popup: Open toolbar popup
    Popup->>Store: get(profile, settings, resume, applicationLog)
    Popup->>Content: sendMessage(GET_LAST_REPORT)
    Content-->>Popup: state.lastReport
    User->>Popup: Click "Fill this form"
    Popup->>Content: sendMessage(AUTOFILL)
    Content->>Store: get/set applicationLog
    Store-->>Opts: storage.onChanged (applicationLog)
    Content-->>Popup: {filled, scanned, resumeAttached, report}

    Note over User,Content: Single-Field Right-Click Fill
    User->>Bg: Context menu click (fill-flawlessly-field:<key>)
    Bg->>Store: get(profile) -> resolveFieldValue()
    Bg->>Content: sendMessage(FILL_FOCUSED, {fieldKey, value}, frameId)
    Content->>Content: fillFocusedField() on lastContextEl / activeElement

    Note over Popup,Opts: Missing-Field / Tracker Navigation
    User->>Popup: Click "Add ->" or "Log Tracker" (or toast "Complete")
    Popup->>Bg: sendMessage(OPEN_OPTIONS, {tab, focus})
    Bg->>Opts: Open or focus options.html?focus=...#tab
    Opts->>Opts: applyUrlTarget() -> switchTab() / focusFieldPath()
```
