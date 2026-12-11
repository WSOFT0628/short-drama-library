/* Cast list parsing used by work smart paste. */

const CAST_TYPES = [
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
];

function workCastMeta(w) {
  if (!w) return [];
  if (!Array.isArray(w.cast_meta)) w.cast_meta = [];
  return w.cast_meta;
}

function castActorId(a) {
  return String(a?.actor_id || a?.id || a?.person_id || '');
}

function castActorName(a) {
  return String(a?.name || a?.actor_name || a?.display_name || a || '').trim();
}

function castMetaFor(w, a) {
  const id = castActorId(a),
    name = castActorName(a);
  return (
    workCastMeta(w).find(
      x => (id && String(x.actor_id || '') === id) || (!id && name && String(x.actor_name || '') === name)
    ) || null
  );
}

function setCastMeta(w, a, patch) {
  if (!w) return;
  const list = workCastMeta(w),
    id = castActorId(a),
    name = castActorName(a);
  let row = castMetaFor(w, a);
  if (!row) {
    row = {
      actor_id: id,
      actor_name: name,
      cast_type: '',
      role_name: '',
      source: 'manual',
      status: 'confirmed'
    };
    list.push(row);
  }
  Object.assign(row, patch || {});
}

function castEscape(s) {
  return String(s ?? '').replace(
    /[&<>"']/g,
    m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[m]
  );
}

/* Flexible paste parser:
   Supports 主演：A、B / A 飾 X / A 饰 X / 男主角 A / A（飾 X） and mixed lines.
   It does NOT infer male/female lead from actor gender. */
function parseCastTextBasic(text) {
  const t = String(text || '').replace(/\r/g, '');
  const map = new Map();
  const put = (name, patch = {}) => {
    name = String(name || '')
      .trim()
      .replace(/^[：:、，,\s]+|[：:、，,\s]+$/g, '');
    if (!name || name.length > 40) return;
    const old = map.get(name) || { name, cast_type: '', role_name: '', source: 'paste', status: 'candidate' };
    map.set(name, Object.assign(old, patch));
  };
  for (const raw of t.split('\n')) {
    const line = raw.trim();
    if (!line) continue;
    let m;
    // Explicit positioning.
    m = line.match(
      /^(男主角|女主角|主角|男配角|女配角|配角|客串|特別出演|特别出演|友情出演)\s*[：:]?\s*([^，,、；;]+)/
    );
    if (m) {
      put(m[2], { cast_type: m[1].replace('特别', '特別') });
    }
    // "A 飾/饰 X". RC24: structured A｜定位｜飾 X is handled by the structured parser below;
    // never let this loose legacy rule create a second actor whose name contains Markdown/pipes.
    if (!/[｜|]/.test(line)) {
      m = line.match(/^([^：:，,、；;]{1,30}?)\s*(?:飾|饰)\s*([^，,、；;（(]{1,40})/);
      if (m) put(m[1], { role_name: m[2].trim() });
    }
    // "A（飾 X）"
    m = line.match(/^([^（(]{1,30})[（(]\s*(?:飾|饰)\s*([^）)]{1,40})[）)]/);
    if (m) put(m[1], { role_name: m[2].trim() });
    // Cast lists.
    m = line.match(/^(主演|演員|演员|領銜主演|领衔主演|出演)\s*[：:]\s*(.+)$/);
    if (m) {
      const ct = /主演/.test(m[1]) ? '主角' : '';
      m[2].split(/[、，,；;]/).forEach(n => put(n, { cast_type: ct }));
    }
  }
  return [...map.values()];
}

function castEditorHTML(w, actors) {
  const arr = Array.isArray(actors) ? actors : [];
  if (!arr.length) return '';
  return `<div class="cast-editor">${arr
    .map((a, i) => {
      const meta = castMetaFor(w, a) || {};
      const name = castActorName(a),
        sex = String(a?.gender || a?.sex || '');
      return `<div class="cast-row" data-cast-index="${i}">
      <div class="cast-person">${castEscape(name)}${sex ? `<small>${castEscape(sex)}</small>` : ''}</div>
      <select data-parsed-cast-type="${i}">${CAST_TYPES.map(x => `<option value="${castEscape(x)}"${x === meta.cast_type ? ' selected' : ''}>${castEscape(x || '未設定定位')}</option>`).join('')}</select>
      <input data-parsed-cast-role="${i}" value="${castEscape(meta.role_name || '')}" placeholder="角色名，例如：周言">
      <span class="source-note">${meta.source === 'smart-search' ? '智慧搜尋' : meta.source === 'paste' ? '智慧貼上' : ''}</span>
    </div>`;
    })
    .join('')}</div>`;
}

function bindCastEditor(root, w, actors) {
  if (!root || !w) return;
  (Array.isArray(actors) ? actors : []).forEach((a, i) => {
    root
      .querySelector(`[data-parsed-cast-type="${i}"]`)
      ?.addEventListener('change', e =>
        setCastMeta(w, a, { cast_type: e.target.value, source: 'manual', status: 'confirmed' })
      );
    root
      .querySelector(`[data-parsed-cast-role="${i}"]`)
      ?.addEventListener('input', e =>
        setCastMeta(w, a, { role_name: e.target.value, source: 'manual', status: 'confirmed' })
      );
  });
}

async function smartSearchWork(work) {
  const endpoint = localStorage.getItem('shortDramaSmartSearchEndpoint') || '';
  if (!endpoint) return { ok: false, reason: 'backend-not-configured', items: [] };
  try {
    const r = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        schema: 'short-drama-smart-recognition',
        version: '0.1',
        type: 'work',
        work: { id: work?.id || '', title: work?.title || work?.name || '', alias: work?.alias || '' }
      })
    });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    return await r.json();
  } catch (e) {
    return { ok: false, reason: String(e), items: [] };
  }
}

function currentWork() {
  try {
    if (typeof editingWorkId !== 'undefined' && editingWorkId) return workById(editingWorkId);
    if (typeof viewingWorkId !== 'undefined' && viewingWorkId) return workById(viewingWorkId);
  } catch (e) {}
  return null;
}

function knownCastNames(w) {
  if (!w) return [];
  const vals = [];
  const pools = [w.actors, w.cast, w.actor_ids, w.actorIds, w.performers];
  for (const p of pools) {
    if (!Array.isArray(p)) continue;
    for (const a of p) {
      if (typeof a === 'string') {
        let obj = null;
        try {
          obj = actorById(a);
        } catch (e) {}
        vals.push(obj?.name || a);
      } else vals.push(a?.name || a?.actor_name || a?.display_name || '');
    }
  }
  return [...new Set(vals.map(x => String(x || '').trim()).filter(Boolean))];
}

function workPrompt(w) {
  const title = String(w?.title || w?.name || w?.chinese_name || '').trim();
  const alias = String(w?.alias || w?.aliases || '').trim();
  const form = String(w?.work_format || w?.format || w?.work_form || '').trim();
  const platform = String(w?.platform || w?.platforms || '').trim();
  const cast = knownCastNames(w);
  const clues = [
    title ? `待查作品：《${title}》` : '',
    alias ? `已知別名：${alias}` : '',
    cast.length ? `已知演員：${cast.join('、')}` : '',
    form ? `已知作品形式：${form}` : '',
    platform ? `已知平台：${platform}` : ''
  ]
    .filter(Boolean)
    .join('\n');

  return `你現在扮演一位專業的「影視作品資料庫管理員」，能處理微短劇、電視劇、網路劇、電影、動畫與綜藝／實境作品。接下來我會提供作品名稱及已知線索。請先聯網查證並確認作品版本與作品形式，再依指定格式輸出可供資料庫辨識的資料。

【目前待查資料】
${clues || '待查作品：請依我接下來提供的劇名查證'}

【核心規則】
1. 必須先確認作品版本與作品形式。若存在同名作品、翻拍版、不同演員版本、小說與影視作品同名等情況，必須利用演員、角色、平台、年份等線索交叉查證，不得混用不同版本資料。
2. 禁止猜測。查不到或無可靠來源確認的資料，請填「未知」；不得為了補齊欄位而自行推測。
3. 作品形式僅能使用：微短劇、電視劇、網路劇、電影、動畫、綜藝／實境、其他。若目前資料已指定作品形式但查證結果不同，請保留查證結果並在該欄標示「待確認」，不得自行混合兩個版本。
4. 演員資料必須區分「演員姓名」、「演出定位」與「角色名」。演出定位僅能使用：男主角、女主角、主角、男配角、女配角、配角、客串、特別出演、友情出演、其他、未知。
5. 不得單純依演員性別推定角色定位；若只能確認參演，角色名及定位填「未知」，但仍須保留該演員。
6. 多值欄位一律使用全形逗號（，）分隔；日期優先使用 YYYY年M月D日，只能確認年份時可只寫年份。
7. 微短劇不必輸出沒有意義的電視播映資料；電影不輸出集數與每集時間；電視劇／網路劇如有多地區或多平台播出，必須逐筆輸出播映紀錄。
8. 榜單成績與播映紀錄必須分開。榜單成績僅記錄可查證的榜單平台、榜單名稱、統計日期、名次或數值；不得把「第X名」寫入播出方式。不同日期或不同榜單須分列，沒有榜單資料則省略整段。
9. 榜單資料來源請填可直接開啟的原始網址；若只有來源名稱但沒有網址，可填來源名稱。無法確認榜單日期、名稱或名次時不得猜測。
10. 「未知」僅代表查無可靠資料，不能用來覆蓋使用者既有資料。不要加入寒暄、分析過程、引用編號、Markdown 表格、來源說明或額外段落。
11. 可以使用 Markdown 粗體欄位名稱，但不得改變欄位名稱。先輸出共用欄位，再依作品形式輸出適用的專用欄位；不適用欄位省略。

【輸出格式】
* **中文名**：[劇名]
* **別 名**：[若無則寫「暫無其他別名」]
* **作品形式**：[微短劇／電視劇／網路劇／電影／動畫／綜藝／實境／其他]
* **作品類型**：[例如：都市愛情，重生逆襲]
* **標 籤**：[標籤A，標籤B，標籤C]
* **製作國家／地區**：[國家或地區]
* **語 言**：[主要語言]
* **字 幕**：[字幕語言]
* **創作來源**：[原創劇本／小說改編／漫畫改編／網路文學改編／影視翻拍／同劇本翻拍／其他改編]
* **原作名稱**：[原作名稱；原創則省略]
* **原作者／作者**：[姓名；原創則省略]
* **編 劇**：[姓名；查無可靠資料則寫「未知」]
* **導 演**：[姓名；查無可靠資料則寫「未知」]
* **製作公司**：[公司名稱]
* **演員陣容**：
  * [演員姓名]｜[演出定位]｜飾 [角色名]
  * [演員姓名]｜[演出定位]｜飾 [角色名]
* **劇情簡介**：[精簡整理主要劇情；無可靠資料則寫「未知」]
* **榜單成績**：
  * [地區]｜[榜單平台]｜[榜單名稱]｜[統計日期]｜[名次]｜[成績數值或留空]｜[備註或留空]｜[資料來源網址或名稱]

【微短劇適用欄位】
* **網路播放平台**：[平台A，平台B]
* **首播時間**：[YYYY年M月D日]
* **每集時間**：約 [X] 分鐘
* **集 數**：[X] 集
* **備案名稱**：[名稱]
* **備案號**：[編號]
* **備案時間**：[日期]
* **出品公司**：[公司名稱]
* **承製公司**：[公司名稱]

【電視劇／網路劇適用欄位】
* **監 製**：[姓名]
* **拍攝地點**：[地點]
* **製作日期**：[開機日期]—[殺青日期]
* **首播時間**：[YYYY年M月D日]
* **完結時間**：[YYYY年M月D日]
* **每集時間**：約 [X] 分鐘
* **集 數**：[X] 集
* **播出國家／地區**：[國家或地區]
* **播映紀錄**：
  * [地區]｜[平台／頻道]｜[開始日期]｜[結束日期]｜[播出方式或更新規則]

【電影適用欄位】
* **片 長**：約 [X] 分鐘
* **上映時間**：[YYYY年M月D日]
* **上映地區**：[國家或地區]
* **上映紀錄**：
  * [地區]｜[院線／平台]｜[上映日期]｜[下映日期或未知]｜[院線上映／網路上架]

【演員陣容格式範例】
* **演員陣容**：
  * 孫航｜男主角｜飾 周言
  * 崔曉曼｜女主角｜飾 沈嬈
  * 阿阮｜配角｜飾 林醫生
  * 李沐森｜未知｜飾 龍眼

只能確認演員、無法確認角色或定位時，也必須保留該演員：
  * 王小明｜主角｜飾 未知
  * 李小美｜未知｜飾 未知

請直接輸出查證後的資料，不要重述規則。`;
}

async function copyWorkPrompt() {
  const w = currentWork();
  const text = workPrompt(w);
  try {
    await navigator.clipboard.writeText(text);
    showToast('已複製作品 AI 查證提示詞');
  } catch (e) {
    const ta = document.createElement('textarea');
    ta.value = text;
    document.body.appendChild(ta);
    ta.select();
    document.execCommand('copy');
    ta.remove();
    alert('已複製作品 AI 查證提示詞');
  }
}

/* RC20: parse Markdown bullets such as:
 * **演員陣容**：
 * 孫航｜男主角｜飾 周言
 */
function parseMarkdownCastBasic(text) {
  const rows = [];
  for (const raw of String(text || '')
    .replace(/\r/g, '')
    .split('\n')) {
    const line = raw
      .replace(/^\s*[*+-]\s*/, '')
      .replace(/\*\*/g, '')
      .trim();
    let m = line.match(
      /^([^｜|]{1,40})[｜|]\s*(男主角|女主角|主角|男配角|女配角|配角|客串|特別出演|特别出演|友情出演|其他|未知)[｜|]\s*(?:飾|饰)\s*(.+)$/
    );
    if (m)
      rows.push({
        name: m[1].trim(),
        cast_type: m[2].replace('特别', '特別'),
        role_name: m[3].trim(),
        source: 'paste',
        status: 'candidate'
      });
  }
  return rows;
}

function parseCastTextWithMarkdown(text) {
  const a = parseCastTextBasic(text),
    b = parseMarkdownCast(text),
    map = new Map();
  [...a, ...b].forEach(x => {
    const k = x.name;
    const old = map.get(k) || { name: k, cast_type: '', role_name: '', source: 'paste', status: 'candidate' };
    map.set(k, Object.assign(old, x));
  });
  return [...map.values()];
}

function stripMd(s) {
  return String(s || '')
    .replace(/^\s*[*+-]\s*/, '')
    .replace(/\*\*/g, '')
    .trim();
}

function parseWorkCast(text) {
  const rows = [],
    seen = new Map(),
    lines = String(text || '')
      .replace(/\r/g, '')
      .split('\n');
  const add = (name, type = '', role = '未知') => {
    name = String(name || '').trim();
    if (!name) return;
    type =
      String(type || '')
        .trim()
        .replace('特别', '特別') || '未知';
    role = String(role || '').trim() || '未知';
    const old = seen.get(name) || {
      name,
      cast_type: '未知',
      role_name: '未知',
      source: 'paste',
      status: 'candidate'
    };
    if (type && type !== '未知') old.cast_type = type;
    if (role && role !== '未知') old.role_name = role;
    seen.set(name, old);
  };
  for (const raw of lines) {
    const line = stripMd(raw);
    if (!line) continue;
    let m = line.match(
      /^([^｜|：:]{1,40})\s*[｜|]\s*(男主角|女主角|主角|男配角|女配角|配角|客串|特別出演|特别出演|友情出演|其他|未知)\s*[｜|]\s*(?:飾|饰)\s*(.+)$/
    );
    if (m) {
      add(m[1], m[2], m[3]);
      continue;
    }
    m = line.match(/^(?:主演|主\s*演)\s*[：:]\s*(.+)$/);
    if (m) {
      m[1].split(/[、，,；;]/).forEach(n => add(n, '主角', '未知'));
      continue;
    }
    m = line.match(/^([^：:，,、；;]{1,30})\s*(?:飾|饰)\s*([^，,、；;]{1,40})$/);
    if (m) {
      add(m[1], '未知', m[2]);
      continue;
    }
  }
  return [...seen.values()];
}

function parseMarkdownCast(text) {
  const map = new Map();
  [...(parseMarkdownCastBasic(text) || []), ...parseWorkCast(text)].forEach(x => {
    const old = map.get(x.name) || {
      name: x.name,
      cast_type: '未知',
      role_name: '未知',
      source: 'paste',
      status: 'candidate'
    };
    if (x.cast_type && x.cast_type !== '未知') old.cast_type = x.cast_type;
    if (x.role_name && x.role_name !== '未知') old.role_name = x.role_name;
    map.set(x.name, old);
  });
  return [...map.values()];
}

function parseCastText(text) {
  const map = new Map();
  [...(parseCastTextWithMarkdown(text) || []), ...parseWorkCast(text)].forEach(x => {
    const old = map.get(x.name) || {
      name: x.name,
      cast_type: '未知',
      role_name: '未知',
      source: 'paste',
      status: 'candidate'
    };
    Object.assign(old, x);
    map.set(x.name, old);
  });
  return [...map.values()];
}
