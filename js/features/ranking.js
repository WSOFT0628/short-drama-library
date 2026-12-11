/* Broadcast and ranking record parsing. */

function broadcastLines(records) {
  return (Array.isArray(records) ? records : [])
    .map(r =>
      [r.region, r.channel, r.start_date, r.end_date, r.mode].map(x => String(x || '').trim()).join('｜')
    )
    .join('\n');
}

function parseBroadcastLines(text) {
  return String(text || '')
    .split(/\n+/)
    .map(line => line.trim())
    .filter(Boolean)
    .map(line => {
      const p = line.split(/[｜|]/).map(x => x.trim());
      return {
        region: p[0] || '',
        channel: p[1] || '',
        start_date: p[2] || '',
        end_date: p[3] || '',
        mode: p.slice(4).join('｜') || ''
      };
    })
    .filter(r => r.region || r.channel || r.start_date || r.mode);
}

function rankingLines(records) {
  return (Array.isArray(records) ? records : [])
    .map(r =>
      [r.region, r.platform, r.chart_name, r.stat_date, r.rank, r.value, r.note, r.source]
        .map(x => String(x || '').trim())
        .join('｜')
    )
    .join('\n');
}

function parseRankingLines(text) {
  return String(text || '')
    .split(/\n+/)
    .map(line => line.trim())
    .filter(Boolean)
    .map(line => {
      const p = line.split(/[｜|]/).map(x => x.trim());
      return {
        region: p[0] || '',
        platform: p[1] || '',
        chart_name: p[2] || '',
        stat_date: p[3] || '',
        rank: p[4] || '',
        value: p[5] || '',
        note: p[6] || '',
        source: p.slice(7).join('｜') || ''
      };
    })
    .filter(r => r.platform || r.chart_name || r.stat_date || r.rank || r.value);
}

function rankingKey(r) {
  return [r.region, r.platform, r.chart_name, r.stat_date, r.rank, r.value]
    .map(x =>
      String(x || '')
        .trim()
        .toLowerCase()
    )
    .join('|');
}

function mergeRankings(a, b) {
  const seen = new Set();
  return [...(a || []), ...(b || [])].filter(r => {
    const k = rankingKey(r);
    if (!k || seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}

function rankingFromBroadcast(r) {
  const hay = [r.channel, r.mode].filter(Boolean).join('｜');
  if (!/(?:榜|排行|排名|第\s*\d+\s*名)/.test(hay)) return [];
  const platform = /DataEye/i.test(hay)
    ? 'DataEye'
    : String(r.channel || '')
        .split(/[：:｜|]/)[0]
        .trim();
  const pieces = hay
      .split(/[，,；;]/)
      .map(x => x.trim())
      .filter(Boolean),
    out = [];
  pieces.forEach(piece => {
    const m = piece.match(/(.{0,40}?(?:榜|排行|排名))?\s*(?:第)?\s*(\d+)\s*名/);
    if (!m) return;
    let chart = String(m[1] || r.channel || '')
      .replace(/^DataEye\s*/i, '')
      .replace(/[：:｜|]+$/, '')
      .trim();
    if (!chart || chart === platform) chart = '綜合榜單';
    out.push({
      region: r.region || '',
      platform,
      chart_name: chart,
      stat_date: r.start_date || r.end_date || '',
      rank: `第${m[2]}名`,
      value: '',
      note: '由舊播映資訊辨識移入',
      source: ''
    });
  });
  return out;
}

function migrateBroadcastRankings() {
  const source = $('#workEditBroadcastRecords'),
    target = $('#workEditRankingRecords');
  if (!source || !target) return;
  const records = parseBroadcastLines(source.value),
    detected = [],
    remaining = [];
  records.forEach(r => {
    const rows = rankingFromBroadcast(r);
    if (rows.length) detected.push(...rows);
    else remaining.push(r);
  });
  if (!detected.length) {
    showToast('沒有在播映紀錄中找到明確的榜單名次');
    return;
  }
  const preview = detected
    .slice(0, 8)
    .map(r => `${r.stat_date || '未填日期'}｜${r.platform || '未填平台'}｜${r.chart_name}｜${r.rank}`)
    .join('\n');
  const extra = detected.length > 8 ? `\n…另有 ${detected.length - 8} 筆` : '';
  if (
    !confirm(
      `辨識到 ${detected.length} 筆榜單成績：\n\n${preview}${extra}\n\n確定移至「榜單成績」嗎？原播映紀錄只有成功辨識的列會移除。`
    )
  )
    return;
  const merged = mergeRankings(parseRankingLines(target.value), detected);
  target.value = rankingLines(merged);
  source.value = broadcastLines(remaining);
  showToast(`已移入 ${detected.length} 筆榜單成績，請確認後儲存`);
}

/** Wire the 'move rankings out of broadcast records' button. */
function initRankingMigration() {
  $('#migrateRankings')?.addEventListener('click', migrateBroadcastRankings);
}
