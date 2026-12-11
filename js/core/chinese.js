/* Simplified/Traditional conversion and name canonicalisation. */

function initOpenCC() {
  try {
    if (window.OpenCC?.Converter) {
      ccS2T = OpenCC.Converter({ from: 'cn', to: 'tw' });
      ccT2S = OpenCC.Converter({ from: 'tw', to: 'cn' });
    }
  } catch (err) {
    console.warn(err);
  }
}

function convertText(text) {
  if (conv === 's2t') {
    if (ccS2T) return ccS2T(text);
    return text;
  }
  if (conv === 't2s') {
    if (ccT2S) return ccT2S(text);
    return text;
  }
  return text;
}

function forceTraditionalText(text) {
  const raw = String(text ?? '');
  if (!raw) return raw;
  try {
    return ccS2T ? ccS2T(raw) : raw;
  } catch {
    return raw;
  }
}

function canonicalDbText(text) {
  const raw = String(text ?? '').trim();
  if (!raw) return raw;
  return settings.auto_traditional_names === false ? raw : forceTraditionalText(raw);
}

function canonicalActorName(name) {
  return canonicalDbText(name);
}

function canonicalWorkTitle(title) {
  return canonicalDbText(title);
}

function normalizeImportRowTraditional(r) {
  if (!r) return r;
  r.title = canonicalWorkTitle(r.title || '');
  (r.actors || []).forEach(a => {
    a.name = canonicalActorName(a.name || '');
  });
  return r;
}

function actorKey(name) {
  let s = String(name || '').trim();
  if (!s) return '';
  // 以簡體作為比對鍵；繁體／簡體同一人會得到相同 key。
  try {
    if (ccT2S) s = ccT2S(s);
  } catch {}
  return s.replace(/\s+/g, '').toLowerCase();
}

function findActorByEquivalentName(name) {
  const key = actorKey(name);
  if (!key) return null;
  return actors.find(a => actorKey(a.name) === key) || null;
}

function sameActorName(a, b) {
  return actorKey(a) === actorKey(b);
}

function normalizeChineseMultiValueText(value) {
  return String(value ?? '')
    .replace(/，/g, ',')
    .split(',')
    .map(v => v.trim())
    .filter(Boolean)
    .join('，');
}

function normalizeChineseFieldElement(el) {
  if (!el || typeof el.value !== 'string' || !el.value.trim()) return;
  el.value = normalizeChineseMultiValueText(el.value);
}

function bindChinesePunctuationNormalization() {
  const selector = [
    '#workType',
    '#editWorkType',
    '#workEditType',
    '#workTags',
    '#editWorkTags',
    '#workEditTags',
    '#tags',
    '#platform',
    '#editPlatform',
    '#workEditPlatform',
    '#smartTags',
    '#smartWorkType',
    '#smartPlatform'
  ].join(',');

  document.addEventListener('focusout', e => {
    if (e.target && e.target.matches && e.target.matches(selector)) {
      normalizeChineseFieldElement(e.target);
    }
  });

  document.addEventListener('click', e => {
    const btn = e.target && e.target.closest ? e.target.closest('button') : null;
    if (!btn) return;
    if (/智慧貼上|套用|儲存修改/.test(btn.textContent || '')) {
      setTimeout(() => {
        document.querySelectorAll(selector).forEach(normalizeChineseFieldElement);
      }, 0);
    }
  });
}
