/* DOM helpers, escaping, toast, modal and file download. */

/** Today's date as YYYY-MM-DD, used in exported file names. */
function dateStamp() {
  return new Date().toISOString().slice(0, 10);
}

/** Save text as a file through a temporary download link. */
function downloadFile(filename, text, type = 'application/json') {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type }));
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 500);
}

const $ = s => document.querySelector(s);

const $$ = s => Array.from(document.querySelectorAll(s));

function esc(s) {
  return String(s).replace(
    /[&<>"']/g,
    m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[m]
  );
}

function showToast(text) {
  const el = $('#toast');
  el.textContent = text;
  el.classList.add('show');
  clearTimeout(window.__toastTimer);
  window.__toastTimer = setTimeout(() => el.classList.remove('show'), 1800);
}

function showModal() {
  $('#modal').classList.add('show');
}

function closeModal() {
  $('#modal').classList.remove('show');
}

async function copyText(text) {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return;
    }
  } catch {}
  const ta = document.createElement('textarea');
  ta.value = text;
  document.body.appendChild(ta);
  ta.select();
  document.execCommand('copy');
  ta.remove();
}
