/* Work smart paste: parser, preview, apply, guide. */

let smartParsed = null;

let smartTargetWorkId = null;

function normalizeSmartKey(k) {
  return String(k || '')
    .replace(/[\s　_*#\-]/g, '')
    .replace(/[：:]+$/, '')
    .trim();
}

function splitSmartList(v) {
  return String(v || '')
    .split(/[、,，;；／/]+/)
    .map(x => x.trim())
    .filter(Boolean);
}

function parseSmartWorkText(text) {
  const result = {
    heading: '',
    title: '',
    aliases: '',
    work_type: '',
    work_format: '',
    cast_role: '',
    tags: [],
    original_work: '',
    original_author: '',
    creation_source: '',
    screenwriter: '',
    production_company: '',
    producing_company: '',
    contractor_company: '',
    filing_date: '',
    filing_title: '',
    filing_number: '',
    synopsis: '',
    actors: [],
    cast_entries: [],
    character_bios: {},
    platform: '',
    premiere_date: '',
    episode_duration: '',
    episode: '',
    episode_note: '',
    seasons: [],
    country: '',
    language: '',
    subtitles: '',
    directors: '',
    producers: '',
    filming_location: '',
    production_start: '',
    production_end: '',
    finale_date: '',
    broadcast_country: '',
    broadcast_records: [],
    ranking_records: []
  };
  const clean = s =>
    String(s || '')
      .replace(/\*\*/g, '')
      .replace(/\s*\(\s*\[[^\]]+\]\(.*\)\s*\)\s*$/, '')
      .replace(/\s*\[[\d]+\]\s*$/, '')
      .trim();
  let smartSection = '';
  String(text || '')
    .split(/\r?\n/)
    .forEach(raw => {
      const heading = raw.match(/^\s*#{1,6}\s*(.+)$/);
      if (heading) {
        result.heading = [result.heading, clean(heading[1])].filter(Boolean).join(' ');
        return;
      }
      let line = clean(raw.replace(/^\s*(?:[*•\-–—>]+\s*)+/, '').trim());
      if (!line) return;
      if (/^\|.*\|$/.test(line)) {
        const cells = line
          .slice(1, -1)
          .split('|')
          .map(x => x.replace(/<br\s*\/?>/gi, '、').trim());
        if (cells.length >= 2 && !/^[-: ]+$/.test(cells[0]))
          line = `${cells[0]}：${cells.slice(1).join('、')}`;
      }
      // Allows "中 文 名", "別 名", "**中文名**" and normal labels.
      const mm = line.match(/^(.{1,28}?)[：:]\s*(.*)$/);
      if (!mm) {
        if (smartSection === 'character_bios') {
          const parts = line
            .split(/[｜|]/)
            .map(x => x.trim())
            .filter(Boolean);
          if (parts.length >= 2) result.character_bios[parts.shift()] = parts.join('｜');
        } else if (smartSection === 'broadcast_records') {
          const p = line.split(/[｜|]/).map(x => x.trim());
          if (p.length >= 3)
            result.broadcast_records.push({
              region: p[0] || '',
              channel: p[1] || '',
              start_date: p[2] || '',
              end_date: p[3] || '',
              mode: p.slice(4).join('｜') || ''
            });
        } else if (smartSection === 'ranking_records') {
          const p = line.split(/[｜|]/).map(x => x.trim());
          if (p.length >= 4)
            result.ranking_records.push({
              region: p[0] || '',
              platform: p[1] || '',
              chart_name: p[2] || '',
              stat_date: p[3] || '',
              rank: p[4] || '',
              value: p[5] || '',
              note: p[6] || '',
              source: p.slice(7).join('｜') || ''
            });
        }
        return;
      }
      const key = normalizeSmartKey(clean(mm[1]));
      let value = clean(mm[2])
        .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
        .trim();
      if (['角色介紹', '角色介绍'].includes(key)) {
        smartSection = 'character_bios';
        const parts = value
          .split(/[｜|]/)
          .map(x => x.trim())
          .filter(Boolean);
        if (parts.length >= 2) result.character_bios[parts.shift()] = parts.join('｜');
        return;
      }
      if (['播映紀錄', '播映记录', '播出紀錄', '播出记录', '上映紀錄', '上映记录'].includes(key)) {
        smartSection = 'broadcast_records';
        if (value) {
          const p = value.split(/[｜|]/).map(x => x.trim());
          if (p.length >= 3)
            result.broadcast_records.push({
              region: p[0] || '',
              channel: p[1] || '',
              start_date: p[2] || '',
              end_date: p[3] || '',
              mode: p.slice(4).join('｜') || ''
            });
        }
        return;
      }
      if (['榜單成績', '榜单成绩', '榜單紀錄', '榜单记录', '排名紀錄', '排名记录'].includes(key)) {
        smartSection = 'ranking_records';
        if (value) {
          const p = value.split(/[｜|]/).map(x => x.trim());
          if (p.length >= 4)
            result.ranking_records.push({
              region: p[0] || '',
              platform: p[1] || '',
              chart_name: p[2] || '',
              stat_date: p[3] || '',
              rank: p[4] || '',
              value: p[5] || '',
              note: p[6] || '',
              source: p.slice(7).join('｜') || ''
            });
        }
        return;
      }
      smartSection = '';
      if (['中文名', '劇名', '剧名', '作品名'].includes(key)) result.title = value;
      else if (['別名', '别名'].includes(key)) result.aliases = value;
      else if (['作品類型', '作品类型', '類型', '类型'].includes(key))
        result.work_type = splitSmartList(value).join('、');
      else if (['作品形式', '媒體形式', '媒体形式', '劇集形式', '剧集形式', '版本形式'].includes(key))
        result.work_format = normalizeFormat(value);
      else if (['標籤', '标签'].includes(key)) result.tags = splitSmartList(value);
      else if (['原著', '原作', '原作名稱', '原作名称'].includes(key)) {
        const originalMatch = value.match(/^原[創创]劇本(?:[（(]\s*編劇[：:]\s*(.*?)[）)])?$/);
        if (originalMatch) {
          result.creation_source = '原創劇本';
          result.original_work = '';
          if (originalMatch[1]) result.screenwriter = originalMatch[1].trim();
        } else {
          const parsed = splitOriginalAuthorText(value);
          result.original_work = parsed.title;
          if (parsed.author) result.original_author = parsed.author;
        }
      } else if (
        [
          '作者',
          '原作者',
          '原作者／作者',
          '原作者/作者',
          '原著作者',
          '小說作者',
          '小说作者',
          '漫畫作者',
          '漫画作者',
          '作家'
        ].includes(key)
      )
        result.original_author = value;
      else if (['創作來源', '创作来源'].includes(key)) result.creation_source = value;
      else if (['編劇', '编剧'].includes(key)) result.screenwriter = value;
      else if (['導演', '导演'].includes(key)) result.directors = value;
      else if (['監製', '监制', '製片人', '制片人'].includes(key)) result.producers = value;
      else if (
        ['製作國家／地區', '制作国家／地区', '製作國家地區', '制作国家地区', '國家地區', '国家地区'].includes(
          key
        )
      )
        result.country = value;
      else if (['語言', '语言'].includes(key)) result.language = value;
      else if (['字幕'].includes(key)) result.subtitles = value;
      else if (['拍攝地點', '拍摄地点'].includes(key)) result.filming_location = value;
      else if (['拍攝／製作年份', '拍摄／制作年份', '製作日期', '制作日期'].includes(key)) {
        const ds = value.split(/[—–~～至]+/).map(x => x.trim());
        result.production_start = ds[0] || '';
        result.production_end = ds[1] || '';
      } else if (['製作公司', '制作公司'].includes(key)) result.production_company = value;
      else if (['出品公司'].includes(key)) result.producing_company = value;
      else if (['承製公司', '承制公司'].includes(key)) result.contractor_company = value;
      else if (['備案時間', '备案时间', '備案日期', '备案日期'].includes(key)) result.filing_date = value;
      else if (['備案名稱', '备案名称'].includes(key)) result.filing_title = value;
      else if (['備案號', '备案号'].includes(key)) result.filing_number = value;
      else if (['劇情大綱', '剧情大纲', '劇情簡介', '剧情简介', '簡介', '简介'].includes(key))
        result.synopsis = value;
      else if (['主演', '主角', '演員', '演员'].includes(key)) {
        result.actors = splitSmartList(value);
        result.cast_role = '主演';
      } else if (['配音', '聲優', '声优'].includes(key)) {
        result.actors = splitSmartList(value)
          .map(x => x.replace(/[（(]\s*飾\s+.*?[）)]/g, '').trim())
          .filter(Boolean);
        result.cast_role = '配音';
      } else if (['網路播放平台', '网络播放平台', '播放平台', '平台'].includes(key)) result.platform = value;
      else if (
        ['首播時間', '首播时间', '首播日期', '播出日期', '上映時間', '上映时间', '上映日期'].includes(key)
      ) {
        const ds = value.split(/[—–~～至]+/).map(x => x.trim());
        result.premiere_date = ds[0] || value;
        result.finale_date = ds[1] || '';
        parsePremieres(value, result);
      } else if (['完結時間', '完结时间', '完結日期', '完结日期'].includes(key)) result.finale_date = value;
      else if (
        ['播出國家／地區', '播出国家／地区', '播出國家地區', '播出国家地区', '上映地區', '上映地区'].includes(
          key
        )
      )
        result.broadcast_country = value;
      else if (['每集時間', '每集时间', '每集時長', '每集时长', '片長', '片长'].includes(key))
        result.episode_duration = value;
      else if (['集數', '集数'].includes(key)) {
        const nums = [...value.matchAll(/第\s*[一二三四五六七八九十百\d]+\s*季\s*(\d+)\s*集/g)];
        const n = value.match(/\d+/);
        result.episode = nums.length ? nums.reduce((t, m) => t + (+m[1] || 0), 0) : n ? n[0] : '';
        const note = value.match(/[（(](.*?)[）)]/);
        result.episode_note = note ? note[1].trim() : '';
        parseEpisodes(value, result);
      }
    });
  result.title = canonicalWorkTitle(result.title);
  if (!result.work_format) result.work_format = inferFormat(result);
  if (/動畫|动画/.test(result.heading || '') || /網絡動畫|网络动画/.test(result.work_type || ''))
    result.work_format = '動畫';
  if (!result.cast_role) result.cast_role = result.work_format === '動畫' ? '配音' : '主演';
  result.original_author = canonicalDbText(result.original_author);
  result.actors = result.actors.map(canonicalActorName);
  return result;
}

function openSmartPaste(workId) {
  resetWorkGuide();
  // V2.6.15: only use the explicit target supplied by the caller.
  // When creating a new work, editingWorkId is null; do NOT fall back to stale viewingWorkId.
  smartTargetWorkId = workId || null;
  smartParsed = null;
  clearSmartImages('work');
  const smartHeading = $('#smartPasteModal h2');
  if (smartHeading)
    smartHeading.textContent = smartTargetWorkId ? '✨ 智慧辨識｜更新目前作品' : '✨ 智慧貼上｜建立新作品';
  $('#smartPasteText').value = '';
  $('#smartPastePreview').innerHTML = '<div class="meta">尚未解析</div>';
  $('#smartPasteApplyBtn').disabled = true;
  $('#smartPasteApplyBlankBtn').disabled = true;
  $('#smartPasteModal').classList.add('show');
  $('#smartPasteModal').setAttribute('aria-hidden', 'false');
  setTimeout(() => $('#smartPasteText').focus(), 30);
}

function closeSmartPaste() {
  resetWorkGuide();
  $('#smartPasteModal').classList.remove('show');
  $('#smartPasteModal').setAttribute('aria-hidden', 'true');
}

const WORK_SMART_FIELDS = [
  ['title', '中文名'],
  ['aliases', '別名'],
  ['work_type', '作品類型'],
  ['work_format', '作品形式'],
  ['tags', '標籤'],
  ['creation_source', '創作來源'],
  ['original_work', '原作名稱'],
  ['original_author', '原作者／作者'],
  ['screenwriter', '編劇'],
  ['directors', '導演'],
  ['producers', '監製'],
  ['production_company', '製作公司'],
  ['producing_company', '出品公司'],
  ['contractor_company', '承製公司'],
  ['country', '製作國家／地區'],
  ['language', '語言'],
  ['subtitles', '字幕'],
  ['filming_location', '拍攝地點'],
  ['production_start', '開機／製作開始'],
  ['production_end', '殺青／製作結束'],
  ['filing_date', '備案時間'],
  ['filing_title', '備案名稱'],
  ['filing_number', '備案號'],
  ['synopsis', '劇情大綱'],
  ['actors', '演員陣容'],
  ['seasons', '季度／篇章'],
  ['platform', '播放平台'],
  ['broadcast_country', '播出國家／地區'],
  ['premiere_date', '首播／上映時間'],
  ['finale_date', '完結時間'],
  ['episode_duration', '每集時間／片長'],
  ['episode', '集數'],
  ['broadcast_records', '播映／上映紀錄'],
  ['ranking_records', '榜單成績']
];

function workCurrent(w, k) {
  if (!w) return ['tags', 'actors', 'seasons', 'broadcast_records', 'ranking_records'].includes(k) ? [] : '';
  if (k === 'creation_source') return w.creationSource || w.creation_source || '';
  if (k === 'original_work') return w.original_work || w.originalTitle || '';
  if (k === 'original_author') return w.originalAuthor || w.original_author || '';
  if (k === 'actors') return getWorkActors(w).map(a => a.name);
  return w[k] ?? (['tags', 'seasons', 'broadcast_records', 'ranking_records'].includes(k) ? [] : '');
}

function smartText(k, v) {
  if (k === 'seasons')
    return (
      (v || [])
        .map(
          s => `${s.name || ''}${s.premiere ? '｜' + s.premiere : ''}${s.episodes ? '｜' + s.episodes : ''}`
        )
        .join('；') || '—'
    );
  if (k === 'broadcast_records')
    return (
      (v || [])
        .map(r => [r.region, r.channel, r.start_date, r.end_date, r.mode].filter(Boolean).join('｜'))
        .join('；') || '—'
    );
  if (k === 'ranking_records') return rankingLines(v).replace(/\n/g, '；') || '—';
  if (Array.isArray(v)) return v.join('、') || '—';
  return String(v || '—');
}

function smartEmpty(v) {
  return Array.isArray(v) ? !v.length : !String(v || '').trim() || /^未知$/.test(String(v).trim());
}

function renderSmartPreview(data) {
  const w = workById(smartTargetWorkId),
    rows = [];
  let adds = 0,
    same = 0,
    conflicts = 0,
    merges = 0;
  for (const [k, label] of WORK_SMART_FIELDS) {
    const nv = data[k];
    if (smartEmpty(nv)) continue;
    const ov = workCurrent(w, k),
      oldText = smartText(k, ov),
      newText = smartText(k, nv),
      eq = oldText === newText,
      blank = smartEmpty(ov),
      merge = ['actors', 'tags', 'broadcast_records', 'ranking_records'].includes(k) && !blank && !eq;
    let checked = false,
      state = '';
    if (eq) {
      same++;
      state = '相同';
    } else if (blank) {
      adds++;
      checked = true;
      state = '補入空白';
    } else if (merge) {
      merges++;
      checked = true;
      state = '合併去重';
    } else {
      conflicts++;
      state = '資料衝突，未勾選';
    }
    rows.push(
      `<div class="actor-smart-row ${eq ? 'same' : ''}"><input class="work-smart-check" type="checkbox" data-field="${k}" ${checked ? 'checked' : ''}><div class="field">${label}</div><div class="old">${esc(oldText)}</div><div class="arrow">${eq ? '＝' : '→'}</div><div class="new">${esc(newText)} <span class="meta">${state}</span></div></div>`
    );
  }
  $('#smartPastePreview').innerHTML =
    `<div class="actor-smart-status ${conflicts ? 'warn' : 'ok'}">已辨識 ${rows.length} 個欄位：補空白 ${adds}、安全合併 ${merges}、相同 ${same}、衝突 ${conflicts}。衝突欄位不會自動覆蓋，「未知」不會套入。</div><div class="actor-smart-row head"><span>套用</span><span>欄位</span><span>目前資料</span><span></span><span>辨識結果</span></div>${rows.join('')}`;
  $('#smartPasteApplyBlankBtn').disabled = !adds;
  $('#smartPasteApplyBtn').disabled = !rows.length && !smartImages.work.length;
}

function parseSmartPaste() {
  try {
    const rawSmartText = $('#smartPasteText').value;
    smartParsed = parseSmartWorkText(rawSmartText);
    // RC23: feed the SAME pasted text through the cast parser.
    // RC19–21 had a cast parser, but the main work parser never invoked it.
    smartParsed.cast_entries = parseCastText(rawSmartText);
    if (smartParsed.cast_entries.length) {
      // RC24: structured cast is authoritative. Normalize Markdown residue and dedupe once.
      const uniqueCast = new Map();
      smartParsed.cast_entries.forEach(row => {
        const key = canonicalActorName(String(row.name || '').replace(/^\s*[*+\-–—•]+\s*/, ''));
        if (!key) return;
        const prev = uniqueCast.get(key) || {
          name: key,
          cast_type: '未知',
          role_name: '未知',
          role_bio: '',
          source: 'paste',
          status: 'candidate'
        };
        if (row.cast_type && row.cast_type !== '未知') prev.cast_type = row.cast_type;
        if (row.role_name && row.role_name !== '未知') prev.role_name = row.role_name;
        if (prev.role_name && smartParsed.character_bios?.[prev.role_name])
          prev.role_bio = smartParsed.character_bios[prev.role_name];
        uniqueCast.set(key, prev);
      });
      smartParsed.cast_entries = [...uniqueCast.values()];
      smartParsed.actors = smartParsed.cast_entries.map(x => x.name);
      if (!smartParsed.cast_role) smartParsed.cast_role = '主演';
    } else {
      smartParsed.actors = [...new Set((smartParsed.actors || []).map(canonicalActorName).filter(Boolean))];
    }
    if (
      !smartParsed.title &&
      !smartParsed.actors.length &&
      !smartParsed.work_type &&
      !smartParsed.ranking_records.length &&
      !smartParsed.broadcast_records.length &&
      (!smartImages.work.length || !smartTargetWorkId)
    ) {
      $('#smartPastePreview').innerHTML =
        `<div class="meta">⚠️ ${smartImages.work.length ? '建立新作品仍需提供作品名稱；圖片已保留，可補上文字後重新解析。' : '沒有辨識到作品欄位，請確認欄位名稱與冒號。'}</div>`;
      $('#smartPasteApplyBtn').disabled = true;
      showToast(smartImages.work.length ? '請補上作品名稱' : '沒有辨識到作品欄位');
      return;
    }
    if (
      smartParsed.title ||
      smartParsed.actors.length ||
      smartParsed.work_type ||
      smartParsed.ranking_records.length ||
      smartParsed.broadcast_records.length
    )
      renderSmartPreview(smartParsed);
    else $('#smartPastePreview').innerHTML = '<div class="meta">未輸入文字資料；將只套用已加入的圖片。</div>';
    $('#smartPasteApplyBtn').disabled = false;
  } catch (err) {
    console.error('Smart paste parse failed', err);
    $('#smartPastePreview').innerHTML =
      '<div class="meta">⚠️ 解析發生錯誤：' + esc(err?.message || String(err)) + '</div>';
    $('#smartPasteApplyBtn').disabled = true;
    showToast('智慧貼上解析失敗');
  }
}

function ensureSmartActor(name, identity = 'actor') {
  name = canonicalActorName(name);
  let a = findActorByEquivalentName(name);
  if (a) {
    a.identity = mergeActorIdentity(normalizeActorIdentity(a), identity);
    return a;
  }
  a = {
    id: makeId('actor'),
    name: name.trim(),
    gender: 'unknown',
    identity,
    use_count: 0,
    last_used: null,
    favorite: false,
    aliases: []
  };
  actors.push(a);
  return a;
}

async function applySmartPaste(mode = 'selected') {
  if (!smartParsed && !smartImages.work.length) return;
  smartParsed = smartParsed || parseSmartWorkText('');
  const wasExisting = !!(smartTargetWorkId && workById(smartTargetWorkId));
  let w = smartTargetWorkId ? workById(smartTargetWorkId) : null;
  if (!w) {
    w = {
      id: makeId('work'),
      actor_ids: [],
      created_at: new Date().toISOString(),
      source_type: '手動',
      ratings: [],
      tags: []
    };
    historyData.unshift(w);
    smartTargetWorkId = w.id;
  }
  const d = smartParsed;
  const selected = new Set(
    [...$$('#smartPastePreview .work-smart-check')].filter(x => x.checked).map(x => x.dataset.field)
  );
  const should = k => {
    if (smartEmpty(d[k])) return false;
    const old = workCurrent(w, k);
    return mode === 'blank' ? smartEmpty(old) : selected.has(k);
  };
  const conflictSelected = WORK_SMART_FIELDS.filter(
    ([k]) =>
      selected.has(k) &&
      !smartEmpty(workCurrent(w, k)) &&
      !['actors', 'tags', 'broadcast_records', 'ranking_records'].includes(k) &&
      smartText(k, workCurrent(w, k)) !== smartText(k, d[k])
  ).map(([, label]) => label);
  if (
    mode === 'selected' &&
    conflictSelected.length &&
    !confirm(`以下既有欄位將被更新：${conflictSelected.join('、')}。\n\n未勾選欄位會保留原資料，確定套用？`)
  )
    return;
  if (should('title')) w.title = canonicalWorkTitle(d.title);
  if (should('aliases')) w.aliases = d.aliases;
  if (should('work_type')) w.work_type = d.work_type;
  if (should('work_format')) w.work_format = normalizeFormat(d.work_format);
  if (should('seasons')) w.seasons = d.seasons.map(makeSeason);
  if (should('tags')) w.tags = [...new Set([...(w.tags || []), ...d.tags])];
  if (should('creation_source')) w.creationSource = d.creation_source;
  if (should('original_work')) {
    w.original_work = d.original_work;
    w.originalTitle = d.original_work;
  }
  if (should('original_author')) {
    w.originalAuthor = canonicalDbText(d.original_author);
    w.original_author = w.originalAuthor;
  }
  [
    'screenwriter',
    'directors',
    'producers',
    'production_company',
    'producing_company',
    'contractor_company',
    'country',
    'language',
    'subtitles',
    'filming_location',
    'production_start',
    'production_end',
    'filing_date',
    'filing_title',
    'filing_number',
    'synopsis',
    'platform',
    'broadcast_country',
    'premiere_date',
    'finale_date',
    'episode_duration',
    'episode'
  ].forEach(k => {
    if (should(k)) w[k] = d[k];
  });
  if (should('broadcast_records')) {
    const merged = [...(w.broadcast_records || []), ...(d.broadcast_records || [])],
      seen = new Set();
    w.broadcast_records = merged.filter(r => {
      const key = [r.region, r.channel, r.start_date, r.end_date, r.mode]
        .map(x => String(x || '').trim())
        .join('|');
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }
  if (should('ranking_records')) w.ranking_records = mergeRankings(w.ranking_records, d.ranking_records);
  if (w.creationSource === '原創劇本') {
    w.original_work = '';
    w.originalTitle = '';
    w.originalAuthor = '';
    w.original_author = '';
    w.original = '原創劇本';
  }
  if (should('episode') && d.episode_note) {
    const note = `集數備註：${d.episode_note}`;
    if (!String(w.notes || '').includes(note)) w.notes = [w.notes, note].filter(Boolean).join('\n');
  }
  if (should('actors')) {
    if (d.cast_role) w.cast_role = d.cast_role;
    if ((d.cast_entries || []).length) {
      const ids = [];
      d.cast_entries.forEach(row => {
        const a =
          findActorByEquivalentName(row.name) ||
          ensureSmartActor(row.name, d.cast_role === '配音' ? 'voice_actor' : 'actor');
        if (!ids.includes(a.id)) ids.push(a.id);
        setCastMeta(w, a, {
          cast_type: row.cast_type || '未知',
          role_name: row.role_name || '未知',
          role_bio: row.role_bio || '',
          source: 'paste',
          status: 'confirmed'
        });
      });
      w.actor_ids = [...new Set([...(w.actor_ids || []), ...ids])];
    } else {
      w.actor_ids = [
        ...new Set([
          ...(w.actor_ids || []),
          ...d.actors.map(n => ensureSmartActor(n, d.cast_role === '配音' ? 'voice_actor' : 'actor').id)
        ])
      ];
    }
  }
  let imageAdded = 0;
  try {
    imageAdded = await saveWorkSmartImages(w);
  } catch (err) {
    console.warn(err);
    showToast('文字已套用，但部分圖片處理失敗');
  }
  w.updated_at = new Date().toISOString();
  w.time = w.time || w.created_at;
  syncWorkLegacyFields(w);
  saveData();
  renderRecent();
  renderHistoryPage();
  renderActorPage();
  renderSystemPage();
  closeSmartPaste();
  clearSmartImages('work');
  editingWorkId = w.id;
  viewingWorkId = w.id;
  openWorkDetail(w.id);
  showToast(
    `${wasExisting ? '智慧貼上已套用至目前作品' : '已建立新的作品草稿'}${imageAdded ? `，並加入 ${imageAdded} 張圖片` : ''}，請確認後儲存`
  );
}

const WORK_STANDARD_FORMAT = `中文名：
別名：
作品形式：
作品類型：
標籤：
製作國家／地區：
語言：
字幕：
創作來源：
原作名稱：
原作者／作者：
編劇：
導演：
監製：
製作公司：
出品公司：
承製公司：
拍攝地點：
製作日期：
劇情大綱：
演員陣容：
  演員姓名｜演出定位｜飾 角色名
網路播放平台：
播出國家／地區：
首播時間：
完結時間：
每集時間：
集數：
播映紀錄：
  地區｜平台／頻道｜開始日期｜結束日期｜播出方式或更新規則
榜單成績：
  地區｜榜單平台｜榜單名稱｜統計日期｜名次｜成績數值｜備註｜資料來源
片長：
上映時間：
上映地區：
上映紀錄：
  地區｜院線／平台｜上映日期｜下映日期或未知｜院線上映／網路上架
備案名稱：
備案號：
備案時間：`;

let smartPasteGuideMode = '';

function workPromptText() {
  return workPrompt(currentWork());
}

function showSmartPasteGuide(mode) {
  const guide = $('#smartPasteGuide');
  if (!guide) return;
  if (smartPasteGuideMode === mode && !guide.hidden) {
    guide.hidden = true;
    smartPasteGuideMode = '';
    return;
  }
  smartPasteGuideMode = mode;
  const isPrompt = mode === 'prompt';
  $('#smartPasteGuideTitle').textContent = isPrompt ? 'AI 整理提示詞' : '影視作品標準辨識格式';
  $('#smartPasteGuideText').textContent = isPrompt ? workPromptText() : WORK_STANDARD_FORMAT;
  guide.hidden = false;
}

async function copySmartPasteGuide() {
  const text = $('#smartPasteGuideText')?.textContent || '';
  try {
    await navigator.clipboard.writeText(text);
    showToast(smartPasteGuideMode === 'prompt' ? 'AI 整理提示詞已複製' : '標準辨識格式已複製');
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

function resetWorkGuide() {
  const g = $('#smartPasteGuide');
  if (g) g.hidden = true;
  smartPasteGuideMode = '';
}

/** Wire the work smart-paste guide buttons. */
function initSmartPasteGuide() {
  $('#smartPasteFormatBtn')?.addEventListener('click', () => showSmartPasteGuide('format'));
  $('#smartPastePromptBtn')?.addEventListener('click', () => showSmartPasteGuide('prompt'));
  $('#smartPasteGuideCopy')?.addEventListener('click', copySmartPasteGuide);
}
