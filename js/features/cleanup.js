/* Data quality centre. */

let cleanupFilter = 'all';

function cleanupText(v) {
  return String(v ?? '').trim();
}

function cleanupHasSummary(w) {
  return !!cleanupText(w.plot_summary || w.summary || w.synopsis || w.story_summary || w.description);
}

function cleanupHasSource(w) {
  const source = cleanupText(w.creation_source || w.source_type || w.original_work);
  return !!source && source !== '—';
}

function cleanupIssues(w) {
  const wa = getWorkActors(w),
    issues = [];
  if (!cleanupText(w.title)) issues.push('title');
  if (!cleanupText(w.work_type)) issues.push('type');
  if (!wa.length) issues.push('actors');
  if (!cleanupText(w.episode)) issues.push('episode');
  if (!cleanupHasSource(w)) issues.push('source');
  if (wa.some(a => !a.gender || a.gender === 'unknown')) issues.push('gender');
  if (!cleanupHasSummary(w)) issues.push('summary');
  if (!cleanupText(w.premiere_date)) issues.push('date');
  return issues;
}

function qualityScore(w) {
  const wa = getWorkActors(w);
  const core = [
    !!cleanupText(w.title),
    !!cleanupText(w.work_type),
    wa.length > 0,
    !!cleanupText(w.episode),
    cleanupHasSource(w)
  ];
  const rich = [
    !!cleanupText(w.aliases),
    Array.isArray(w.tags) ? w.tags.length > 0 : !!cleanupText(w.tags),
    !!cleanupText(w.platform),
    !!cleanupText(w.premiere_date),
    !!cleanupText(w.episode_duration),
    !!cleanupText(w.screenwriter),
    cleanupHasSummary(w),
    !!cleanupText(w.notes)
  ];
  return {
    core: Math.round((core.filter(Boolean).length / core.length) * 100),
    rich: Math.round((rich.filter(Boolean).length / rich.length) * 100)
  };
}

function qualityLevel(x) {
  return x.core < 60
    ? '🔴 優先處理'
    : x.core < 100
      ? '🟡 尚未完整'
      : x.rich < 60
        ? '🟢 核心完整'
        : '🟢 資料完整';
}

function cleanupNormTitle(v) {
  return cleanupText(v)
    .toLowerCase()
    .replace(/[《》〈〉「」『』【】（）()，,。.!！?？\s_\-—:：]/g, '');
}

function cleanupDuplicateMap() {
  const map = new Map();
  historyData.forEach(w => {
    const names = [w.title, w.aliases]
      .flatMap(v => cleanupText(v).split(/[、,，/／|]/))
      .map(cleanupNormTitle)
      .filter(x => x.length >= 3);
    names.forEach(n => {
      if (!map.has(n)) map.set(n, []);
      map.get(n).push(w.id);
    });
  });
  const dup = new Map();
  map.forEach(ids => {
    const unique = [...new Set(ids)];
    if (unique.length > 1)
      unique.forEach(id => {
        if (!dup.has(id)) dup.set(id, new Set());
        unique.filter(x => x !== id).forEach(x => dup.get(id).add(x));
      });
  });
  return dup;
}

function renderCleanupIssues() {
  const box = $('#cleanupList');
  if (!box) return;
  const dupMap = cleanupDuplicateMap();
  const q = cleanupText($('#cleanupSearch')?.value).toLowerCase();
  const all = historyData
    .map(w => {
      const issues = cleanupIssues(w);
      if (dupMap.has(w.id)) issues.push('duplicate');
      return { w, issues };
    })
    .filter(x => x.issues.length);

  const count = k => all.filter(x => x.issues.includes(k)).length;
  const scores = historyData.map(qualityScore),
    avg = k => (scores.length ? Math.round(scores.reduce((n, x) => n + x[k], 0) / scores.length) : 0);
  $('#qualityCore').textContent = avg('core') + '%';
  $('#qualityRich').textContent = avg('rich') + '%';
  $('#cleanupTotal').textContent = all.length;
  $('#cleanupMissingActors').textContent = count('actors');
  $('#cleanupUnknownGender').textContent = count('gender');
  $('#cleanupMissingSummary').textContent = count('summary');
  $('#cleanupMissingDate').textContent = count('date');
  $('#cleanupDuplicates').textContent = count('duplicate');

  let rows = all.filter(x => cleanupFilter === 'all' || x.issues.includes(cleanupFilter));
  if (q)
    rows = rows.filter(x =>
      [
        x.w.title,
        x.w.aliases,
        getWorkActors(x.w)
          .map(a => a.name)
          .join(' ')
      ]
        .join(' ')
        .toLowerCase()
        .includes(q)
    );

  const labels = {
    title: '缺中文名',
    type: '缺作品類型',
    actors: '缺主演',
    episode: '缺集數',
    gender: '演員待分類',
    summary: '💡 可補劇情大綱',
    date: '💡 可補首播時間',
    source: '缺創作來源',
    duplicate: '疑似重複'
  };
  box.innerHTML = rows.length
    ? `<div style="overflow:auto"><table class="table"><thead><tr><th>作品</th><th>主演</th><th>核心</th><th>豐富度</th><th>待處理／可補充</th><th>操作</th></tr></thead><tbody>${rows
        .map(
          ({ w, issues }) => `
    <tr>
      <td><button class="work-title-link cleanup-view" data-id="${w.id}" type="button">${esc(w.title || '未命名作品')}</button><div class="meta">${esc(w.aliases || '')}</div></td>
      <td>${esc(
        getWorkActors(w)
          .map(a => a.name)
          .join(' × ') || '—'
      )}</td><td><strong>${qualityScore(w).core}%</strong><div class="meta">${qualityLevel(qualityScore(w))}</div></td><td><strong>${qualityScore(w).rich}%</strong></td>
      <td>${issues.map(k => `<span style="display:inline-block;margin:2px 4px 2px 0;padding:4px 8px;border-radius:999px;background:${k === 'duplicate' ? '#fff7ed' : '#eff6ff'};color:${k === 'duplicate' ? '#c2410c' : '#1d4ed8'};font-size:12px">${labels[k]}</span>`).join('')}</td>
      <td><button class="primary cleanup-edit" data-id="${w.id}" type="button">補資料</button>${issues.includes('duplicate') ? ` <button class="ghost cleanup-rel" data-id="${w.id}" type="button">檢查關聯</button>` : ''}</td>
    </tr>`
        )
        .join('')}</tbody></table>`
    : '<div class="meta" style="padding:32px;text-align:center">🎉 目前這個分類沒有待整理項目</div>';

  box
    .querySelectorAll('.cleanup-view')
    .forEach(b => b.addEventListener('click', () => openWorkView(b.dataset.id)));
  box
    .querySelectorAll('.cleanup-edit')
    .forEach(b => b.addEventListener('click', () => openWorkDetail(b.dataset.id)));
  box.querySelectorAll('.cleanup-rel').forEach(b =>
    b.addEventListener('click', () => {
      switchPage('relation-browser');
      setTimeout(() => {
        const i = $('#relationWorkSearch');
        if (i) {
          const w = workById(b.dataset.id);
          i.value = w?.title || '';
          i.dispatchEvent(new Event('input', { bubbles: true }));
        }
      }, 0);
    })
  );
}

function renderUnknownActors() {
  const rows = actors.filter(a => !['male', 'female'].includes(a.gender));
  const count = $('#unknownActorCount'),
    grid = $('#unknownActorGrid'),
    btn = $('#applyActorGender');
  if (count) count.textContent = `${rows.length} 位`;
  if (grid)
    grid.innerHTML = rows.length
      ? rows
          .map(
            a =>
              `<label class="import-actor-classifier-row"><span>${esc(a.name)}</span><select class="actor-gender" data-id="${esc(a.id)}"><option value="">待分類</option><option value="male">男演員</option><option value="female">女演員</option></select></label>`
          )
          .join('')
      : '<div class="meta">🎉 目前沒有待分類演員</div>';
  if (btn) btn.disabled = !rows.length;
}

function applyActorGenders() {
  let changed = 0;
  $$('.actor-gender').forEach(s => {
    if (!s.value) return;
    const a = actorById(s.dataset.id);
    if (a && a.gender !== s.value) {
      a.gender = s.value;
      changed++;
      historyData.filter(w => (w.actor_ids || []).includes(a.id)).forEach(syncWorkLegacyFields);
    }
  });
  if (!changed) return showToast('請先選擇要套用的性別');
  saveData();
  renderUnknownActors();
  renderCleanupPage();
  renderActorPage();
  renderHistoryPage();
  showToast(`已更新 ${changed} 位演員`);
}

function renderCleanupPage() {
  renderCleanupIssues();
  renderUnknownActors();
}
