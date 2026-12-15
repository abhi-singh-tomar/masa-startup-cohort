# MASA Startup Cohort 1: application page

Context for Claude Code, handed over from a Claude chat on 15 Dec 2026. Setup steps are in README.md.
**This repo is public.** Never commit passwords, API keys, applicant data or internal notes.

## Working with the user
- Reply in simple Hinglish (Roman script). Keep it short and give exact clicks for manual steps.
- Never ask for passwords in chat. Git pushes use the GitHub CLI login (`abhi-singh-tomar`).

## What this is
Startups fill one application form. No build step: plain HTML, CSS and JS.
Page (Hostinger, planned `cohort.masaforum.com`) -> POST to a Google Apps Script web app -> one row per application in a Google Sheet, and one Drive folder per startup, named after the startup.
Payment is deliberately NOT on this page. The team contacts startups later and tracks it in the sheet's "Payment status" column.

| File | Role |
|---|---|
| `index.html`, `styles.css`, `app.js` | Page, form validation, draft saving, uploads |
| `nav.js` | Sticky top navbar, scroll progress bar, active section link, mobile menu |
| `config.js` | `endpoint` (Apps Script `/exec` URL) and deadlines |
| `apps-script/Code.gs` | Backend. Runs inside the Google Sheet. Editing it here does not change the live one |
| `.htaccess` | HTTPS redirect, and hides repo-only files from the website |

## Google side
- Account that owns everything: the one that owns the "Startup Cohort 1" Drive folder (the user knows which).
- Sheet "Cohort 1 Applications": https://docs.google.com/spreadsheets/d/1k_4Mgr3ojkepgy55MOCVRwc0naKkCijDHjlTn36I1BM/edit
- Documents folder "Startup Applications": https://drive.google.com/drive/folders/12JDRTML8Lk59knjGo3OPO7yhcKvgQeZt
- Both are private on purpose, because their parent folder is open to anyone with the link. Don't make them public.

## Status
- [x] Page and backend written. Tested only against a mock of Google's services, not the real ones
- [x] Code pushed to `main`
- [x] User pastes `Code.gs` into the sheet (Extensions > Apps Script), runs `setup`, deploys as Web app (Execute as: Me, Access: Anyone)
- [x] Put the `/exec` URL in `config.js`, commit, push (doGet answers ok)
- [ ] Paste the updated `Code.gs` (team emails now also go to connect@masaforum.com; founder email lists the helpline) and publish it as a New version
- [ ] Create the subdomain in Hostinger and connect this repo through hPanel > Git, with auto-deploy and SSL
- [ ] One real test application with a document. Check the row, the folder and both emails, then delete the test data
- [ ] Recommended: make the repo private (Hostinger then needs its SSH key added under the repo's Deploy keys)

The user wants the page live today.

## Dates on the page
Apply by 20 Dec 2026 to start in week 1 · interviews up to 21 Dec · week 1 sessions 22–24 Dec · final deadline 3 Jan 2027, 11:59 pm IST · week 4 review 12–14 Jan · Funding Day 6 Apr 2027.
To change a deadline, update all three: `config.js`, the text in `index.html` (and the "3 Jan" text in `app.js`), and `CLOSES_AT` in `Code.gs`.

## Look
Light theme only, matching msmedidi.masaforum.com: cream backgrounds, navy text and buttons, gold accents. Fonts: Fraunces (headings), Plus Jakarta Sans (text). Colours are CSS variables at the top of `styles.css`.

## Fees on the page
Section `#fees` in `index.html`: ₹35,000 + 18% GST per startup (up to 2 co-founders), in two instalments of ₹17,500 + GST (₹20,650 each, ₹41,300 total). Second instalment is due after the week 4 review and waived if not passed. 25% scholarship makes it ₹26,250 + GST. The page only informs: no payment is collected on it. If the fee changes, update every figure in that section.

## Easy to break
- `fetch` must keep `Content-Type: text/plain`. Apps Script doesn't answer CORS preflight requests.
- `submissionId` stops double submissions on retry, and links uploads to the right row. Keep it in the draft.
- The application is saved first and documents upload after it, one by one, so a failed upload never loses an application.
- File limits (10 MB each, 6 per startup, allowed types) are in both `app.js` and `Code.gs`. Change them together.
- The pitch deck is required, but only the page checks it (`required` on `#docDeck`). The backend saves the application before any upload, so it cannot.
- `cell_()` in `Code.gs` adds a leading `'` so form text can't become a formula. Keep it.
- The script finds columns by heading. Reordering is fine, renaming breaks it.
- After a `Code.gs` change: Deploy > Manage deployments > Edit > New version. "New deployment" changes the URL.
- Form fields, `FIELDS` in `Code.gs` and the sheet headings must match when you add a question.
