/* Change audit log. */

const AUDIT_KEY = 'shortDramaAuditLog_v266';

function auditRead() {
  try {
    return JSON.parse(localStorage.getItem(AUDIT_KEY) || '[]');
  } catch (e) {
    return [];
  }
}

function auditWrite(rows) {
  localStorage.setItem(AUDIT_KEY, JSON.stringify((rows || []).slice(0, 3000)));
}

function logAudit(action, target, detail, type = '系統') {
  const rows = auditRead();
  rows.unshift({
    id: 'log_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7),
    time: new Date().toISOString(),
    type,
    action,
    target: target || '—',
    detail: detail || '—'
  });
  auditWrite(rows);
}

function auditText(v) {
  if (Array.isArray(v)) return v.join('、');
  if (v && typeof v === 'object') return JSON.stringify(v);
  return String(v ?? '—');
}

function auditDiff(before, after) {
  const ignore = new Set(['updated_at', 'created_at', 'relationMeta']);
  const keys = new Set([...Object.keys(before || {}), ...Object.keys(after || {})]);
  const parts = [];
  keys.forEach(k => {
    if (ignore.has(k)) return;
    const a = auditText(before?.[k]),
      b = auditText(after?.[k]);
    if (a !== b) parts.push(`${k}：${a} → ${b}`);
  });
  return parts.slice(0, 12).join('；') || '資料已更新';
}

let prevWorks = null,
  prevActors = null;

function auditCapture() {
  try {
    prevWorks = JSON.parse(JSON.stringify(historyData || []));
  } catch (e) {
    prevWorks = [];
  }
  try {
    prevActors = JSON.parse(JSON.stringify(actors || []));
  } catch (e) {
    prevActors = [];
  }
}

function auditObserve() {
  let ws = [],
    as = [];
  try {
    ws = JSON.parse(JSON.stringify(historyData || []));
  } catch (e) {
    ws = [];
  }
  try {
    as = JSON.parse(JSON.stringify(actors || []));
  } catch (e) {
    as = [];
  }
  if (prevWorks) {
    const old = new Map(prevWorks.map(x => [x.id, x])),
      now = new Map(ws.map(x => [x.id, x]));
    ws.forEach(x => {
      if (!old.has(x.id)) logAudit('新增作品', x.title || x.name, '建立作品資料', '作品');
      else {
        const d = auditDiff(old.get(x.id), x);
        if (d !== '資料已更新') logAudit('修改作品', x.title || x.name, d, '作品');
      }
    });
    prevWorks.forEach(x => {
      if (!now.has(x.id)) logAudit('刪除作品', x.title || x.name, '作品已刪除', '作品');
    });
  }
  if (prevActors) {
    const old = new Map(prevActors.map(x => [x.id || x.name, x])),
      now = new Map(as.map(x => [x.id || x.name, x]));
    as.forEach(x => {
      const id = x.id || x.name;
      if (!old.has(id)) logAudit('新增演員', x.name, `性別：${x.gender || '未分類'}`, '演員');
      else {
        const d = auditDiff(old.get(id), x);
        if (d !== '資料已更新') logAudit('修改演員', x.name, d, '演員');
      }
    });
    prevActors.forEach(x => {
      if (!now.has(x.id || x.name)) logAudit('刪除演員', x.name, '演員資料已刪除', '演員');
    });
  }
  auditCapture();
}

let auditPage = 1;

const AUDIT_PAGE_SIZE = 50;

function renderAudit() {
  switchPage('audit');
}

function renderAuditRows() {
  const host = document.getElementById('auditRows');
  if (!host) return;
  const q = (document.getElementById('auditSearch')?.value || '').toLowerCase(),
    typ = document.getElementById('auditType')?.value || '';
  const all = auditRead(),
    rows = all.filter(r => (!typ || r.type === typ) && (!q || JSON.stringify(r).toLowerCase().includes(q)));
  $('#auditTotal').textContent = all.length;
  $('#auditWorks').textContent = all.filter(r => r.type === '作品').length;
  $('#auditActors').textContent = all.filter(r => r.type === '演員').length;
  $('#auditRelations').textContent = all.filter(r => r.type === '關聯' || r.type === 'WRE').length;
  const pages = Math.max(1, Math.ceil(rows.length / AUDIT_PAGE_SIZE));
  auditPage = Math.min(auditPage, pages);
  const start = (auditPage - 1) * AUDIT_PAGE_SIZE,
    shown = rows.slice(start, start + AUDIT_PAGE_SIZE);
  host.innerHTML = shown.length
    ? `<div class="audit-wrap"><table class="audit-table"><thead><tr><th>時間</th><th>類型</th><th>動作</th><th>對象</th><th>變更內容</th></tr></thead><tbody>${shown.map(r => `<tr><td>${new Date(r.time).toLocaleString()}</td><td>${esc(r.type)}</td><td>${esc(r.action)}</td><td>${esc(r.target)}</td><td>${esc(r.detail)}</td></tr>`).join('')}</tbody></table></div>`
    : '<div class="meta" style="padding:28px;text-align:center;border:1px dashed var(--line);border-radius:14px">尚無符合條件的異動紀錄</div>';
  const pager = $('#auditPager');
  if (pager) {
    pager.innerHTML = `<span class="meta">顯示 ${rows.length ? start + 1 : 0}–${Math.min(start + AUDIT_PAGE_SIZE, rows.length)}／${rows.length} 筆</span><div class="toolbar"><button id="auditPrev" class="ghost" type="button"${auditPage <= 1 ? ' disabled' : ''}>← 上一頁</button><b>第 ${auditPage}／${pages} 頁</b><button id="auditNext" class="ghost" type="button"${auditPage >= pages ? ' disabled' : ''}>下一頁 →</button></div>`;
    $('#auditPrev').onclick = () => {
      auditPage--;
      renderAuditRows();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    };
    $('#auditNext').onclick = () => {
      auditPage++;
      renderAuditRows();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    };
  }
}

function clearAudit() {
  if (!confirm('確定清除本應用的所有異動紀錄？\n\n作品資料與演員資料不會被刪除。')) return;
  localStorage.removeItem(AUDIT_KEY);
  renderAuditRows();
  renderSystemPage();
  showToast('異動紀錄已清除');
}

/** Document-level listeners for the audit log page, plus periodic change capture. */
function bindAuditListeners() {
  document.addEventListener('click', e => {
    const t = e.target?.closest?.('button,a');
    if (!t) return;
    const tx = (t.textContent || '').trim();
    if (tx.includes('異動紀錄') && !tx.includes('清除') && t.id !== 'auditNavBtn') {
      e.preventDefault();
      renderAudit();
    }
    if (tx.includes('清除異動紀錄')) {
      e.preventDefault();
      clearAudit();
    }
  });
  document.addEventListener('input', e => {
    if (e.target?.id === 'auditSearch') {
      auditPage = 1;
      renderAuditRows();
    }
  });
  document.addEventListener('change', e => {
    if (e.target?.id === 'auditType') {
      auditPage = 1;
      renderAuditRows();
    }
  });
  document.addEventListener('click', e => {
    if (e.target?.closest?.('#auditRefresh')) {
      auditPage = 1;
      renderAuditRows();
      showToast('異動紀錄已重新整理');
    }
  });
  window.addEventListener('load', () => {
    auditCapture();
    setInterval(auditObserve, 900);
  });
  document.addEventListener(
    'click',
    function (e) {
      const auditNav = e.target?.closest?.('#auditNavBtn');
      if (auditNav) {
        e.preventDefault();
        e.stopImmediatePropagation();
        renderAudit();
      }
    },
    true
  );
}
