(() => {
  const CONFIG = window.COHORT_CONFIG;
  const $ = id => document.getElementById(id);
  const form = $('app'), box = $('founders'), DRAFT_KEY = 'masa-cohort1-draft';
  const MAX_BYTES = 10 * 1024 * 1024;
  const FILE_TYPES = ['pdf', 'doc', 'docx', 'ppt', 'pptx', 'xls', 'xlsx', 'jpg', 'jpeg', 'png'];
  const fileInputs = [...form.querySelectorAll('input[data-doc]')];
  fileInputs.forEach(i => { i.accept = FILE_TYPES.map(t => '.' + t).join(','); });

  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const newId = () => [...crypto.getRandomValues(new Uint8Array(16))].map(b => b.toString(16).padStart(2, '0')).join('');

  // Kept with the draft, so a retry after a lost connection never creates a second application.
  let submissionId = newId();
  let founders = [{}];

  // ---------- Dates ----------
  const now = Date.now();
  if (now > Date.parse(CONFIG.finalDeadline)) {
    $('apply').hidden = true;
    $('closed').hidden = false;
    $('deadlineChip').textContent = 'Applications closed';
    document.querySelectorAll('.hero .btn, .nav-cta').forEach(b => { b.hidden = true; });
  } else if (now > Date.parse(CONFIG.week1Deadline)) {
    $('deadlineChip').textContent = 'Final deadline: Sun 3 Jan';
  }

  // ---------- Founders ----------
  function founderHTML(f, i) {
    const main = i === 0;
    return `<div class="founder"><h3>Founder ${i + 1}${main ? ' (main contact)' : ''}${main ? '' : `<button type="button" class="rm" data-rm="${i}">Remove</button>`}</h3>
<div class="row2"><div class="f"><label for="fn${i}">Full name <span class="req">*</span></label><input id="fn${i}" data-k="name" type="text" autocomplete="${main ? 'name' : 'off'}" required value="${esc(f.name)}"><p class="err">Please enter a name.</p></div>
<div class="f"><label for="fr${i}">Role <span class="req">*</span></label><input id="fr${i}" data-k="role" type="text" required placeholder="e.g. CEO, product" value="${esc(f.role)}"><p class="err">Please enter a role.</p></div></div>
<div class="row2"><div class="f"><label for="fe${i}">Email <span class="req">*</span></label><input id="fe${i}" data-k="email" type="email" autocomplete="${main ? 'email' : 'off'}" required value="${esc(f.email)}"><p class="err">Please enter a valid email.</p></div>
<div class="f"><label for="fp${i}">WhatsApp number${main ? ' <span class="req">*</span>' : ''}</label><input id="fp${i}" data-k="phone" type="tel" autocomplete="${main ? 'tel' : 'off'}"${main ? ' required' : ''} placeholder="e.g. 98765 43210" value="${esc(f.phone)}"><p class="err">Please enter a 10-digit mobile number, or include the country code.</p></div></div>
<div class="row2"><div class="f"><label for="fl${i}">LinkedIn <span class="req">*</span></label><input id="fl${i}" data-k="linkedin" type="url" required placeholder="linkedin.com/in/…" value="${esc(f.linkedin)}"><p class="err">Please add a LinkedIn link.</p></div>
<div class="f"><label for="ft${i}">Full-time on the startup? <span class="req">*</span></label><select id="ft${i}" data-k="fulltime" required><option value="">Choose</option>${['Yes', 'No, part-time'].map(o => `<option${f.fulltime === o ? ' selected' : ''}>${o}</option>`).join('')}</select><p class="err">Please choose one.</p></div></div>
<div class="f"><label for="fi${i}">The most impressive thing this founder has built or achieved <span class="req">*</span><span class="hint">Outside this startup counts too</span></label><textarea id="fi${i}" data-k="impressive" required style="min-height:80px">${esc(f.impressive)}</textarea><p class="err">Please fill this in.</p></div></div>`;
  }
  function renderFounders() {
    box.innerHTML = founders.map(founderHTML).join('');
    $('addFounder').hidden = founders.length >= 5;
  }
  function readFounders() {
    founders = [...box.querySelectorAll('.founder')].map(el =>
      Object.fromEntries([...el.querySelectorAll('[data-k]')].map(x => [x.dataset.k, x.value.trim()])));
  }

  // ---------- Tracks ----------
  const trackFor = r => !r ? '' : (r === 'Pre-revenue' || r === 'Under ₹5 lakh') ? 'Track A · Validate'
    : r === '₹5 lakh – ₹1 crore' ? 'Track B · Early Traction' : 'Track C · Growth';
  const trackDay = { A: 'Tuesdays', B: 'Wednesdays', C: 'Thursdays' };
  function showTrack() {
    const t = trackFor(form.querySelector('input[name=revenue]:checked')?.value);
    $('trackOut').hidden = !t;
    if (t) $('trackOut').textContent = `Likely placement: ${t} (${trackDay[t[6]]}, 7–9 pm IST). We confirm this at your interview.`;
  }

  // ---------- Draft ----------
  function collect() {
    readFounders();
    const d = { founders };
    for (const el of form.elements) {
      if (!el.name) continue;
      if (el.type === 'radio') { if (el.checked) d[el.name] = el.value; }
      else if (el.type === 'checkbox') d[el.name] = el.checked ? 'Yes' : '';
      else d[el.name] = el.value.trim();
    }
    return d;
  }
  function restore(d) {
    if (/^[0-9a-f]{32}$/.test(d.submissionId)) submissionId = d.submissionId;
    if (Array.isArray(d.founders) && d.founders.length) founders = d.founders.slice(0, 5);
    for (const el of form.elements) {
      if (!el.name || !(el.name in d)) continue;
      if (el.type === 'radio') el.checked = d[el.name] === el.value;
      else if (el.type === 'checkbox') el.checked = d[el.name] === 'Yes';
      else el.value = d[el.name];
    }
  }
  try { const s = localStorage.getItem(DRAFT_KEY); if (s) restore(JSON.parse(s)); } catch (e) { /* no saved draft */ }

  let timer;
  const save = () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      try {
        localStorage.setItem(DRAFT_KEY, JSON.stringify({ ...collect(), submissionId }));
        $('saved').textContent = 'Draft saved in this browser';
      } catch (e) { /* storage is blocked; the form still works */ }
    }, 400);
  };

  const scholar = $('scholarship'), one = $('oneliner');
  const syncScholar = () => { $('scholarNote').hidden = !scholar.checked; };
  const counter = () => { document.querySelector('[data-for=oneliner]').textContent = one.value.length + ' / 50'; };
  renderFounders(); showTrack(); syncScholar(); counter();

  form.addEventListener('input', e => {
    if (e.target.name === 'revenue') showTrack();
    if (e.target === scholar) syncScholar();
    if (e.target === one) counter();
    e.target.closest('.f')?.classList.remove('invalid');
    if (e.target.type !== 'file') save();
  });
  // Founders often paste links without https://, so add it for them.
  form.addEventListener('focusout', e => {
    const el = e.target;
    if (el.type === 'url' && el.value.trim() && !/^[a-z]+:\/\//i.test(el.value.trim())) { el.value = 'https://' + el.value.trim(); save(); }
  });
  $('addFounder').addEventListener('click', () => {
    readFounders(); founders.push({}); renderFounders(); save();
    box.lastElementChild.querySelector('input').focus();
  });
  box.addEventListener('click', e => {
    const b = e.target.closest('[data-rm]');
    if (!b) return;
    readFounders(); founders.splice(Number(b.dataset.rm), 1); renderFounders(); save();
  });

  // ---------- Validation ----------
  const validPhone = v => { const d = v.replace(/\D/g, ''); return /^[\d\s()+-]+$/.test(v) && (v.startsWith('+') ? d.length >= 8 && d.length <= 15 : /^(0|91)?[6-9]\d{9}$/.test(d)); };
  function checkFiles(input) {
    const files = [...input.files], max = Number(input.dataset.max || 1);
    if (files.length > max) return `Please choose up to ${max} files.`;
    for (const f of files) {
      if (!FILE_TYPES.includes(f.name.split('.').pop().toLowerCase())) return `"${f.name}" is not a supported type. Use PDF, Word, PowerPoint, Excel, JPG or PNG.`;
      if (f.size > MAX_BYTES) return `"${f.name}" is larger than 10 MB. Please choose a smaller file.`;
      if (!f.size) return `"${f.name}" is empty. Please choose it again.`;
    }
    return '';
  }
  function validate(d) {
    let first = null;
    const bad = f => { f.classList.add('invalid'); first = first || f; };
    form.querySelectorAll('.invalid').forEach(f => f.classList.remove('invalid'));
    for (const el of form.querySelectorAll('input,select,textarea')) {
      if (['radio', 'checkbox'].includes(el.type) || el.id === 'companyFax') continue;
      const f = el.closest('.f');
      if (el.type === 'file') {
        const msg = el.required && !el.files.length ? 'Please upload your pitch deck.' : checkFiles(el);
        if (msg) { f.querySelector('.err').textContent = msg; bad(f); }
        continue;
      }
      const v = el.value.trim();
      let ok = v !== '' || !el.required;
      if (v && el.type === 'email') ok = /^\S+@\S+\.\S+$/.test(v);
      if (v && el.type === 'url' && el.required) ok = /^https?:\/\/\S+\.\S+$/.test(v);
      if (v && el.type === 'tel') ok = validPhone(v);
      if (!ok) bad(f);
    }
    if (!d.revenue) bad(form.querySelector('[data-group=revenue]'));
    if (d.attend !== 'Yes') bad(form.querySelector('[data-group=attend]'));
    if (d.consent !== 'Yes') bad(form.querySelector('[data-group=consent]'));
    if (first) {
      // Take the error that is highest on the page, not the first one checked.
      first = form.querySelector('.f.invalid');
      first.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth', block: 'center' });
      first.querySelector('input,select,textarea')?.focus({ preventScroll: true });
    }
    return !first;
  }

  // ---------- Sending ----------
  async function call(payload) {
    if (!CONFIG.endpoint) throw new Error('The form is not connected yet.');
    const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 120000);
    try {
      // text/plain avoids a CORS preflight, which Apps Script does not answer.
      const res = await fetch(CONFIG.endpoint, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(payload), signal: ctl.signal });
      const out = await res.json();
      if (!out.ok) { const e = new Error(out.error || 'The application could not be saved.'); e.fromServer = true; throw e; }
      return out;
    } finally { clearTimeout(t); }
  }
  const toBase64 = file => new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result.split(',')[1]);
    r.onerror = () => reject(r.error);
    r.readAsDataURL(file);
  });

  let queue = [];
  async function uploadQueue() {
    const total = queue.length, failed = [];
    $('uploadBox').hidden = false; $('retryBtn').hidden = true; $('uploadList').innerHTML = '';
    for (let i = 0; i < total; i++) {
      const item = queue[i];
      $('uploadMsg').textContent = `Uploading document ${i + 1} of ${total}. Please keep this page open.`;
      const li = document.createElement('li');
      li.textContent = `${item.file.name}: uploading`;
      $('uploadList').append(li);
      try {
        await call({ action: 'upload', submissionId, fileKey: item.key, docType: item.docType, fileName: item.file.name, data: await toBase64(item.file) });
        li.textContent = `${item.file.name}: uploaded`;
      } catch (e) {
        failed.push(item);
        li.textContent = `${item.file.name}: not uploaded. ${e.fromServer ? e.message : 'Check your connection.'}`;
      }
    }
    queue = failed;
    $('retryBtn').hidden = !failed.length;
    $('uploadMsg').textContent = failed.length
      ? `Your application is saved, but ${failed.length} of ${total} documents did not upload.`
      : total === 1 ? 'Your document is uploaded.' : `All ${total} documents are uploaded.`;
  }
  $('retryBtn').addEventListener('click', uploadQueue);
  window.addEventListener('beforeunload', e => { if (queue.length) e.preventDefault(); });

  let last = null;
  form.addEventListener('submit', async e => {
    e.preventDefault();
    const d = collect();
    if (!validate(d)) return;
    const btn = form.querySelector('button[type=submit]');
    last = d;
    btn.disabled = true; btn.textContent = 'Submitting…'; $('formError').hidden = true;
    try {
      const out = await call({ action: 'submit', submissionId, website2: $('companyFax').value, application: d });
      queue = fileInputs.flatMap(i => [...i.files].map(file => ({ file, docType: i.dataset.doc, key: newId() })));
      clearTimeout(timer);
      try { localStorage.removeItem(DRAFT_KEY); } catch (err) { /* nothing to clear */ }
      $('doneMsg').textContent = `Thanks, ${d.founders[0].name}. We've received the application for ${d.startup}.`;
      $('doneId').textContent = out.applicationId;
      $('apply').hidden = true; $('done').hidden = false;
      $('done').scrollIntoView(); $('done').focus({ preventScroll: true });
      if (queue.length) await uploadQueue();
    } catch (err) {
      $('formErrorMsg').textContent = err.fromServer ? err.message : "Your application wasn't submitted. Check your internet connection and press Submit application again.";
      $('formError').hidden = false;
    } finally { btn.disabled = false; btn.textContent = 'Submit application'; }
  });

  const labelFor = k => (form.querySelector(`[name="${k}"]`)?.closest('.f')?.querySelector('label,.lab')?.firstChild?.textContent || k).trim();
  $('copyBtn').addEventListener('click', async e => {
    const { founders: fs, ...rest } = last;
    const text = 'MMPL × MASA Startup Cohort 1 application\n\n' + fs.map((f, i) => `Founder ${i + 1}: ${Object.values(f).filter(Boolean).join(', ')}`).join('\n') + '\n\n'
      + Object.entries(rest).filter(([, v]) => v).map(([k, v]) => `${labelFor(k)}: ${v}`).join('\n');
    try { await navigator.clipboard.writeText(text); e.target.textContent = 'copied, now paste it in an email'; }
    catch (err) { e.target.textContent = 'copying is blocked in this browser'; }
  });
})();
