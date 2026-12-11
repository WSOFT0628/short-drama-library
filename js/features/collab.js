/* Actor collaboration page. */

function renderCollabTopPairs() {
  const host = $('#collabTopPairs');
  if (!host) return;
  const map = new Map();
  historyData.forEach(w => {
    const ids = [...new Set(w.actor_ids || [])].filter(id => actorById(id));
    for (let i = 0; i < ids.length; i++)
      for (let j = i + 1; j < ids.length; j++) {
        const pair = [ids[i], ids[j]].sort(),
          k = pair.join('::');
        if (!map.has(k)) map.set(k, { a: pair[0], b: pair[1], works: [] });
        map.get(k).works.push(w);
      }
  });
  const rows = [...map.values()].sort((a, b) => b.works.length - a.works.length).slice(0, 12);
  host.innerHTML = rows.length
    ? rows
        .map(x => {
          const a = actorById(x.a),
            b = actorById(x.b);
          return `<div class="system-card" style="margin-bottom:8px">
      <strong>${esc(a?.name || '—')} × ${esc(b?.name || '—')}</strong>
      <div class="meta">${x.works.length} 部共同作品：${esc(x.works.map(w => w.title).join('、'))}</div>
    </div>`;
        })
        .join('')
    : '<div class="meta">尚無足夠的合作資料。</div>';
}

function renderCollabPage() {
  if ($('#relationActorA')) $('#relationActorA').value = '';
  if ($('#relationActorB')) $('#relationActorB').value = '';
  if ($('#relationActorASearch')) $('#relationActorASearch').value = '';
  if ($('#relationActorBSearch')) $('#relationActorBSearch').value = '';
  if ($('#relationActorResult')) $('#relationActorResult').innerHTML = '';
  renderCollabTopPairs();
}
