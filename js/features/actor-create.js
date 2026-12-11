/* Create-actor page. */

let actorCreateSmartMode = false;

function actorCreateClear() {
  [
    'Name',
    'RealName',
    'Occupation',
    'Nationality',
    'EnglishName',
    'Ethnicity',
    'NativePlace',
    'Birthplace',
    'BirthDate',
    'Languages',
    'Education',
    'Department',
    'Aliases',
    'Nicknames',
    'FormerNames',
    'Agency',
    'ActiveYears',
    'DebutDate',
    'DebutWork',
    'RepresentativeWorks',
    'Bio',
    'EarlyLife',
    'CareerEvents',
    'FilmographyCandidates',
    'Sources'
  ].forEach(k => {
    const e = $('#actorCreate' + k);
    if (e) e.value = '';
  });
  $('#actorCreateGender').value = 'unknown';
  $('#actorCreateIdentity').value = 'actor';
}

function openActorCreatePage() {
  actorCreateClear();
  switchPage('actor-create');
  setTimeout(() => $('#actorCreateName')?.focus(), 30);
}

async function saveActorCreate() {
  const name = canonicalActorName($('#actorCreateName').value);
  if (!name) {
    showToast('請輸入主要顯示名');
    $('#actorCreateName').focus();
    return;
  }
  const same = actors.filter(a => sameActorName(a.name, name));
  if (
    same.length &&
    !confirm(
      `演員資料庫已有 ${same.length} 位名稱為「${name}」的演員。\n\n若這是另一位同名演員，可以繼續建立；若是同一人，建議取消並編輯既有演員。\n\n仍要建立新的獨立演員嗎？`
    )
  )
    return;
  const a = {
    id: makeId('actor'),
    name,
    stage_name: name,
    real_name: $('#actorCreateRealName').value.trim(),
    gender: $('#actorCreateGender').value,
    identity: $('#actorCreateIdentity').value,
    occupation: $('#actorCreateOccupation').value.trim() || '演員',
    use_count: 0,
    last_used: null,
    favorite: false,
    aliases: actorSmartList($('#actorCreateAliases').value),
    nicknames: actorSmartList($('#actorCreateNicknames').value),
    former_names: actorSmartList($('#actorCreateFormerNames').value),
    nationality: $('#actorCreateNationality').value.trim(),
    birthplace: $('#actorCreateBirthplace').value.trim(),
    birth_date: $('#actorCreateBirthDate').value.trim(),
    education: $('#actorCreateEducation').value.trim(),
    english_name: $('#actorCreateEnglishName').value.trim(),
    ethnicity: $('#actorCreateEthnicity').value.trim(),
    native_place: $('#actorCreateNativePlace').value.trim(),
    languages: actorSmartList($('#actorCreateLanguages').value),
    department: $('#actorCreateDepartment').value.trim(),
    active_years: $('#actorCreateActiveYears').value.trim(),
    debut_date: $('#actorCreateDebutDate').value.trim(),
    debut_work: $('#actorCreateDebutWork').value.trim(),
    early_life: $('#actorCreateEarlyLife').value.trim(),
    career_events: parseCareer($('#actorCreateCareerEvents').value),
    filmography_candidates: parseFilmography($('#actorCreateFilmographyCandidates').value),
    sources: $('#actorCreateSources')
      .value.split(/\n+/)
      .map(x => x.trim())
      .filter(Boolean),
    agency: $('#actorCreateAgency').value.trim(),
    representative_works: actorSmartList($('#actorCreateRepresentativeWorks').value),
    bio: $('#actorCreateBio').value.trim(),
    recognition_meta: {}
  };
  actors.push(a);
  let imageAdded = 0;
  try {
    imageAdded = await saveActorSmartImage(a);
  } catch (err) {
    console.warn(err);
    showToast('演員已建立，但圖片處理失敗');
  }
  saveData();
  renderActorPage();
  renderQuickActors();
  renderSystemPage();
  editingActorId = a.id;
  openActorDetail(a.id);
  clearSmartImages('actor');
  showToast(imageAdded ? '演員與肖像已建立' : '演員已建立');
}

function openActorCreateSmart() {
  actorCreateSmartMode = true;
  actorSmartParsed = null;
  clearSmartImages('actor');
  $('#actorSmartCurrentName').textContent = '新增演員';
  $('#actorSmartIdentityHint').textContent = '解析後帶入新增演員表單，不會直接建立';
  $('#actorSmartPasteInput').value = '';
  $('#actorSmartPreview').innerHTML = '';
  $('#actorSmartGuide').hidden = true;
  $('#actorSmartStatus').className = 'actor-smart-status';
  $('#actorSmartStatus').textContent = '尚未解析';
  $('#actorSmartApplyBlankBtn').disabled = true;
  $('#actorSmartApplySelectedBtn').disabled = true;
  $('#actorSmartPasteModal').style.display = 'flex';
  $('#actorSmartPasteModal').setAttribute('aria-hidden', 'false');
}

function applyActorSmartToCreate() {
  const p = actorSmartParsed || {},
    map = {
      stage_name: 'Name',
      real_name: 'RealName',
      english_name: 'EnglishName',
      occupation: 'Occupation',
      nationality: 'Nationality',
      ethnicity: 'Ethnicity',
      native_place: 'NativePlace',
      birthplace: 'Birthplace',
      birth_date: 'BirthDate',
      languages: 'Languages',
      education: 'Education',
      department: 'Department',
      aliases: 'Aliases',
      nicknames: 'Nicknames',
      former_names: 'FormerNames',
      agency: 'Agency',
      active_years: 'ActiveYears',
      debut_date: 'DebutDate',
      debut_work: 'DebutWork',
      representative_works: 'RepresentativeWorks',
      bio: 'Bio',
      early_life: 'EarlyLife',
      career_events: 'CareerEvents',
      filmography_candidates: 'FilmographyCandidates',
      sources: 'Sources'
    };
  Object.entries(map).forEach(([k, s]) => {
    if (p[k] != null) {
      let v;
      if (k === 'career_events') v = careerLines(p[k]);
      else if (k === 'filmography_candidates') v = filmographyLines(p[k]);
      else if (Array.isArray(p[k])) v = p[k].map(actorSmartTraditional).join(k === 'sources' ? '\n' : '、');
      else v = actorSmartTraditional(p[k]);
      const el = $('#actorCreate' + s);
      if (el) el.value = v;
    }
  });
  if (p.gender) $('#actorCreateGender').value = p.gender;
  if (p.identity) $('#actorCreateIdentity').value = p.identity;
  else if (p.occupation)
    $('#actorCreateIdentity').value = /配音/.test(String(p.occupation)) ? 'voice_actor' : 'actor';
  actorCreateSmartMode = false;
  closeActorSmartPaste();
  showToast('辨識資料已帶入新增演員表單');
}
