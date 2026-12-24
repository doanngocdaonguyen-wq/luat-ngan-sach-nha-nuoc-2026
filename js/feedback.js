// In-site feedback form. Posts to a Google Apps Script web app that appends a row to the owner's Google Sheet.
// See tools/feedback-apps-script.gs and README.md. Nothing is sent until FEEDBACK_ENDPOINT is set in app.js.
import { state, t, esc, toast, FEEDBACK_ENDPOINT } from './app.js';
import { getName } from './user.js';

const $ = (s, r = document) => r.querySelector(s);
let overlay = null;
function close() { if (overlay) { overlay.remove(); overlay = null; document.body.style.overflow = ''; } }

export function openFeedback() {
  if (overlay || !FEEDBACK_ENDPOINT) return;
  overlay = document.createElement('div');
  overlay.className = 'overlay welcome-overlay';
  overlay.innerHTML = `<div class="welcome feedback" role="dialog" aria-modal="true" aria-labelledby="fb-title">
    <h2 id="fb-title">${t('fb.title')}</h2>
    <p>${t('fb.lede')}</p>
    <form id="fb-form" class="fb-form">
      <label><span>${t('fb.type')}</span><select name="type"><option value="gopy">${t('fb.type.suggest')}</option><option value="loi">${t('fb.type.bug')}</option><option value="khieunai">${t('fb.type.complaint')}</option><option value="khac">${t('fb.type.other')}</option></select></label>
      <label><span>${t('fb.message')}</span><textarea name="message" rows="5" required maxlength="2000" placeholder="${esc(t('fb.message.ph'))}"></textarea></label>
      <label><span>${t('fb.email')}</span><input name="email" type="email" maxlength="120" placeholder="${esc(t('fb.email.ph'))}"></label>
      <div class="row welcome-actions"><button class="btn" type="submit">${t('fb.send')}</button><button class="btn ghost" type="button" data-act="cancel">${t('fb.cancel')}</button></div>
    </form>
    <p class="muted welcome-note">${t('fb.note')}</p>
  </div>`;
  document.body.appendChild(overlay); document.body.style.overflow = 'hidden';
  setTimeout(() => $('textarea', overlay)?.focus(), 30);
  overlay.addEventListener('click', (e) => { if (e.target === overlay || e.target.closest('[data-act="cancel"]')) close(); });
  $('#fb-form', overlay).addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = e.target; const btn = $('button[type="submit"]', f); btn.disabled = true; btn.textContent = t('fb.sending');
    const payload = {
      type: f.type.value, message: f.message.value.trim(), email: f.email.value.trim(),
      name: getName() || '', lang: state.lang, page: location.hash || '#/', ua: navigator.userAgent.slice(0, 120), when: new Date().toISOString(),
    };
    try {
      // text/plain avoids a CORS preflight; the Apps Script reads e.postData.contents. no-cors: the browser cannot read the reply, so a network error is the only failure we can see.
      await fetch(FEEDBACK_ENDPOINT, { method: 'POST', mode: 'no-cors', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(payload) });
      close(); toast(t('fb.sent'), 4000);
    } catch {
      btn.disabled = false; btn.textContent = t('fb.send'); toast(t('fb.failed'), 5000);
    }
  });
}
