/* Actor smart paste: standard format, AI prompt, parser, preview, apply. */

const ACTOR_STANDARD_FORMAT = `藝名：
本名：
英文名：
別名：
曾用名：
暱稱：
性別：
身分：
國籍：
民族：
籍貫：
出生地：
出生日期：
語言：
畢業院校：
就讀科系：
職業：
經紀／所屬：
活躍年代：
出道日期：
出道作品：
代表作品：
人物介紹：
早年經歷：
演藝經歷：
  年份｜事件
參演作品：
  作品名稱｜作品形式｜年份｜演出定位｜飾 角色名
資料來源：
  來源名稱或網址`;

const ACTOR_AI_CLEAN_PROMPT = `你是一位專業的「影視人物資料庫管理員」，能整理演員、配音員、導演、編劇、主持人及其他影視從業人員資料。

我會提供人物姓名、已知線索，或貼上來自百科、社群、影視平台、搜尋結果及其他網站的人物資料。若只有姓名與線索，請先聯網交叉查證；若已有原始資料，仍須檢查是否混入同名人物。原始內容可能格式混亂、簡繁混合、有廣告文字、參考資料標記、重複資訊或缺少部分欄位。

請將內容整理為「影視人物標準辨識格式」。

規則：
1. 所有簡體中文轉為繁體中文。
2. 不得自行猜測原文沒有提供的資料。
3. 無法確認的欄位留空，不要填「未知」。
4. 百科標題、文章標題與公開使用姓名一律優先填入「藝名」作為顯示名稱；不得因此推定為本名。
5. 「本名」只有在來源明確出現「本名為／原名為／真名為」或本名欄位時才能填寫，否則必須留空。
6. 藝名、本名、別名、曾用名、暱稱必須分開，不可自行認定為同一種類。
7. 同名同姓不能自行判定為同一人物。
8. 代表作品使用「、」分隔。
9. 出生日期只有在來源明確寫出「出生日期／出生於」時才能填寫，並統一為 YYYY-MM-DD；演藝經歷、作品播出、貼文或帳號使用日期不得當成生日。
10. 人物介紹可以整理語句，但不得加入原資料沒有的事實。
11. 移除網站導覽、廣告、參考資料編號等無關內容。
12. 只輸出以下格式，不要另外解說。
13. 年齡不得保存，僅輸出出生日期；星座可由日期計算，不必輸出。
14. 出生地與籍貫、藝名與本名、別名與暱稱必須分開，不可混用。
15. 參演作品須分開作品名稱、作品形式、年份、演出定位與角色名；查無可靠資料的部分留空。
16. 演藝經歷按「年份｜事件」逐行輸出；不得把作品首播日期誤認為人物出生日期。
17. 網站引用編號、Markdown連結標記與廣告文字不得混入正式欄位；來源網址只放在資料來源。
18. 必須使用出生日期、出生地、院校、經紀公司、作品與角色等線索核對人物身分；不得把同名演員或網紅資料混合。

${ACTOR_STANDARD_FORMAT}

如果資料中出現疑似同名人物、互相矛盾的出生日期、本名、院校等身份資訊，不要自行合併，在最後增加：

身份疑義：

並簡短列出衝突內容。`;

let actorSmartGuideMode = '';

function actorPromptText() {
  const a = actorCreateSmartMode ? null : actorById(editingActorId);
  const clues = a
    ? `\n【目前待查人物】\n人物姓名：${a.name}\n已知本名：${a.real_name || '尚未確認'}\n已知出生日期：${a.birth_date || '尚未確認'}\n已知代表作品：${(a.representative_works || []).join('、') || '尚未確認'}\n`
    : '';
  return ACTOR_AI_CLEAN_PROMPT.replace('\n\n我會提供', `${clues}\n我會提供`);
}

function showActorSmartGuide(mode) {
  const guide = $('#actorSmartGuide');
  if (actorSmartGuideMode === mode && guide && !guide.hidden) {
    guide.hidden = true;
    actorSmartGuideMode = '';
    return;
  }
  actorSmartGuideMode = mode;
  const isPrompt = mode === 'prompt';
  $('#actorSmartGuideTitle').textContent = isPrompt ? 'AI 整理提示詞' : '影視人物標準辨識格式';
  $('#actorSmartGuideText').textContent = isPrompt ? actorPromptText() : ACTOR_STANDARD_FORMAT;
  $('#actorSmartGuide').hidden = false;
}

async function copyActorSmartGuide() {
  const text = $('#actorSmartGuideText').textContent || '';
  try {
    await navigator.clipboard.writeText(text);
    showToast(actorSmartGuideMode === 'prompt' ? 'AI 整理提示詞已複製' : '標準辨識格式已複製');
  } catch (e) {
    const ta = document.createElement('textarea');
    ta.value = text;
    document.body.appendChild(ta);
    ta.select();
    document.execCommand('copy');
    ta.remove();
    showToast('已複製');
  }
}

const ACTOR_SMART_FIELDS = [
  ['stage_name', '藝名'],
  ['real_name', '本名'],
  ['english_name', '英文名'],
  ['aliases', '別名'],
  ['nicknames', '暱稱'],
  ['former_names', '曾用名'],
  ['gender', '性別'],
  ['identity', '身分'],
  ['nationality', '國籍'],
  ['ethnicity', '民族'],
  ['native_place', '籍貫'],
  ['birthplace', '出生地'],
  ['birth_date', '出生日期'],
  ['languages', '語言'],
  ['education', '畢業院校'],
  ['department', '就讀科系'],
  ['occupation', '職業'],
  ['agency', '經紀／所屬'],
  ['active_years', '活躍年代'],
  ['debut_date', '出道日期'],
  ['debut_work', '出道作品'],
  ['representative_works', '代表作品'],
  ['bio', '人物介紹'],
  ['early_life', '早年經歷'],
  ['career_events', '演藝經歷'],
  ['filmography_candidates', '參演作品'],
  ['sources', '資料來源']
];

let actorSmartParsed = null;

function actorSmartList(v) {
  return Array.isArray(v)
    ? v
    : String(v || '')
        .replace(/[《》]/g, '')
        .split(/[、,，;；\n]+/)
        .map(x => x.trim())
        .filter(Boolean);
}

function actorSmartDate(v) {
  v = String(v || '').trim();
  let m = v.match(/(\d{4})\s*[年\/\-.]\s*(\d{1,2})\s*[月\/\-.]\s*(\d{1,2})\s*日?/);
  return m
    ? `${m[1]}-${String(m[2]).padStart(2, '0')}-${String(m[3]).padStart(2, '0')}`
    : /^\d{4}-\d{2}-\d{2}$/.test(v)
      ? v
      : '';
}

function actorSmartTraditional(v) {
  if (Array.isArray(v)) return v.map(x => actorSmartTraditional(x));
  const raw = String(v ?? '').trim();
  if (!raw) return '';
  try {
    return forceTraditionalText(raw);
  } catch (e) {
    return raw;
  }
}

function parseActorSmartText(input) {
  // 先整段簡轉繁，再解析；這樣「艺名 权书娴」與「藝名：權書嫻」都走同一套規則。
  let text = actorSmartTraditional(String(input || '').replace(/\r/g, '')).trim();
  const r = {};
  const labels = {
    stage_name: ['藝名／顯示名稱', '藝名/顯示名稱', '藝名', '主要姓名', '顯示名稱'],
    real_name: ['本名', '原名', '真名'],
    english_name: ['英文名', '英語名', '英语名', '外文名'],
    aliases: ['別名', '其他名稱'],
    nicknames: ['暱稱', '綽號'],
    former_names: ['曾用名', '舊名'],
    gender: ['性別'],
    identity: ['身分', '身份'],
    nationality: ['國籍'],
    ethnicity: ['民族'],
    native_place: ['籍貫'],
    birthplace: ['出生地', '出生地點'],
    birth_date: ['出生日期', '生日'],
    languages: ['語言', '使用語言'],
    education: ['畢業院校', '院校', '學校'],
    department: ['就讀科系', '科系', '專業'],
    occupation: ['職業'],
    agency: ['經紀公司', '所屬公司', '經紀／所屬', '經紀/所屬'],
    representative_works: ['代表作品', '代表作'],
    active_years: ['活躍年代', '活躍年份'],
    debut_date: ['出道日期', '出道時間'],
    debut_work: ['出道作品'],
    bio: ['人物介紹', '人物簡介', '簡介'],
    early_life: ['早年經歷'],
    career_events: ['演藝經歷'],
    filmography_candidates: ['參演作品', '作品履歷'],
    sources: ['資料來源', '來源資訊']
  };
  const labelToKey = [];
  Object.entries(labels).forEach(([k, arr]) => arr.forEach(label => labelToKey.push([label, k])));
  labelToKey.sort((a, b) => b[0].length - a[0].length);

  const lines = text
    .split('\n')
    .map(x => x.trim())
    .filter(Boolean);
  let smartSection = '';
  for (const rawLine of lines) {
    const line = rawLine
      .replace(/^[*•·\-]\s*/, '')
      .replace(/\*\*/g, '')
      .replace(/\s*\(\s*\[[^\]]+\]\(.*\)\s*\)\s*$/, '')
      .trim();
    let matched = false;
    for (const [label, key] of labelToKey) {
      // 支援：欄位：值 / 欄位:值 / 欄位 值 / 欄位　值
      if (line === label || line === label + '：' || line === label + ':') {
        if (['career_events', 'filmography_candidates', 'sources'].includes(key)) smartSection = key;
        matched = true;
        break;
      }
      if (line.startsWith(label)) {
        let value = line
          .slice(label.length)
          .replace(/^[\s　：:＝=]+/, '')
          .trim();
        if (value) {
          r[key] = value;
          smartSection = '';
          matched = true;
          break;
        }
      }
    }
    if (matched) continue;
    if (smartSection === 'career_events') {
      const p = line.split(/[｜|]/).map(x => x.trim());
      if (p.length >= 2) {
        (r.career_events || (r.career_events = [])).push({ year: p.shift(), event: p.join('｜') });
      }
      continue;
    }
    if (smartSection === 'filmography_candidates') {
      const p = line.split(/[｜|]/).map(x => x.trim());
      if (p.length >= 2) {
        (r.filmography_candidates || (r.filmography_candidates = [])).push({
          title: p[0] || '',
          format: p[1] || '',
          year: p[2] || '',
          cast_type: p[3] || '',
          role_name: String(p[4] || '').replace(/^(?:飾|饰)\s*/, '')
        });
      }
      continue;
    }
    if (smartSection === 'sources') {
      (r.sources || (r.sources = [])).push(line);
      continue;
    }
  }
  // 一般介紹文字 fallback：日期必須緊鄰「出生」語意，禁止拿演藝經歷中的任意日期當生日。
  if (!r.birth_date) {
    const m = text.match(
      /(?:出生日期|出生於|出生于)[ \t　]*[為是：:]*[ \t　]*((?:19|20)\d{2}[ \t　]*[年\/\-.][ \t　]*\d{1,2}[ \t　]*[月\/\-.][ \t　]*\d{1,2}[ \t　]*日?)/
    );
    if (m) r.birth_date = m[1];
  }
  if (!r.birth_date) {
    const m = text.match(
      /((?:19|20)\d{2}[ \t　]*年[ \t　]*\d{1,2}[ \t　]*月[ \t　]*\d{1,2}[ \t　]*日)[ \t　]*(?:出生於|出生于|出生)/
    );
    if (m) r.birth_date = m[1];
  }
  if (!r.gender) {
    if (/女演員|性別[\s　：:]*女/.test(text)) r.gender = '女';
    else if (/男演員|性別[\s　：:]*男/.test(text)) r.gender = '男';
  }
  if (!r.occupation && /演員/.test(text)) r.occupation = '演員';
  if (!r.education) {
    const m = text.match(/(?:畢業於|畢業自)([^，。；;\n]+)/);
    if (m) r.education = m[1].trim();
  }
  if (!r.birthplace) {
    const m = text.match(/(?:出生於)([^，。；;\n]+)/);
    if (m) {
      const candidate = m[1].trim();
      if (!/^(?:19|20)\d{2}[年\/\-.]/.test(candidate)) r.birthplace = candidate;
    }
  }
  if (!r.real_name) {
    const m = text.match(/(?:本名|原名)[為是：: \t　]+([^，。；;\n]+)/);
    if (m) r.real_name = m[1].trim();
  }
  if (!r.stage_name) {
    const m = text.match(/(?:藝名)[為是：: \t　]+([^，。；;\n]+)/);
    if (m) r.stage_name = m[1].trim();
  }

  ['aliases', 'nicknames', 'former_names', 'representative_works', 'languages', 'sources'].forEach(k => {
    if (r[k] != null) r[k] = actorSmartList(actorSmartTraditional(r[k]));
  });
  [
    'stage_name',
    'real_name',
    'english_name',
    'nationality',
    'ethnicity',
    'native_place',
    'birthplace',
    'education',
    'department',
    'occupation',
    'agency',
    'active_years',
    'debut_date',
    'debut_work',
    'bio',
    'early_life'
  ].forEach(k => {
    if (r[k] != null)
      r[k] = actorSmartTraditional(r[k])
        .replace(/^[《》]|[《》]$/g, '')
        .trim();
  });
  if (r.birth_date) r.birth_date = actorSmartDate(r.birth_date);
  if (r.gender) r.gender = /女/.test(r.gender) ? 'female' : /男/.test(r.gender) ? 'male' : 'unknown';
  if (r.identity)
    r.identity = /演員兼配音|演员兼配音/.test(r.identity)
      ? 'actor_voice'
      : /配音|聲優|声优/.test(r.identity)
        ? 'voice_actor'
        : /演員|演员/.test(r.identity)
          ? 'actor'
          : 'other';
  r._warnings = [];
  r._suspect_fields = [];
  const current = !actorCreateSmartMode ? actorById(editingActorId) : null;
  // 編輯既有演員時，若整理結果只把目前公開姓名塞進「本名」，視為欄位錯置，不准寫入本名。
  if (
    current &&
    !r.stage_name &&
    r.real_name &&
    sameActorName(r.real_name, current.name) &&
    !String(current.real_name || '').trim()
  ) {
    r.stage_name = current.stage_name || current.name;
    delete r.real_name;
    r._warnings.push(`「${current.name}」只有公開姓名依據，已保留為藝名／顯示名稱，本名維持空白。`);
  }
  // 防止 AI 把完整欄位字串塞進另一個姓名欄位。
  if (r.stage_name && /^(?:本名|原名|真名)\s*[：:]/.test(r.stage_name)) {
    r._warnings.push('藝名內容疑似混入本名欄位文字，已停止自動套用。');
    r._suspect_fields.push('stage_name');
  }
  if (r.real_name && /^(?:藝名|顯示名稱)\s*[：:]/.test(r.real_name)) {
    r._warnings.push('本名內容疑似混入藝名欄位文字，已停止自動套用。');
    r._suspect_fields.push('real_name');
  }
  return r;
}

function actorSmartDisplay(k, v) {
  if (k === 'career_events' && Array.isArray(v))
    return v.map(x => `${x.year || ''}｜${x.event || ''}`).join('；') || '—';
  if (k === 'filmography_candidates' && Array.isArray(v))
    return (
      v
        .map(
          x =>
            `${x.title || ''}｜${x.format || ''}｜${x.year || ''}｜${x.cast_type || ''}｜${x.role_name || ''}`
        )
        .join('；') || '—'
    );
  if (Array.isArray(v)) return v.join('、') || '—';
  if (k === 'gender') return v === 'female' ? '女' : v === 'male' ? '男' : v === 'unknown' ? '未分類' : '—';
  if (k === 'identity') return actorIdentityLabel(v);
  return String(v || '—');
}

function actorSmartEmpty(v) {
  return Array.isArray(v) ? !v.length : !String(v || '').trim() || /^未知$/.test(String(v).trim());
}

function actorSmartCurrentValue(a, k) {
  if (k === 'stage_name') return a.stage_name || a.name || '';
  return a[k];
}

function openActorSmartPaste() {
  actorCreateSmartMode = false;
  const a = actorById(editingActorId);
  if (!a) return;
  actorSmartParsed = null;
  clearSmartImages('actor');
  $('#actorSmartCurrentName').textContent = a.name;
  $('#actorSmartIdentityHint').textContent = `Actor ID：${a.id} · 姓名不是唯一識別`;
  $('#actorSmartPasteInput').value = '';
  $('#actorSmartPreview').innerHTML = '';
  $('#actorSmartGuide').hidden = true;
  $('#actorSmartStatus').className = 'actor-smart-status';
  $('#actorSmartStatus').textContent = '尚未解析';
  $('#actorSmartApplyBlankBtn').disabled = true;
  $('#actorSmartApplySelectedBtn').disabled = true;
  $('#actorSmartPasteModal').style.display = 'flex';
  $('#actorSmartPasteModal').setAttribute('aria-hidden', 'false');
  setTimeout(() => $('#actorSmartPasteInput').focus(), 30);
}

function closeActorSmartPaste() {
  $('#actorSmartPasteModal').style.display = 'none';
  $('#actorSmartPasteModal').setAttribute('aria-hidden', 'true');
}

function renderActorSmartPreview() {
  const a = actorCreateSmartMode
    ? {
        name: '',
        stage_name: '',
        gender: 'unknown',
        aliases: [],
        nicknames: [],
        former_names: [],
        representative_works: []
      }
    : actorById(editingActorId);
  const p = actorSmartParsed || {};
  const suspectFields = new Set(p._suspect_fields || []);
  const recognitionWarnings = Array.isArray(p._warnings) ? p._warnings : [];
  const detected = ACTOR_SMART_FIELDS.filter(([k]) => p[k] != null && !actorSmartEmpty(p[k]));
  if (!detected.length) {
    $('#actorSmartPreview').innerHTML = '';
    $('#actorSmartStatus').className = 'actor-smart-status warn';
    $('#actorSmartStatus').textContent =
      '沒有解析到人物欄位。可直接貼「藝名 權書嫻」或「藝名：權書嫻」這類格式。';
    $('#actorSmartApplyBlankBtn').disabled = true;
    $('#actorSmartApplySelectedBtn').disabled = true;
    return;
  }
  let conflicts = 0,
    adds = 0,
    same = 0;
  const rows = detected
    .map(([k, label]) => {
      const oldv = actorSmartCurrentValue(a, k);
      const oldText = actorSmartDisplay(k, oldv),
        newText = actorSmartDisplay(k, p[k]);
      const eq = oldText === newText;
      const add = actorSmartEmpty(oldv) && !actorSmartEmpty(p[k]);
      const merge = Array.isArray(p[k]) && !add && !eq;
      if (eq) same++;
      else if (add) adds++;
      else if (merge) adds++;
      else conflicts++;
      // 空白欄位與清單合併可安全套用；既有純文字衝突預設不勾選。
      const suspect = suspectFields.has(k);
      return `<div class="actor-smart-row ${eq ? 'same' : ''}">
     <input class="actor-smart-check" type="checkbox" data-field="${k}" ${(add || merge) && !suspect ? 'checked' : ''}>
     <div class="field">${label}</div>
     <div class="old">${esc(oldText)}</div>
     <div class="arrow">${eq ? '＝' : '→'}</div>
     <div class="new">${esc(newText)} ${suspect ? '<span class="meta">可疑，未勾選</span>' : eq ? '<span class="meta">相同</span>' : add ? '<span class="meta">補入空白</span>' : merge ? '<span class="meta">合併去重</span>' : '<span class="meta">資料衝突，未勾選</span>'}</div>
   </div>`;
    })
    .join('');
  $('#actorSmartPreview').innerHTML =
    `<div class="actor-smart-row head"><span>套用</span><span>欄位</span><span>目前資料</span><span></span><span>辨識結果</span></div>${rows}`;
  $('#actorSmartStatus').className =
    'actor-smart-status ' + (conflicts || recognitionWarnings.length ? 'warn' : 'ok');
  $('#actorSmartStatus').textContent =
    `已辨識 ${detected.length} 個欄位：可補空白 ${adds}、內容相同 ${same}、需確認更新 ${conflicts}。已自動轉為繁體中文。${recognitionWarnings.length ? ' ⚠ ' + recognitionWarnings.join(' ') : ''}`;
  $('#actorSmartApplyBlankBtn').disabled = adds === 0;
  $('#actorSmartApplySelectedBtn').disabled = false;
}

async function applyActorSmart(mode) {
  let a = actorById(editingActorId);
  if (!a || (!actorSmartParsed && !smartImages.actor.length)) return;
  actorSmartParsed = actorSmartParsed || {};
  const selected = new Set(
    [...$$('#actorSmartPreview .actor-smart-check')].filter(x => x.checked).map(x => x.dataset.field)
  );
  const conflicts = ACTOR_SMART_FIELDS.filter(
    ([k]) =>
      selected.has(k) &&
      !actorSmartEmpty(actorSmartCurrentValue(a, k)) &&
      !Array.isArray(actorSmartParsed[k]) &&
      actorSmartDisplay(k, actorSmartCurrentValue(a, k)) !== actorSmartDisplay(k, actorSmartParsed[k])
  ).map(([, label]) => label);
  if (
    mode === 'selected' &&
    conflicts.length &&
    !confirm(`以下既有欄位將被更新：${conflicts.join('、')}。\n\n未勾選欄位會保留原資料，確定套用？`)
  )
    return;
  let changed = 0;
  for (const [k] of ACTOR_SMART_FIELDS) {
    if (actorSmartParsed[k] == null) continue;
    const oldv = actorSmartCurrentValue(a, k);
    if (mode === 'blank' && !actorSmartEmpty(oldv)) continue;
    if (mode === 'selected' && !selected.has(k)) continue;
    let v = actorSmartParsed[k];
    if (k === 'stage_name') {
      const nn = canonicalActorName(actorSmartTraditional(v));
      if (nn && nn !== a.name) {
        if (!renameActor(a.name, nn)) continue;
        a = actorById(editingActorId) || findActorByEquivalentName(nn) || a;
      }
      a.stage_name = nn || a.name;
      changed++;
    } else if (k === 'career_events' || k === 'filmography_candidates') {
      const old = Array.isArray(a[k]) ? a[k] : [],
        all = [...old, ...(Array.isArray(v) ? v : [])],
        seen = new Set();
      a[k] = all.filter(x => {
        const key = JSON.stringify(x);
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      });
      changed++;
    } else {
      a[k] = Array.isArray(v)
        ? [...new Set([...(Array.isArray(a[k]) ? a[k] : []), ...v.map(actorSmartTraditional)])]
        : actorSmartTraditional(v);
      if (k === 'gender') a[k] = v; // gender 已是 enum，不做中文字轉換
      changed++;
    }
  }
  a.recognition_meta = {
    schema: 'willy-performer-recognition',
    version: '2.0',
    method: 'smart_paste',
    traditionalized: true,
    updated_at: new Date().toISOString()
  };
  let imageAdded = 0;
  try {
    imageAdded = await saveActorSmartImage(a);
  } catch (err) {
    console.warn(err);
    showToast('文字已套用，但圖片處理失敗');
  }
  saveData();
  renderActorPage();
  renderQuickActors();
  openActorDetail(a.id);
  closeActorSmartPaste();
  clearSmartImages('actor');
  showToast(
    `${mode === 'blank' ? `已補入 ${changed} 個空白欄位` : `已套用 ${changed} 個勾選欄位`}${imageAdded ? `，並加入 ${imageAdded} 張人物影像` : ''}`
  );
}
