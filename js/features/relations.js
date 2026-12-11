/* Formal work relations: model, editor, browser, previews. */

function ensureRelationMeta(w) {
  normalizeRelations(w);
  if (!w.relationMeta || typeof w.relationMeta !== 'object') w.relationMeta = {};
  return w;
}

function relationKey(type, targetId) {
  return `${type}::${targetId}`;
}

function normalizeRelations(w) {
  if (!w) return w;
  if (!Array.isArray(w.sourceRelationIds)) w.sourceRelationIds = [];
  if (!Array.isArray(w.scriptRelationIds)) w.scriptRelationIds = [];
  if (!Array.isArray(w.similarStoryIds)) w.similarStoryIds = [];
  if (w.relationNote == null) w.relationNote = '';
  return w;
}

function renderRelationsPage() {
  // Legacy compatibility shim. Relation functions were split in V2.6.18.
}

function searchActorRelation() {
  const a = actorById($('#relationActorA').value),
    b = actorById($('#relationActorB').value);
  if (!a || !b) return;
  const ak = a.id,
    bk = b.id;
  const works = historyData.filter(w => {
    const ids = w.actor_ids || [];
    return ids.includes(ak) && ids.includes(bk);
  });
  $('#relationActorResult').innerHTML =
    `<div class="meta">${esc(a.name)} × ${esc(b.name)} 共合作 ${works.length} 部</div>` +
    (works.length
      ? `<div class="tag-list">${works.map(w => `<button class="actor-link relation-work-open" data-id="${w.id}">${esc(w.title)}</button>`).join('')}</div>`
      : '');
  $$('.relation-work-open').forEach(x => x.addEventListener('click', () => openWorkDetail(x.dataset.id)));
}

function searchWorkVersions() {
  const q = $('#relationWorkSearch').value.trim().toLowerCase();
  if (!q) {
    $('#relationWorkResult').innerHTML = '';
    return;
  }
  const rows = historyData.filter(w =>
    String(w.title || '')
      .toLowerCase()
      .includes(q)
  );
  const groups = new Map();
  rows.forEach(w => {
    const key = w.title.trim().toLowerCase();
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(w);
  });
  $('#relationWorkResult').innerHTML =
    [...groups.values()]
      .map(
        group =>
          `<div class="system-card"><strong>《${esc(group[0].title)}》</strong><div class="meta">${group.length} 個版本</div>${group
            .map(
              (w, i) =>
                `<div style="margin-top:8px"><button class="ghost relation-version-open" data-id="${w.id}">${esc(w.version_name || `版本 ${i + 1}`)}｜${esc(
                  getWorkActors(w)
                    .map(a => a.name)
                    .join(' × ')
                )}</button></div>`
            )
            .join('')}</div>`
      )
      .join('') || '<div class="meta">沒有符合的作品</div>';
  $$('.relation-version-open').forEach(x => x.addEventListener('click', () => openWorkDetail(x.dataset.id)));
}

let relationBrowserFilter = 'all';

function relationTypeConfig(type) {
  return type === 'sourceRelationIds'
    ? { code: 'source', label: '📚 同原作' }
    : type === 'scriptRelationIds'
      ? { code: 'script', label: '🎬 同劇本／翻拍' }
      : { code: 'similar', label: '🧬 劇情相似' };
}

function collectFormalRelations() {
  const rows = [],
    seen = new Set();
  historyData.forEach(a => {
    normalizeRelations(a);
    ensureRelationMeta(a);
    ['sourceRelationIds', 'scriptRelationIds', 'similarStoryIds'].forEach(key => {
      (a[key] || []).forEach(bid => {
        const b = workById(bid);
        if (!b) return;
        const pair = [a.id, b.id].sort().join('::') + '::' + key;
        if (seen.has(pair)) return;
        seen.add(pair);
        const meta =
          a.relationMeta?.[relationKey(key, b.id)] || b.relationMeta?.[relationKey(key, a.id)] || {};
        rows.push({ a, b, key, info: relationTypeConfig(key), meta });
      });
    });
  });
  return rows.sort((x, y) =>
    String(y.meta?.confirmedAt || y.meta?.updated_at || '').localeCompare(
      String(x.meta?.confirmedAt || x.meta?.updated_at || '')
    )
  );
}

function renderRelationBrowser() {
  const host = $('#relationBrowserList');
  if (!host) return;
  const all = collectFormalRelations();
  $('#rbTotal').textContent = all.length;
  $('#rbSource').textContent = all.filter(x => x.info.code === 'source').length;
  $('#rbScript').textContent = all.filter(x => x.info.code === 'script').length;
  $('#rbSimilar').textContent = all.filter(x => x.info.code === 'similar').length;
  const q = ($('#relationBrowserSearch')?.value || '').trim().toLowerCase();
  let rows = all.filter(x => relationBrowserFilter === 'all' || x.info.code === relationBrowserFilter);
  if (q)
    rows = rows.filter(x =>
      [x.a.title, x.a.aliases, x.b.title, x.b.aliases, x.meta?.note, x.meta?.source]
        .join(' ')
        .toLowerCase()
        .includes(q)
    );

  host.innerHTML = rows.length
    ? rows
        .map(x => {
          const wre = x.meta?.source === 'WRE';
          const time = x.meta?.confirmedAt || x.meta?.updated_at;
          return `<div class="system-card relation-browser-card">
      <div style="display:flex;justify-content:space-between;gap:12px;align-items:flex-start;flex-wrap:wrap">
        <div style="min-width:0;flex:1">
          <div><strong>${x.info.label}</strong>${wre ? ` <span class="wre-brand">🧠 WRE${x.meta.confidence ? ` · 信心 ${esc(x.meta.confidence)}%` : ''}</span>` : ''}</div>
          <div style="margin-top:8px;display:flex;align-items:center;gap:6px;flex-wrap:wrap">
            <button type="button" class="actor-link rb-open" data-id="${x.a.id}">《${esc(x.a.title || '未命名')}》</button>
            <span class="meta">↔</span>
            <button type="button" class="actor-link rb-open" data-id="${x.b.id}">《${esc(x.b.title || '未命名')}》</button>
          </div>
          ${x.meta?.note ? `<div class="meta" style="margin-top:8px">${esc(x.meta.note)}</div>` : ''}
          ${time ? `<div class="meta" style="margin-top:5px">確認時間：${esc(new Date(time).toLocaleString())}</div>` : ''}
        </div>
        <div class="toolbar">
          <button type="button" class="ghost rb-open" data-id="${x.a.id}">查看 A</button>
          <button type="button" class="ghost rb-open" data-id="${x.b.id}">查看 B</button>
          <button type="button" class="ghost rb-edit" data-a="${x.a.id}" data-b="${x.b.id}" data-key="${x.key}">編輯依據</button>
          <button type="button" class="danger rb-remove" data-a="${x.a.id}" data-b="${x.b.id}" data-key="${x.key}">解除關聯</button>
        </div>
      </div>
    </div>`;
        })
        .join('')
    : '<div class="meta" style="padding:32px;text-align:center">目前沒有符合條件的正式關聯。</div>';

  host
    .querySelectorAll('.rb-open')
    .forEach(b => b.addEventListener('click', () => openWorkView(b.dataset.id)));
  host
    .querySelectorAll('.rb-edit')
    .forEach(b =>
      b.addEventListener('click', () => editFormalRelation(b.dataset.a, b.dataset.b, b.dataset.key))
    );
  host
    .querySelectorAll('.rb-remove')
    .forEach(b =>
      b.addEventListener('click', () => removeFormalRelation(b.dataset.a, b.dataset.b, b.dataset.key))
    );
}

function editFormalRelation(aId, bId, key) {
  const a = workById(aId),
    b = workById(bId);
  if (!a || !b) return;
  ensureRelationMeta(a);
  ensureRelationMeta(b);
  const old =
    a.relationMeta?.[relationKey(key, b.id)]?.note || b.relationMeta?.[relationKey(key, a.id)]?.note || '';
  const note = prompt('編輯關聯依據／備註：', old);
  if (note === null) return;
  const now = new Date().toISOString();
  const base = a.relationMeta?.[relationKey(key, b.id)] || b.relationMeta?.[relationKey(key, a.id)] || {};
  const meta = { ...base, note: note.trim(), updated_at: now };
  a.relationMeta[relationKey(key, b.id)] = { ...meta };
  b.relationMeta[relationKey(key, a.id)] = { ...meta };
  saveData();
  logAudit(
    '修改關聯依據',
    a.title || '作品',
    `${relationTypeConfig(key).label}：《${b.title || '未命名'}》`,
    '關聯'
  );
  showToast('關聯依據已更新');
  renderRelationBrowser();
}

function removeFormalRelation(aId, bId, key) {
  const a = workById(aId),
    b = workById(bId);
  if (!a || !b) return;
  if (!confirm(`確定解除《${a.title}》與《${b.title}》的${relationTypeConfig(key).label}關聯？`)) return;
  ensureRelationMeta(a);
  ensureRelationMeta(b);
  a[key] = (a[key] || []).filter(id => id !== b.id);
  b[key] = (b[key] || []).filter(id => id !== a.id);
  delete a.relationMeta[relationKey(key, b.id)];
  delete b.relationMeta[relationKey(key, a.id)];
  saveData();
  logAudit(
    '解除關聯',
    a.title || '作品',
    `${relationTypeConfig(key).label}：《${b.title || '未命名'}》`,
    '關聯'
  );
  showToast('正式關聯已解除');
  renderRelationBrowser();
}

function relationComponentSize(workId, key) {
  const start = workById(workId);
  if (!start) return 0;
  const seen = new Set([workId]),
    queue = [workId];
  while (queue.length) {
    const id = queue.shift(),
      w = workById(id);
    if (!w) continue;
    normalizeRelations(w);
    (w[key] || []).forEach(nextId => {
      if (workById(nextId) && !seen.has(nextId)) {
        seen.add(nextId);
        queue.push(nextId);
      }
    });
    // tolerate older one-way relation data
    historyData.forEach(other => {
      if (other.id === id) return;
      normalizeRelations(other);
      if ((other[key] || []).includes(id) && !seen.has(other.id)) {
        seen.add(other.id);
        queue.push(other.id);
      }
    });
  }
  return seen.size;
}

function workRelationCounts(w) {
  if (!w) return { source: 0, script: 0, similar: 0, total: 0 };
  normalizeRelations(w);
  // Badge represents the total size of the relation family, including this work.
  const source = (w.sourceRelationIds || []).length ? relationComponentSize(w.id, 'sourceRelationIds') : 0;
  const script = (w.scriptRelationIds || []).length ? relationComponentSize(w.id, 'scriptRelationIds') : 0;
  const similar = (w.similarStoryIds || []).length ? relationComponentSize(w.id, 'similarStoryIds') : 0;
  return { source, script, similar, total: source + script + similar };
}

function relationMembers(workId, key) {
  const seen = new Set([workId]),
    queue = [workId];
  while (queue.length) {
    const id = queue.shift(),
      w = workById(id);
    if (!w) continue;
    normalizeRelations(w);
    (w[key] || []).forEach(n => {
      if (workById(n) && !seen.has(n)) {
        seen.add(n);
        queue.push(n);
      }
    });
    historyData.forEach(o => {
      if (o.id === id) return;
      normalizeRelations(o);
      if ((o[key] || []).includes(id) && !seen.has(o.id)) {
        seen.add(o.id);
        queue.push(o.id);
      }
    });
  }
  return [...seen].map(workById).filter(Boolean);
}

function closeRelationPreview() {
  document.querySelector('.rel-pop')?.remove();
}

function openStoryForWork(workId) {
  const g = storyGroupForWork(workId);
  if (!g) {
    showToast('這部作品目前尚未加入劇本族譜');
    return;
  }
  selectedStoryId = g.id;
  switchPage('stories');
  renderStoriesPage();
}

function showRelationPreview(workId, anchorEl) {
  closeRelationPreview();
  const w = workById(workId);
  if (!w) return;
  const groups = [
    ['sourceRelationIds', '📚 同原作'],
    ['scriptRelationIds', '🎬 同劇本／翻拍'],
    ['similarStoryIds', '🧬 劇情相似']
  ]
    .map(([key, label]) => ({ key, label, works: relationMembers(workId, key) }))
    .filter(x => x.works.length > 1);
  const g = storyGroupForWork(workId),
    pop = document.createElement('div');
  pop.className = 'rel-pop';
  pop.innerHTML = `<div class="rel-head"><div><h3>${esc(w.title || '作品')}｜關聯快速預覽</h3><div class="meta">${g ? `所屬族譜：${esc(g.name)}` : '尚未加入劇本族譜'}</div></div><button class="rel-close" type="button">×</button></div>
  ${groups.length ? groups.map(x => `<div class="rel-section"><b>${x.label}（${x.works.length}）</b><div class="rel-list">${x.works.map(m => `<div class="rel-work"><button type="button" class="relation-open-work" data-id="${m.id}">${esc(m.title || '未命名作品')}</button>${m.id === workId ? '<span class="rel-current">目前作品</span>' : ''}</div>`).join('')}</div></div>`).join('') : '<div class="meta">目前沒有正式關聯。</div>'}
  <div class="rel-actions"><button class="ghost relation-full" type="button">查看完整關聯</button>${g ? '<button class="ghost relation-story" type="button">前往劇本族譜</button>' : ''}</div>`;
  document.body.appendChild(pop);
  const r = anchorEl.getBoundingClientRect(),
    pad = 12;
  let left = Math.min(r.left, window.innerWidth - pop.offsetWidth - pad);
  left = Math.max(pad, left);
  let top = r.bottom + 8;
  if (top + pop.offsetHeight > window.innerHeight - pad) top = Math.max(pad, r.top - pop.offsetHeight - 8);
  pop.style.left = left + 'px';
  pop.style.top = top + 'px';
  pop.querySelector('.rel-close').onclick = closeRelationPreview;
  pop.querySelector('.relation-full').onclick = () => {
    closeRelationPreview();
    openWorkRelations(workId);
  };
  pop.querySelector('.relation-story')?.addEventListener('click', () => {
    closeRelationPreview();
    openStoryForWork(workId);
  });
  pop.querySelectorAll('.relation-open-work').forEach(b =>
    b.addEventListener('click', () => {
      closeRelationPreview();
      openWorkView(b.dataset.id);
    })
  );
  setTimeout(() => {
    const close = function (e) {
      if (!pop.contains(e.target) && e.target !== anchorEl) {
        closeRelationPreview();
        document.removeEventListener('click', close);
      }
    };
    document.addEventListener('click', close);
  }, 0);
}

function openWorkRelations(workId) {
  const w = workById(workId);
  if (!w) {
    showToast('找不到作品資料');
    return;
  }
  openWorkView(workId);
  switchWorkViewTab('relations');
}
