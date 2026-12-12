/* Cast role editor inside the work editor. */

const CAST_EDITOR_CAST_TYPES = [
  '男主角',
  '女主角',
  '主角',
  '男配角',
  '女配角',
  '配角',
  '客串',
  '特別出演',
  '友情出演',
  '其他',
  '未知'
];

function metaFor(work, actor) {
  // look in every metadata container older data may use
  const bags = [work?.cast_meta, work?.castMeta, work?.actor_meta, work?.actorMeta, work?.cast_roles];
  for (const bag of bags) {
    if (!bag) continue;
    const m = bag[actor?.id] || bag[actor?.name];
    if (m) return m;
  }
  return { cast_type: '未知', role_name: '' };
}

function setMeta(work, actor, patch) {
  if (!work || !actor) return;
  const prev = metaFor(work, actor) || {};
  const next = { ...prev, ...patch };
  try {
    setCastMeta(work, actor, next);
    return;
  } catch (e) {}
  work.cast_meta = work.cast_meta || {};
  work.cast_meta[actor.id] = next;
}

function findWorkEditorActorSection() {
  // Locate by visible heading instead of brittle fixed markup.
  const nodes = [...document.querySelectorAll('section,div,fieldset')];
  return (
    nodes.find(el => {
      const t = (el.textContent || '').replace(/\s+/g, ' ').trim();
      return /^演出\s*\/\s*參與人員/.test(t) && el.querySelector('input[placeholder*="搜尋演員"]');
    }) || null
  );
}

function editingWork() {
  try {
    if (typeof editingWorkId !== 'undefined' && editingWorkId) return workById(editingWorkId);
  } catch (e) {}
  return null;
}

function renderCastEditor() {
  const section = findWorkEditorActorSection(),
    work = editingWork();
  if (!section || !work) return;

  // Hide obsolete work-level "參與類型" control; role is now per actor.
  const labels = [...section.querySelectorAll('label')];
  labels.forEach(l => {
    if ((l.textContent || '').trim() === '參與類型') {
      const wrap = l.parentElement;
      if (wrap) wrap.style.display = 'none';
    }
  });
  // Also hide the select immediately following a "參與類型" text node when label markup differs.
  [...section.children].forEach(ch => {
    if (
      /參與類型/.test((ch.textContent || '').trim()) &&
      ch.querySelector('select') &&
      !ch.querySelector('input[placeholder*="搜尋演員"]')
    ) {
      ch.style.display = 'none';
    }
  });

  let list = section.querySelector('.cast-list');
  if (!list) {
    list = document.createElement('div');
    list.className = 'cast-list';
    const search = section.querySelector('input[placeholder*="搜尋演員"]');
    const searchWrap = search?.parentElement;
    section.insertBefore(list, searchWrap || section.lastChild);
  }

  const ids = [...new Set(work.actor_ids || [])];
  list.innerHTML = ids
    .map(id => {
      let actor = null;
      try {
        actor = actorById(id);
      } catch (e) {}
      if (!actor) return '';
      const m = metaFor(work, actor) || {};
      const type = CAST_EDITOR_CAST_TYPES.includes(m.cast_type) ? m.cast_type : '未知';
      const role = m.role_name && m.role_name !== '未知' ? m.role_name : '';
      const options = CAST_EDITOR_CAST_TYPES.map(
        v => `<option value="${esc(v)}"${v === type ? ' selected' : ''}>${esc(v)}</option>`
      ).join('');
      return `<div class="cast-editor-cast-row" data-actor-id="${esc(actor.id)}">
      <div class="cast-editor-cast-person"><a href="#" data-cast-open-actor="${esc(actor.id)}">${esc(actor.name || '未命名')}</a><div class="meta">${esc(actor.gender || '')}</div></div>
      <select data-cast-type-select aria-label="演出定位">${options}</select>
      <input data-cast-role-input type="text" value="${esc(role)}" placeholder="角色名，例如：周言">
      <button type="button" class="danger cast-remove" data-cast-remove="${esc(actor.id)}">移除</button>
    </div>`;
    })
    .join('');

  // Hide legacy actor rows/buttons that duplicate the new list, but keep search/add controls.
  [...section.querySelectorAll('a')].forEach(a => {
    if (a.closest('.cast-list')) return;
    const txt = (a.textContent || '').trim();
    if (
      ids.some(id => {
        try {
          return actorById(id)?.name === txt;
        } catch (e) {
          return false;
        }
      })
    ) {
      const row = a.parentElement;
      if (row && !row.querySelector('input[placeholder*="搜尋演員"]')) row.style.display = 'none';
    }
  });

  list.querySelectorAll('.cast-editor-cast-row').forEach(row => {
    const aid = row.dataset.actorId;
    let actor = null;
    try {
      actor = actorById(aid);
    } catch (e) {}
    row.querySelector('[data-cast-type-select]')?.addEventListener('change', e => {
      setMeta(work, actor, { cast_type: e.target.value, source: 'manual', status: 'confirmed' });
    });
    row.querySelector('[data-cast-role-input]')?.addEventListener('input', e => {
      setMeta(work, actor, {
        role_name: e.target.value.trim() || '未知',
        source: 'manual',
        status: 'confirmed'
      });
    });
    row.querySelector('[data-cast-remove]')?.addEventListener('click', () => {
      work.actor_ids = (work.actor_ids || []).filter(x => x !== aid);
      renderCastEditor();
    });
    row.querySelector('[data-cast-open-actor]')?.addEventListener('click', e => {
      e.preventDefault();
      try {
        openActorDetail(aid);
      } catch (err) {}
    });
  });
}

function hydrateParsedCastBeforeEditor() {
  const work = editingWork();
  if (!work) return;
  // Metadata written by smart paste remains attached to the relation;
  // editor reads it via metaFor, so no role data is discarded.
  renderCastEditor();
}

/** Document-level listeners for the cast editor. */
function bindCastEditorListeners() {
  // Re-render after entering/editing a work and after actor add/remove operations.
  document.addEventListener('click', () => setTimeout(hydrateParsedCastBeforeEditor, 60), true);
  document.addEventListener(
    'change',
    e => {
      if (e.target && (e.target.matches('select') || e.target.matches('input')))
        setTimeout(hydrateParsedCastBeforeEditor, 80);
    },
    true
  );
}
