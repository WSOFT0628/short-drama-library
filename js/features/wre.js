/* WRE: similarity-based relation suggestions. */

let wreFilter = 'all';

function wreNorm(v) {
  return String(v || '')
    .trim()
    .toLowerCase()
    .replace(/[《》〈〉「」『』【】（）()，,。.!！?？：:\s_\-—]/g, '');
}

function wreOriginal(w) {
  normalizeWorkSource(w);
  const raw = String(w.originalTitle || w.original_work || w.originalWork || w.original || '').trim();
  if (!raw || /^(原創劇本|原创剧本|原創|原创)$/.test(raw)) return '';
  return wreNorm(raw);
}

function wreWords(v) {
  return String(v || '')
    .toLowerCase()
    .replace(/[《》〈〉「」『』【】（）()，,。.!！?？：:_\-—]/g, ' ')
    .split(/[\s、，,／/|;；]+/)
    .map(x => x.trim())
    .filter(x => x.length >= 2);
}

function wreSet(vals) {
  return new Set((vals || []).map(wreNorm).filter(x => x.length >= 2));
}

function wreJaccard(a, b) {
  if (!a.size || !b.size) return 0;
  let inter = 0;
  a.forEach(x => {
    if (b.has(x)) inter++;
  });
  return inter / (a.size + b.size - inter);
}

function tagSet(w) {
  return wreSet(Array.isArray(w.tags) ? w.tags : wreWords(w.tags));
}

function typeSet(w) {
  return wreSet(wreWords(w.work_type));
}

function sharedCount(a, b) {
  let n = 0;
  a.forEach(x => {
    if (b.has(x)) n++;
  });
  return n;
}

function synopsisTerms(v) {
  const t = String(v || '').replace(/[，,。.!！?？；;：:\s]/g, '');
  const terms = new Set();
  // Chinese-friendly 2-character shingles: avoids treating a whole sentence as one token.
  for (let i = 0; i < t.length - 1; i++) {
    const x = t.slice(i, i + 2);
    if (x.length === 2) terms.add(x);
  }
  return terms;
}

function similarityBreakdown(a, b) {
  const ta = tagSet(a),
    tb = tagSet(b);
  const ya = typeSet(a),
    yb = typeSet(b);
  const sa = synopsisTerms(a.synopsis || a.plot_summary || a.summary || a.story_summary);
  const sb = synopsisTerms(b.synopsis || b.plot_summary || b.summary || b.story_summary);
  const tag = wreJaccard(ta, tb);
  const type = wreJaccard(ya, yb);
  const synopsis = wreJaccard(sa, sb);
  const sharedTags = sharedCount(ta, tb);
  // Tags are the strongest signal; type and synopsis support it.
  const score = tag * 0.5 + type * 0.2 + synopsis * 0.3;
  const qualifies =
    (sharedTags >= 3 && tag >= 0.6 && type >= 0.5) || (score >= 0.55 && (tag >= 0.4 || synopsis >= 0.28));
  return { score, tag, type, synopsis, sharedTags, qualifies };
}

function wreNames(w) {
  return [w.title, ...String(w.aliases || '').split(/[、，,／/|]/)].map(wreNorm).filter(x => x.length >= 3);
}

function alreadyRelated(a, b, type = null) {
  normalizeRelations(a);
  normalizeRelations(b);
  const map = {
    source: 'sourceRelationIds',
    script: 'scriptRelationIds',
    similar: 'similarStoryIds'
  };
  if (type) {
    const k = map[type];
    return !!k && ((a[k] || []).includes(b.id) || (b[k] || []).includes(a.id));
  }
  return Object.values(map).some(k => (a[k] || []).includes(b.id) || (b[k] || []).includes(a.id));
}

function wreCandidates() {
  const rows = [];
  const pushCandidate = (a, b, type, confidence, reasons) => {
    if (alreadyRelated(a, b, type)) return;
    if (localStorage.getItem(dismissKey(a.id, b.id, type))) return;
    rows.push({ a, b, type, confidence, reasons });
  };

  for (let i = 0; i < historyData.length; i++) {
    for (let j = i + 1; j < historyData.length; j++) {
      const a = historyData[i],
        b = historyData[j];
      if (!a?.id || !b?.id) continue;

      const oa = wreOriginal(a),
        ob = wreOriginal(b);
      const namesA = wreNames(a),
        namesB = wreNames(b);
      const sameName = namesA.some(x => namesB.includes(x));
      const fa = normalizeFormat(a.work_format || ''),
        fb = normalizeFormat(b.work_format || '');
      const differentFormat = !!(fa && fb && fa !== fb);
      const similarity = similarityBreakdown(a, b);

      // 關聯類型可並存：已建立「同劇本」仍可再補「同原作」。
      if (oa && ob && oa === ob) {
        const reasons = ['原作名稱相同'];
        if (a.originalAuthor && b.originalAuthor && wreNorm(a.originalAuthor) === wreNorm(b.originalAuthor)) {
          reasons.push('原作者／作者相同');
        }
        if (sameName) reasons.push('劇名／別名亦相同');
        if (differentFormat) reasons.push(`不同影視改編形式：${fa} ↔ ${fb}`);
        pushCandidate(a, b, 'source', 100, reasons);
      }

      if (sameName && !differentFormat) {
        const reasons = ['劇名或別名高度一致'];
        if (oa && ob && oa !== ob) reasons.push('⚠️ 原作不同，請人工確認是否真的同劇本');
        else if (oa && ob && oa === ob) reasons.push('同時具有相同原作，可視需要建立雙重關聯');
        pushCandidate(a, b, 'script', oa && ob && oa === ob ? 95 : 88, reasons);
      }

      if (similarity.qualifies) {
        const reasons = [
          `標籤 ${Math.round(similarity.tag * 100)}%（共同 ${similarity.sharedTags} 個）`,
          `作品類型 ${Math.round(similarity.type * 100)}%`
        ];
        if (similarity.synopsis > 0) reasons.push(`劇情文字 ${Math.round(similarity.synopsis * 100)}%`);
        if (oa && ob && oa !== ob) reasons.push('⚠️ 原作不同：僅列為劇情相似，不視為同源');
        else if (oa && ob && oa === ob) reasons.push('同原作，但劇情特徵亦高度相似');
        else if (!oa && !ob) reasons.push('目前沒有可確認的共同原作');
        pushCandidate(
          a,
          b,
          'similar',
          Math.min(95, Math.max(55, Math.round(similarity.score * 100))),
          reasons
        );
      }
    }
  }

  const rank = { source: 0, script: 1, similar: 2 };
  return rows.sort((x, y) => rank[x.type] - rank[y.type] || y.confidence - x.confidence);
}

function typeInfo(type) {
  return type === 'source'
    ? { label: '📚 同原作', key: 'sourceRelationIds' }
    : type === 'script'
      ? { label: '🎬 同劇本／翻拍', key: 'scriptRelationIds' }
      : { label: '🧬 劇情相似', key: 'similarStoryIds' };
}

function wreRender() {
  const host = $('#candidateList');
  if (!host) return;
  const all = wreCandidates();
  $('#sourceCount').textContent = all.filter(x => x.type === 'source').length;
  $('#scriptCount').textContent = all.filter(x => x.type === 'script').length;
  $('#similarCount').textContent = all.filter(x => x.type === 'similar').length;
  const rows = all.filter(x => wreFilter === 'all' || x.type === wreFilter).slice(0, 120);
  host.innerHTML = rows.length
    ? rows
        .map((x, idx) => {
          const info = typeInfo(x.type);
          const oa = x.a.originalTitle || x.a.original_work || '—',
            ob = x.b.originalTitle || x.b.original_work || '—';
          return `<div class="system-card" style="margin-bottom:10px">
      <div style="display:flex;justify-content:space-between;gap:10px;align-items:flex-start;flex-wrap:wrap">
        <div>
          <strong>${info.label}</strong>
          <span class="meta" style="margin-left:8px">信心 ${x.confidence}%</span>
          <div style="margin-top:7px">
            <button type="button" class="actor-link wre-open" data-id="${x.a.id}">《${esc(x.a.title || '未命名')}》</button>
            <span class="meta"> ↔ </span>
            <button type="button" class="actor-link wre-open" data-id="${x.b.id}">《${esc(x.b.title || '未命名')}》</button>
          </div>
          <div class="meta" style="margin-top:5px">形式 A：${esc(x.a.work_format || '未標示')}｜形式 B：${esc(x.b.work_format || '未標示')}</div>
          <div class="meta" style="margin-top:5px">原作 A：${esc(oa)}｜原作 B：${esc(ob)}</div>
          <div class="meta" style="margin-top:5px">${x.reasons.map(esc).join('；')}</div>
        </div>
        <div style="display:flex;gap:6px;flex-wrap:wrap">
          <button type="button" class="primary wre-link" data-a="${x.a.id}" data-b="${x.b.id}" data-type="${x.type}">確認建立</button>
          <button type="button" class="ghost wre-dismiss" data-a="${x.a.id}" data-b="${x.b.id}" data-type="${x.type}">忽略本次</button>
        </div>
      </div>
    </div>`;
        })
        .join('')
    : `<div class="wre-complete-state">
    <div class="icon">✅</div>
    <h3>WRE 整理完成</h3>
    <p>目前沒有待確認的關聯候選。已確認的關聯會保存在「正式關聯瀏覽」；這表示目前候選已處理完成，不是分析功能失效。</p>
    <div class="wre-complete-actions">
      <button type="button" class="primary" id="wreEmptyOpenRelations">🔗 查看正式關聯</button>
      <button type="button" class="ghost" id="wreEmptyRefresh">↻ 重新分析</button>
    </div>
  </div>`;

  host
    .querySelectorAll('.wre-open')
    .forEach(b => b.addEventListener('click', () => openWorkDetail(b.dataset.id)));
  host
    .querySelectorAll('.wre-link')
    .forEach(b =>
      b.addEventListener('click', () => createRelation(b.dataset.a, b.dataset.b, b.dataset.type))
    );
  host
    .querySelectorAll('.wre-dismiss')
    .forEach(b => b.addEventListener('click', () => wreDismiss(b.dataset.a, b.dataset.b, b.dataset.type)));
  $('#wreEmptyOpenRelations')?.addEventListener('click', () => switchPage('relation-browser'));
  $('#wreEmptyRefresh')?.addEventListener('click', () => {
    wreRender();
    showToast('WRE 已重新分析目前資料');
  });
}

function dismissKey(a, b, type) {
  return `v2613_ignore_${type}_${[a, b].sort().join('_')}`;
}

function wreDismiss(a, b, type) {
  localStorage.setItem(dismissKey(a, b, type), '1');
  showToast('已忽略此候選');
  // ignored candidates are filtered in-place by establishing a lightweight exclusion check
  wreRender();
}

function createRelation(aId, bId, type) {
  const a = workById(aId),
    b = workById(bId);
  if (!a || !b) return;
  const info = typeInfo(type);
  const candidate = wreCandidates().find(
    x => ((x.a.id === aId && x.b.id === bId) || (x.a.id === bId && x.b.id === aId)) && x.type === type
  );
  if (type === 'script') {
    const oa = wreOriginal(a),
      ob = wreOriginal(b);
    if (oa && ob && oa !== ob && !confirm('兩部作品的原作不同。仍要建立「同劇本／翻拍」關聯嗎？')) return;
  }
  normalizeRelations(a);
  normalizeRelations(b);
  if (!a[info.key].includes(b.id)) a[info.key].push(b.id);
  if (!b[info.key].includes(a.id)) b[info.key].push(a.id);
  ensureRelationMeta(a);
  ensureRelationMeta(b);
  const reason = (candidate?.reasons || []).join('；'),
    now = new Date().toISOString();
  const meta = {
    note: reason || '由 WRE 智慧關聯整理確認建立',
    source: 'WRE',
    confidence: candidate?.confidence || 0,
    confirmedAt: now,
    updated_at: now
  };
  a.relationMeta[relationKey(info.key, b.id)] = { ...meta };
  b.relationMeta[relationKey(info.key, a.id)] = { ...meta };
  saveData();
  if (type === 'source' || type === 'script') syncRelationToStoryGroup(a, b, type, { silent: false });
  renderStoriesPage();
  renderRelationDashboard();
  logAudit(
    '建立關聯',
    a.title || '作品',
    `${info.label}：《${b.title || '未命名'}》${reason ? '｜' + reason : ''}`,
    'WRE'
  );
  showToast(`已建立${info.label}雙向關聯`);
  wreRender();
}
