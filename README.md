# MASA Startup Cohort 1: application page

Founders apply on a static page. Each application becomes a row in a Google Sheet, and each startup's documents go into its own Drive folder, named after the startup. Payment is collected later, outside this page.

| File | What it is |
|---|---|
| `index.html`, `styles.css`, `app.js`, `nav.js` | The page |
| `config.js` | Deadlines and the Google Apps Script URL |
| `apps-script/Code.gs` | The backend. It runs inside the Google Sheet, not on Hostinger |
| `.htaccess` | HTTPS redirect, and keeps repo-only files off the site |

Planned address: `cohort.masaforum.com`

## Go live

1. **Connect the sheet.** Signed in as the Google account that owns the Drive folder, open the "Cohort 1 Applications" sheet, then Extensions > Apps Script. Replace everything in `Code.gs` with `apps-script/Code.gs`, save, choose `setup` and press Run. Approve the permissions.
2. **Deploy the backend.** Deploy > New deployment > Web app. Execute as: **Me**. Who has access: **Anyone**. Copy the URL ending in `/exec` into `endpoint` in `config.js`.
3. **Create the subdomain.** Hostinger hPanel > Websites > masaforum.com > Subdomains > `cohort`.
4. **Deploy the page.** hPanel > Advanced > Git: add this repository, branch `main`, into the subdomain's empty folder. Turn on auto-deployment with the webhook hPanel gives you. Check that SSL is active.
5. **Test it.** Submit one application with a document, check the row, the folder and both emails, then delete the test row and folder.

## Changing things

- **Deadlines:** `config.js`, the dates in `index.html`, and `CLOSES_AT` in `Code.gs`.
- **Backend changes:** paste the new `Code.gs`, then Deploy > Manage deployments > Edit > New version. A new deployment would change the URL.
- **Sheet columns:** reorder or add freely. Don't rename the existing headings.
