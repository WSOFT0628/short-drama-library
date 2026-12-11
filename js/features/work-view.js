/* Work detail (read-only) view, cast cards, role details, tabs. */

let viewingWorkId = null;

function switchWorkViewTab(tab) {
  const target = [
    'basic',
    'cast',
    'production',
    'broadcast',
    'rankings',
    'relations',
    'media',
    'images',
    'source'
  ].includes(tab)
    ? tab
    : 'basic';
  $$('#workViewTabs [data-work-view-tab]').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.workViewTab === target);
  });
  $$('.work-view-panel').forEach(panel => {
    panel.classList.toggle('active', panel.id === `workViewPanel-${target}`);
    panel.classList.remove('overview-companion');
  });
}

function renderWorkDetails(w) {
  const production = [
    ['製作國家／地區', w.country],
    ['語言', w.language],
    ['字幕', w.subtitles],
    ['原著', w.originalTitle || w.original_work],
    ['原作者', w.originalAuthor || w.original_author],
    ['編劇', w.screenwriter],
    ['導演', w.directors],
    ['監製', w.producers],
    ['製作公司', w.production_company],
    ['出品公司', w.producing_company],
    ['拍攝地點', w.filming_location],
    ['開機日期', w.production_start],
    ['殺青日期', w.production_end]
  ].filter(x => String(x[1] || '').trim());
  const ph = $('#productionView');
  if (ph)
    ph.innerHTML = production.length
      ? production.map(x => `<div class="k">${esc(x[0])}</div><div class="v">${esc(x[1])}</div>`).join('')
      : '<div class="meta">尚無製作資料</div>';
  const records = Array.isArray(w.broadcast_records) ? w.broadcast_records : [];
  const bh = $('#broadcastView');
  if (bh)
    bh.innerHTML = records.length
      ? `<div class="table-wrap"><table class="work-info-table"><thead><tr><th>地區</th><th>平台／頻道</th><th>開始日期</th><th>結束日期</th><th>播出方式</th></tr></thead><tbody>${records.map(r => `<tr><td>${esc(r.region || '—')}</td><td>${esc(r.channel || '—')}</td><td>${esc(r.start_date || '—')}</td><td>${esc(r.end_date || '—')}</td><td>${esc(r.mode || '—')}</td></tr>`).join('')}</tbody></table></div>`
      : '<div class="meta">尚無播映紀錄</div>';
  const rankings = Array.isArray(w.ranking_records) ? w.ranking_records : [],
    rh = $('#rankingView');
  if (rh)
    rh.innerHTML = rankings.length
      ? `<div class="table-wrap"><table class="work-info-table"><thead><tr><th>地區</th><th>榜單平台</th><th>榜單名稱</th><th>統計日期</th><th>名次</th><th>成績數值</th><th>備註</th><th>資料來源</th></tr></thead><tbody>${rankings.map(r => `<tr><td>${esc(r.region || '—')}</td><td>${esc(r.platform || '—')}</td><td>${esc(r.chart_name || '—')}</td><td>${esc(r.stat_date || '—')}</td><td><strong>${esc(r.rank || '—')}</strong></td><td>${esc(r.value || '—')}</td><td>${esc(r.note || '—')}</td><td>${/^https?:\/\//i.test(r.source || '') ? `<a href="${esc(r.source)}" target="_blank" rel="noopener">開啟來源</a>` : esc(r.source || '—')}</td></tr>`).join('')}</tbody></table></div>`
      : '<div class="meta">尚無榜單成績</div>';
  const actors = getWorkActors(w),
    groups = [
      [
        '領銜／主要演員',
        actors.filter(a => /主角|領銜|主演/.test((castMetaFor(w, a) || {}).cast_type || ''))
      ],
      [
        '其他／客串演員',
        actors.filter(a => !/主角|領銜|主演/.test((castMetaFor(w, a) || {}).cast_type || ''))
      ]
    ];
  const ch = $('#castGroups');
  if (ch)
    ch.innerHTML = actors.length
      ? groups
          .filter(g => g[1].length)
          .map(
            g =>
              `<section class="cast-group"><h4>${g[0]} <span class="meta">${g[1].length} 位</span></h4><div class="cast-overview-cast-grid">${g[1].map(a => overviewCastCard(w, a)).join('')}</div></section>`
          )
          .join('')
      : '<div class="meta">尚未建立演員與角色資料</div>';
  if (ch) {
    hydrateActorImages(ch);
    $$('.view-actor-link', ch).forEach(b => b.addEventListener('click', () => openActorDetail(b.dataset.id)));
    $$('.role-open', ch).forEach(b =>
      b.addEventListener('click', () => {
        const a = actorById(b.dataset.id);
        if (a) showRoleDetail(w, a);
      })
    );
  }
}

function renderWorkFormalRelations(w) {
  const host = $('#workViewFormalRelations');
  if (!host || !w) return;
  normalizeRelations(w);
  ensureRelationMeta(w);
  const groups = [
    { key: 'sourceRelationIds', label: '📚 同原作' },
    { key: 'scriptRelationIds', label: '🎬 同劇本／翻拍' },
    { key: 'similarStoryIds', label: '🧬 劇情相似' }
  ];
  const all = [];
  groups.forEach(g =>
    (w[g.key] || []).forEach(id => {
      const target = workById(id);
      if (!target) return;
      const meta = w.relationMeta?.[relationKey(g.key, id)] || {};
      all.push({ g, target, meta });
    })
  );
  const count = k => all.filter(x => x.g.key === k).length;
  host.innerHTML = `
    <div class="work-relation-summary">
      <div><strong>${count('sourceRelationIds')}</strong><span>同原作</span></div>
      <div><strong>${count('scriptRelationIds')}</strong><span>同劇本／翻拍</span></div>
      <div><strong>${count('similarStoryIds')}</strong><span>劇情相似</span></div>
    </div>
    ${
      all.length
        ? all
            .map(x => {
              const isWre = x.meta?.source === 'WRE';
              const time = x.meta?.confirmedAt || x.meta?.updated_at;
              return `<div class="work-relation-card">
        <div class="work-relation-head">
          <div style="min-width:0;flex:1">
            <div class="work-relation-title">
              <strong>${x.g.label}</strong>
              ${isWre ? `<span class="wre-pill">🧠 WRE${x.meta.confidence ? ` · ${esc(x.meta.confidence)}%` : ''}</span>` : ''}
            </div>
            <div style="margin-top:8px">
              <button type="button" class="actor-link work-rel-open" data-id="${x.target.id}">《${esc(x.target.title || '未命名')}》</button>
            </div>
            ${x.meta?.note ? `<div class="work-relation-reason">${esc(x.meta.note)}</div>` : ''}
            ${time ? `<div class="meta" style="margin-top:5px">確認時間：${esc(new Date(time).toLocaleString())}</div>` : ''}
          </div>
          <button type="button" class="ghost work-rel-open" data-id="${x.target.id}">查看作品</button>
        </div>
      </div>`;
            })
            .join('')
        : '<div class="meta" style="padding:18px 0">目前尚未建立正式作品關聯。可前往 WRE 智慧整理尋找候選。</div>'
    }
  `;
  host
    .querySelectorAll('.work-rel-open')
    .forEach(b => b.addEventListener('click', () => openWorkView(b.dataset.id)));
}

function castMetaForCard(work, a) {
  if (!work || !a) return {};

  const m = castMetaFor(work, a);
  if (m) return m;

  if (Array.isArray(work.cast_meta))
    return (
      work.cast_meta.find(
        x => String(x.actor_id || '') === String(a.id) || String(x.actor_name || '') === String(a.name)
      ) || {}
    );
  return {};
}

function castCard(work, a) {
  const m = castMetaForCard(work, a);
  const role = m.role_name && m.role_name !== '未知' ? m.role_name : '';
  const type = m.cast_type && m.cast_type !== '未知' ? m.cast_type : '';
  return `<button class="cast-card view-actor-link" data-id="${esc(a.id)}" type="button">
    <span class="cast-avatar"><span>${esc((a.name || '?').slice(0, 1))}</span>${a.portrait_image_id ? `<img data-actor-image-id="${esc(a.portrait_image_id)}" alt="${esc(a.name)}" hidden>` : ''}</span>
    <span class="cast-copy">
      <span class="cast-head"><b>${esc(a.name)}</b>${type ? `<em>${esc(type)}</em>` : ''}</span>
      <span class="cast-card-role">${role ? `飾　${esc(role)}` : '角色未設定'}</span>
    </span>
  </button>`;
}

function castInline(work, a) {
  const m = castMetaForCard(work, a);
  const role = m.role_name && m.role_name !== '未知' ? m.role_name : '';
  const type = m.cast_type && m.cast_type !== '未知' ? m.cast_type : '';
  return `<button class="inline-cast view-actor-link" data-id="${esc(a.id)}" type="button"><b>${esc(a.name)}</b>${role ? `<span>飾 ${esc(role)}</span>` : ''}${type ? `<em>${esc(type)}</em>` : ''}</button>`;
}

function overviewCastCard(work, a) {
  const m = castMetaForCard(work, a);
  const role = m.role_name && m.role_name !== '未知' ? `飾　${m.role_name}` : '角色未設定';
  const hasDetail = !!(String(m.role_bio || '').trim() || m.role_image_id);
  return `<article class="cast-shell"><button class="cast-overview-cast-card view-actor-link" data-id="${esc(a.id)}" type="button">
    <span class="cast-overview-cast-avatar"><span>${esc((a.name || '?').slice(0, 1))}</span>${a.portrait_image_id ? `<img data-actor-image-id="${esc(a.portrait_image_id)}" alt="${esc(a.name)}" hidden>` : ''}</span>
    <span class="cast-overview-cast-copy"><span class="cast-name">${esc(a.name || '未命名')}</span><span class="cast-overview-cast-role">${esc(role)}</span></span>
  </button>${hasDetail ? `<button class="role-open" data-id="${esc(a.id)}" type="button">角色介紹</button>` : ''}</article>`;
}

async function hydrateRoleImages(scope = document) {
  for (const img of $$('img[data-role-image-id]', scope)) {
    try {
      const rec = await imageGet(img.dataset.roleImageId);
      const blob = rec?.thumb || rec?.blob;
      if (!blob) continue;
      const url = URL.createObjectURL(blob);
      actorUrls.push(url);
      img.src = url;
      img.hidden = false;
    } catch (e) {
      console.warn(e);
    }
  }
}

function showRoleDetail(work, actor) {
  const modal = $('#roleModal'),
    body = $('#roleModalBody'),
    m = castMetaForCard(work, actor);
  if (!modal || !body) return;
  const role = m.role_name && m.role_name !== '未知' ? m.role_name : '角色未設定';
  $('#roleModalTitle').textContent = role;
  $('#roleModalActor').textContent = `${actor.name || '未命名'}　飾演`;
  body.innerHTML = `<div class="role-detail-body${m.role_image_id ? '' : ' no-image'}">${m.role_image_id ? `<div class="role-detail-image"><img data-role-image-id="${esc(m.role_image_id)}" alt="${esc(role)}角色圖" hidden></div>` : ''}<div class="role-detail-copy">${esc(String(m.role_bio || '').trim() || '尚無文字介紹')}</div></div>`;
  modal.hidden = false;
  document.body.style.overflow = 'hidden';
  hydrateRoleImages(modal);
}

function closeRoleModal() {
  const modal = $('#roleModal');
  if (!modal) return;
  modal.hidden = true;
  $('#roleModalBody').innerHTML = '';
  document.body.style.overflow = '';
}

function openWorkView(workId) {
  const w = workById(workId);
  if (!w) return;
  viewingWorkId = workId;
  switchWorkViewTab('basic');
  $('#workViewHeading').textContent = w.title || '未命名作品';
  $('#workViewId').textContent = `Work ID：${w.id}`;
  $('#viewChineseName').textContent = w.title || '—';
  const castRole = w.cast_role || (w.work_format === '動畫' ? '配音' : '主演');
  if ($('#viewCastRoleLabel'))
    $('#viewCastRoleLabel').textContent = castRole === '配音' ? '配音' : '演出人員';
  if ($('#workViewCastHeading'))
    $('#workViewCastHeading').textContent = castRole === '配音' ? '配音人員' : '演出人員';
  $('#viewAliases').textContent = w.aliases || '—';
  $('#viewWorkType').textContent =
    resolveMultiAttributeDisplay('work_type', w.workTypeCodes, w.work_type) || '—';
  $('#viewWorkFormat').textContent = w.work_format || '—';
  normalizeWorkSource(w);
  $('#viewCreationSource').textContent =
    resolveSingleAttributeDisplay('creation_source', w.creationSourceCode, w.creationSource) || '—';
  normalizeExistingOriginalAuthor(w);
  $('#viewOriginalWork').textContent = w.originalTitle || w.original_work || '—';
  $('#viewOriginalAuthor').textContent = w.originalAuthor || w.original_author || '—';
  $('#viewScreenwriter').textContent = w.screenwriter || '—';
  $('#viewProductionCompany').textContent = w.production_company || '—';
  $('#viewFilingDate').textContent = w.filing_date || '—';
  const extraRows = [
    ['出品公司', w.producing_company],
    ['承製公司', w.contractor_company],
    ['備案名稱', w.filing_title],
    ['備案號', w.filing_number]
  ].filter(x => String(x[1] || '').trim());
  $('#viewAdvancedProductionRows').innerHTML = extraRows
    .map(x => `<div class="k">${esc(x[0])}</div><div class="v">${esc(x[1])}</div>`)
    .join('');
  $('#viewPlatform').textContent =
    resolveMultiAttributeDisplay('platform', w.platformCodes, w.platform) || '—';
  $('#viewPremiereDate').textContent = w.premiere_date || '—';
  $('#viewEpisodeDuration').textContent = w.episode_duration || '—';
  $('#viewEpisodes').textContent = w.episode || w.episodes ? `${w.episode || w.episodes}集` : '—';
  $('#viewVersion').textContent = w.version_name || '—';
  $('#viewPrefix').textContent = w.prefix || w.source_prefix || '—';
  $('#viewRating').textContent = w.rating || '—';
  $('#viewSourceType').textContent =
    resolveSingleAttributeDisplay('source_type', w.sourceTypeCode, w.source_type) ||
    (w.imported ? '批次掃描' : '手動');
  $('#viewSourceName').textContent = w.source_name || '—';
  $('#viewSourcePath').textContent = w.source_path || '—';
  $('#viewCreatedAt').textContent = w.created_at ? new Date(w.created_at).toLocaleString() : '—';
  $('#viewUpdatedAt').textContent = w.updated_at ? new Date(w.updated_at).toLocaleString() : '—';
  $('#viewSynopsis').textContent = w.synopsis || '—';
  $('#viewNotes').textContent = w.notes || '—';
  const viewTags = Array.isArray(w.tags) ? w.tags.filter(Boolean) : [];
  $('#viewTags').innerHTML = viewTags.length
    ? viewTags
        .map(tag => `<button type="button" class="tag-chip" data-tag="${esc(tag)}">${esc(tag)}</button>`)
        .join('')
    : '<span class="meta">—</span>';
  $$('#viewTags .tag-chip').forEach(btn =>
    btn.addEventListener('click', () => {
      switchPage('history');
      const search = $('#historyPageSearch');
      search.value = btn.dataset.tag || '';
      historyPage = 1;
      renderHistoryPage();
      showToast(`已篩選標籤：${btn.dataset.tag}`);
    })
  );
  hydrateViewPoster(w);

  const as = getWorkActors(w),
    castHeading = $('#workOverviewCastHeading'),
    castHost = $('#workOverviewActors');
  if (castHeading) castHeading.textContent = `《${w.title || '未命名作品'}》演員陣容`;
  if (castHost)
    castHost.innerHTML = as.length
      ? as.map(a => overviewCastCard(w, a)).join('')
      : '<div class="cast-empty">尚未建立演員與角色資料</div>';
  closeRoleModal();
  hydrateActorImages(castHost);
  $$('.view-actor-link', castHost).forEach(b =>
    b.addEventListener('click', () => openActorDetail(b.dataset.id))
  );
  $$('.role-open', castHost).forEach(b =>
    b.addEventListener('click', () => {
      const a = actorById(b.dataset.id);
      if (a) showRoleDetail(w, a);
    })
  );
  renderWorkExperience(w);
  renderWorkDetails(w);
  renderWorkFormalRelations(w);
  renderWorkStoryGroup(w);
  renderWorkMedia(w);
  renderImages(w);
  switchPage('work-view');
}

function nonPrimaryWorkImages(work, list) {
  const hero = String(resolveWorkHeroImage(work) || '');
  return (Array.isArray(list) ? list : []).filter(
    x => String(x?.image_id || x?.id || x?.imageId || '') !== hero
  );
}

function resolveWorkHeroImage(work) {
  if (!work) return '';
  if (work.poster_image_id) return work.poster_image_id;
  const pools = [work.images, work.stills, work.gallery, work.photos].filter(Array.isArray).flat();
  const primary = pools.find(x =>
    /主海報|封面|poster|cover|main/i.test(String(x?.type || x?.category || x?.kind || ''))
  );
  return primary?.image_id || primary?.id || primary?.imageId || '';
}

function syncPrimaryPoster(work) {
  if (!work || work.poster_image_id) return false;
  const id = resolveWorkHeroImage(work);
  if (!id) return false;
  work.poster_image_id = id;
  return true;
}

let workTab = 'data';

function setWorkTab(tab) {
  const wrap = document.querySelector('.tabbed-work');
  if (!wrap) return;
  workTab = ['images', 'tv'].includes(tab) ? tab : 'data';
  document
    .querySelectorAll('.work-tab')
    .forEach(b => b.classList.toggle('active', b.dataset.tab === workTab));
  const panels = [...wrap.querySelectorAll('.work-panel')];
  if (workTab !== 'data') {
    wrap.classList.add('work-single');
    panels.forEach(p => p.classList.toggle('work-visible', p.dataset.panel === workTab));
  } else {
    wrap.classList.remove('work-single');
    panels.forEach(p => p.classList.remove('work-visible'));
  }
}

function initWorkTabs() {
  document.querySelectorAll('.work-tab').forEach(b => {
    if (b.dataset.workBound) return;
    b.dataset.workBound = '1';
    b.addEventListener('click', () => setWorkTab(b.dataset.tab));
  });
  setWorkTab(workTab);
}

let viewPosterUrl = '';

async function hydrateViewPoster(w) {
  const host = $('#viewPoster'),
    backdrop = $('#heroBackdrop');
  if (!host) return;
  if (viewPosterUrl) {
    URL.revokeObjectURL(viewPosterUrl);
    viewPosterUrl = '';
  }
  host.innerHTML = '<span>🎬</span>';
  host.onclick = null;
  host.style.cursor = '';
  host.removeAttribute('title');
  if (backdrop) backdrop.style.backgroundImage = 'none';
  if (!w?.poster_image_id) return;
  const rec = await imageGet(w.poster_image_id).catch(() => null);
  if (!rec || viewingWorkId !== w.id) return;
  viewPosterUrl = URL.createObjectURL(rec.blob || rec.thumb);
  host.innerHTML = `<img src="${viewPosterUrl}" alt="${esc(w.title || '作品主海報')}">`;
  host.style.cursor = 'zoom-in';
  host.title = '點擊放大瀏覽封面／劇照';
  host.onclick = () => openLightbox(w.poster_image_id);
  if (backdrop) backdrop.style.backgroundImage = `url("${viewPosterUrl}")`;
}

let stillUrls = [];

async function renderStillPreview(w) {
  const host = $('#stillPreview');
  if (!host) return;
  stillUrls.forEach(URL.revokeObjectURL);
  stillUrls = [];
  const __hero = String(resolveWorkHeroImage(w) || '');
  const refs = (Array.isArray(w.images) ? w.images : [])
    .filter(x => String(x?.id || x?.image_id || x?.imageId || '') !== __hero)
    .slice(0, 4);
  if (!refs.length) {
    host.innerHTML = '<div class="still-empty">尚無其他劇照。</div>';
    return;
  }
  host.innerHTML = refs
    .map(
      x => `<button class="work-view-still" data-id="${esc(x.id)}" type="button"><span>載入中</span></button>`
    )
    .join('');
  for (const btn of $$('#stillPreview .work-view-still')) {
    const rec = await imageGet(btn.dataset.id).catch(() => null);
    if (!rec || viewingWorkId !== w.id) continue;
    const url = URL.createObjectURL(rec.thumb || rec.blob);
    stillUrls.push(url);
    btn.innerHTML = `<img src="${url}" alt="作品劇照">`;
    btn.onclick = () => openLightbox(btn.dataset.id);
  }
}

function renderWorkExperience(w) {
  $('#heroTitle').textContent = w.title || '未命名作品';
  const chips = [
    w.work_format,
    resolveMultiAttributeDisplay('work_type', w.workTypeCodes, w.work_type),
    w.premiere_date,
    w.episode || w.episodes ? `${w.episode || w.episodes} 集` : '',
    w.episode_duration,
    resolveMultiAttributeDisplay('platform', w.platformCodes, w.platform),
    w.rating
  ].filter(Boolean);
  $('#heroMeta').innerHTML = chips.map(x => `<span class="meta-chip">${esc(x)}</span>`).join('');
  const tags = Array.isArray(w.tags) ? w.tags.filter(Boolean) : [];
  $('#heroTags').innerHTML = tags
    .map(x => `<button class="tag-chip" type="button" data-tag="${esc(x)}">${esc(x)}</button>`)
    .join('');
  $$('#heroTags .tag-chip').forEach(
    b =>
      (b.onclick = () => {
        switchPage('history');
        $('#historyPageSearch').value = b.dataset.tag;
        historyPage = 1;
        renderHistoryPage();
      })
  );
  const media = workMedia(w).filter(m => m.enabled),
    progress = w.watch_progress || {},
    play = $('#workViewPlay'),
    fav = $('#workViewFavorite'),
    watched = $('#workViewWatched');
  play.textContent =
    progress.last_watched_at && !progress.completed
      ? '▶ 繼續觀看'
      : media.length
        ? '▶ 播放作品'
        : '＋ 加入影音';
  play.onclick = () =>
    progress.last_watched_at && !progress.completed
      ? resumeWork(w.id)
      : media.length
        ? playWork(w.id, 0)
        : switchWorkViewTab('media');
  fav.textContent = w.favorite ? '★ 已收藏' : '☆ 收藏';
  fav.classList.toggle('favorite-active', !!w.favorite);
  fav.onclick = () => {
    w.favorite = !w.favorite;
    saveData();
    renderWorkExperience(w);
    renderHistoryPage();
    showToast(w.favorite ? '已加入收藏' : '已取消收藏');
  };
  watched.textContent = progress.completed ? '↺ 標記未看完' : '✓ 標記看完';
  watched.onclick = () => {
    w.watch_progress = {
      ...progress,
      completed: !progress.completed,
      percent: progress.completed ? 0 : 100,
      last_watched_at: new Date().toISOString()
    };
    saveData();
    renderWorkExperience(w);
    renderWatchCenter();
    renderHistoryPage();
    showToast(w.watch_progress.completed ? '已標記看完' : '已改為未看完');
  };
  $('#workViewEdit').onclick = ev => {
    ev.preventDefault();
    ev.stopPropagation();
    openWorkDetail(String(w.id));
  };
  $('#openGallery').onclick = () => switchWorkViewTab('images');
  renderStillPreview(w);
}

function castViewCastMeta(work, actor) {
  if (!work || !actor) return {};

  const m = castMetaFor(work, actor);
  if (m) return m;

  if (Array.isArray(work.cast_meta)) {
    return (
      work.cast_meta.find(
        x =>
          String(x.actor_id || '') === String(actor.id) || String(x.actor_name || '') === String(actor.name)
      ) || {}
    );
  }
  return {};
}

function castText(meta) {
  const type = meta?.cast_type && meta.cast_type !== '未知' ? meta.cast_type : '';
  const role = meta?.role_name && meta.role_name !== '未知' ? meta.role_name : '';
  return { type, role };
}

function upgradeWorkDetailCast() {
  let work = null;
  try {
    if (typeof viewingWorkId !== 'undefined' && viewingWorkId) work = workById(viewingWorkId);
  } catch (e) {}
  // Resolve from visible Work ID if global state name differs.
  if (!work) {
    const txt = document.body.innerText || '';
    const mm = txt.match(/Work ID\s*[:：]\s*([A-Za-z0-9_-]+)/);
    if (mm) {
      try {
        work = workById(mm[1]);
      } catch (e) {}
    }
  }
  if (!work || !(work.actor_ids || []).length) return;

  // Find the detail-page "演出人員" section, excluding editor.
  const headings = [...document.querySelectorAll('h1,h2,h3,h4,h5,strong,b,div')].filter(
    el => (el.textContent || '').trim() === '演出人員'
  );
  let section = null;
  for (const hd of headings) {
    let p = hd.parentElement;
    if (!p) continue;
    if (p.closest('#workEditModal,[data-mode="edit"]')) continue;
    const t = p.textContent || '';
    if (
      (work.actor_ids || []).some(id => {
        try {
          return t.includes(actorById(id)?.name || '');
        } catch (e) {
          return false;
        }
      })
    ) {
      section = p;
      break;
    }
  }
  if (!section) return;
  if (section.querySelector('.view-cast')) return;

  // Preserve heading; replace only old cast list content.
  [...section.children].forEach(ch => {
    if (ch !== headings.find(x => x.parentElement === section)) ch.style.display = 'none';
  });
  const list = document.createElement('div');
  list.className = 'view-cast';
  list.innerHTML = (work.actor_ids || [])
    .map(id => {
      let a = null;
      try {
        a = actorById(id);
      } catch (e) {}
      if (!a) return '';
      const m = castText(castViewCastMeta(work, a));
      const avatar = a.avatar || a.photo || a.image || '';
      return `<div class="view-cast-card">
      <div class="view-cast-avatar">${avatar ? `<img src="${esc(avatar)}" alt="">` : esc((a.name || '?').slice(0, 1))}</div>
      <div>
        <div class="view-cast-name" data-cast-view-actor="${esc(a.id)}">${esc(a.name || '未命名')}</div>
        <div class="view-cast-role">${m.role ? `飾 ${esc(m.role)}` : '角色未設定'}</div>
        <div class="view-cast-type">${m.type ? esc(m.type) : a.gender === 'male' ? '男演員' : a.gender === 'female' ? '女演員' : '演員'}</div>
      </div>
    </div>`;
    })
    .join('');
  section.appendChild(list);
  list.querySelectorAll('[data-cast-view-actor]').forEach(el =>
    el.addEventListener('click', () => {
      try {
        openActorDetail(el.dataset.castViewActor);
      } catch (e) {}
    })
  );
}
