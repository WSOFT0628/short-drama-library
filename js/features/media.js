/* Per-work media sources (files, URLs, YouTube). */

function normalizeMedia(m, i = 0) {
  const url = String(m?.url || '').trim(),
    episode = Math.max(1, Number(m?.episode) || i + 1);
  return {
    id: String(m?.id || makeId('media')),
    url,
    season: String(m?.season || '').trim(),
    episode,
    label: String(m?.label || '').trim(),
    enabled: m?.enabled !== false,
    created_at: m?.created_at || new Date().toISOString()
  };
}

function mediaTypeLabel(url) {
  const t = playerSourceType(url);
  return t === 'youtube' ? 'YouTube' : t === 'hls' ? 'HLS' : '影片 URL';
}

function workMedia(w) {
  if (!w) return [];
  if (!Array.isArray(w.media_sources)) w.media_sources = [];
  return (w.media_sources = w.media_sources.map(normalizeMedia).filter(m => m.url));
}

function renderWorkMedia(w) {
  const box = $('#mediaList');
  if (!box || !w) return;
  const rows = workMedia(w);
  $('#playAll').disabled = !rows.some(m => m.enabled);
  box.innerHTML = rows.length
    ? rows
        .map(
          (m, i) =>
            `<div class="media-lib-row${m.enabled ? '' : ' status-off'}"><div class="media-main"><b>${esc(m.label || `${m.season ? m.season + '｜' : ''}第 ${m.episode} 集`)}</b><div class="media-url">${esc(m.url)}</div><div class="media-tags"><span class="player-badge">${mediaTypeLabel(m.url)}</span>${m.season ? `<span class="player-badge">${esc(m.season)}</span>` : ''}<span class="player-badge">第 ${m.episode} 集</span>${m.enabled ? '' : '<span class="player-badge">已停用</span>'}</div></div><div class="media-actions"><button class="primary media-play" data-i="${i}" type="button" ${m.enabled ? '' : 'disabled'}>▶ 播放</button><button class="ghost media-toggle" data-i="${i}" type="button">${m.enabled ? '停用' : '啟用'}</button><button class="danger media-delete" data-i="${i}" type="button">刪除</button></div></div>`
        )
        .join('')
    : '<div class="media-empty">尚未設定影音來源。新增後即可從作品資料庫一鍵播放。</div>';
  box
    .querySelectorAll('.media-play')
    .forEach(b => b.addEventListener('click', () => playWork(w.id, +b.dataset.i)));
  box.querySelectorAll('.media-toggle').forEach(b =>
    b.addEventListener('click', () => {
      const m = rows[+b.dataset.i];
      m.enabled = !m.enabled;
      w.updated_at = new Date().toISOString();
      saveData();
      renderWorkMedia(w);
      renderHistoryPage();
      showToast(m.enabled ? '影音來源已啟用' : '影音來源已停用');
    })
  );
  box.querySelectorAll('.media-delete').forEach(b =>
    b.addEventListener('click', () => {
      const m = rows[+b.dataset.i];
      if (!confirm(`刪除「${m.label || `第 ${m.episode} 集`}」的影音來源？`)) return;
      w.media_sources.splice(+b.dataset.i, 1);
      w.updated_at = new Date().toISOString();
      saveData();
      renderWorkMedia(w);
      renderHistoryPage();
      showToast('影音來源已刪除');
    })
  );
}

function addMedia() {
  const w = workById(viewingWorkId);
  if (!w) return;
  const url = $('#mediaUrl').value.trim();
  let parsed;
  try {
    parsed = new URL(url);
  } catch (e) {
    return showToast('請輸入正確的影音網址');
  }
  if (!/^https?:$/.test(parsed.protocol)) return showToast('目前僅支援 http / https 網址');
  if (playerSourceType(url) === 'youtube' && !youTubeId(url)) return showToast('無法辨識 YouTube 影片 ID');
  const rows = workMedia(w);
  if (rows.some(m => m.url === url)) return showToast('這個影音網址已存在');
  rows.push(
    normalizeMedia(
      {
        url,
        season: $('#mediaSeason').value,
        episode: $('#mediaEpisode').value,
        label: $('#mediaLabel').value
      },
      rows.length
    )
  );
  w.updated_at = new Date().toISOString();
  saveData();
  $('#mediaUrl').value = '';
  $('#mediaLabel').value = '';
  $('#mediaEpisode').value = String((Number($('#mediaEpisode').value) || 1) + 1);
  renderWorkMedia(w);
  renderHistoryPage();
  showToast('影音來源已新增');
}

function playWork(workId, startIndex = 0) {
  const w = workById(workId);
  if (!w) return;
  const rows = workMedia(w).filter(m => m.enabled);
  if (!rows.length) return showToast('這部作品尚未設定可用的影音來源');
  const chosen = workMedia(w)[startIndex],
    preferred = chosen?.enabled ? chosen : null;
  const ordered = preferred ? [preferred, ...rows.filter(m => m.id !== preferred.id)] : rows;
  playerClear();
  PLAYER_LINK.workId = w.id;
  PLAYER_LINK.workTitle = w.title || '未命名作品';
  PLAYER_LINK.season = preferred?.season || '';
  PLAYER_LINK.startEpisode = preferred?.episode || 1;
  ordered.forEach(m => {
    const type = playerSourceType(m.url),
      name = m.label || nameForUrl(m.url, type);
    playerQueue.push({
      file: {
        name,
        size: 0,
        type:
          type === 'hls'
            ? 'application/vnd.apple.mpegurl'
            : type === 'youtube'
              ? 'video/youtube'
              : 'video/url',
        lastModified: 0
      },
      url: m.url,
      sourceType: type,
      mediaId: m.id,
      link: { workId: w.id, workTitle: w.title || '未命名作品', season: m.season, episode: m.episode }
    });
  });
  returnWorkId = w.id;
  switchPage('player');
  setTimeout(() => {
    playerBind();
    playerLoad(0, false);
    const back = $('#returnWork');
    if (back) {
      back.style.display = 'inline-block';
      back.textContent = `← 返回《${w.title || '作品'}》`;
    }
  }, 0);
  showToast(`已載入《${w.title || '作品'}》影音來源`);
}
