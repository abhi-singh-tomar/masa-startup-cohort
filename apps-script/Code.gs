/**
 * MASA Startup Cohort 1: receives applications from the web page.
 * - Adds one row per application to the "Applications" tab of this Google Sheet.
 * - Saves uploaded documents in Drive, in one folder per startup, named after the startup.
 * Lives inside the Google Sheet: Extensions > Apps Script. See README.md.
 */
const PARENT_FOLDER_ID = '12JDRTML8Lk59knjGo3OPO7yhcKvgQeZt'; // Drive: Startup Cohort 1 > Startup Applications
const SHEET_NAME = 'Applications';
const TEAM_EMAIL = 'rahul@masaforum.com'; // founders' replies go here
const NOTIFY_EMAILS = ['rahul@masaforum.com', 'connect@masaforum.com']; // told about every new application
const CLOSES_AT = '2027-01-04T01:00:00+05:30'; // final deadline plus one hour for forms already open
const MAX_FILE_BYTES = 10 * 1024 * 1024;
const MAX_FILES = 6;
const MAX_PER_HOUR = 200;

const MIME = {
  pdf: 'application/pdf', jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png',
  doc: 'application/msword', docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  ppt: 'application/vnd.ms-powerpoint', pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  xls: 'application/vnd.ms-excel', xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
};

// Form field -> column heading. The team can reorder columns, but must not rename these.
const FIELDS = [
  ['startup', 'Startup'], ['oneliner', 'One line'], ['track', 'Likely track'], ['mainName', 'Main contact'], ['mainPhone', 'WhatsApp'], ['mainEmail', 'Email'],
  ['city', 'City'], ['sector', 'Sector'], ['stage', 'Stage'], ['revenue', 'Revenue (12 months)'], ['users', 'Users / customers'], ['growth', 'Growth (3 months)'],
  ['video', 'Founder video'], ['website', 'Website'], ['demo', 'Demo'], ['foundersText', 'All founders'], ['making', 'What they are making'],
  ['builder', 'Who builds the product'], ['known', 'How founders know each other'], ['attendee', 'Attending founder'], ['howlong', 'Time worked on it'],
  ['programs', 'Other programs'], ['whyidea', 'Why this idea'], ['competitors', 'Competitors and insight'], ['money', 'How they make money'],
  ['entity', 'Legal entity'], ['dpiit', 'DPIIT'], ['cap', 'Ownership'], ['raised', 'Raised so far'], ['raising', 'Raising now'],
  ['whyjoin', 'Why Cohort 1 / week 16 goal'], ['masa', 'MASA link'], ['masaDetail', 'MASA detail'], ['heard', 'Heard via'],
  ['attend', 'Can attend'], ['scholarship', 'Scholarship requested'], ['scholarNote', 'Scholarship note'], ['consent', 'Consent']
];
const REQUIRED = ['startup', 'oneliner', 'making', 'video', 'city', 'sector', 'stage', 'revenue', 'users', 'consent'];
const TEAM_COLUMNS = ['Review status', 'Score', 'Interview date', 'Decision', 'Payment status', 'Team notes'];
const HEADERS = ['Application no.', 'Submitted at'].concat(
  FIELDS.slice(0, 6).map(f => f[1]), ['Documents folder', 'Documents'], TEAM_COLUMNS, FIELDS.slice(6).map(f => f[1]), ['Submission ID']);

/** Run once from the editor: sets up the sheet and asks for the permissions the script needs. */
function setup() {
  const sheet = getSheet_();
  DriveApp.getFolderById(PARENT_FOLDER_ID).getName();
  MailApp.getRemainingDailyQuota();
  Logger.log('Ready. Applications go to: ' + sheet.getParent().getUrl());
}

function doGet() {
  return json_({ ok: true, service: 'MASA Startup Cohort 1 applications' });
}

function doPost(e) {
  try {
    const body = JSON.parse(e.postData.contents);
    if (!/^[0-9a-f]{32}$/.test(body.submissionId || '')) throw userError_('This form is out of date. Refresh the page and try again.');
    if (body.action === 'submit') return json_(submit_(body));
    if (body.action === 'upload') return json_(upload_(body));
    throw userError_('Unknown request.');
  } catch (err) {
    console.error(err && err.stack || err);
    return json_({ ok: false, error: err && err.forUser ? err.message : 'Something went wrong while saving. Please try again in a minute.' });
  }
}

function submit_(body) {
  if (body.website2) return { ok: true, applicationId: 'C1-000' }; // filled only by bots
  const app = body.application || {};
  const founders = (Array.isArray(app.founders) ? app.founders : []).slice(0, 5);
  const main = founders[0] || {};
  const missing = REQUIRED.filter(k => !String(app[k] || '').trim());
  if (missing.length || !main.name || !main.phone || !/^\S+@\S+\.\S+$/.test(main.email || '')) {
    throw userError_('Some required answers are missing. Please check the form and submit again.');
  }

  const values = Object.assign({}, app, {
    track: trackFor_(app.revenue), mainName: main.name, mainPhone: main.phone, mainEmail: main.email,
    foundersText: founders.map((f, i) => (i + 1) + '. ' + [f.name, f.role, f.email, f.phone, f.linkedin, 'Full-time: ' + f.fulltime].filter(Boolean).join(', ')
      + '\n   Most impressive: ' + (f.impressive || '')).join('\n')
  });

  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  let applicationId;
  try {
    const sheet = getSheet_();
    const existing = findRow_(sheet, body.submissionId);
    if (existing) return { ok: true, applicationId: existing.get('Application no.') }; // the same form sent twice
    if (Date.now() > Date.parse(CLOSES_AT)) throw userError_('Applications for Cohort 1 are closed.');
    checkRate_();

    const props = PropertiesService.getScriptProperties();
    const n = Number(props.getProperty('LAST_NUMBER') || 0) + 1;
    props.setProperty('LAST_NUMBER', String(n));
    applicationId = 'C1-' + String(n).padStart(3, '0');

    const record = { 'Application no.': applicationId, 'Submitted at': Utilities.formatDate(new Date(), 'Asia/Kolkata', 'yyyy-MM-dd HH:mm'), 'Review status': 'New', 'Payment status': 'Not requested', 'Submission ID': body.submissionId };
    FIELDS.forEach(f => { record[f[1]] = values[f[0]]; });
    const headers = headers_(sheet);
    sheet.appendRow(headers.map(h => cell_(record[h])));
    SpreadsheetApp.flush();
  } finally {
    lock.releaseLock();
  }

  // The row is saved, so an email problem must not show the founder an error.
  try { sendEmails_(applicationId, values); } catch (err) { console.error('Email failed for ' + applicationId + ': ' + err); }
  return { ok: true, applicationId: applicationId };
}

function upload_(body) {
  const ext = String(body.fileName || '').split('.').pop().toLowerCase();
  if (!MIME[ext]) throw userError_('This file type is not supported.');
  const data = String(body.data || '');
  if (!data) throw userError_('The file is empty.');
  if (data.length > Math.ceil(MAX_FILE_BYTES / 3) * 4) throw userError_('The file is larger than 10 MB.');
  if (!/^[0-9a-f]{32}$/.test(body.fileKey || '')) throw userError_('This form is out of date. Refresh the page and try again.');
  const bytes = Utilities.base64Decode(data);
  const name = clean_(body.docType || 'Document') + ' - ' + clean_(body.fileName);

  const lock = LockService.getScriptLock();
  lock.waitLock(60000);
  try {
    const sheet = getSheet_();
    const row = findRow_(sheet, body.submissionId);
    if (!row) throw userError_('We could not find your application. Please submit it first.');
    const cache = CacheService.getScriptCache();
    if (cache.get(body.fileKey)) return { ok: true }; // the same file sent twice
    const list = String(row.get('Documents') || '').split('\n').filter(Boolean);
    if (list.length >= MAX_FILES) throw userError_('You can upload up to ' + MAX_FILES + ' documents.');

    const folder = startupFolder_(row);
    folder.createFile(Utilities.newBlob(bytes, MIME[ext], name));
    row.set('Documents folder', folder.getUrl());
    row.set('Documents', list.concat(name).join('\n'));
    cache.put(body.fileKey, '1', 21600);
    return { ok: true };
  } finally {
    lock.releaseLock();
  }
}

/** The startup's own folder. If another startup already uses the name, the application number is added. */
function startupFolder_(row) {
  const url = String(row.get('Documents folder') || '');
  const match = url.match(/folders\/([\w-]+)/) || url.match(/[?&]id=([\w-]+)/);
  if (match) return DriveApp.getFolderById(match[1]);
  const parent = DriveApp.getFolderById(PARENT_FOLDER_ID);
  let name = clean_(row.get('Startup'));
  if (parent.getFoldersByName(name).hasNext()) name += ' (' + row.get('Application no.') + ')';
  return parent.createFolder(name);
}

function sendEmails_(id, v) {
  const sheetUrl = SpreadsheetApp.getActiveSpreadsheet().getUrl();
  MailApp.sendEmail({
    to: NOTIFY_EMAILS.join(','), replyTo: v.mainEmail, name: 'MASA Startup Cohort 1',
    subject: oneLine_('New application ' + id + ': ' + v.startup),
    body: [v.startup + ' (' + v.oneliner + ')', v.track, '', 'Contact: ' + v.mainName + ', ' + v.mainPhone + ', ' + v.mainEmail, 'City: ' + v.city, 'Sector: ' + v.sector,
      'Revenue: ' + v.revenue, 'Founder video: ' + v.video, '', 'Full application: ' + sheetUrl].join('\n')
  });
  // Fixed wording only: this goes to an address typed into a public form.
  MailApp.sendEmail({
    to: v.mainEmail, replyTo: TEAM_EMAIL, name: 'MASA Forum',
    subject: 'We have received your Cohort 1 application (' + id + ')',
    body: ['Hello,', '', 'Thank you for applying to MMPL × MASA Startup Cohort 1. Your application number is ' + id + '.', '',
      'We review applications within 48 hours. If we would like to meet you, we will email you a slot for a 10-minute video interview.', '',
      'Questions? Reply to this email, write to connect@masaforum.com, or call our helpline on +91 96914 15416.', '', 'Rahul Aulak', 'Program Lead, MMPL | MASA Forum'].join('\n')
  });
}

// ---------- Helpers ----------
function getSheet_() {
  const book = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = book.getSheetByName(SHEET_NAME);
  if (!sheet) sheet = book.insertSheet(SHEET_NAME, 0);
  if (sheet.getLastRow() === 0) {
    sheet.getRange(1, 1, 1, HEADERS.length).setValues([HEADERS]).setFontWeight('bold').setBackground('#0f2350').setFontColor('#ffffff');
    sheet.setFrozenRows(1);
    sheet.setFrozenColumns(3);
  }
  return sheet;
}
function headers_(sheet) {
  const headers = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0].map(String);
  const lost = HEADERS.filter(h => TEAM_COLUMNS.indexOf(h) < 0 && headers.indexOf(h) < 0);
  if (lost.length) throw new Error('Columns missing or renamed in the sheet: ' + lost.join(', '));
  return headers;
}
function findRow_(sheet, submissionId) {
  const headers = headers_(sheet), last = sheet.getLastRow();
  if (last < 2) return null;
  const ids = sheet.getRange(2, headers.indexOf('Submission ID') + 1, last - 1, 1).getValues();
  const i = ids.findIndex(r => r[0] === submissionId);
  if (i < 0) return null;
  const at = h => sheet.getRange(i + 2, headers.indexOf(h) + 1);
  return { get: h => at(h).getValue(), set: (h, v) => at(h).setValue(cell_(v)) };
}
/** The leading ' tells Sheets to keep text as text: no formulas from a public form, and phone numbers keep their + and zeros. */
function cell_(v) {
  const s = v === undefined || v === null ? '' : String(v).slice(0, 10000);
  return s ? "'" + s : '';
}
function clean_(s) {
  return String(s || '').replace(/[\\/:*?"<>|\x00-\x1f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 120) || 'Untitled';
}
function oneLine_(s) { return String(s).replace(/\s+/g, ' ').slice(0, 200); }
function trackFor_(r) {
  if (r === 'Pre-revenue' || r === 'Under ₹5 lakh') return 'Track A · Validate';
  return r === '₹5 lakh – ₹1 crore' ? 'Track B · Early Traction' : 'Track C · Growth';
}
function checkRate_() {
  const cache = CacheService.getScriptCache(), key = 'n' + Math.floor(Date.now() / 3600000);
  const n = Number(cache.get(key) || 0);
  if (n >= MAX_PER_HOUR) throw userError_('We are receiving too many applications right now. Please try again in an hour.');
  cache.put(key, String(n + 1), 3600);
}
function userError_(message) { const e = new Error(message); e.forUser = true; return e; }
function json_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
