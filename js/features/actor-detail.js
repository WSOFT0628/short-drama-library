/* Actor detail page, portraits and photo gallery. */

let actorUrls = [];

async function hydrateActorImages(scope = document) {
  const root = typeof scope === 'string' ? $(scope) : scope;
  if (!root) return;
  for (const img of root.querySelectorAll?.('img[data-actor-image-id]') || []) {
    const rec = await imageGet(img.dataset.actorImageId).catch(() => null);
    if (!rec) continue;
    const url = URL.createObjectURL(rec.thumb || rec.blob);
    actorUrls.push(url);
    img.src = url;
    img.hidden = false;
    img.previousElementSibling?.remove();
  }
}

function renderActorPortraits(a) {
  if (!a) return;
  const initial = esc([...a.name].slice(0, 1).join('') || '演');
  const imageId = a.portrait_image_id ? esc(a.portrait_image_id) : '';
  $('#actorPortrait').innerHTML =
    `<span>${initial}</span>${imageId ? `<img data-actor-image-id="${imageId}" alt="${esc(a.name)} 肖像" hidden>` : ''}`;
  $('#actorEditPortraitPreview').innerHTML =
    `<span>${initial}</span>${imageId ? `<img data-actor-image-id="${imageId}" alt="${esc(a.name)} 肖像編輯預覽" hidden>` : ''}`;
  $('#actorPortraitRemove').style.display = imageId ? 'inline-block' : 'none';
  hydrateActorImages($('#actorPortrait'));
  hydrateActorImages($('#actorEditPortraitPreview'));
  $('#actorPortrait').style.cursor = imageId ? 'zoom-in' : '';
  $('#actorPortrait').onclick = imageId ? () => openActorLightbox(a, a.portrait_image_id) : null;
}

function toggleActorEdit(show) {
  $('#actorEditPanel')?.classList.toggle('show', !!show);
  $('#page-actor-detail')?.classList.toggle('actor-editing', !!show);
  if ($('#actorPageBreadcrumb'))
    $('#actorPageBreadcrumb').textContent = show ? '演員資料庫／編輯演員資料' : '演員資料庫／演員詳細資料';
  $('.actor-manage')?.removeAttribute('open');
  if (show) {
    window.scrollTo({ top: 0, behavior: 'smooth' });
    setTimeout(() => $('#actorDetailName')?.focus(), 0);
  }
}

function careerLines(items) {
  return (Array.isArray(items) ? items : [])
    .map(x => [x.year, x.event].filter(Boolean).join('｜'))
    .join('\n');
}

function parseCareer(text) {
  return String(text || '')
    .split(/\n+/)
    .map(x => x.trim())
    .filter(Boolean)
    .map(line => {
      const p = line.split(/[｜|]/);
      return p.length > 1
        ? { year: p.shift().trim(), event: p.join('｜').trim() }
        : { year: '', event: line };
    })
    .filter(x => x.event);
}

function filmographyLines(items) {
  return (Array.isArray(items) ? items : [])
    .map(x => [x.title, x.format, x.year, x.cast_type, x.role_name].map(v => String(v || '')).join('｜'))
    .join('\n');
}

function parseFilmography(text) {
  return String(text || '')
    .split(/\n+/)
    .map(x => x.trim())
    .filter(Boolean)
    .map(line => {
      const p = line.split(/[｜|]/).map(x => x.trim());
      return {
        title: p[0] || '',
        format: p[1] || '',
        year: p[2] || '',
        cast_type: p[3] || '',
        role_name: String(p[4] || '').replace(/^(?:飾|饰)\s*/, '')
      };
    })
    .filter(x => x.title);
}

function sourceLines(items) {
  return (Array.isArray(items) ? items : []).join('\n');
}

function switchActorTab(tab) {
  $$('[data-actor-tab]').forEach(b => b.classList.toggle('active', b.dataset.actorTab === tab));
  ['works', 'career', 'profile', 'images', 'partners', 'sources', 'overview'].forEach(x =>
    $(`#actorPanel${x[0].toUpperCase() + x.slice(1)}`)?.classList.toggle('active', x === tab)
  );
}

async function addActorImages(files, setFirstAsMain = false) {
  const a = actorById(editingActorId);
  if (!a) return;
  const list = [...files];
  if (!list.length) return;
  if (!Array.isArray(a.images)) a.images = [];
  let added = 0;
  for (const file of list) {
    try {
      const made = await prepareImage(file),
        id = makeId('actor_image');
      await imagePut({
        id,
        actorId: a.id,
        name: file.name,
        type: made.blob.type,
        blob: made.blob,
        thumb: made.thumb,
        created_at: new Date().toISOString()
      });
      a.images.push({ id, name: file.name, created_at: new Date().toISOString() });
      if ((setFirstAsMain || !a.portrait_image_id) && added === 0) a.portrait_image_id = id;
      added++;
    } catch (err) {
      console.warn(err);
      showToast(`${file.name}：${err.message}`);
    }
  }
  saveData();
  renderActorPortraits(a);
  await renderActorGallery(a);
  renderActorPage();
  showToast(`已加入 ${added} 張人物影像`);
}

async function setPortrait(file) {
  return addActorImages([file], true);
}

async function removePortrait() {
  const a = actorById(editingActorId);
  if (!a?.portrait_image_id) return;
  if (!confirm('確定取消目前主要肖像？照片仍會保留在人物影像中。')) return;
  a.portrait_image_id = '';
  saveData();
  renderActorPortraits(a);
  await renderActorGallery(a);
  renderActorPage();
  showToast('已取消主要肖像，人物影像仍保留');
}

let galleryUrls = [],
  galleryIndex = 0,
  galleryRecords = [];

function clearGalleryUrls() {
  galleryUrls.forEach(URL.revokeObjectURL);
  galleryUrls = [];
}

async function renderActorGallery(a) {
  const host = $('#actorGalleryGrid');
  if (!host || !a) return;
  clearGalleryUrls();
  const refs = Array.isArray(a.images) ? a.images : [];
  if (!refs.length) {
    host.innerHTML = '<div class="image-empty">尚未加入人物影像。</div>';
    return;
  }
  const cards = [];
  for (const ref of refs) {
    const rec = await imageGet(ref.id).catch(() => null);
    if (!rec) continue;
    const url = URL.createObjectURL(rec.thumb || rec.blob);
    galleryUrls.push(url);
    cards.push(
      `<div class="actor-photo"><img src="${url}" data-actor-gallery-id="${esc(ref.id)}" alt="${esc(ref.name || a.name + '人物影像')}"><div class="photo-body">${a.portrait_image_id === ref.id ? '<span class="main-mark">主要肖像</span>' : '<span class="meta">人物寫真</span>'}<div class="photo-actions">${a.portrait_image_id === ref.id ? '' : `<button class="ghost set-main" data-id="${esc(ref.id)}" type="button">設為主要肖像</button>`}<button class="danger delete-photo" data-id="${esc(ref.id)}" type="button">刪除</button></div></div></div>`
    );
  }
  host.innerHTML = cards.join('') || '<div class="image-empty">圖片檔已不在此瀏覽器。</div>';
  host
    .querySelectorAll('[data-actor-gallery-id]')
    .forEach(img => img.addEventListener('click', () => openActorLightbox(a, img.dataset.actorGalleryId)));
  host.querySelectorAll('.set-main').forEach(b =>
    b.addEventListener('click', () => {
      a.portrait_image_id = b.dataset.id;
      saveData();
      renderActorPortraits(a);
      renderActorGallery(a);
      renderActorPage();
      showToast('主要肖像已更新');
    })
  );
  host
    .querySelectorAll('.delete-photo')
    .forEach(b => b.addEventListener('click', () => deleteActorPhoto(a, b.dataset.id)));
}

async function deleteActorPhoto(a, id) {
  const ref = (a.images || []).find(x => x.id === id);
  if (!confirm(`確定刪除「${ref?.name || '這張人物影像'}」？`)) return;
  await deleteBlob(id).catch(() => {});
  a.images = (a.images || []).filter(x => x.id !== id);
  if (a.portrait_image_id === id) a.portrait_image_id = a.images[0]?.id || '';
  saveData();
  renderActorPortraits(a);
  await renderActorGallery(a);
  renderActorPage();
  showToast('人物影像已刪除');
}

async function openActorLightbox(a, id) {
  galleryRecords = [];
  for (const ref of a.images || []) {
    const rec = await imageGet(ref.id).catch(() => null);
    if (rec) {
      const url = URL.createObjectURL(rec.blob);
      galleryUrls.push(url);
      galleryRecords.push({ id: ref.id, url, name: ref.name });
    }
  }
  galleryIndex = Math.max(
    0,
    galleryRecords.findIndex(x => x.id === id)
  );
  showLightbox();
}

function showLightbox() {
  if (!galleryRecords.length) return;
  $('#actorGalleryLightboxImage').src = galleryRecords[galleryIndex].url;
  $('#actorGalleryLightbox').classList.add('show');
  $('#actorGalleryLightbox').setAttribute('aria-hidden', 'false');
}

function moveLightbox(delta) {
  if (!galleryRecords.length) return;
  galleryIndex = (galleryIndex + delta + galleryRecords.length) % galleryRecords.length;
  showLightbox();
}

function closeLightbox() {
  $('#actorGalleryLightbox').classList.remove('show');
  $('#actorGalleryLightbox').setAttribute('aria-hidden', 'true');
  $('#actorGalleryLightboxImage').removeAttribute('src');
}

function openActorDetail(actorId) {
  const a = actorById(actorId);
  if (!a) return;
  const activePage = document.querySelector('.workspace-page.active')?.id;
  if (
    (activePage === 'page-work-view' || activePage === 'page-work-detail') &&
    (viewingWorkId || editingWorkId)
  ) {
    actorReturnWorkId = viewingWorkId || editingWorkId;
    actorReturnWorkMode = activePage === 'page-work-detail' ? 'edit' : 'view';
  }
  editingActorId = actorId;
  const works = getActorWorks(a.name),
    partners = getActorPartners(a.name);
  $('#actorDetailHeading').textContent = a.name;
  if ($('#actorPageHeading')) $('#actorPageHeading').textContent = a.name;
  $('#actorDetailId').textContent = `Actor ID：${a.id}`;
  $('#actorDetailName').value = a.name;
  $('#actorDetailGender').value = a.gender || 'unknown';
  $('#actorDetailIdentity').value = normalizeActorIdentity(a);
  $('#actorDetailAliases').value = (a.aliases || []).join(', ');
  $('#actorDetailNicknames').value = (a.nicknames || []).join(', ');
  $('#actorDetailFormerNames').value = (a.former_names || []).join(', ');
  $('#actorDetailRealName').value = a.real_name || '';
  $('#actorDetailNationality').value = a.nationality || '';
  $('#actorDetailBirthplace').value = a.birthplace || '';
  $('#actorDetailBirthDate').value = a.birth_date || '';
  $('#actorDetailOccupation').value = a.occupation || '演員';
  $('#actorDetailEducation').value = a.education || '';
  $('#actorDetailAgency').value = a.agency || '';
  $('#actorDetailRepresentativeWorks').value = (a.representative_works || []).join('、');
  $('#actorDetailBio').value = a.bio || '';
  $('#actorDetailEnglishName').value = a.english_name || '';
  $('#actorDetailEthnicity').value = a.ethnicity || '';
  $('#actorDetailNativePlace').value = a.native_place || '';
  $('#actorDetailLanguages').value = (a.languages || []).join('、');
  $('#actorDetailDepartment').value = a.department || '';
  $('#actorDetailActiveYears').value = a.active_years || '';
  $('#actorDetailDebutDate').value = a.debut_date || '';
  $('#actorDetailDebutWork').value = a.debut_work || '';
  $('#actorDetailEarlyLife').value = a.early_life || '';
  $('#actorDetailCareerEvents').value = careerLines(a.career_events);
  $('#actorDetailFilmographyCandidates').value = filmographyLines(a.filmography_candidates);
  $('#actorDetailSources').value = sourceLines(a.sources);
  $('#actorDetailFavorite').checked = !!a.favorite;
  $('#actorStatWorks').textContent = works.length;
  $('#actorStatPartners').textContent = partners.length;
  $('#actorStatTop').textContent = partners[0]?.count || 0;

  const genderLabel = a.gender === 'male' ? '男' : a.gender === 'female' ? '女' : '未分類';
  $('#actorDetailBadges').innerHTML =
    `<span class="actor-table-pill">${genderLabel}</span> <span class="actor-table-pill">${actorIdentityLabel(normalizeActorIdentity(a))}</span>`;
  $('#actorDetailAliasesView').textContent = (a.aliases || []).length
    ? `又名：${a.aliases.join('、')}`
    : '尚未設定別名';
  $('#actorDetailBioView').textContent = a.bio || '尚未填寫演員介紹。可加入簡介、特色、常見戲路或備註。';
  $('#actorFavoriteBtn').textContent = a.favorite ? '★ 已加入最愛' : '☆ 加入最愛';
  $('#actorOverviewData').innerHTML = `<div class="profile-facts">
<div class="actor-fact"><span>藝名</span><b>${esc(a.stage_name || a.name || '—')}</b></div><div class="actor-fact"><span>本名</span><b>${esc(a.real_name || '—')}</b></div>
<div class="actor-fact"><span>性別</span><b>${genderLabel}</b></div><div class="actor-fact"><span>國籍</span><b>${esc(a.nationality || '—')}</b></div>
<div class="actor-fact"><span>出生地</span><b>${esc(a.birthplace || '—')}</b></div><div class="actor-fact"><span>出生日期</span><b>${esc(a.birth_date || '—')}</b></div>
<div class="actor-fact"><span>畢業院校</span><b>${esc(a.education || '—')}</b></div><div class="actor-fact"><span>職業</span><b>${esc(a.occupation || '演員')}</b></div>
<div class="actor-fact"><span>別名</span><b>${esc((a.aliases || []).join('、') || '—')}</b></div><div class="actor-fact"><span>暱稱</span><b>${esc((a.nicknames || []).join('、') || '—')}</b></div><div class="actor-fact"><span>曾用名</span><b>${esc((a.former_names || []).join('、') || '—')}</b></div><div class="actor-fact"><span>經紀／所屬</span><b>${esc(a.agency || '—')}</b></div></div>
<div class="profile-note"><span>代表作品</span><p>${esc((a.representative_works || []).join('、') || '尚未設定代表作品。')}</p></div>
<div class="profile-note"><span>演員介紹</span><p>${esc(a.bio || '尚未填寫演員介紹。')}</p></div>
<div class="system-stats"><span>典藏資料</span><b>參演作品 ${works.length} 部</b><b>合作人物 ${partners.length} 位</b><b>最近使用 ${a.last_used ? new Date(a.last_used).toLocaleDateString() : '—'}</b></div>`;
  const facts = [
    ['英文名', a.english_name],
    ['民族', a.ethnicity],
    ['籍貫', a.native_place],
    ['語言', (a.languages || []).join('、')],
    ['畢業院校', a.education],
    ['就讀科系', a.department],
    ['活躍年代', a.active_years],
    ['出道日期', a.debut_date],
    ['出道作品', a.debut_work],
    ['經紀／所屬', a.agency]
  ];
  $('#actorExtendedProfile').innerHTML =
    facts
      .filter(x => String(x[1] || '').trim())
      .map(x => `<div class="actor-fact"><span>${esc(x[0])}</span><b>${esc(x[1])}</b></div>`)
      .join('') || '<div class="meta">尚無進階人物資料</div>';
  $('#actorEarlyLifeView').innerHTML = a.early_life
    ? `<h4>早年經歷</h4><div class="profile-prose">${esc(a.early_life)}</div>`
    : '';
  $('#actorCareerTimeline').innerHTML = (a.career_events || []).length
    ? `<div class="profile-timeline">${a.career_events.map(x => `<div class="profile-event"><time>${esc(x.year || '未註明年份')}</time><div>${esc(x.event || '')}</div></div>`).join('')}</div>`
    : '<div class="meta">尚無演藝經歷</div>';
  $('#actorSourcesView').innerHTML = (a.sources || []).length
    ? `<div class="source-list">${a.sources.map(x => `<div class="profile-source">${/^https?:\/\//i.test(x) ? `<a href="${esc(x)}" target="_blank" rel="noopener">${esc(x)}</a>` : esc(x)}</div>`).join('')}</div>`
    : '<div class="meta">尚無資料來源</div>';
  const advancedFacts = facts.some(x => String(x[1] || '').trim());
  const tab = name => document.querySelector(`[data-actor-tab="${name}"]`);
  if (tab('profile')) tab('profile').hidden = !advancedFacts;
  if (tab('career')) tab('career').hidden = !a.early_life && !(a.career_events || []).length;
  if (tab('sources')) tab('sources').hidden = !(a.sources || []).length;
  renderActorPortraits(a);
  renderActorGallery(a);
  $('#actorOverviewWorksStrip').innerHTML = works.length
    ? works
        .slice(0, 4)
        .map(
          w => `<button class="actor-work-tile actor-overview-work-open" data-id="${esc(w.id)}" type="button">
    <span class="work-cover"><span class="work-cover-fallback">🎬</span>${resolveWorkHeroImage(w) ? `<img data-image-id="${esc(resolveWorkHeroImage(w))}" alt="${esc(w.title || '作品封面')}" hidden>` : ''}</span>
    <span class="work-info"><span class="work-title">${esc(w.title || '未命名作品')}</span><span class="work-role">${esc(actorWorkCredit(w, a))}${w.episode || w.episodes ? ` · ${esc(w.episode || w.episodes)} 集` : ''}</span></span>
  </button>`
        )
        .join('')
    : '<div class="work-empty">尚無參演作品</div>';
  hydrateWorkPosters('#actorOverviewWorksStrip');
  $$('.actor-overview-work-open').forEach(b =>
    b.addEventListener('click', () => openWorkFromActor(b.dataset.id))
  );
  $('#actorTopPartners').innerHTML =
    partners
      .slice(0, 8)
      .map(p => {
        const pa = findActorByEquivalentName(p.name);
        const shared = [...new Set(p.works || [])];
        const work = shared[0] || '';
        return `<button class="actor-partner-card actor-partner-link" data-name="${encodeURIComponent(p.name)}" type="button" title="查看 ${esc(p.name)} 的演員檔案">
      <span class="actor-partner-avatar"><span>${esc([...p.name].slice(0, 1).join(''))}</span>${pa?.portrait_image_id ? `<img data-actor-image-id="${esc(pa.portrait_image_id)}" alt="${esc(p.name)}" hidden>` : ''}</span>
      <span class="partner-main">
        <span class="partner-title"><b>${esc(p.name)}</b><span class="partner-count">共同參演 ${p.count} 部</span></span>
        <span class="partner-works">${work ? `《${esc(work)}》` : '共同作品未命名'}</span>
      </span>
    </button>`;
      })
      .join('') +
      (partners.length > 8
        ? `<div class="coactor-more">另有 ${partners.length - 8} 位合作共演演員，至「合作共演」查看全部</div>`
        : '') || '<div class="partner-empty">尚無合作共演紀錄</div>';
  hydrateActorImages($('#actorTopPartners'));
  $$('.actor-partner-link').forEach(b =>
    b.addEventListener('click', () => {
      const p = findActorByEquivalentName(decodeURIComponent(b.dataset.name));
      if (p) openActorDetail(p.id);
    })
  );

  $('#actorWorksTable').innerHTML = works.length
    ? `<div class="actor-work-grid">${works.map(w => `<article class="actor-work-card actor-work-open" data-id="${esc(w.id)}" tabindex="0"><div class="work-poster"><span>🎬</span>${resolveWorkHeroImage(w) ? `<img data-image-id="${esc(resolveWorkHeroImage(w))}" alt="${esc(w.title || '作品封面')}" hidden>` : ''}</div><div class="work-body"><b>${esc(w.title || '未命名作品')}</b><div class="meta" style="margin-top:5px">${esc(actorWorkCredit(w, a))}</div><div class="meta">${esc(w.work_format || '形式未設定')}${w.premiere_date ? ` · ${esc(w.premiere_date)}` : ''}${w.episode || w.episodes ? ` · ${esc(w.episode || w.episodes)} 集` : ''}</div></div></article>`).join('')}</div>`
    : '<div class="actor-table-empty">尚無參演作品</div>';
  const candidates = a.filmography_candidates || [];
  $('#actorFilmographyCandidates').innerHTML = candidates.length
    ? `<div class="detail-block" style="margin-top:16px"><h3>待核對作品履歷</h3><div class="meta" style="margin-bottom:10px">辨識所得但尚未連結作品資料庫，不會自動建立作品。</div><div class="table-wrap"><table class="work-info-table"><thead><tr><th>作品</th><th>形式</th><th>年份</th><th>定位</th><th>角色</th></tr></thead><tbody>${candidates.map(x => `<tr><td>${esc(x.title || '—')}</td><td>${esc(x.format || '—')}</td><td>${esc(x.year || '—')}</td><td>${esc(x.cast_type || '—')}</td><td>${esc(x.role_name || '—')}</td></tr>`).join('')}</tbody></table></div></div>`
    : '';
  hydrateWorkPosters('#actorWorksTable');
  $$('.actor-work-open').forEach(b => b.addEventListener('click', () => openWorkFromActor(b.dataset.id)));

  $('#actorPartnersTable').innerHTML = partners.length
    ? `<div class="partner-grid">${partners
        .map(p => {
          const pa = findActorByEquivalentName(p.name);
          return `<button class="partner-card actor-partner-open" data-name="${encodeURIComponent(p.name)}" type="button"><span class="partner-avatar"><span>${esc([...p.name].slice(0, 1).join(''))}</span>${pa?.portrait_image_id ? `<img data-actor-image-id="${esc(pa.portrait_image_id)}" alt="${esc(p.name)}" hidden>` : ''}</span><span><b>${esc(p.name)}</b><span class="meta">合作 ${p.count} 次<br>${esc([...new Set(p.works)].slice(0, 2).join('、'))}</span></span></button>`;
        })
        .join('')}</div>`
    : '<div class="actor-table-empty">尚無合作人物</div>';
  hydrateActorImages($('#actorPartnersTable'));
  $$('.actor-partner-open').forEach(b =>
    b.addEventListener('click', () => {
      const p = findActorByEquivalentName(decodeURIComponent(b.dataset.name));
      if (p) openActorDetail(p.id);
    })
  );
  toggleActorEdit(false);
  switchActorTab('overview');
  switchPage('actor-detail');
}

async function hydrateWorkPosters(scope = '#actorWorksTable') {
  const root = typeof scope === 'string' ? $(scope) : scope;
  if (!root) return;
  for (const img of root.querySelectorAll('img[data-image-id]')) {
    const rec = await imageGet(img.dataset.imageId).catch(() => null);
    if (!rec) continue;
    const url = URL.createObjectURL(rec.thumb || rec.blob);
    actorUrls.push(url);
    img.src = url;
    img.hidden = false;
    img.previousElementSibling?.remove();
  }
}

function saveActorDetail() {
  const a = actorById(editingActorId);
  if (!a) return;
  const old = a.name,
    newName = canonicalActorName($('#actorDetailName').value);
  if (!newName) return showToast('姓名不能空白');
  if (old !== newName && !renameActor(old, newName)) return;
  const fresh = actorById(editingActorId) || findActorByEquivalentName(newName);
  fresh.gender = $('#actorDetailGender').value;
  fresh.identity = $('#actorDetailIdentity').value || 'actor';
  fresh.aliases = $('#actorDetailAliases')
    .value.split(/[,，、]/)
    .map(x => x.trim())
    .filter(Boolean);
  fresh.nicknames = $('#actorDetailNicknames')
    .value.split(/[,，、]/)
    .map(x => x.trim())
    .filter(Boolean);
  fresh.former_names = $('#actorDetailFormerNames')
    .value.split(/[,，、]/)
    .map(x => x.trim())
    .filter(Boolean);
  fresh.stage_name = newName;
  fresh.real_name = $('#actorDetailRealName').value.trim();
  fresh.nationality = $('#actorDetailNationality').value.trim();
  fresh.birthplace = $('#actorDetailBirthplace').value.trim();
  fresh.birth_date = $('#actorDetailBirthDate').value;
  fresh.occupation = $('#actorDetailOccupation').value.trim() || '演員';
  fresh.education = $('#actorDetailEducation').value.trim();
  fresh.agency = $('#actorDetailAgency').value.trim();
  fresh.representative_works = $('#actorDetailRepresentativeWorks')
    .value.split(/[、,，\n]+/)
    .map(x => x.trim())
    .filter(Boolean);
  fresh.bio = $('#actorDetailBio').value.trim();
  fresh.english_name = $('#actorDetailEnglishName').value.trim();
  fresh.ethnicity = $('#actorDetailEthnicity').value.trim();
  fresh.native_place = $('#actorDetailNativePlace').value.trim();
  fresh.languages = actorSmartList($('#actorDetailLanguages').value);
  fresh.department = $('#actorDetailDepartment').value.trim();
  fresh.active_years = $('#actorDetailActiveYears').value.trim();
  fresh.debut_date = $('#actorDetailDebutDate').value.trim();
  fresh.debut_work = $('#actorDetailDebutWork').value.trim();
  fresh.early_life = $('#actorDetailEarlyLife').value.trim();
  fresh.career_events = parseCareer($('#actorDetailCareerEvents').value);
  fresh.filmography_candidates = parseFilmography($('#actorDetailFilmographyCandidates').value);
  fresh.sources = $('#actorDetailSources')
    .value.split(/\n+/)
    .map(x => x.trim())
    .filter(Boolean);
  fresh.favorite = $('#actorDetailFavorite').checked;
  saveData();
  renderActorPage();
  renderQuickActors();
  openActorDetail(fresh.id);
  showToast('演員資料已儲存');
}

async function deleteCurrentActor() {
  const a = actorById(editingActorId);
  if (!a) return;
  const linked = historyData.filter(w => (w.actor_ids || []).includes(a.id));
  const impact = linked.length
    ? `\n\n此演員目前關聯 ${linked.length} 部作品；刪除後會同步從這些作品的演員陣容移除。`
    : '';
  if (!confirm(`確定刪除演員「${a.name}」？${impact}\n\n此操作無法復原。`)) return;
  for (const ref of a.images || []) await deleteBlob(ref.id).catch(() => {});
  actors = actors.filter(x => x.id !== a.id);
  historyData.forEach(w => {
    if (Array.isArray(w.actor_ids)) w.actor_ids = w.actor_ids.filter(id => id !== a.id);
    [w.cast_meta, w.castMeta, w.actor_meta, w.actorMeta, w.cast_roles].forEach(bag => {
      if (bag && typeof bag === 'object') {
        delete bag[a.id];
        delete bag[a.name];
      }
    });
    syncWorkLegacyFields(w);
  });
  selectedMale = selectedMale.filter(n => !sameActorName(n, a.name));
  selectedFemale = selectedFemale.filter(n => !sameActorName(n, a.name));
  editingActorId = null;
  actorReturnWorkId = null;
  actorReturnWorkMode = 'view';
  saveData();
  update();
  renderActorPage();
  renderHistoryPage();
  renderQuickActors();
  renderSystemPage();
  switchPage('actors');
  showToast(`已刪除演員「${a.name}」`);
}
