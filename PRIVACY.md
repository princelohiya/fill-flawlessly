# Fill Flawlessly privacy statement

**Fill Flawlessly does not collect, transmit, sell or share any data.**

- Everything you enter (profile fields, resume file, settings) is stored only in your own
  browser, using `chrome.storage.local`. It never leaves your device.
- The extension makes no network requests. There is no analytics, no telemetry, no remote
  configuration, no account and no AI service.
- The autofill logic runs locally inside the page you are on. It reads the fields on the
  current page, writes your saved values into them, and attaches your saved resume to a
  resume/CV upload input. It does not read or store what you type anywhere else.
- No browsing history, keystrokes or page content is recorded.
- Removing the extension deletes its stored data with it. You can also clear it at any time
  from `chrome://extensions` → Fill Flawlessly → **Remove**, or by exporting a backup and deleting the
  profile.

## Permissions and why they are needed

| Permission | Reason |
| --- | --- |
| `storage` / `unlimitedStorage` | Save your profile, settings, resume and local application log locally. `unlimitedStorage` is only needed so a resume PDF larger than the default quota can be stored. |
| `contextMenus` | Adds the “Fill Flawlessly — Fill field” right-click menu on editable inputs so you can insert a single saved value into an unrecognized field. |
| `<all_urls>` (host access) | The floating “Fill form” button and keyboard shortcut must work on any job board or career page, which cannot be predicted in advance. Used only to read form fields and write your saved values into them. |
| `commands` (Alt+Shift+F) | Optional keyboard shortcut to trigger a fill. |
| `tabs` (implicit in `chrome.tabs` usage) | Send the fill request to the active tab and open this settings page. |

## Contact

Open an issue in the project repository where you obtained this extension.
