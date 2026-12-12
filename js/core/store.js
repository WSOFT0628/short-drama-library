/* Storage keys, global state, load/save and core lookups. */

const KEY_ACTORS = 'sdn_v2_actors';

const KEY_HISTORY = 'sdn_v2_history';

const KEY_SETTINGS = 'sdn_v2_settings';

const KEY_DRAFT = 'sdn_v2_draft';

const KEY_TEMPLATES = 'sdn_v2_templates';

let actors = [];

let historyData = [];

let selectedMale = [];

let selectedFemale = [];

let ratings = ['@'];

let mode = 'full';

let conv = 'none';

let settings = {
  theme: 'light',
  favorite_first: true,
  default_mode: 'full',
  default_conv: 'none',
  auto_history: true,
  quick_actors: true,
  restore_draft: true,
  reset_after_copy: false,
  active_template: 'default',
  work_view: 'cards',
  work_page_size: 50,
  actor_view: 'cards',
  watch_progress: true,
  backup_images: true
};

let templates = [];

let importRows = [];

let showImportedRows = false;

let storyGroups = [];

let editingStoryGroupId = null;

let ccS2T = null,
  ccT2S = null;

function safeParse(raw, fallback) {
  try {
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

function makeId(prefix) {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 9)}`;
}

function ensureStableIds() {
  let changed = false;
  actors.forEach(a => {
    if (!a.id) {
      a.id = makeId('actor');
      changed = true;
    }
    if (!Array.isArray(a.aliases)) {
      a.aliases = [];
      changed = true;
    }
  });
  historyData.forEach(w => {
    if (!w.id) {
      w.id = makeId('work');
      changed = true;
    }
    if (!Array.isArray(w.actor_ids)) {
      w.actor_ids = (w.actors || []).map(name => findActorByEquivalentName(name)?.id).filter(Boolean);
      changed = true;
    }
    if (!w.updated_at) {
      w.updated_at = w.time || new Date().toISOString();
      changed = true;
    }
    if (!w.created_at) {
      w.created_at = w.time || w.updated_at;
      changed = true;
    }
    if (!Array.isArray(w.tags)) {
      w.tags = [];
      changed = true;
    }
    if (typeof w.notes !== 'string') {
      w.notes = '';
      changed = true;
    }
    if (typeof w.version_name !== 'string') {
      w.version_name = '';
      changed = true;
    }
    if (typeof w.aliases !== 'string') {
      w.aliases = '';
      changed = true;
    }
    if (typeof w.work_type !== 'string') {
      w.work_type = '';
      changed = true;
    }
    if (typeof w.original_work !== 'string') {
      w.original_work = '';
      changed = true;
    }
    if (typeof w.platform !== 'string') {
      w.platform = '';
      changed = true;
    }
    if (typeof w.premiere_date !== 'string') {
      w.premiere_date = '';
      changed = true;
    }
    if (typeof w.episode_duration !== 'string') {
      w.episode_duration = '';
      changed = true;
    }
    if (!Array.isArray(w.media_sources)) {
      w.media_sources = [];
      changed = true;
    }
    w.media_sources = w.media_sources.map((m, i) => normalizeMedia(m, i)).filter(m => m.url);
    if (!Array.isArray(w.images)) {
      w.images = [];
      changed = true;
    }
    if (typeof w.poster_image_id !== 'string') {
      w.poster_image_id = '';
      changed = true;
    }
    if (!w.watch_progress || typeof w.watch_progress !== 'object') {
      w.watch_progress = {};
      changed = true;
    }
    if (typeof w.favorite !== 'boolean') {
      w.favorite = false;
      changed = true;
    }
  });
  if (changed) saveData();
}

function actorById(id) {
  return actors.find(a => a.id === id) || null;
}

function workById(id) {
  return historyData.find(w => w.id === id) || null;
}

function getWorkActors(work) {
  if (Array.isArray(work?.actor_ids) && work.actor_ids.length) {
    return work.actor_ids.map(actorById).filter(Boolean);
  }
  return (work?.actors || []).map(n => findActorByEquivalentName(n)).filter(Boolean);
}

function syncWorkLegacyFields(work) {
  const as = getWorkActors(work);
  work.actors = as.map(a => a.name);
  work.male_actors = as.filter(a => a.gender === 'male').map(a => a.name);
  work.female_actors = as.filter(a => a.gender === 'female').map(a => a.name);
  const actorText = work.actors.join('x');
  const ratingText = Array.isArray(work.ratings) ? work.ratings.join('') : work.rating || '';
  work.rating = ratingText;
  work.output = `[Multi Sub]《${work.title || ''}》${actorText}${ratingText ? ' ' + ratingText : ''}`;
}

function normalizeActorBase(a) {
  if (typeof a === 'string')
    return {
      id: makeId('actor'),
      name: a,
      gender: 'unknown',
      identity: 'actor',
      use_count: 0,
      last_used: null,
      favorite: false,
      aliases: [],
      bio: '',
      portrait_image_id: ''
    };
  return {
    id: a?.id || makeId('actor'),
    name: String(a?.name || '').trim(),
    gender: ['male', 'female', 'unknown'].includes(a?.gender) ? a.gender : 'unknown',
    use_count: Number(a?.use_count || 0),
    last_used: a?.last_used || null,
    favorite: !!a?.favorite,
    aliases: Array.isArray(a?.aliases) ? [...a.aliases] : [],
    identity: ['actor', 'voice_actor', 'actor_voice', 'other'].includes(a?.identity) ? a.identity : 'actor',
    bio: String(a?.bio || ''),
    portrait_image_id: String(a?.portrait_image_id || '')
  };
}

function normalizeActor(input) {
  const raw = input && typeof input === 'object' ? input : {};
  let a = normalizeActorBase(input);
  Object.assign(a, {
    stage_name: String(raw.stage_name || a.name || '').trim(),
    real_name: String(raw.real_name || '').trim(),
    nationality: String(raw.nationality || '').trim(),
    birthplace: String(raw.birthplace || '').trim(),
    birth_date: String(raw.birth_date || '').trim(),
    education: String(raw.education || '').trim(),
    occupation: String(raw.occupation || '演員').trim(),
    agency: String(raw.agency || '').trim(),
    english_name: String(raw.english_name || '').trim(),
    ethnicity: String(raw.ethnicity || '').trim(),
    native_place: String(raw.native_place || '').trim(),
    languages: Array.isArray(raw.languages) ? raw.languages : [],
    department: String(raw.department || '').trim(),
    active_years: String(raw.active_years || '').trim(),
    debut_date: String(raw.debut_date || '').trim(),
    debut_work: String(raw.debut_work || '').trim(),
    early_life: String(raw.early_life || '').trim(),
    career_events: Array.isArray(raw.career_events)
      ? raw.career_events
          .filter(Boolean)
          .map(x =>
            typeof x === 'string'
              ? { year: '', event: x }
              : { year: String(x.year || ''), event: String(x.event || '') }
          )
      : [],
    sources: Array.isArray(raw.sources) ? raw.sources.filter(Boolean).map(String) : [],
    filmography_candidates: Array.isArray(raw.filmography_candidates)
      ? raw.filmography_candidates.filter(Boolean).map(x =>
          typeof x === 'string'
            ? { title: x, format: '', year: '', cast_type: '', role_name: '' }
            : {
                title: String(x.title || ''),
                format: String(x.format || ''),
                year: String(x.year || ''),
                cast_type: String(x.cast_type || ''),
                role_name: String(x.role_name || '')
              }
        )
      : [],
    representative_works: Array.isArray(raw.representative_works) ? raw.representative_works : [],
    former_names: Array.isArray(raw.former_names) ? raw.former_names : [],
    nicknames: Array.isArray(raw.nicknames) ? raw.nicknames : [],
    name_variants: Array.isArray(raw.name_variants) ? raw.name_variants : [],
    recognition_meta:
      raw.recognition_meta && typeof raw.recognition_meta === 'object' ? raw.recognition_meta : {},
    images: Array.isArray(raw.images)
      ? raw.images
          .filter(x => x && String(x.id || '').trim())
          .map(x => ({
            id: String(x.id),
            name: String(x.name || '人物影像'),
            created_at: x.created_at || new Date().toISOString()
          }))
      : []
  });
  if (a.portrait_image_id && !a.images.some(x => x.id === a.portrait_image_id))
    a.images.unshift({ id: a.portrait_image_id, name: '主要肖像', created_at: new Date().toISOString() });
  return a;
}

function loadData() {
  actors = safeParse(localStorage.getItem(KEY_ACTORS) || '[]', [])
    .map(normalizeActor)
    .filter(a => a.name);
  historyData = safeParse(localStorage.getItem(KEY_HISTORY) || '[]', []);
  // 非破壞性演員索引修復：演員清單遺失時，從作品關聯重建。
  // 正常情況完全沿用 sdn_v2_actors；只有主檔為空、作品仍保有演員姓名時才重建索引。
  if (!actors.length && Array.isArray(historyData) && historyData.length) {
    const recovered = new Map();
    const add = (name, gender = 'unknown') => {
      name = String(name || '').trim();
      if (!name) return;
      const key = name.toLocaleLowerCase('zh-Hant');
      if (!recovered.has(key)) recovered.set(key, normalizeActor({ name, gender }));
      else if (recovered.get(key).gender === 'unknown' && gender !== 'unknown')
        recovered.get(key).gender = gender;
    };
    historyData.forEach(w => {
      (Array.isArray(w.male_actors) ? w.male_actors : []).forEach(n => add(n, 'male'));
      (Array.isArray(w.female_actors) ? w.female_actors : []).forEach(n => add(n, 'female'));
      (Array.isArray(w.actors) ? w.actors : []).forEach(n => add(n, 'unknown'));
    });
    if (recovered.size) {
      actors = [...recovered.values()];
      localStorage.setItem(KEY_ACTORS, JSON.stringify(actors));
      console.info(`[actors] 已由作品關聯修復 ${actors.length} 筆演員索引`);
    }
  }
  settings = {
    theme: 'light',
    favorite_first: true,
    default_mode: 'full',
    default_conv: 'none',
    auto_history: true,
    quick_actors: true,
    auto_traditional_names: true,
    work_view: 'cards',
    work_page_size: 50,
    actor_view: 'cards',
    watch_progress: true,
    backup_images: true,
    ...safeParse(localStorage.getItem(KEY_SETTINGS) || '{}', {})
  };
  templates = safeParse(localStorage.getItem(KEY_TEMPLATES) || '[]', []);
  if (!templates.length)
    templates = [
      { id: 'default', name: '標準格式', format: '[Multi Sub]《{title}》{actors} {rating}' },
      { id: 'title', name: '純劇名', format: '《{title}》 {rating}' }
    ];
}

function saveData() {
  localStorage.setItem(KEY_ACTORS, JSON.stringify(actors));
  localStorage.setItem(KEY_HISTORY, JSON.stringify(historyData));
  localStorage.setItem(KEY_SETTINGS, JSON.stringify(settings));
  localStorage.setItem(KEY_TEMPLATES, JSON.stringify(templates));
  setTimeout(auditObserve, 0);
}
