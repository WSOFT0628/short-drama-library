/* Works library page: filters, batch actions, cards/table, paging. */

const workFilterState = { sort: 'updated_desc', type: '', rating: '', relation: '', platform: '' };

function workFilterEsc(s) {
  return String(s ?? '').replace(
    /[&<>"']/g,
    m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[m]
  );
}

function listValues(key) {
  const vals = new Set();
  historyData.forEach(w => {
    const raw = w?.[key];
    (Array.isArray(raw) ? raw : String(raw || '').split(/[，,、;；]/))
      .map(x => String(x).trim())
      .filter(Boolean)
      .forEach(x => vals.add(x));
  });
  return [...vals].sort((a, b) => a.localeCompare(b, 'zh-Hant'));
}

function filteredWorks(rows) {
  let out = [...rows];
  if (workFilterState.type)
    out = out.filter(w => String(w.type || w.workType || '').includes(workFilterState.type));
  if (workFilterState.platform)
    out = out.filter(w =>
      String(w.platform || w.platforms || w.network || '').includes(workFilterState.platform)
    );
  if (workFilterState.rating)
    out = out.filter(w => String(w.rating || w.review || '') === workFilterState.rating);
  if (workFilterState.relation)
    out = out.filter(w => {
      const c = workRelationCounts(w);
      return workFilterState.relation === 'source'
        ? c.source > 0
        : workFilterState.relation === 'script'
          ? c.script > 0
          : workFilterState.relation === 'similar'
            ? c.similar > 0
            : c.total === 0;
    });
  const ts = w => new Date(w.updatedAt || w.updated_at || w.createdAt || 0).getTime() || 0;
  if (workFilterState.sort === 'updated_desc') out.sort((a, b) => ts(b) - ts(a));
  if (workFilterState.sort === 'updated_asc') out.sort((a, b) => ts(a) - ts(b));
  if (workFilterState.sort === 'title_asc')
    out.sort((a, b) => String(a.title || '').localeCompare(String(b.title || ''), 'zh-Hant'));
  if (workFilterState.sort === 'title_desc')
    out.sort((a, b) => String(b.title || '').localeCompare(String(a.title || ''), 'zh-Hant'));
  if (workFilterState.sort === 'episodes_desc')
    out.sort((a, b) => (Number(b.episodes) || 0) - (Number(a.episodes) || 0));
  return out;
}

function workFilterToolbar() {
  const types = listValues('type').slice(0, 80),
    platforms = listValues('platform').slice(0, 80);
  return `<div class="work-filter-toolbar"><button class="secondary" type="button" onclick="document.getElementById('filterPanel')?.classList.toggle('open')">🔎 篩選</button>
  <select onchange="workFilterState.sort=this.value;renderHistoryPage()"><option value="updated_desc">最近更新</option><option value="updated_asc"${workFilterState.sort === 'updated_asc' ? ' selected' : ''}>最早更新</option><option value="title_asc"${workFilterState.sort === 'title_asc' ? ' selected' : ''}>劇名 A→Z</option><option value="title_desc"${workFilterState.sort === 'title_desc' ? ' selected' : ''}>劇名 Z→A</option><option value="episodes_desc"${workFilterState.sort === 'episodes_desc' ? ' selected' : ''}>集數多→少</option></select>
  ${workFilterState.type || workFilterState.platform || workFilterState.rating || workFilterState.relation ? '<span class="work-filter-chip">已套用篩選</span>' : ''}</div>
  <div id="filterPanel" class="filter-panel"><div class="filter-grid">
  <div><label>作品類型</label><select onchange="workFilterState.type=this.value;renderHistoryPage()"><option value="">全部</option>${types.map(x => `<option${workFilterState.type === x ? ' selected' : ''}>${workFilterEsc(x)}</option>`).join('')}</select></div>
  <div><label>播放平台</label><select onchange="workFilterState.platform=this.value;renderHistoryPage()"><option value="">全部</option>${platforms.map(x => `<option${workFilterState.platform === x ? ' selected' : ''}>${workFilterEsc(x)}</option>`).join('')}</select></div>
  <div><label>評價</label><select onchange="workFilterState.rating=this.value;renderHistoryPage()"><option value="">全部</option>${['!', '#', '@', '@@'].map(x => `<option${workFilterState.rating === x ? ' selected' : ''}>${x}</option>`).join('')}</select></div>
  <div><label>關聯狀態</label><select onchange="workFilterState.relation=this.value;renderHistoryPage()"><option value="">全部</option><option value="source"${workFilterState.relation === 'source' ? ' selected' : ''}>📚 同原作</option><option value="script"${workFilterState.relation === 'script' ? ' selected' : ''}>🎬 同劇本／翻拍</option><option value="similar"${workFilterState.relation === 'similar' ? ' selected' : ''}>🧬 劇情相似</option><option value="none"${workFilterState.relation === 'none' ? ' selected' : ''}>尚無關聯</option></select></div>
  </div><div style="margin-top:12px;display:flex;justify-content:flex-end"><button type="button" class="secondary" onclick="workFilterState.type='';workFilterState.platform='';workFilterState.rating='';workFilterState.relation='';renderHistoryPage()">清除篩選</button></div></div>`;
}

let batchSelectedWorks = new Set();

function batchFilteredWorks() {
  const q = ($('#historyPageSearch')?.value || '').trim().toLowerCase();
  return filteredWorks(historyData).filter(h => JSON.stringify(h).toLowerCase().includes(q));
}

function updateBatchBar() {
  const count = batchSelectedWorks.size,
    visible = batchFilteredWorks();
  if ($('#selectedCount')) $('#selectedCount').textContent = `已選 ${count} 筆`;
  // Batch actions only appear once something is selected.
  $('.batch-batchbar')?.classList.toggle('has-selection', count > 0);
  ['#batchEdit', '#batchTraditionalize', '#batchExport', '#batchDelete'].forEach(s => {
    if ($(s)) $(s).disabled = !count;
  });
  if ($('#selectAllWorks')) {
    const n = visible.filter(w => batchSelectedWorks.has(w.id)).length;
    $('#selectAllWorks').checked = !!visible.length && n === visible.length;
    $('#selectAllWorks').indeterminate = n > 0 && n < visible.length;
  }
}

function selectedWorks() {
  return historyData.filter(w => batchSelectedWorks.has(w.id));
}

function fieldLabel(field) {
  return (
    {
      work_format: '作品形式',
      creationSource: '創作來源',
      platform: '網路播放平台',
      source_type: '來源類型',
      cast_role: '演出／參與類型',
      rating: '評價',
      version_name: '版本名稱'
    }[field] || field
  );
}

function renderBatchValue() {
  const field = $('#batchField')?.value || 'work_format';
  const host = $('#batchValueHost');
  if (!host) return;
  if (field === 'work_format') {
    host.innerHTML = `<select id="batchValue" class="textbox">
      <option value="微短劇">微短劇</option><option value="電視劇">電視劇</option><option value="網路劇">網路劇</option>
      <option value="電影">電影</option><option value="動畫">動畫</option><option value="綜藝／實境">綜藝／實境</option><option value="其他">其他</option>
    </select>`;
  } else if (field === 'cast_role') {
    host.innerHTML = `<select id="batchValue" class="textbox">
      <option value="主演">主演</option><option value="配音">配音</option><option value="演出">演出</option><option value="其他">其他</option>
    </select>`;
  } else if (field === 'rating') {
    host.innerHTML = `<select id="batchValue" class="textbox">
      <option value="!">虐心 !</option><option value="#">尚可 #</option><option value="@">好看 @</option><option value="@@">很好看 @@</option>
    </select>`;
  } else {
    const placeholders = {
      creationSource: '例如：改編作品／原創劇本',
      platform: '例如：愛奇藝、抖音',
      source_type: '例如：手動／批次掃描',
      version_name: '例如：動畫版／2026版'
    };
    host.innerHTML = `<input id="batchValue" class="textbox" placeholder="${placeholders[field] || '輸入新值'}">`;
  }
  $('#batchValue')?.addEventListener('input', renderBatchPreview);
  $('#batchValue')?.addEventListener('change', renderBatchPreview);
  renderBatchPreview();
}

function renderBatchPreview() {
  const selected = selectedWorks(),
    field = $('#batchField')?.value || 'work_format';
  const value = $('#batchValue')?.value ?? '';
  const box = $('#batchPreview');
  if (!box) return;
  box.innerHTML = `<b>即將修改 ${selected.length} 筆作品</b><br>欄位：${esc(fieldLabel(field))}<br>新值：${esc(value || '（尚未輸入）')}<br><span class="meta">只會修改此欄位，其餘作品資料不變。</span>`;
}

function openBatchEdit() {
  const selected = selectedWorks();
  if (!selected.length) return;
  $('#batchEditSummary').textContent = `已選 ${selected.length} 筆作品`;
  $('#batchField').value = 'work_format';
  renderBatchValue();
  $('#batchEditModal').classList.add('show');
  $('#batchEditModal').setAttribute('aria-hidden', 'false');
}

function closeBatchEdit() {
  $('#batchEditModal').classList.remove('show');
  $('#batchEditModal').setAttribute('aria-hidden', 'true');
}

function applyBatchEdit() {
  const selected = selectedWorks();
  if (!selected.length) return closeBatchEdit();
  const field = $('#batchField').value;
  let value = String($('#batchValue')?.value ?? '').trim();
  if (!value) {
    showToast('請輸入或選擇新值');
    return;
  }
  if (field === 'work_format') value = normalizeFormat(value);
  if (!confirm(`確定將 ${selected.length} 筆作品的「${fieldLabel(field)}」統一修改為「${value}」？`)) return;

  selected.forEach(w => {
    if (field === 'rating') {
      w.ratings = [value];
      w.rating = value;
    } else {
      w[field] = value;
    }
    if (field === 'work_format' && value === '動畫' && (!w.cast_role || w.cast_role === '主演')) {
      // 動畫批次改形式時，不強迫改身分；僅在完全未設定時補配音。
      if (!w.cast_role) w.cast_role = '配音';
    }
    syncWorkAttributeCodes(w);
    w.updated_at = new Date().toISOString();
  });

  saveData();
  renderHistoryPage();
  renderRecent();
  renderStoriesPage();
  renderRelationDashboard();
  renderSystemPage();
  closeBatchEdit();
  showToast(`已批次修改 ${selected.length} 筆作品`);
}

function exportSelected() {
  const selected = historyData.filter(w => batchSelectedWorks.has(w.id));
  if (!selected.length) return;
  const data = {
    app: '短劇典藏庫',
    type: 'selected_works',
    version: '2.13.0 Beta',
    created_at: new Date().toISOString(),
    works: selected
  };
  downloadFile(`短劇典藏庫_選取作品_${dateStamp()}.json`, JSON.stringify(data, null, 2), 'application/json');
  showToast(`已匯出 ${selected.length} 筆作品`);
}

function traditionalizeSelected() {
  const selected = historyData.filter(w => batchSelectedWorks.has(w.id));
  if (!selected.length) return;
  selected.forEach(w => {
    ['title', 'alias', 'original_work', 'originalTitle'].forEach(k => {
      if (w[k]) w[k] = forceTraditionalText(w[k]);
    });
    if (Array.isArray(w.actors)) w.actors = w.actors.map(forceTraditionalText);
  });
  saveData();
  renderHistoryPage();
  renderRecent();
  showToast(`已繁體化 ${selected.length} 筆作品`);
}

function deleteSelected() {
  const selected = historyData.filter(w => batchSelectedWorks.has(w.id));
  if (!selected.length) return;
  if (!confirm(`即將刪除選取的 ${selected.length} 筆作品。此操作無法復原，確定繼續？`)) return;
  const ids = new Set(selected.map(w => w.id));
  historyData = historyData.filter(w => !ids.has(w.id));
  historyData.forEach(w =>
    ['sameOriginal', 'sameScript', 'similarPlot'].forEach(k => {
      if (Array.isArray(w[k])) w[k] = w[k].filter(id => !ids.has(id));
    })
  );
  storyGroups = (storyGroups || [])
    .map(g => ({ ...g, workIds: (g.workIds || []).filter(id => !ids.has(id)) }))
    .filter(g => g.workIds.length);
  saveStoryGroups();
  saveData();
  batchSelectedWorks.clear();
  renderRecent();
  renderHistoryPage();
  renderStoriesPage();
  renderRelationDashboard();
  renderSystemPage();
  showToast(`已刪除 ${selected.length} 筆作品`);
}

function renderHistoryTable(works) {
  const search = $('#historyPageSearch');
  const q = (search?.value || '').trim().toLowerCase();
  const rows = works
    .map(h => ({ h, i: historyData.indexOf(h) }))
    .filter(x => JSON.stringify(x.h).toLowerCase().includes(q));
  $('#historyPageCount').textContent = `${rows.length} / ${historyData.length} 筆`;
  $('#historyPageTable').innerHTML =
    `${workFilterToolbar()}<table class="table"><thead><tr><th class="work-check-cell">選取</th><th>劇名</th><th>形式</th><th>主演組合</th><th>集數</th><th>版本</th><th>評價</th><th>影音</th><th>關聯</th><th>更新時間</th><th>操作</th></tr></thead><tbody>${rows
      .map(
        x => `
    <tr><td class="work-check-cell"><input type="checkbox" class="work-check" data-id="${x.h.id}" ${batchSelectedWorks.has(x.h.id) ? 'checked' : ''}></td><td><button class="work-title-link hp-view" data-id="${x.h.id}" type="button">${esc(x.h.title || '')}</button></td>
    <td>${x.h.work_format ? `<span class="format-badge">${esc(x.h.work_format)}</span>` : '—'}</td>
    <td>${esc(
      getWorkActors(x.h)
        .map(a => a.name)
        .join(' × ')
    )}</td>
    <td>${esc(x.h.episode || x.h.episodes || '—')}</td>
    <td>${esc(x.h.version_name || '—')}</td>
    <td>${esc(x.h.rating || '')}</td>
    <td>${x.h.watch_progress?.last_watched_at ? `<button class="primary hp-resume" data-id="${x.h.id}" type="button">▶ 續播 ${Math.round(Math.max(0, Math.min(100, Number(x.h.watch_progress.percent) || 0)))}%</button>` : workMedia(x.h).some(m => m.enabled) ? `<button class="primary media-play-btn hp-play" data-id="${x.h.id}" type="button">▶ ${workMedia(x.h).filter(m => m.enabled).length}</button>` : '<button class="ghost hp-media" data-id="' + x.h.id + '" type="button">＋ 設定</button>'}</td>
    <td>${(() => {
      const c = workRelationCounts(x.h);
      if (!c.total) return '<span class="history-relation-empty">—</span>';
      return `<div class="history-relations">
        ${c.source ? `<button type="button" class="history-relation-badge hp-rel" data-id="${x.h.id}" title="同原作族群共 ${c.source} 部（含本作）">📚${c.source}</button>` : ''}
        ${c.script ? `<button type="button" class="history-relation-badge hp-rel" data-id="${x.h.id}" title="同劇本／翻拍族群共 ${c.script} 部（含本作）">🎬${c.script}</button>` : ''}
        ${c.similar ? `<button type="button" class="history-relation-badge hp-rel" data-id="${x.h.id}" title="劇情相似族群共 ${c.similar} 部（含本作）">🧬${c.similar}</button>` : ''}
      </div>`;
    })()}</td>
    <td>${x.h.updated_at ? new Date(x.h.updated_at).toLocaleString() : x.h.time ? new Date(x.h.time).toLocaleString() : '—'}</td>
    <td><button class="ghost hp-load" data-i="${x.i}">載入工作台</button> <span class="more-wrap"><button class="ghost hp-more" data-id="${x.h.id}" data-i="${x.i}" type="button">⋯</button><span class="more-menu"><button class="hp-more-edit" data-id="${x.h.id}" type="button">編輯作品</button><button class="hp-copy" data-i="${x.i}" type="button">複製命名</button><button class="hp-del danger-text" data-i="${x.i}" type="button">刪除作品</button></span></span></td></tr>`
      )
      .join('')}</tbody></table>`;
  $$('.work-check').forEach(c =>
    c.addEventListener('change', () => {
      c.checked ? batchSelectedWorks.add(c.dataset.id) : batchSelectedWorks.delete(c.dataset.id);
      updateBatchBar();
    })
  );
  updateBatchBar();
  $$('.hp-view').forEach(b => b.addEventListener('click', () => openWorkView(b.dataset.id)));
  $$('.hp-play').forEach(b => b.addEventListener('click', () => playWork(b.dataset.id, 0)));
  $$('.hp-resume').forEach(b => b.addEventListener('click', () => resumeWork(b.dataset.id)));
  $$('.hp-media').forEach(b =>
    b.addEventListener('click', () => {
      openWorkView(b.dataset.id);
      setTimeout(() => switchWorkViewTab('media'), 0);
    })
  );
  $$('.hp-rel').forEach(b =>
    b.addEventListener('click', e => {
      e.stopPropagation();
      showRelationPreview(b.dataset.id, b);
    })
  );
  $$('.hp-edit').forEach(b => b.addEventListener('click', () => openWorkDetail(b.dataset.id)));
  $$('.hp-more-edit').forEach(b => b.addEventListener('click', () => openWorkDetail(b.dataset.id)));
  $$('.hp-more').forEach(b =>
    b.addEventListener('click', e => {
      e.stopPropagation();
      const wrap = b.closest('.more-wrap');
      $$('.more-wrap.open').forEach(x => {
        if (x !== wrap) x.classList.remove('open');
      });
      wrap.classList.toggle('open');
    })
  );
  $$('.hp-load').forEach(b =>
    b.addEventListener('click', () => {
      loadHistory(Number(b.dataset.i));
      switchPage('home');
    })
  );
  $$('.hp-copy').forEach(b =>
    b.addEventListener('click', async () => {
      const h = historyData[Number(b.dataset.i)];
      if (h) {
        await copyText(h.output || '');
        showToast('歷史結果已複製');
      }
    })
  );
  $$('.hp-del').forEach(b =>
    b.addEventListener('click', () => {
      const i = Number(b.dataset.i);
      if (confirm('確定刪除這筆異動紀錄？')) {
        historyData.splice(i, 1);
        saveData();
        renderRecent();
        renderHistoryPage();
        renderSystemPage();
      }
    })
  );
}

let posterUrls = [];

function renderOverview() {
  const incomplete = historyData.filter(
    w => !w.title || !getWorkActors(w).length || !(w.episode || w.episodes) || !w.work_format
  ).length;
  const values = {
    homeWorks: historyData.length,
    homeActors: actors.length,
    homeIncomplete: incomplete,
    homePosters: historyData.filter(w => w.poster_image_id).length
  };
  Object.entries(values).forEach(([id, value]) => {
    const el = document.getElementById(id);
    if (el) el.textContent = value;
  });
}

async function hydratePosters() {
  posterUrls.forEach(URL.revokeObjectURL);
  posterUrls = [];
  for (const img of $$('#workCards img[data-image-id]')) {
    const rec = await imageGet(img.dataset.imageId).catch(() => null);
    if (!rec) continue;
    const url = URL.createObjectURL(rec.thumb || rec.blob);
    posterUrls.push(url);
    img.src = url;
    img.hidden = false;
    img.previousElementSibling?.remove();
  }
}

function renderCards(rows) {
  const host = $('#workCards');
  if (!host) return;
  host.innerHTML = rows.length
    ? rows
        .map(x => {
          const w = x.h,
            cast = getWorkActors(w)
              .map(a => a.name)
              .join(' × '),
            media = workMedia(w).filter(m => m.enabled).length,
            rel = workRelationCounts(w);
          const relBadges = rel.total
            ? `<div class="card-relations">
      ${rel.source ? `<button type="button" class="history-relation-badge card-rel" data-id="${esc(w.id)}" title="同原作族群共 ${rel.source} 部（含本作）">📚${rel.source}</button>` : ''}
      ${rel.script ? `<button type="button" class="history-relation-badge card-rel" data-id="${esc(w.id)}" title="同劇本／翻拍族群共 ${rel.script} 部（含本作）">🎬${rel.script}</button>` : ''}
      ${rel.similar ? `<button type="button" class="history-relation-badge card-rel" data-id="${esc(w.id)}" title="劇情相似族群共 ${rel.similar} 部（含本作）">🧬${rel.similar}</button>` : ''}
    </div>`
            : '';
          const watch = w.watch_progress || {},
            pct = Math.max(0, Math.min(100, Number(watch.percent) || 0));
          return `<article class="card-wrap"><input class="card-select" type="checkbox" data-id="${esc(w.id)}" ${batchSelectedWorks.has(w.id) ? 'checked' : ''}><div class="work-card"><div class="library-poster card-open" data-id="${esc(w.id)}"><span>🎬</span>${resolveWorkHeroImage(w) ? `<img data-image-id="${esc(resolveWorkHeroImage(w))}" alt="${esc(w.title || '作品封面')}" hidden>` : ''}</div><div class="card-body"><div class="card-title card-open" data-id="${esc(w.id)}">${esc(w.title || '未命名作品')}</div><div class="card-meta">${esc(cast || '尚未設定主演')}<br>${esc(w.episode || w.episodes || '—')} 集 · ${w.updated_at ? new Date(w.updated_at).toLocaleDateString() : '—'}</div><div class="card-badges">${w.work_format ? `<span class="format-badge">${esc(w.work_format)}</span>` : ''}${w.rating ? `<span class="player-badge">${esc(w.rating)}</span>` : ''}${media ? `<span class="player-badge">▶ ${media}</span>` : ''}${watch.last_watched_at ? `<span class="progress-badge">${watch.completed ? '✓ 已看完' : `續播 ${Math.round(pct)}%`}</span>` : ''}${relBadges}</div><div class="card-actions">${watch.last_watched_at ? `<button class="primary watch-resume" data-id="${esc(w.id)}">▶ 續播</button>` : media ? `<button class="primary card-play" data-id="${esc(w.id)}">▶ 播放</button>` : `<button class="ghost card-media" data-id="${esc(w.id)}">＋ 影音</button>`}<button class="ghost card-load" data-i="${x.i}">載入工作台</button><span class="more-wrap"><button class="ghost hp-more" type="button" aria-label="更多作品操作">⋯</button><span class="more-menu"><button class="card-edit" data-id="${esc(w.id)}" type="button">編輯作品</button><button class="card-copy" data-i="${x.i}" type="button">複製命名</button><button class="card-del danger-text" data-i="${x.i}" type="button">刪除作品</button></span></span></div></div></div></article>`;
        })
        .join('')
    : '<div class="image-empty" style="grid-column:1/-1">沒有符合條件的作品。</div>';
  $$('.card-open').forEach(b => b.addEventListener('click', () => openWorkView(b.dataset.id)));
  $$('.card-play').forEach(b => b.addEventListener('click', () => playWork(b.dataset.id, 0)));
  $$('.watch-resume').forEach(b => b.addEventListener('click', () => resumeWork(b.dataset.id)));
  $$('.card-media').forEach(b =>
    b.addEventListener('click', () => {
      openWorkView(b.dataset.id);
      setTimeout(() => switchWorkViewTab('media'), 0);
    })
  );
  $$('.card-edit').forEach(b => b.addEventListener('click', () => openWorkDetail(b.dataset.id)));
  $$('.card-rel').forEach(b =>
    b.addEventListener('click', e => {
      e.stopPropagation();
      showRelationPreview(b.dataset.id, b);
    })
  );
  $$('.card-load').forEach(b =>
    b.addEventListener('click', () => {
      loadHistory(Number(b.dataset.i));
      switchPage('home');
    })
  );
  $$('.card-copy').forEach(b =>
    b.addEventListener('click', async () => {
      const h = historyData[Number(b.dataset.i)];
      if (h) {
        await copyText(h.output || '');
        showToast('歷史結果已複製');
      }
    })
  );
  $$('.card-del').forEach(b =>
    b.addEventListener('click', () => {
      const i = Number(b.dataset.i);
      if (confirm('確定刪除這筆異動紀錄？')) {
        historyData.splice(i, 1);
        saveData();
        renderRecent();
        renderHistoryPage();
        renderSystemPage();
      }
    })
  );
  $$('#workCards .hp-more').forEach(b =>
    b.addEventListener('click', e => {
      e.stopPropagation();
      const wrap = b.closest('.more-wrap');
      $$('.more-wrap.open').forEach(x => {
        if (x !== wrap) x.classList.remove('open');
      });
      wrap.classList.toggle('open');
    })
  );
  $$('.card-select').forEach(c =>
    c.addEventListener('change', () => {
      c.checked ? batchSelectedWorks.add(c.dataset.id) : batchSelectedWorks.delete(c.dataset.id);
      updateBatchBar();
    })
  );
  hydratePosters();
}

function libraryInit() {
  $('#cardsView')?.addEventListener('click', () => {
    settings.work_view = 'cards';
    saveData();
    renderHistoryPage();
  });
  $('#tableView')?.addEventListener('click', () => {
    settings.work_view = 'table';
    saveData();
    renderHistoryPage();
  });
  $$('[data-home-go]').forEach(el => el.addEventListener('click', () => switchPage(el.dataset.homeGo)));
  renderOverview();
}

let historyPage = 1,
  lastQuery = '',
  lastProgressSave = 0;

function pageSize() {
  const n = Number(settings.work_page_size) || 50;
  return [10, 20, 50, 100].includes(n) ? n : 50;
}

function filteredRows() {
  const q = ($('#historyPageSearch')?.value || '').trim().toLowerCase();
  if (q !== lastQuery) {
    historyPage = 1;
    lastQuery = q;
  }
  return filteredWorks(historyData)
    .map(h => ({ h, i: historyData.indexOf(h) }))
    .filter(x => JSON.stringify(x.h).toLowerCase().includes(q));
}

function libraryPageRows(rows) {
  const size = pageSize(),
    pages = Math.max(1, Math.ceil(rows.length / size));
  historyPage = Math.max(1, Math.min(pages, historyPage));
  return rows.slice((historyPage - 1) * size, historyPage * size);
}

function goToPage(page, pages) {
  historyPage = Math.max(1, Math.min(pages, Number(page) || 1));
  renderHistoryPage();
  scrollTo({ top: 0, behavior: 'smooth' });
}

function changePageSize(size) {
  settings.work_page_size = Number(size);
  historyPage = 1;
  saveData();
  renderHistoryPage();
  if ($('#settingWorkPageSize')) $('#settingWorkPageSize').value = String(pageSize());
  scrollTo({ top: 0, behavior: 'smooth' });
}

function renderPager(total) {
  const hosts = [$('#historyPagerTop'), $('#historyPager')].filter(Boolean),
    size = pageSize(),
    pages = Math.max(1, Math.ceil(total / size)),
    start = total ? (historyPage - 1) * size + 1 : 0,
    end = Math.min(total, historyPage * size),
    pageOptions = Array.from(
      { length: pages },
      (_, i) => `<option value="${i + 1}" ${i + 1 === historyPage ? 'selected' : ''}>第 ${i + 1} 頁</option>`
    ).join(''),
    sizeOptions = [10, 20, 50, 100]
      .map(n => `<option value="${n}" ${n === size ? 'selected' : ''}>${n}</option>`)
      .join('');
  hosts.forEach((host, i) => {
    // With a single page only the top bar is shown, without page navigation.
    host.classList.toggle('single-page', pages <= 1);
    host.hidden = i > 0 && pages <= 1;
    host.innerHTML = `<span class="meta">顯示 ${start}–${end}／${total} 筆</span><div class="pager-actions"><label class="size-control">每頁顯示 <select class="size-select" aria-label="每頁顯示筆數">${sizeOptions}</select> 筆</label><span class="pager-nav"><button class="ghost" data-page-dir="prev" type="button" ${historyPage <= 1 ? 'disabled' : ''}>← 上一頁</button><select class="page-select" aria-label="選擇作品頁面">${pageOptions}</select><b>／ 共 ${pages} 頁</b><button class="ghost" data-page-dir="next" type="button" ${historyPage >= pages ? 'disabled' : ''}>下一頁 →</button></span></div>`;
    host.querySelector('[data-page-dir="prev"]').onclick = () => goToPage(historyPage - 1, pages);
    host.querySelector('[data-page-dir="next"]').onclick = () => goToPage(historyPage + 1, pages);
    host.querySelector('.page-select').onchange = e => goToPage(e.target.value, pages);
    host.querySelector('.size-select').onchange = e => changePageSize(e.target.value);
  });
}

function renderHistoryPage() {
  const all = filteredRows(),
    pageRows = libraryPageRows(all);
  renderHistoryTable(pageRows.map(x => x.h));
  const cards = settings.work_view !== 'table',
    table = $('#historyPageTable'),
    grid = $('#workCards');
  if (table) table.hidden = cards;
  if (grid) grid.hidden = !cards;
  $('#cardsView')?.classList.toggle('active', cards);
  $('#tableView')?.classList.toggle('active', !cards);
  if (cards) renderCards(pageRows);
  if ($('#historyPageCount')) $('#historyPageCount').textContent = `${all.length} / ${historyData.length} 筆`;
  renderPager(all.length);
  renderOverview();
}

function initLibraryPaging() {
  if ($('#settingWorkPageSize')) {
    $('#settingWorkPageSize').value = String(pageSize());
    $('#settingWorkPageSize').onchange = e => {
      settings.work_page_size = Number(e.target.value);
      historyPage = 1;
      saveData();
      renderHistoryPage();
    };
  }
  if ($('#settingWatchProgress')) {
    $('#settingWatchProgress').checked = settings.watch_progress !== false;
    $('#settingWatchProgress').onchange = e => {
      settings.watch_progress = e.target.checked;
      saveData();
    };
  }
  $('#openPlayer')?.addEventListener('click', () => switchPage('player'));
  $('#manageImages')?.addEventListener('click', () => switchWorkViewTab('images'));
  $('#applyActorGender')?.addEventListener('click', applyActorGenders);
  const video = $('#playerVideo');
  if (video) {
    video.addEventListener('timeupdate', () => watchRecord(playerQueue[playerIndex]));
    video.addEventListener('ended', () => watchRecord(playerQueue[playerIndex], true, true));
    video.addEventListener('loadedmetadata', () => {
      const item = playerQueue[playerIndex],
        w = workById(item?.link?.workId),
        p = w?.watch_progress;
      if (
        p &&
        p.episode === Number(item?.link?.episode) &&
        p.seconds > 0 &&
        p.seconds < (video.duration || Infinity) * 0.95
      ) {
        video.currentTime = p.seconds;
        showToast(`已接續至 ${fmtTime(p.seconds)}`);
      }
      watchRecord(item, false, true);
    });
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) watchRecord(playerQueue[playerIndex], false, true);
    });
  }

  renderWatchCenter();
  renderHistoryPage();
}
