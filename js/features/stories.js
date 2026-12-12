/* Story genealogy (script families). */

function loadStoryGroups() {
  try {
    storyGroups = JSON.parse(localStorage.getItem('sdn_v2_story_groups') || '[]');
  } catch {
    storyGroups = [];
  }
  if (!Array.isArray(storyGroups)) storyGroups = [];
  storyGroups = storyGroups.map(g => ({
    id: g.id || makeId('story'),
    name: String(g.name || '').trim(),
    type: g.type || '同劇本翻拍',
    source: g.source || '',
    notes: g.notes || '',
    work_ids: Array.isArray(g.work_ids) ? g.work_ids.filter(id => workById(id)) : []
  }));
}

function saveStoryGroups() {
  localStorage.setItem('sdn_v2_story_groups', JSON.stringify(storyGroups));
}

function storyGroupById(id) {
  return storyGroups.find(g => g.id === id) || null;
}

function storyGroupForWork(workId) {
  return storyGroups.find(g => (g.work_ids || []).includes(workId)) || null;
}

function storyWorkActors(w) {
  return (
    getWorkActors(w)
      .map(a => a.name)
      .join(' × ') || '—'
  );
}

function normalizeStoryText(s) {
  let x = String(s || '').trim();
  try {
    if (ccT2S) x = ccT2S(x);
  } catch {}
  return x.replace(/[《》〈〉「」『』，,。.!！?？：:\s_\-]/g, '').toLowerCase();
}

function deriveStoryCandidates() {
  const buckets = new Map();
  historyData.forEach(w => {
    const keys = [normalizeStoryText(w.original_work), normalizeStoryText(w.aliases)].filter(
      k => k.length >= 4
    );
    keys.forEach(k => {
      if (!buckets.has(k)) buckets.set(k, []);
      buckets.get(k).push(w);
    });
  });
  const linked = new Set(storyGroups.flatMap(g => g.work_ids || []));
  return [...buckets.values()]
    .map(ws => [...new Map(ws.map(w => [w.id, w])).values()])
    .filter(ws => ws.length >= 2 && ws.some(w => !linked.has(w.id)))
    .sort((a, b) => b.length - a.length);
}

function renderStoryStats() {
  const versions = new Set(storyGroups.flatMap(g => g.work_ids || [])).size;
  const candidates = deriveStoryCandidates().length;
  ['#storyStatGroups', '#relStatGroups'].forEach(s => {
    const e = $(s);
    if (e) e.textContent = storyGroups.length;
  });
  ['#storyStatVersions', '#relStatVersions'].forEach(s => {
    const e = $(s);
    if (e) e.textContent = versions;
  });
  ['#storyStatCandidates', '#relStatCandidates'].forEach(s => {
    const e = $(s);
    if (e) e.textContent = candidates;
  });
}

let selectedStoryId = null;

function groupRelations(g) {
  const ids = new Set(g?.work_ids || []);
  let source = false,
    script = false,
    similar = false;
  (g?.work_ids || [])
    .map(workById)
    .filter(Boolean)
    .forEach(w => {
      normalizeRelations(w);
      if ((w.sourceRelationIds || []).some(id => ids.has(id))) source = true;
      if ((w.scriptRelationIds || []).some(id => ids.has(id))) script = true;
      if ((w.similarStoryIds || []).some(id => ids.has(id))) similar = true;
    });
  return { source, script, similar };
}

function groupCandidates(g) {
  if (!g) return [];
  const members = (g.work_ids || []).map(workById).filter(Boolean),
    memberIds = new Set(g.work_ids || []);
  const originals = new Set(members.map(wreOriginal).filter(Boolean));
  return historyData
    .filter(w => {
      if (memberIds.has(w.id) || storyGroupForWork(w.id)) return false;
      const o = wreOriginal(w);
      if (o && originals.has(o)) return true;
      return members.some(m => similarityBreakdown(m, w).qualifies);
    })
    .slice(0, 8);
}

function renderStoryDetail(g) {
  const box = $('#storyGroupDetail');
  if (!box) return;
  if (!g) {
    box.innerHTML =
      '<div class="editor-empty"><div><b>選擇一個劇本族譜</b><div class="meta" style="margin-top:6px">左側選擇族譜後，可在這裡查看版本與 WRE 建議。</div></div></div>';
    return;
  }
  const works = (g.work_ids || []).map(workById).filter(Boolean);
  const rel = groupRelations(g),
    cands = groupCandidates(g);
  box.innerHTML = `<div class="detail-head"><div><h2 style="margin:0">${esc(g.name || '未命名族譜')}</h2><div class="meta">${esc(g.type || '')} · ${works.length} 個版本 · ${esc(g.source || '未填來源依據')}</div></div><button class="primary" id="manageGroup" type="button">編輯族譜</button></div>
  <div class="story-relchips">${rel.source ? '<span class="story-relchip">📚 同原作</span>' : ''}${rel.script ? '<span class="story-relchip">🎬 同劇本／翻拍</span>' : ''}${rel.similar ? '<span class="story-relchip">🧬 劇情相似</span>' : ''}</div>
  ${g.notes ? `<div class="meta" style="margin-top:10px">${esc(g.notes)}</div>` : ''}
  <div class="story-section"><h3>族譜成員</h3>${
    works.length
      ? works
          .map(w => {
            const c = workRelationCounts(w);
            return `<div class="story-version-row"><button class="story-link open-work" data-id="${w.id}" type="button">${esc(w.title)}</button><span>${esc(storyWorkActors(w))}</span><span>${esc(String(w.episode || '—'))}集</span><span>${esc(w.rating || '—')}</span><span>${c.source ? '📚' + c.source : ''} ${c.script ? '🎬' + c.script : ''}</span></div>`;
          })
          .join('')
      : '<div class="meta">尚無成員</div>'
  }</div>
  <div class="story-section"><h3>WRE 建議加入</h3>${cands.length ? cands.map(w => `<div class="story-candidate-card"><div class="story-card-head"><div><b>${esc(w.title)}</b><div class="meta">${esc(w.original_work || w.originalTitle || '無原作資料')} · ${esc(storyWorkActors(w))}</div></div><button class="ghost add-candidate" data-id="${w.id}" type="button">＋ 加入族譜</button></div></div>`).join('') : '<div class="meta">目前沒有明顯候選。</div>'}</div>`;
  $('#manageGroup')?.addEventListener('click', () => openStoryGroupModal(g.id));
  box
    .querySelectorAll('.open-work')
    .forEach(b => b.addEventListener('click', () => openWorkView(b.dataset.id)));
  box.querySelectorAll('.add-candidate').forEach(b =>
    b.addEventListener('click', () => {
      const w = workById(b.dataset.id);
      if (!w) return;
      const old = storyGroupForWork(w.id);
      if (old && old.id !== g.id) {
        showToast(`此作品已屬於「${old.name}」`);
        return;
      }
      if (!g.work_ids.includes(w.id)) g.work_ids.push(w.id);
      saveStoryGroups();
      renderStoriesPage();
      renderRelationDashboard();
      showToast(`已將「${w.title}」加入族譜`);
    })
  );
}

function renderStoriesPage() {
  const box = $('#storyGroupList');
  if (!box) return;
  renderStoryStats();
  const q = ($('#storySearch')?.value || '').trim().toLowerCase();
  const rows = storyGroups.filter(g => {
    const memberText = (g.work_ids || []).map(id => workById(id)?.title || '').join(' ');
    return !q || [g.name, g.type, g.source, g.notes, memberText].join(' ').toLowerCase().includes(q);
  });
  if (!selectedStoryId || !storyGroupById(selectedStoryId)) {
    selectedStoryId = rows[0]?.id || null;
  }
  box.innerHTML = rows.length
    ? rows
        .map(g => {
          const works = (g.work_ids || []).map(workById).filter(Boolean);
          const rel = groupRelations(g);
          return `<button class="story-item ${g.id === selectedStoryId ? 'active' : ''}" data-id="${g.id}" type="button"><b>${esc(g.name || '未命名族譜')}</b><div class="meta">${works.length} 個版本 · ${esc(g.type || '')}</div><div class="story-relchips" style="margin-top:5px">${rel.source ? '<span>📚</span>' : ''}${rel.script ? '<span>🎬</span>' : ''}${rel.similar ? '<span>🧬</span>' : ''}</div></button>`;
        })
        .join('')
    : '<div class="meta" style="padding:20px;text-align:center">尚未建立劇本族譜。</div>';
  box.querySelectorAll('.story-item').forEach(b =>
    b.addEventListener('click', () => {
      selectedStoryId = b.dataset.id;
      renderStoriesPage();
    })
  );
  renderStoryDetail(storyGroupById(selectedStoryId));
}

function renderRelationDashboard() {
  renderStoryStats();
  const storyBox = $('#relationStoryPreview'),
    candBox = $('#relationCandidatePreview');
  if (!storyBox || !candBox) return;

  const groups = [...storyGroups].sort((a, b) => (b.work_ids?.length || 0) - (a.work_ids?.length || 0));
  storyBox.innerHTML = groups.length
    ? groups
        .slice(0, 8)
        .map(g => {
          const works = (g.work_ids || []).map(workById).filter(Boolean);
          return `<div class="story-card">
      <div class="story-card-head"><div><b>${esc(g.name)}</b> <span class="story-badge">${esc(g.type)}</span><div class="meta">${works.length} 個版本</div></div><button class="ghost rel-story-manage" data-id="${g.id}" type="button">管理</button></div>
      ${works
        .slice(0, 5)
        .map(
          w =>
            `<div class="story-version"><button class="story-link rel-open-work" data-id="${w.id}" type="button">${esc(w.title)}</button><span>${esc(storyWorkActors(w))}</span><span>${esc(String(w.episode || '—'))}集</span><span>${esc(w.rating || '—')}</span></div>`
        )
        .join('')}
    </div>`;
        })
        .join('')
    : '<div class="meta">目前尚未建立劇本族譜。</div>';

  const candidates = deriveStoryCandidates();
  candBox.innerHTML = candidates.length
    ? candidates
        .slice(0, 8)
        .map(ws => {
          const label = ws[0].original_work || ws[0].aliases || ws[0].title;
          return `<div class="story-candidate"><div class="story-card-head"><div><b>${esc(label)}</b><div class="meta">${ws.length} 部作品可能同源</div></div><button class="ghost rel-candidate-create" data-ids="${ws.map(w => w.id).join(',')}" data-name="${encodeURIComponent(label)}" type="button">建立族譜</button></div><div class="tag-list">${ws
            .slice(0, 6)
            .map(
              w =>
                `<button class="actor-link rel-open-work" data-id="${w.id}" type="button">${esc(w.title)}</button>`
            )
            .join('')}</div></div>`;
        })
        .join('')
    : '<div class="meta">目前沒有明顯的尚未整理同源候選。</div>';

  storyBox
    .querySelectorAll('.rel-story-manage')
    .forEach(b => b.addEventListener('click', () => openStoryGroupModal(b.dataset.id)));
  document
    .querySelectorAll('.rel-open-work')
    .forEach(b => b.addEventListener('click', () => openWorkView(b.dataset.id)));
  candBox.querySelectorAll('.rel-candidate-create').forEach(b =>
    b.addEventListener('click', () => {
      openStoryGroupModal();
      const g = storyGroupById(editingStoryGroupId);
      if (!g) return;
      g.name = decodeURIComponent(b.dataset.name || '') || '未命名母作品';
      g.work_ids = [...new Set((b.dataset.ids || '').split(',').filter(Boolean))];
      $('#storyGroupName').value = g.name;
      renderStoryMemberEditor(g);
      renderStoryWorkResults(g, '');
    })
  );
}

function renderWorkStoryGroup(w) {
  const box = $('#workViewStoryGroup');
  if (!box || !w) return;
  const g = storyGroupForWork(w.id);
  if (!g) {
    box.innerHTML = `<div class="story-card-head"><div><b>🧬 同源作品／劇本族譜</b><div class="meta">此作品尚未加入母作品群組</div></div><button id="workJoinStory" class="ghost" type="button">建立／加入關聯</button></div>`;
    $('#workJoinStory')?.addEventListener('click', () => openStoryGroupModal(null, w.id));
    return;
  }
  const works = (g.work_ids || []).map(workById).filter(Boolean);
  box.innerHTML = `<div class="story-card-head"><div><b>🧬 ${esc(g.name)}</b> <span class="story-badge">${esc(g.type)}</span><div class="meta">${works.length} 個版本</div></div><button id="workManageStory" class="ghost" type="button">查看全部版本</button></div>
    ${works.map(x => `<div class="story-version"><button class="story-link work-story-open" data-id="${x.id}" type="button">${esc(x.title)}</button><span>${esc(storyWorkActors(x))}</span><span>${esc(String(x.episode || '—'))}集</span><span>${esc(x.rating || '—')}</span></div>`).join('')}`;
  $('#workManageStory')?.addEventListener('click', () => openStoryGroupModal(g.id));
  box
    .querySelectorAll('.work-story-open')
    .forEach(b => b.addEventListener('click', () => openWorkView(b.dataset.id)));
}

function openStoryGroupModal(groupId = null, seedWorkId = null) {
  editingStoryGroupId = groupId;
  let g = groupId ? storyGroupById(groupId) : null;
  if (!g) {
    g = { id: makeId('story'), name: '', type: '同劇本翻拍', source: '', notes: '', work_ids: [] };
    storyGroups.push(g);
    editingStoryGroupId = g.id;
  }
  if (seedWorkId && !g.work_ids.includes(seedWorkId)) g.work_ids.push(seedWorkId);
  $('#storyGroupName').value = g.name;
  $('#storyGroupType').value = g.type;
  $('#storyGroupSource').value = g.source;
  $('#storyGroupNotes').value = g.notes;
  $('#storyWorkSearch').value = '';
  renderStoryMemberEditor(g);
  renderStoryWorkResults(g, '');
  $('#storyGroupDelete').style.display = g.name || g.work_ids.length ? 'inline-block' : 'none';
  $('#storyGroupModal').classList.add('show');
}

function closeStoryGroupModal() {
  const g = storyGroupById(editingStoryGroupId);
  if (g && !g.name && !g.work_ids.length) storyGroups = storyGroups.filter(x => x.id !== g.id);
  $('#storyGroupModal').classList.remove('show');
}

function renderStoryMemberEditor(g) {
  const box = $('#storyMemberEditor');
  if (!box) return;
  const works = (g.work_ids || []).map(workById).filter(Boolean);
  box.innerHTML = works.length
    ? works
        .map(
          w =>
            `<div class="story-member-row"><div><b>${esc(w.title)}</b><div class="meta">${esc(storyWorkActors(w))}</div></div><button class="danger story-remove" data-id="${w.id}" type="button">移出</button></div>`
        )
        .join('')
    : '<div class="meta">尚未加入版本</div>';
  box.querySelectorAll('.story-remove').forEach(b =>
    b.addEventListener('click', () => {
      g.work_ids = g.work_ids.filter(id => id !== b.dataset.id);
      renderStoryMemberEditor(g);
      renderStoryWorkResults(g, $('#storyWorkSearch').value);
    })
  );
}

function renderStoryWorkResults(g, q = '') {
  const box = $('#storyWorkResults');
  if (!box) return;
  q = String(q).trim().toLowerCase();
  const rows = historyData
    .filter(
      w =>
        !g.work_ids.includes(w.id) &&
        (!q || [w.title, w.aliases, w.original_work, storyWorkActors(w)].join(' ').toLowerCase().includes(q))
    )
    .slice(0, 30);
  box.innerHTML = rows.length
    ? rows
        .map(
          w =>
            `<div class="story-member-row"><div><b>${esc(w.title)}</b><div class="meta">${esc(storyWorkActors(w))} · ${esc(w.original_work || '無原著資料')}</div></div><button class="ghost story-add" data-id="${w.id}" type="button">＋ 加入</button></div>`
        )
        .join('')
    : '<div class="meta">沒有符合的作品</div>';
  box.querySelectorAll('.story-add').forEach(b =>
    b.addEventListener('click', () => {
      const old = storyGroupForWork(b.dataset.id);
      if (old && old.id !== g.id) {
        if (!confirm(`此作品已屬於「${old.name}」，要移到目前群組嗎？`)) return;
        old.work_ids = old.work_ids.filter(id => id !== b.dataset.id);
      }
      if (!g.work_ids.includes(b.dataset.id)) g.work_ids.push(b.dataset.id);
      renderStoryMemberEditor(g);
      renderStoryWorkResults(g, $('#storyWorkSearch').value);
    })
  );
}

function saveStoryGroupEditor() {
  const g = storyGroupById(editingStoryGroupId);
  if (!g) return;
  g.name = $('#storyGroupName').value.trim();
  if (!g.name) {
    showToast('請輸入母作品名稱');
    return;
  }
  g.type = $('#storyGroupType').value;
  g.source = $('#storyGroupSource').value.trim();
  g.notes = $('#storyGroupNotes').value.trim();
  saveStoryGroups();
  closeStoryGroupModal();
  renderStoriesPage();
  renderRelationDashboard();
  if (viewingWorkId) {
    const w = workById(viewingWorkId);
    if (w) renderWorkStoryGroup(w);
  }
  showToast('劇本族譜已儲存');
}

function deleteStoryGroup() {
  const g = storyGroupById(editingStoryGroupId);
  if (!g) return;
  if (!confirm(`確定刪除「${g.name || '未命名'}」群組？作品本身不會刪除。`)) return;
  storyGroups = storyGroups.filter(x => x.id !== g.id);
  saveStoryGroups();
  closeStoryGroupModal();
  renderStoriesPage();
  renderRelationDashboard();
  showToast('群組已刪除');
}

function storyGroupLabel(a, b, type) {
  if (type === 'source') {
    return String(
      a.originalTitle ||
        a.original_work ||
        b.originalTitle ||
        b.original_work ||
        a.title ||
        b.title ||
        '未命名母作品'
    ).trim();
  }
  return String(a.originalTitle || b.originalTitle || a.title || b.title || '未命名母作品').trim();
}

function syncRelationToStoryGroup(a, b, type, { silent = false } = {}) {
  if (!a || !b || !['source', 'script'].includes(type)) return null;
  let ga = storyGroupForWork(a.id),
    gb = storyGroupForWork(b.id);

  if (ga && gb && ga.id === gb.id) return ga;

  if (ga && !gb) {
    ga.work_ids = [...new Set([...(ga.work_ids || []), b.id])];
    if (!ga.source) ga.source = type === 'source' ? 'WRE 同原作確認' : 'WRE 同劇本／翻拍確認';
    saveStoryGroups();
    if (!silent) showToast(`已同步至劇本族譜「${ga.name || '未命名族譜'}」`);
    return ga;
  }
  if (gb && !ga) {
    gb.work_ids = [...new Set([...(gb.work_ids || []), a.id])];
    if (!gb.source) gb.source = type === 'source' ? 'WRE 同原作確認' : 'WRE 同劇本／翻拍確認';
    saveStoryGroups();
    if (!silent) showToast(`已同步至劇本族譜「${gb.name || '未命名族譜'}」`);
    return gb;
  }

  if (!ga && !gb) {
    const name = storyGroupLabel(a, b, type);
    const g = {
      id: makeId('story'),
      name,
      type: type === 'source' ? '同原作改編' : '同劇本翻拍',
      source: type === 'source' ? 'WRE 同原作確認' : 'WRE 同劇本／翻拍確認',
      notes: '由 WRE 正式關聯自動建立，可再於「劇本族譜」中編輯。',
      work_ids: [a.id, b.id],
      auto_wre: true
    };
    storyGroups.push(g);
    saveStoryGroups();
    if (!silent) showToast(`已建立劇本族譜「${name}」`);
    return g;
  }

  if (ga && gb && ga.id !== gb.id) {
    if (ga.auto_wre && gb.auto_wre) {
      ga.work_ids = [...new Set([...(ga.work_ids || []), ...(gb.work_ids || [])])];
      if (!ga.source) ga.source = gb.source || 'WRE 關聯同步';
      storyGroups = storyGroups.filter(g => g.id !== gb.id);
      saveStoryGroups();
      if (!silent) showToast(`已合併 WRE 自動族譜「${ga.name || '未命名族譜'}」`);
      return ga;
    }
    if (!silent) showToast('兩部作品已分屬不同手動族譜；正式關聯已建立，但未自動合併族譜');
  }
  return null;
}

function syncExistingRelationsToGenealogy() {
  let touched = false;
  const pairs = [];
  historyData.forEach(a => {
    normalizeRelations(a);
    (a.sourceRelationIds || []).forEach(id => pairs.push([a.id, id, 'source']));
    (a.scriptRelationIds || []).forEach(id => pairs.push([a.id, id, 'script']));
  });
  const seen = new Set();
  pairs.forEach(([aId, bId, type]) => {
    const pair = [aId, bId].sort().join('|') + '|' + type;
    if (seen.has(pair)) return;
    seen.add(pair);
    const a = workById(aId),
      b = workById(bId);
    if (!a || !b) return;
    const ga = storyGroupForWork(a.id),
      gb = storyGroupForWork(b.id);
    const before = JSON.stringify([ga?.id, ga?.work_ids, gb?.id, gb?.work_ids, storyGroups.length]);
    syncRelationToStoryGroup(a, b, type, { silent: true });
    const nga = storyGroupForWork(a.id),
      ngb = storyGroupForWork(b.id);
    const after = JSON.stringify([nga?.id, nga?.work_ids, ngb?.id, ngb?.work_ids, storyGroups.length]);
    if (before !== after) touched = true;
  });
  if (touched) saveStoryGroups();
}
