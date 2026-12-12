/* Attribute master (codes for creation source, work type, …). */

const ATTR_STORAGE_KEY = 'sdl_attribute_master_v1';

const ATTR_DEFAULTS = {
  creation_source: [
    {
      code: 'SRC_ORIGINAL',
      name: '原創劇本',
      order: 1,
      enabled: true,
      note: '原創劇本／無原作名稱',
      originalMode: 'none',
      authorMode: 'none',
      authorLabel: '原作者／作者',
      screenwriterMode: 'show'
    },
    {
      code: 'SRC_NOVEL',
      name: '小說改編',
      order: 2,
      enabled: true,
      note: '',
      originalMode: 'required',
      authorMode: 'optional',
      authorLabel: '小說作者',
      screenwriterMode: 'show'
    },
    {
      code: 'SRC_COMIC',
      name: '漫畫改編',
      order: 3,
      enabled: true,
      note: '',
      originalMode: 'required',
      authorMode: 'optional',
      authorLabel: '漫畫作者',
      screenwriterMode: 'show'
    },
    {
      code: 'SRC_WEB',
      name: '網路文學改編',
      order: 4,
      enabled: true,
      note: '',
      originalMode: 'required',
      authorMode: 'optional',
      authorLabel: '原作者',
      screenwriterMode: 'show'
    },
    {
      code: 'SRC_REMAKE',
      name: '影視翻拍',
      order: 5,
      enabled: true,
      note: '',
      originalMode: 'optional',
      authorMode: 'none',
      authorLabel: '原作者／作者',
      screenwriterMode: 'show'
    },
    {
      code: 'SRC_SCRIPT_REMAKE',
      name: '同劇本翻拍',
      order: 6,
      enabled: true,
      note: '',
      originalMode: 'optional',
      authorMode: 'none',
      authorLabel: '原作者／作者',
      screenwriterMode: 'show'
    },
    {
      code: 'SRC_OTHER',
      name: '其他改編',
      order: 7,
      enabled: true,
      note: '',
      originalMode: 'optional',
      authorMode: 'optional',
      authorLabel: '原作者／作者',
      screenwriterMode: 'show'
    }
  ],
  work_type: [
    { code: 'TYPE_URBAN', name: '都市情感', order: 1, enabled: true, note: '' },
    { code: 'TYPE_ROMANCE', name: '浪漫甜寵', order: 2, enabled: true, note: '' },
    { code: 'TYPE_REVENGE', name: '重生復仇', order: 3, enabled: true, note: '' },
    { code: 'TYPE_CAMPUS', name: '青春校園', order: 4, enabled: true, note: '' },
    { code: 'TYPE_FAMILY', name: '家庭溫情', order: 5, enabled: true, note: '' },
    { code: 'TYPE_MICRO', name: '微短劇', order: 6, enabled: true, note: '' }
  ],
  platform: [
    { code: 'PLAT_DOUYIN', name: '抖音', order: 1, enabled: true, note: '' },
    { code: 'PLAT_KUAISHOU', name: '快手', order: 2, enabled: true, note: '' },
    { code: 'PLAT_HONGGUO', name: '紅果免費短劇', order: 3, enabled: true, note: '' },
    { code: 'PLAT_IQIYI', name: '愛奇藝', order: 4, enabled: true, note: '' },
    { code: 'PLAT_BILIBILI', name: 'Bilibili', order: 5, enabled: true, note: '' },
    { code: 'PLAT_YOUTUBE', name: 'YouTube', order: 6, enabled: true, note: '' }
  ],
  source_type: [
    { code: 'DATA_MANUAL', name: '手動', order: 1, enabled: true, note: '' },
    { code: 'DATA_BATCH', name: '批次掃描', order: 2, enabled: true, note: '' },
    { code: 'DATA_IMPORT', name: '備份匯入', order: 3, enabled: true, note: '' }
  ]
};

const ATTR_META = {
  creation_source: { label: '創作來源', prefix: 'SRC' },
  work_type: { label: '作品類型', prefix: 'TYPE' },
  platform: { label: '播放平台', prefix: 'PLAT' },
  source_type: { label: '資料來源類型', prefix: 'DATA' }
};

let attributeMaster = {};

let attrCategory = 'creation_source',
  attrSelectedCode = null,
  attrFilter = 'enabled',
  attrNewDraft = null;

function loadAttributeMaster() {
  try {
    attributeMaster = JSON.parse(localStorage.getItem(ATTR_STORAGE_KEY) || '{}') || {};
  } catch {
    attributeMaster = {};
  }
  Object.keys(ATTR_DEFAULTS).forEach(k => {
    if (!Array.isArray(attributeMaster[k])) attributeMaster[k] = [];
    const codes = new Set(attributeMaster[k].map(x => x.code));
    ATTR_DEFAULTS[k].forEach(d => {
      const existing = attributeMaster[k].find(x => x.code === d.code);
      if (!codes.has(d.code)) attributeMaster[k].push({ ...d });
      else if (existing) {
        Object.keys(d).forEach(prop => {
          if (existing[prop] === undefined) existing[prop] = d[prop];
        });
      }
    });
    if (k === 'creation_source') {
      attributeMaster[k].forEach(x => {
        if (x.originalMode === undefined) x.originalMode = x.code === 'SRC_ORIGINAL' ? 'none' : 'optional';
        if (x.authorMode === undefined)
          x.authorMode = ['SRC_NOVEL', 'SRC_COMIC', 'SRC_WEB', 'SRC_OTHER'].includes(x.code)
            ? 'optional'
            : 'none';
        if (x.authorLabel === undefined)
          x.authorLabel =
            x.code === 'SRC_NOVEL' ? '小說作者' : x.code === 'SRC_COMIC' ? '漫畫作者' : '原作者／作者';
        if (x.screenwriterMode === undefined) x.screenwriterMode = 'show';
      });
    }
  });
  saveAttributeMaster(false);
}

function saveAttributeMaster(toast = true) {
  localStorage.setItem(ATTR_STORAGE_KEY, JSON.stringify(attributeMaster));
  refreshAttributeConsumers();
  if (toast) showToast('屬性設定已儲存');
}

function attrRows(cat = attrCategory) {
  return [...(attributeMaster[cat] || [])].sort(
    (a, b) =>
      (Number(a.order) || 999) - (Number(b.order) || 999) ||
      String(a.name).localeCompare(String(b.name), 'zh-Hant')
  );
}

function renderAttributeCategories() {
  const host = $('#attrCategoryList');
  if (!host) return;
  host.innerHTML = Object.entries(ATTR_META)
    .map(
      ([k, m]) =>
        `<button type="button" class="attr-cat-btn ${k === attrCategory ? 'active' : ''}" data-cat="${k}"><span>${esc(m.label)}</span><span class="meta">${(attributeMaster[k] || []).filter(x => x.enabled).length}</span></button>`
    )
    .join('');
  host.querySelectorAll('.attr-cat-btn').forEach(b =>
    b.addEventListener('click', () => {
      attrNewDraft = null;
      attrCategory = b.dataset.cat;
      attrSelectedCode = null;
      renderAttributeCenter();
    })
  );
}

let attrSearch = '';

function usageCount(category, x) {
  let count = 0;
  historyData.forEach(w => {
    let vals = [];
    if (category === 'creation_source') vals = [w.creationSourceCode, w.creationSource];
    else if (category === 'work_type') vals = [w.workTypeCode, w.workType, w.type];
    else if (category === 'platform') vals = [w.platformCode, w.platform, w.platforms, w.network];
    else if (category === 'source_type') vals = [w.sourceTypeCode, w.sourceType, w.dataSourceType];
    else if (category === 'tag') vals = [w.tagCodes, w.tags];
    vals
      .flatMap(v => (Array.isArray(v) ? v : String(v || '').split(/[，,、;；]/)))
      .map(v => String(v).trim())
      .forEach(v => {
        if (v === x.code || v === x.name) count++;
      });
  });
  return count;
}

function renderAttributeCenter() {
  if (!$('#attrCategoryList')) return;
  renderAttributeCategories();
  const meta = ATTR_META[attrCategory];
  $('#attrListTitle').textContent = meta.label;
  const all = attrRows();
  const q = String(attrSearch || '')
    .trim()
    .toLowerCase();
  let rows = all.filter(x => attrFilter === 'all' || (attrFilter === 'enabled' ? x.enabled : !x.enabled));
  if (q)
    rows = rows.filter(x =>
      [x.name, x.code, x.note].some(v =>
        String(v || '')
          .toLowerCase()
          .includes(q)
      )
    );
  const enabled = all.filter(x => x.enabled).length,
    disabled = all.length - enabled;
  $('#attrListMeta').innerHTML =
    `<div class="attr-summary"><span>共 ${all.length} 項</span><span>啟用 ${enabled}</span>${disabled ? `<span>停用 ${disabled}</span>` : ''}${q ? `<span>符合 ${rows.length}</span>` : ''}</div>`;
  $('#attrTableBody').innerHTML = rows.length
    ? rows
        .map(
          x => `<tr class="${x.code === attrSelectedCode ? 'active' : ''}" data-code="${x.code}">
    <td>${esc(x.order)}</td><td>${esc(x.name)}<div class="attr-usage">使用 ${usageCount(attrCategory, x)} 次</div></td><td class="attr-code">${esc(x.code)}</td>
    <td><span class="attr-status ${x.enabled ? 'on' : 'off'}">${x.enabled ? '啟用' : '停用'}</span></td>
  </tr>`
        )
        .join('')
    : '<tr><td colspan="4" class="meta">目前沒有符合資料</td></tr>';
  $('#attrTableBody')
    .querySelectorAll('tr[data-code]')
    .forEach(tr =>
      tr.addEventListener('click', () => {
        attrNewDraft = null;
        attrSelectedCode = tr.dataset.code;
        renderAttributeCenter();
        fillAttributeEditor();
      })
    );
  if (!attrSelectedCode && !attrNewDraft && rows[0]) attrSelectedCode = rows[0].code;
  fillAttributeEditor();
  requestAnimationFrame(() => {
    const active = $('#attrTableBody tr.active');
    if (active) active.scrollIntoView({ block: 'nearest' });
  });
}

function currentAttribute() {
  if (attrNewDraft) return attrNewDraft;
  return (attributeMaster[attrCategory] || []).find(x => x.code === attrSelectedCode) || null;
}

function fillAttributeEditor() {
  const x = currentAttribute(),
    isNew = !!attrNewDraft;
  $('#attrOrder').value = x?.order ?? '';
  $('#attrEnabled').value = String(x?.enabled ?? true);
  $('#attrCode').value = x?.code || '';
  $('#attrCode').readOnly = !isNew;
  $('#attrName').value = x?.name || '';
  $('#attrNote').value = x?.note || '';
  const csRules = $('#attrCreationSourceRules');
  if (csRules) csRules.style.display = attrCategory === 'creation_source' ? 'block' : 'none';
  if ($('#attrOriginalMode')) $('#attrOriginalMode').value = x?.originalMode || 'optional';
  if ($('#attrAuthorMode')) $('#attrAuthorMode').value = x?.authorMode || 'none';
  if ($('#attrAuthorLabel')) $('#attrAuthorLabel').value = x?.authorLabel || '原作者／作者';
  if ($('#attrScreenwriterMode')) $('#attrScreenwriterMode').value = x?.screenwriterMode || 'show';
  $('#attrDeleteBtn').disabled = !x;
  $('#attrDeleteBtn').textContent = isNew ? '取消新增' : '刪除';
  $('#attrSaveBtn').disabled = !x;
  $('#attrCodeHint').textContent = isNew
    ? `新增模式：請輸入唯一代碼；建議格式：${ATTR_META[attrCategory].prefix}_英文名稱。第一次儲存後即鎖定。`
    : '既有項目的固定代碼不可修改。';
  const head = $('.attr-editor-card h3');
  if (head) head.textContent = isNew ? '新增屬性' : '詳細設定';
  $('.attr-editor-card')?.classList.toggle('new-mode', isNew);
}

function normalizeAttributeCode(v) {
  return String(v || '')
    .trim()
    .toUpperCase()
    .replace(/\s+/g, '_')
    .replace(/[^A-Z0-9_]/g, '')
    .replace(/_+/g, '_')
    .replace(/^_+|_+$/g, '');
}

function addAttribute() {
  const rows = attributeMaster[attrCategory] || [];
  attrSelectedCode = null;
  attrNewDraft = {
    code: '',
    name: '',
    order: Math.max(0, ...rows.map(x => Number(x.order) || 0)) + 1,
    enabled: true,
    note: '',
    ...(attrCategory === 'creation_source'
      ? {
          originalMode: 'optional',
          authorMode: 'optional',
          authorLabel: '原作者／作者',
          screenwriterMode: 'show'
        }
      : {})
  };
  renderAttributeCenter();
  fillAttributeEditor();
  $('#attrCode').focus();
}

function saveCurrentAttribute() {
  const x = currentAttribute();
  if (!x) return;
  const isNew = !!attrNewDraft;
  const code = normalizeAttributeCode($('#attrCode').value);
  const name = $('#attrName').value.trim();
  if (!code) {
    showToast('請輸入屬性代碼');
    $('#attrCode').focus();
    return;
  }
  if (!/^[A-Z][A-Z0-9_]*$/.test(code)) {
    showToast('代碼需以英文字母開頭，只能使用 A-Z、0-9、底線');
    $('#attrCode').focus();
    return;
  }
  if (!name) {
    showToast('名稱不可空白');
    $('#attrName').focus();
    return;
  }
  const duplicate = (attributeMaster[attrCategory] || []).find(v => v.code === code);
  if (isNew && duplicate) {
    showToast(`代碼 ${code} 已存在，請使用不同代碼`);
    $('#attrCode').focus();
    return;
  }
  x.order = Math.max(1, Number($('#attrOrder').value) || 1);
  x.enabled = $('#attrEnabled').value === 'true';
  x.name = name;
  x.note = $('#attrNote').value.trim();
  if (attrCategory === 'creation_source') {
    x.originalMode = $('#attrOriginalMode')?.value || 'optional';
    x.authorMode = $('#attrAuthorMode')?.value || 'none';
    x.authorLabel = $('#attrAuthorLabel')?.value.trim() || '原作者／作者';
    x.screenwriterMode = $('#attrScreenwriterMode')?.value || 'show';
  }
  if (isNew) {
    x.code = code;
    attributeMaster[attrCategory].push({ ...x });
    attrSelectedCode = code;
    attrNewDraft = null;
    saveAttributeMaster(false);
    renderAttributeCenter();
    showToast(`已新增「${name}」｜${code}`);
  } else {
    saveAttributeMaster(false);
    renderAttributeCenter();
    showToast('屬性設定已儲存');
  }
}

function deleteCurrentAttribute() {
  const x = currentAttribute();
  if (!x) return;
  if (attrNewDraft) {
    attrNewDraft = null;
    attrSelectedCode = null;
    renderAttributeCenter();
    showToast('已取消新增');
    return;
  }
  if (!confirm(`確定刪除「${x.name}」？\\n若既有作品仍使用此文字，作品資料本身不會被刪除。`)) return;
  attributeMaster[attrCategory] = (attributeMaster[attrCategory] || []).filter(v => v.code !== x.code);
  attrSelectedCode = null;
  saveAttributeMaster(false);
  renderAttributeCenter();
  showToast('屬性已刪除');
}

function restoreAttributeDefaults() {
  Object.keys(ATTR_DEFAULTS).forEach(k => {
    const codes = new Set((attributeMaster[k] || []).map(x => x.code));
    ATTR_DEFAULTS[k].forEach(d => {
      if (!codes.has(d.code)) attributeMaster[k].push({ ...d });
    });
  });
  saveAttributeMaster();
  renderAttributeCenter();
}

function enabledAttributeNames(cat) {
  return attrRows(cat)
    .filter(x => x.enabled)
    .map(x => x.name);
}

function attributeByCode(cat, code) {
  return (attributeMaster[cat] || []).find(x => x.code === code) || null;
}

function attributeByName(cat, name) {
  const key = String(name || '')
    .trim()
    .toLowerCase();
  return (
    (attributeMaster[cat] || []).find(
      x =>
        String(x.name || '')
          .trim()
          .toLowerCase() === key
    ) || null
  );
}

function creationSourceRule(valueOrCode) {
  return (
    attributeByCode('creation_source', valueOrCode) || attributeByName('creation_source', valueOrCode) || null
  );
}

function splitAttributeText(v) {
  return String(v || '')
    .split(/[，,、／/|;；]+/)
    .map(x => x.trim())
    .filter(Boolean);
}

function mapAttributeCodes(cat, text) {
  return [
    ...new Set(
      splitAttributeText(text)
        .map(n => attributeByName(cat, n)?.code)
        .filter(Boolean)
    )
  ];
}

function attributeNamesFromCodes(cat, codes) {
  return (Array.isArray(codes) ? codes : []).map(c => attributeByCode(cat, c)?.name).filter(Boolean);
}

function syncWorkAttributeCodes(w) {
  if (!w) return;
  const cs = attributeByName('creation_source', w.creationSource || '');
  w.creationSourceCode = cs?.code || w.creationSourceCode || '';
  w.workTypeCodes = mapAttributeCodes('work_type', w.work_type || '');
  const st = attributeByName('source_type', w.source_type || '');
  w.sourceTypeCode = st?.code || w.sourceTypeCode || '';
  w.platformCodes = mapAttributeCodes('platform', w.platform || '');
}

function resolveSingleAttributeDisplay(cat, code, fallback) {
  return attributeByCode(cat, code)?.name || fallback || '';
}

function resolveMultiAttributeDisplay(cat, codes, fallback) {
  const names = attributeNamesFromCodes(cat, codes);
  if (!names.length) return fallback || '';
  const custom = splitAttributeText(fallback).filter(n => !attributeByName(cat, n));
  return [...names, ...custom].join('，');
}

function renderAttributeQuickButtons(hostId, cat, inputId, multi = true) {
  const host = $(hostId),
    input = $(inputId);
  if (!host || !input) return;
  host.innerHTML = attrRows(cat)
    .filter(x => x.enabled)
    .slice(0, 12)
    .map(
      x => `<button type="button" class="attr-quick-btn" data-value="${esc(x.name)}">${esc(x.name)}</button>`
    )
    .join('');
  host.querySelectorAll('.attr-quick-btn').forEach(b =>
    b.addEventListener('click', () => {
      const v = b.dataset.value;
      if (multi) {
        const cur = splitAttributeText(input.value);
        if (!cur.includes(v)) cur.push(v);
        input.value = cur.join('，');
      } else input.value = v;
      input.dispatchEvent(new Event('input', { bubbles: true }));
    })
  );
}

function refreshAttributeConsumers() {
  const fill = (id, cat) => {
    const el = $(id);
    if (!el) return;
    el.innerHTML = enabledAttributeNames(cat)
      .map(v => `<option value="${esc(v)}"></option>`)
      .join('');
  };
  fill('#workTypeOptions', 'work_type');
  fill('#platformOptions', 'platform');
  fill('#sourceTypeOptions', 'source_type');

  const src = $('#workEditCreationSource');
  if (src) {
    const current = src.value;
    src.innerHTML =
      '<option value="">請選擇…</option>' +
      enabledAttributeNames('creation_source')
        .map(v => `<option value="${esc(v)}">${esc(v)}</option>`)
        .join('');
    if (current && !enabledAttributeNames('creation_source').includes(current))
      src.insertAdjacentHTML(
        'beforeend',
        `<option value="${esc(current)}">${esc(current)}（既有值）</option>`
      );
    src.value = current;
    syncCreationSourceUI();
  }
  renderAttributeQuickButtons('#workTypeQuick', 'work_type', '#workEditType', true);
  renderAttributeQuickButtons('#platformQuick', 'platform', '#workEditPlatform', true);
  renderAttributeQuickButtons('#sourceTypeQuick', 'source_type', '#workEditSourceType', false);
}
