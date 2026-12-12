/* Work editor: format, seasons, creation source, actors, save/delete. */

function normalizeWorkSource(w) {
  if (!w) return w;
  if (!w.creationSource) {
    const old = String(w.originalTitle || w.original_work || w.original || w.originalWork || '').trim();
    if (!old || /^(—|-)$/.test(old)) {
      w.creationSource = '';
      w.originalTitle = '';
    } else if (/原創劇本|原创剧本|原創|原创/.test(old)) {
      w.creationSource = '原創劇本';
      w.originalTitle = '';
    } else {
      w.creationSource = '改編作品';
      w.originalTitle = old;
    }
  }
  if (w.originalTitle == null) w.originalTitle = '';
  if (w.storyRelationType == null) w.storyRelationType = '';
  if (w.sharedStorySummary == null) w.sharedStorySummary = '';
  return w;
}

function workSourceLabel(w) {
  normalizeWorkSource(w);
  return w.creationSource || (w.originalTitle ? '改編作品' : '—');
}

function bindActorCombo(comboId, inputId, menuId, hiddenId) {
  const combo = $(comboId),
    input = $(inputId),
    menu = $(menuId),
    hidden = $(hiddenId);
  if (!combo || !input || !menu || !hidden) return;

  const render = () => {
    const q = input.value.trim().toLowerCase();
    const rows = [...actors]
      .filter(a => {
        const aliases = Array.isArray(a.aliases) ? a.aliases : [];
        const hay = [a.name, ...aliases].join(' ').toLowerCase();
        return !q || hay.includes(q);
      })
      .sort((a, b) => Number(b.favorite) - Number(a.favorite) || a.name.localeCompare(b.name, 'zh-Hant'))
      .slice(0, 120);

    menu.innerHTML = rows.length
      ? rows
          .map(
            a =>
              `<div class="combo-item" data-id="${a.id}">${a.favorite ? '★ ' : ''}${esc(a.name)} <span class="meta">｜${a.gender === 'male' ? '男' : a.gender === 'female' ? '女' : '未分類'}</span></div>`
          )
          .join('')
      : '<div class="combo-empty">沒有符合的演員</div>';
    menu.querySelectorAll('.combo-item').forEach(item =>
      item.addEventListener('click', () => {
        const a = actorById(item.dataset.id);
        if (!a) return;
        hidden.value = a.id;
        input.value = a.name;
        combo.classList.remove('open');
      })
    );
  };

  input.addEventListener('focus', () => {
    combo.classList.add('open');
    render();
  });
  input.addEventListener('input', () => {
    hidden.value = '';
    combo.classList.add('open');
    render();
  });
  input.addEventListener('keydown', e => {
    const items = [...menu.querySelectorAll('.combo-item')];
    let idx = items.findIndex(x => x.classList.contains('active'));
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      idx = Math.min(items.length - 1, idx + 1);
      items.forEach(x => x.classList.remove('active'));
      if (items[idx]) {
        items[idx].classList.add('active');
        items[idx].scrollIntoView({ block: 'nearest' });
      }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      idx = Math.max(0, idx - 1);
      items.forEach(x => x.classList.remove('active'));
      if (items[idx]) {
        items[idx].classList.add('active');
        items[idx].scrollIntoView({ block: 'nearest' });
      }
    } else if (e.key === 'Enter') {
      const active = items[idx] || items[0];
      if (active) {
        e.preventDefault();
        active.click();
      }
    } else if (e.key === 'Escape') {
      combo.classList.remove('open');
    }
  });

  document.addEventListener('click', e => {
    if (!combo.contains(e.target)) combo.classList.remove('open');
  });
  render();
}

let editingWorkId = null;

let editingWorkRatings = [];

let editingActorId = null;

function populateActorSelect(select) {
  if (!select) return;
  select.innerHTML =
    '<option value="">選擇演員…</option>' +
    [...actors]
      .sort((a, b) => a.name.localeCompare(b.name, 'zh-Hant'))
      .map(
        a =>
          `<option value="${a.id}">${esc(a.name)}｜${a.gender === 'male' ? '男' : a.gender === 'female' ? '女' : '未分類'}</option>`
      )
      .join('');
}

function normalizeFormat(v) {
  const s = String(v || '').trim();
  if (!s) return '';
  if (/微短|短劇|短剧/.test(s)) return '微短劇';
  if (/電視|电视|長劇|长剧/.test(s)) return '電視劇';
  if (/網路劇|网络剧|網劇|网剧/.test(s)) return '網路劇';
  if (/電影|电影/.test(s)) return '電影';
  if (/動畫|动画/.test(s)) return '動畫';
  return s;
}

function inferFormat(d) {
  if (d.work_format) return normalizeFormat(d.work_format);
  const hay = [d.heading, d.work_type, d.episode_duration, d.platform].join(' ');
  if (/微短劇|微短剧|短劇版|短剧版/.test(hay)) return '微短劇';
  if (/電視長劇|电视长剧|電視劇|电视剧|長劇版|长剧版/.test(hay)) return '電視劇';
  if (/網路劇|网络剧|網劇|网剧/.test(hay)) return '網路劇';
  if (/電影|电影/.test(hay)) return '電影';
  const mins = String(d.episode_duration || '').match(/(\d+(?:\.\d+)?)\s*分/);
  if (mins) {
    const n = Number(mins[1]);
    if (n <= 5) return '微短劇';
    if (n >= 20) return '電視劇';
  }
  return '';
}

function renderSameTitleNotice() {
  const box = $('#sameTitleNotice');
  if (!box) return;
  const title = canonicalWorkTitle($('#workEditTitle')?.value || '');
  const format = normalizeFormat($('#workEditFormat')?.value || '');
  if (!title) {
    box.style.display = 'none';
    box.innerHTML = '';
    box.classList.remove('same-title-info', 'same-title-warn');
    return;
  }
  const matches = historyData.filter(
    w => w.id !== editingWorkId && canonicalWorkTitle(w.title || '') === title
  );
  if (!matches.length) {
    box.style.display = 'none';
    box.innerHTML = '';
    box.classList.remove('same-title-info', 'same-title-warn');
    return;
  }

  const sameFormat = format ? matches.filter(w => normalizeFormat(w.work_format || '') === format) : [];
  const differentFormat = format
    ? matches.filter(w => normalizeFormat(w.work_format || '') !== format)
    : matches;
  const hasSameFormat = !!sameFormat.length;

  box.style.display = 'block';
  box.classList.toggle('same-title-warn', hasSameFormat || !format);
  box.classList.toggle('same-title-info', !!format && !hasSameFormat);

  const rows = matches
    .map(w => {
      const wf = normalizeFormat(w.work_format || '') || '未標示形式';
      const cast = w.cast_role === '配音' || wf === '動畫' ? '配音' : '主演';
      return `• ${esc(wf)}｜${esc(
        getWorkActors(w)
          .map(a => a.name)
          .join(' × ') || `未填${cast}`
      )}｜${esc(w.premiere_date || '未填年份')}`;
    })
    .join('<br>');

  if (format && !hasSameFormat) {
    box.innerHTML = `ℹ️ 已存在 ${matches.length} 部同名《${esc(title)}》，但作品形式與目前資料不同。<br>${rows}<br>目前新增：<b>${esc(format)}</b>。將建立為獨立作品，不視為重複資料。`;
  } else if (format && hasSameFormat) {
    box.innerHTML = `⚠️ 已存在 ${matches.length} 部同名《${esc(title)}》，其中有 ${sameFormat.length} 部同樣是「${esc(format)}」。請確認是否為不同版本／季度／翻拍；系統仍不會自動覆蓋。<br>${rows}<br>目前新增：<b>${esc(format)}</b>`;
  } else {
    box.innerHTML = `⚠️ 資料庫已有 ${matches.length} 部同名《${esc(title)}》。請先選擇「作品形式」，系統才能判斷這是不同媒體版本或可能重複。<br>${rows}`;
  }
}

let editingSeasons = [];

function makeSeason(s, i = 0) {
  return {
    id: String(s?.id || makeId('season')),
    name: String(s?.name || `第${i + 1}季`).trim(),
    premiere: String(s?.premiere || '').trim(),
    episodes: String(s?.episodes || '').trim(),
    duration: String(s?.duration || '').trim(),
    platform: String(s?.platform || '').trim(),
    status: String(s?.status || '').trim()
  };
}

function renderSeasons() {
  const box = $('#seasonEditorList');
  if (!box) return;
  if (!editingSeasons.length) {
    box.innerHTML = '<div class="meta" style="padding:7px 0">單季作品可不建立季度資料；多季時再新增。</div>';
    return;
  }
  box.innerHTML = editingSeasons
    .map(
      (s, i) =>
        `<div class="season-card"><div class="season-top"><b>${esc(s.name || `第${i + 1}季`)}</b><button class="danger compact remove-season" data-i="${i}" type="button">刪除此季</button></div><div class="season-grid"><label>季別名稱<input class="textbox season-s" data-i="${i}" data-k="name" value="${esc(s.name)}"></label><label>首播時間<input class="textbox season-s" data-i="${i}" data-k="premiere" value="${esc(s.premiere)}"></label><label>集數<input class="textbox season-s" data-i="${i}" data-k="episodes" value="${esc(s.episodes)}"></label><label>每集時間<input class="textbox season-s" data-i="${i}" data-k="duration" value="${esc(s.duration)}"></label><label>平台<input class="textbox season-s" data-i="${i}" data-k="platform" value="${esc(s.platform)}"></label><label>狀態<input class="textbox season-s" data-i="${i}" data-k="status" value="${esc(s.status)}"></label></div></div>`
    )
    .join('');
  $$('.season-s').forEach(e =>
    e.addEventListener('input', () => (editingSeasons[+e.dataset.i][e.dataset.k] = e.value))
  );
  $$('.remove-season').forEach(b =>
    b.addEventListener('click', () => {
      editingSeasons.splice(+b.dataset.i, 1);
      renderSeasons();
    })
  );
}

function addSeason() {
  editingSeasons.push(makeSeason({ name: `第${editingSeasons.length + 1}季` }, editingSeasons.length));
  renderSeasons();
}

function seasonSummary(w) {
  const ss = (w.seasons || []).map(makeSeason);
  return ss.length
    ? ss
        .map(
          s =>
            `${s.name}${s.episodes ? `｜${s.episodes}` : ''}${s.premiere ? `｜${s.premiere}` : ''}${s.status ? `｜${s.status}` : ''}`
        )
        .join('；')
    : '—';
}

function seasonByName(r, n) {
  let s = r.seasons.find(x => x.name.replace(/\s/g, '') === n.replace(/\s/g, ''));
  if (!s) {
    s = makeSeason({ name: n }, r.seasons.length);
    r.seasons.push(s);
  }
  return s;
}

function parsePremieres(v, r) {
  v.split(/\s*[\/／]\s*(?=第\s*[一二三四五六七八九十百\d]+\s*季)/).forEach(p => {
    const m = p.match(/第\s*([一二三四五六七八九十百\d]+)\s*季\s*[：:]\s*(.+)/);
    if (m) seasonByName(r, `第${m[1]}季`).premiere = m[2].trim();
  });
}

function parseEpisodes(v, r) {
  [...v.matchAll(/第\s*([一二三四五六七八九十百\d]+)\s*季\s*(\d+)\s*集/g)].forEach(
    m => (seasonByName(r, `第${m[1]}季`).episodes = `${m[2]}集`)
  );
  const st = (v.match(/[（(]\s*(熱播中|連載中|连载中|完結|完结|已完結|已完结)\s*[）)]/) || [])[1] || '';
  if (st && r.seasons.length) r.seasons[r.seasons.length - 1].status = st;
}

function openWorkDetail(workId = null) {
  const targetId = typeof workId === 'object' && workId ? workId.id : workId;
  const targetWork =
    typeof workId === 'object' && workId ? workId : historyData.find(x => String(x.id) === String(targetId));
  if (targetWork) syncPrimaryPoster(targetWork);

  switchPage('work-detail');
  editingWorkId = targetId;
  if (!targetId) viewingWorkId = null;
  const w = targetId ? workById(targetId) : null;
  // Existing work: go back to its page. New work: go back to the library. Only existing works can be deleted.
  $('#workReturnViewBtn').hidden = !w;
  $('#workBackBtn').hidden = !!w;
  $('#workDetailHeading').textContent = w ? w.title : '新增作品';
  $('#workDetailId').textContent = w ? `Work ID：${w.id}` : '建立新的作品資料';
  $('#workEditTitle').value = w?.title || '';
  $('#workEditAliases').value = w?.aliases || '';
  $('#workEditFormat').value = w?.work_format || '';
  if ($('#workEditCastRole'))
    $('#workEditCastRole').value = w?.cast_role || (w?.work_format === '動畫' ? '配音' : '主演');
  editingSeasons = (w?.seasons || []).map(makeSeason);
  renderSeasons();
  $('#workEditType').value = resolveMultiAttributeDisplay('work_type', w?.workTypeCodes, w?.work_type) || '';
  normalizeWorkSource(w);
  normalizeExistingOriginalAuthor(w);
  $('#workEditCreationSource').value =
    resolveSingleAttributeDisplay('creation_source', w?.creationSourceCode, w?.creationSource) || '';
  $('#workEditOriginalWork').value = w?.originalTitle || w?.original_work || '';
  $('#workEditOriginalAuthor').value = w?.originalAuthor || w?.original_author || '';
  $('#workEditScreenwriter').value = w?.screenwriter || '';
  $('#workEditProductionCompany').value = w?.production_company || '';
  $('#workEditCountry').value = w?.country || '';
  $('#workEditLanguage').value = w?.language || '';
  $('#workEditSubtitles').value = w?.subtitles || '';
  $('#workEditDirectors').value = w?.directors || '';
  $('#workEditProducers').value = w?.producers || '';
  $('#workEditFilmingLocation').value = w?.filming_location || '';
  $('#workEditProductionStart').value = w?.production_start || '';
  $('#workEditProductionEnd').value = w?.production_end || '';
  $('#workEditFinaleDate').value = w?.finale_date || '';
  $('#workEditBroadcastCountry').value = w?.broadcast_country || '';
  $('#workEditBroadcastRecords').value = broadcastLines(w?.broadcast_records);
  $('#workEditRankingRecords').value = rankingLines(w?.ranking_records);
  $('#workEditFilingDate').value = w?.filing_date || '';
  $('#workEditProducingCompany').value = w?.producing_company || '';
  $('#workEditContractorCompany').value = w?.contractor_company || '';
  $('#workEditFilingTitle').value = w?.filing_title || '';
  $('#workEditFilingNumber').value = w?.filing_number || '';
  $('#workEditSynopsis').value = w?.synopsis || '';
  $('#workEditPlatform').value =
    resolveMultiAttributeDisplay('platform', w?.platformCodes, w?.platform) || '';
  $('#workEditPremiereDate').value = w?.premiere_date || '';
  $('#workEditEpisodeDuration').value = w?.episode_duration || '';
  $('#workEditEpisodes').value = w?.episode || w?.episodes || '';
  $('#workEditVersion').value = w?.version_name || '';
  $('#workEditPrefix').value = w?.prefix || w?.source_prefix || 'Multi Sub';
  $('#workEditSourceType').value =
    resolveSingleAttributeDisplay('source_type', w?.sourceTypeCode, w?.source_type) ||
    (w?.imported ? '批次掃描' : '手動');
  $('#workEditSourceName').value = w?.source_name || '';
  $('#workEditSourcePath').value = w?.source_path || '';
  $('#workEditNotes').value = w?.notes || '';
  $('#workEditTags').value = (w?.tags || []).join('，');

  editingWorkRatings = Array.isArray(w?.ratings) ? [...w.ratings] : w?.rating?.match(/@@|@|!|#/g) || ['@'];
  $$('#workEditRatings button').forEach(b =>
    b.classList.toggle('active', editingWorkRatings.includes(b.dataset.v))
  );
  $('#workDeleteBtn').hidden = !w;
  $('#workAddActorSelect').value = '';
  $('#workAddActorSearch').value = '';
  renderWorkActorsEditor(w);
  refreshAttributeConsumers();
  syncCreationSourceUI();
  renderSameTitleNotice();
  if (w) renderImages(w);
}

function renderWorkActorsEditor(work) {
  const actorIds = work ? work.actor_ids || [] : [];
  const root = $('#workActorsEditor');
  if (!root) return;
  root.innerHTML = actorIds.length
    ? `<div class="sort-help">拖曳左側把手調整順序，或使用 ↑／↓；作品總覽會依此順序顯示。</div>` +
      actorIds
        .map((id, i) => {
          const a = actorById(id);
          if (!a) return '';
          const meta = castMetaFor(work, a) || {};
          const castType = meta.cast_type || '';
          const roleName = meta.role_name && meta.role_name !== '未知' ? meta.role_name : '';
          const roleBio = String(meta.role_bio || '');
          const opts = (
            typeof CAST_TYPES !== 'undefined'
              ? CAST_TYPES
              : [
                  '',
                  '男主角',
                  '女主角',
                  '主角',
                  '男配角',
                  '女配角',
                  '配角',
                  '客串',
                  '特別出演',
                  '友情出演',
                  '其他'
                ]
          )
            .map(
              v =>
                `<option value="${esc(v)}"${v === castType ? ' selected' : ''}>${esc(v || '未設定定位')}</option>`
            )
            .join('');
          return `<div class="cast-row-compact sortable-cast" data-actor-id="${esc(a.id)}">
      <span class="cast-drag" draggable="true" data-id="${esc(a.id)}" title="拖曳調整順序" aria-label="拖曳 ${esc(a.name)} 調整順序">⠿</span>
      <button class="actor-link work-actor-link cast-person-compact" data-id="${esc(a.id)}" type="button">
        <b>${esc(a.name)}</b><span>${a.gender === 'male' ? '男' : a.gender === 'female' ? '女' : '未分類'}</span>
      </button>
      <select class="textbox cast-type" data-id="${esc(a.id)}" aria-label="${esc(a.name)}的演出定位">${opts}</select>
      <input class="textbox role-name" data-id="${esc(a.id)}" value="${esc(roleName)}" placeholder="飾演角色，例如：周言">
      <span class="cast-actions">
        <button class="ghost order-btn work-actor-up" data-id="${esc(a.id)}" type="button" title="上移" aria-label="將 ${esc(a.name)} 上移"${i === 0 ? ' disabled' : ''}>↑</button>
        <button class="ghost order-btn work-actor-down" data-id="${esc(a.id)}" type="button" title="下移" aria-label="將 ${esc(a.name)} 下移"${i === actorIds.length - 1 ? ' disabled' : ''}>↓</button>
        <button class="danger work-actor-remove" data-id="${esc(a.id)}" type="button">移除</button>
      </span>
      <details class="role-extra">
        <summary>角色介紹與角色圖（選填）</summary>
        <label>角色介紹<textarea class="textbox role-bio" data-id="${esc(a.id)}" placeholder="有公開資料時再填寫；留白不會顯示在作品頁">${esc(roleBio)}</textarea></label>
        <div class="role-image-tools"><div class="role-image-preview">${meta.role_image_id ? `<img data-role-image-id="${esc(meta.role_image_id)}" alt="角色圖" hidden>` : '尚無圖片'}</div><input class="role-image-input" data-id="${esc(a.id)}" type="file" accept="image/jpeg,image/png,image/webp" hidden><button class="ghost role-image-pick" data-id="${esc(a.id)}" type="button">選擇角色圖</button>${meta.role_image_id ? `<button class="danger role-image-remove" data-id="${esc(a.id)}" type="button">移除角色圖</button>` : ''}</div>
      </details>
    </div>`;
        })
        .join('')
    : '<div class="meta">—</div>';

  $$('.work-actor-link', root).forEach(b => b.addEventListener('click', () => openActorDetail(b.dataset.id)));
  $$('.cast-type', root).forEach(el =>
    el.addEventListener('change', () => {
      const a = actorById(el.dataset.id);
      if (!a) return;
      setCastMeta(work, a, { cast_type: el.value, source: 'manual', status: 'confirmed' });
    })
  );
  $$('.role-name', root).forEach(el =>
    el.addEventListener('input', () => {
      const a = actorById(el.dataset.id);
      if (!a) return;
      setCastMeta(work, a, { role_name: el.value.trim(), source: 'manual', status: 'confirmed' });
    })
  );
  $$('.role-bio', root).forEach(el =>
    el.addEventListener('input', () => {
      const a = actorById(el.dataset.id);
      if (a) setCastMeta(work, a, { role_bio: el.value, source: 'manual', status: 'confirmed' });
    })
  );
  $$('.role-image-pick', root).forEach(b =>
    b.addEventListener('click', () =>
      root.querySelector(`.role-image-input[data-id="${CSS.escape(b.dataset.id)}"]`)?.click()
    )
  );
  $$('.role-image-input', root).forEach(input =>
    input.addEventListener('change', () => {
      const a = actorById(input.dataset.id);
      if (a && input.files?.[0]) setRoleImage(work, a, input.files[0]);
    })
  );
  $$('.role-image-remove', root).forEach(b =>
    b.addEventListener('click', () => {
      const a = actorById(b.dataset.id);
      if (a) removeRoleImage(work, a);
    })
  );
  hydrateRoleImages(root);
  const persistOrder = () => {
    if (!work) return;
    syncWorkLegacyFields(work);
    work.updated_at = new Date().toISOString();
    saveData();
    renderHistoryPage();
  };
  const move = (id, delta) => {
    const ids = work?.actor_ids || [],
      from = ids.indexOf(id),
      to = from + delta;
    if (from < 0 || to < 0 || to >= ids.length) return;
    [ids[from], ids[to]] = [ids[to], ids[from]];
    persistOrder();
    renderWorkActorsEditor(work);
    showToast('演員順序已更新');
  };
  $$('.work-actor-up', root).forEach(b => b.addEventListener('click', () => move(b.dataset.id, -1)));
  $$('.work-actor-down', root).forEach(b => b.addEventListener('click', () => move(b.dataset.id, 1)));
  let draggedActorId = '';
  $$('.cast-drag', root).forEach(handle =>
    handle.addEventListener('dragstart', e => {
      draggedActorId = handle.dataset.id;
      handle.closest('.sortable-cast')?.classList.add('dragging');
      if (e.dataTransfer) {
        e.dataTransfer.effectAllowed = 'move';
        e.dataTransfer.setData('text/plain', draggedActorId);
      }
    })
  );
  $$('.sortable-cast', root).forEach(row => {
    row.addEventListener('dragover', e => {
      e.preventDefault();
      if (row.dataset.actorId !== draggedActorId) row.classList.add('drag-over');
    });
    row.addEventListener('dragleave', () => row.classList.remove('drag-over'));
    row.addEventListener('drop', e => {
      e.preventDefault();
      row.classList.remove('drag-over');
      const source = draggedActorId || e.dataTransfer?.getData('text/plain') || '',
        target = row.dataset.actorId;
      const ids = work?.actor_ids || [],
        from = ids.indexOf(source),
        to = ids.indexOf(target);
      if (from < 0 || to < 0 || from === to) return;
      const [moved] = ids.splice(from, 1);
      ids.splice(to, 0, moved);
      persistOrder();
      renderWorkActorsEditor(work);
      showToast('演員順序已更新');
    });
  });
  $$('.cast-drag', root).forEach(handle =>
    handle.addEventListener('dragend', () => {
      $$('.sortable-cast', root).forEach(row => row.classList.remove('dragging', 'drag-over'));
      draggedActorId = '';
    })
  );
  $$('.work-actor-remove', root).forEach(b =>
    b.addEventListener('click', () => {
      const w = workById(editingWorkId);
      if (!w) return;
      w.actor_ids = (w.actor_ids || []).filter(id => id !== b.dataset.id);
      if (Array.isArray(w.cast_meta))
        w.cast_meta = w.cast_meta.filter(m => String(m.actor_id || '') !== String(b.dataset.id));
      renderWorkActorsEditor(w);
    })
  );
}

function splitOriginalAuthorText(value) {
  const raw = String(value || '').trim();
  if (!raw) return { title: '', author: '' };
  let title = raw,
    author = '';
  const patterns = [
    /[（(]\s*(?:原作者|作者|作家)\s*[：:]\s*([^）)]+)\s*[）)]\s*$/,
    /\s+(?:原作者|作者|作家)\s*[：:]\s*(.+)$/,
    /(?:原作者|作者|作家)\s*[：:]\s*(.+)$/
  ];
  for (const re of patterns) {
    const m = title.match(re);
    if (m) {
      author = m[1].trim();
      title = title
        .replace(m[0], '')
        .trim()
        .replace(/[，,；;、\-–—]+$/, '')
        .trim();
      break;
    }
  }
  return { title, author };
}

function normalizeExistingOriginalAuthor(w) {
  if (!w) return;
  const existing = String(w.originalAuthor || w.original_author || '').trim();
  if (existing) {
    w.originalAuthor = canonicalDbText(existing);
    w.original_author = w.originalAuthor;
    return;
  }
  const raw = String(w.originalTitle || w.original_work || '').trim();
  const parsed = splitOriginalAuthorText(raw);
  if (parsed.author) {
    w.originalAuthor = canonicalDbText(parsed.author);
    w.original_author = w.originalAuthor;
    w.originalTitle = parsed.title;
    w.original_work = parsed.title;
  }
}

function syncCreationSourceUI() {
  const source = $('#workEditCreationSource');
  const original = $('#workEditOriginalWork');
  const author = $('#workEditOriginalAuthor');
  const screenwriter = $('#workEditScreenwriter');
  if (!source || !original) return;
  const rule = creationSourceRule(source.value);
  const originalMode = rule?.originalMode || (source.value === '原創劇本' ? 'none' : 'optional');
  const authorMode = rule?.authorMode || 'none';
  const authorLabel = rule?.authorLabel || '原作者／作者';
  const screenwriterMode = rule?.screenwriterMode || 'show';

  const noOriginal = originalMode === 'none';
  original.disabled = noOriginal;
  original.required = originalMode === 'required';
  if (noOriginal) original.value = '';
  original.placeholder = noOriginal
    ? '此創作來源不使用原作名稱'
    : originalMode === 'required'
      ? '必填，例如：《機長先生，雷雨請繞飛》'
      : '選填，例如：《機長先生，雷雨請繞飛》';
  $('#workOriginalRequired').textContent =
    originalMode === 'required' ? '（必填）' : originalMode === 'optional' ? '（選填）' : '（不使用）';
  $('#workOriginalField').style.opacity = noOriginal ? '.6' : '1';

  if (author) {
    const noAuthor = authorMode === 'none';
    author.disabled = noAuthor;
    author.required = authorMode === 'required';
    if (noAuthor) author.value = '';
    $('#workOriginalAuthorField').style.display = noAuthor ? 'none' : 'block';
    $('#workOriginalAuthorLabel').textContent = authorLabel;
    $('#workOriginalAuthorRequired').textContent = authorMode === 'required' ? '（必填）' : '（選填）';
    author.placeholder = `例如：${authorLabel === '漫畫作者' ? '某某漫畫家' : '三棵里'}`;
  }

  if (screenwriter) {
    const show = screenwriterMode !== 'hide';
    $('#workScreenwriterField').style.display = show ? 'block' : 'none';
    if (!show) screenwriter.value = '';
  }
}

function saveWorkDetail() {
  const title = canonicalWorkTitle($('#workEditTitle').value);
  if (!title) return showToast('請輸入劇名');
  let w = editingWorkId ? workById(editingWorkId) : null;
  if (!w) {
    w = {
      id: makeId('work'),
      actor_ids: [],
      created_at: new Date().toISOString(),
      source_type: '手動',
      aliases: '',
      work_type: '',
      original_work: '',
      platform: '',
      premiere_date: '',
      episode_duration: ''
    };
    historyData.unshift(w);
    editingWorkId = w.id;
  }
  w.title = title;
  w.aliases = $('#workEditAliases').value.trim();
  w.work_format = normalizeFormat($('#workEditFormat').value);
  w.cast_role = w.cast_role || (w?.work_format === '動畫' ? '配音' : '主演');
  w.seasons = editingSeasons.map(makeSeason);
  w.work_type = $('#workEditType').value.trim();
  w.original_work = $('#workEditOriginalWork').value.trim();
  w.screenwriter = $('#workEditScreenwriter').value.trim();
  w.production_company = $('#workEditProductionCompany').value.trim();
  w.country = $('#workEditCountry').value.trim();
  w.language = $('#workEditLanguage').value.trim();
  w.subtitles = $('#workEditSubtitles').value.trim();
  w.directors = $('#workEditDirectors').value.trim();
  w.producers = $('#workEditProducers').value.trim();
  w.filming_location = $('#workEditFilmingLocation').value.trim();
  w.production_start = $('#workEditProductionStart').value.trim();
  w.production_end = $('#workEditProductionEnd').value.trim();
  w.finale_date = $('#workEditFinaleDate').value.trim();
  w.broadcast_country = $('#workEditBroadcastCountry').value.trim();
  w.broadcast_records = parseBroadcastLines($('#workEditBroadcastRecords').value);
  w.ranking_records = parseRankingLines($('#workEditRankingRecords').value);
  w.filing_date = $('#workEditFilingDate').value.trim();
  w.producing_company = $('#workEditProducingCompany').value.trim();
  w.contractor_company = $('#workEditContractorCompany').value.trim();
  w.filing_title = $('#workEditFilingTitle').value.trim();
  w.filing_number = $('#workEditFilingNumber').value.trim();
  w.synopsis = $('#workEditSynopsis').value.trim();
  w.platform = $('#workEditPlatform').value.trim();
  w.premiere_date = $('#workEditPremiereDate').value.trim();
  w.episode_duration = $('#workEditEpisodeDuration').value.trim();
  w.episode = $('#workEditEpisodes').value.trim();
  w.version_name = $('#workEditVersion').value.trim();
  w.prefix = $('#workEditPrefix').value.trim();
  w.source_type = $('#workEditSourceType').value.trim();
  w.source_name = $('#workEditSourceName').value.trim();
  w.source_path = $('#workEditSourcePath').value.trim();
  w.notes = $('#workEditNotes').value.trim();
  w.tags = $('#workEditTags')
    .value.split(/[,，]/)
    .map(x => x.trim())
    .filter(Boolean);
  const creationSourceSelect = $('#workEditCreationSource');
  if (creationSourceSelect) w.creationSource = creationSourceSelect.value;
  const creationRule = creationSourceRule(w.creationSource);
  const originalMode = creationRule?.originalMode || (w.creationSource === '原創劇本' ? 'none' : 'optional');
  const authorMode = creationRule?.authorMode || 'none';
  if (originalMode === 'required' && !$('#workEditOriginalWork').value.trim()) {
    showToast('此創作來源需要填寫原作名稱');
    $('#workEditOriginalWork').focus();
    return;
  }
  if (authorMode === 'required' && !$('#workEditOriginalAuthor').value.trim()) {
    showToast('此創作來源需要填寫原作者／作者');
    $('#workEditOriginalAuthor').focus();
    return;
  }
  w.originalTitle = originalMode === 'none' ? '' : $('#workEditOriginalWork').value.trim();
  w.originalAuthor = authorMode === 'none' ? '' : canonicalDbText($('#workEditOriginalAuthor').value);
  w.original_author = w.originalAuthor;
  w.original_work = w.originalTitle;
  w.original = originalMode === 'none' ? w.creationSource || '原創劇本' : w.originalTitle;

  w.ratings = [...editingWorkRatings];
  syncWorkAttributeCodes(w);
  w.updated_at = new Date().toISOString();
  w.time = w.time || w.created_at;
  syncWorkLegacyFields(w);
  saveData();
  renderRecent();
  renderHistoryPage();
  renderActorPage();
  renderSystemPage();
  $('#workDetailHeading').textContent = w.title;
  $('#workDetailId').textContent = `Work ID：${w.id}`;
  $('#workDeleteBtn').hidden = false;
  $('#workReturnViewBtn').hidden = false;
  $('#workBackBtn').hidden = true;
  showToast('作品資料已儲存');
}

function deleteCurrentWork() {
  if (!editingWorkId) return;
  const w = workById(editingWorkId);
  if (!w) return;
  if (!confirm(`確定刪除《${w.title}》？`)) return;
  historyData = historyData.filter(x => x.id !== editingWorkId);
  editingWorkId = null;
  saveData();
  renderRecent();
  renderHistoryPage();
  renderActorPage();
  renderSystemPage();
  switchPage('history');
}

function applySmartSourceInference() {
  const cs = document.getElementById('workEditCreationSource');
  if (!cs) return;
  const originalEl = document.getElementById('workEditOriginalWork');
  if (!originalEl) return;
  const t = String(originalEl.value || '').trim();
  if (/原創劇本|原创剧本|^原創$|^原创$/.test(t)) {
    cs.value = '原創劇本';
    originalEl.value = '';
  } else if (t && !cs.value) {
    cs.value = '改編作品';
  }
}

/** After any smart-paste "apply", infer the creation source from the original-work field. */
function bindWorkSourceListeners() {
  document.addEventListener('click', e => {
    const b = e.target?.closest?.('button');
    if (b && /智慧貼上|套用/.test(b.textContent || '')) setTimeout(applySmartSourceInference, 20);
  });
}
