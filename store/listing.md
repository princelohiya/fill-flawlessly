# Chrome Web Store submission copy

## Name

Fill Flawlessly — Job Application Autofill

## Short description (132 char max)

One-click autofill for job applications: contact details, links, notice period, CTC, experience dropdowns and resume attach.

## Category

Productivity → Tools

## Detailed description

Stop retyping the same details into every job application.

Fill Flawlessly saves your profile once and fills job application forms from it — LinkedIn Easy Apply,
Naukri, Wellfound, Instahyre, Google Forms, Typeform and company career pages.

**What it fills**
- Basics: first/last name, email, phone, country code, date of birth, gender
- Location: address, city, state, PIN/postal code, country, nationality
- Links: LinkedIn, GitHub, portfolio, X/Twitter
- Work answers: current company and title, total and relevant experience, current and expected
  CTC, notice period, available-from date, willingness to relocate, work authorisation
- Education: degree, college, graduation year, CGPA/percentage
- Skills and a short professional summary

**Smart dropdowns**
Notice period, experience and salary dropdowns are matched by value, not by position: 30 days
finds “1 month” or “30 days”, 4 years of experience finds “3-5 years”, and CTC in lakhs is scaled
to rupees when a form asks for annual salary.

**Resume attach**
Your saved PDF is attached automatically to the resume/CV upload — never to a cover letter or
photo field.

**Built for real forms**
Text inputs, native selects, custom searchable dropdowns and yes/no radio buttons are all
supported, including React-style inputs that ignore plain value assignment.

**Undo and safety**
A toast lets you undo an entire fill in one click. Fields you have already typed into are skipped
unless you turn on overwriting.

**Local and private**
Everything stays in your browser. No account, no analytics, no network requests, no data
collection of any kind. Export a JSON backup to move your profile to another computer.

## Permission justifications

- `storage`, `unlimitedStorage`: store the profile, settings and resume PDF locally in the browser.
- Host permission for all sites: the fill button must work on any job site or career page; the
  script only reads form fields and writes the saved profile values into them.
- `commands`: registers the optional Alt+Shift+F shortcut.

## Data use disclosures

- Collects no user data.
- Does not sell or transfer data to third parties.
- Does not use or transfer data for purposes unrelated to the single purpose of autofilling
  job application forms.
- Does not determine creditworthiness or for lending purposes.

## Assets

- Icon: `icons/icon128.png` (also 16/32/48).
- Screenshots to capture before publishing (1280×800 or 640×400):
  1. The profile settings page with fields filled in.
  2. A job application form with the “Fill form” button visible.
  3. The toast after filling, showing “N fields filled • resume attached” with Undo.

## Notes for the reviewer

The extension performs no network I/O. Test profile data can be entered on the options page
(opened automatically on install), after which any application form can be filled with the
floating button, the toolbar popup, or Alt+Shift+F.
