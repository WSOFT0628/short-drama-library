/* Watch progress, resume and the continue-watching lists. */

function watchPercent(p) {
  return Math.max(0, Math.min(100, Number(p?.percent) || 0));
}

function resumeWork(workId) {
  const w = workById(workId);
  if (!w) return;
  const p = w.watch_progress || {};
  if (p.source_type === 'local') {
    switchPage('player');
    PLAYER_LINK.workId = w.id;
    PLAYER_LINK.workTitle = w.title || '';
    PLAYER_LINK.season = p.season || '';
    PLAYER_LINK.startEpisode = Number(p.episode) || 1;
    setTimeout(playerInit, 0);
    return showToast(`請重新加入「${p.file_name || '上次影片'}」，會從 ${fmtTime(p.seconds)} 接著播放`);
  }
  const media = workMedia(w),
    idx = Math.max(
      0,
      media.findIndex(m => m.id === p.media_id || m.url === p.url)
    );
  playWork(w.id, idx);
}

function watchRecord(item, finished = false, force = false) {
  if (!settings.watch_progress || !item?.link?.workId) return;
  const now = Date.now();
  if (!force && now - lastProgressSave < 10000) return;
  lastProgressSave = now;
  const w = workById(item.link.workId);
  if (!w) return;
  const v = $('#playerVideo'),
    isYT = (item.sourceType || 'local') === 'youtube',
    duration = isYT ? Number(w.watch_progress?.duration) || 0 : Number(v?.duration) || 0,
    seconds = finished
      ? duration
      : isYT
        ? Number(w.watch_progress?.seconds) || 0
        : Number(v?.currentTime) || 0,
    percent = finished
      ? 100
      : duration > 0
        ? (seconds / duration) * 100
        : Number(w.watch_progress?.percent) || 0;
  w.watch_progress = {
    media_id: item.mediaId || '',
    url: item.url || '',
    file_name: item.file?.name || '',
    source_type: item.sourceType || 'local',
    season: item.link.season || '',
    episode: Number(item.link.episode) || 1,
    seconds,
    duration,
    percent: Math.round(percent * 10) / 10,
    completed: finished || percent >= 95,
    last_watched_at: new Date().toISOString()
  };
  saveData();
  renderWatchCenter();
}

function renderWatchCenter() {
  const watched = historyData
    .filter(w => w.watch_progress?.last_watched_at)
    .sort((a, b) =>
      String(b.watch_progress.last_watched_at).localeCompare(String(a.watch_progress.last_watched_at))
    );
  const active = watched.filter(w => !w.watch_progress.completed).slice(0, 5),
    cont = $('#watchContinueList'),
    recent = $('#watchRecentList');
  if (cont)
    cont.innerHTML = active.length
      ? active
          .map(w => {
            const p = w.watch_progress,
              pct = watchPercent(p);
            return `<article class="watch-card"><div class="watch-title">${esc(w.title || '未命名作品')}</div><div class="watch-meta">${p.season ? esc(p.season) + ' · ' : ''}第 ${p.episode || 1} 集 · ${p.source_type === 'local' ? '本機影片' : '典藏影音來源'}</div><div class="progress-track"><div class="progress-fill" style="width:${pct}%"></div></div><div class="watch-meta">${p.duration ? fmtTime(p.seconds) + ' / ' + fmtTime(p.duration) : '已記錄最近觀看'} · ${Math.round(pct)}%</div><div class="watch-actions"><button class="primary home-resume" data-id="${esc(w.id)}" type="button">▶ 繼續觀看</button><button class="ghost home-view" data-id="${esc(w.id)}" type="button">作品資料</button></div></article>`;
          })
          .join('')
      : '<div class="library-empty">尚無續播紀錄。</div>';
  if (recent)
    recent.innerHTML = watched.length
      ? watched
          .slice(0, 5)
          .map(w => {
            const p = w.watch_progress;
            return `<button class="ghost home-view" data-id="${esc(w.id)}" type="button" style="width:100%;text-align:left;margin-bottom:7px"><b>${esc(w.title || '未命名作品')}</b><br><span class="meta">第 ${p.episode || 1} 集 · ${p.completed ? '已看完' : Math.round(watchPercent(p)) + '%'} · ${new Date(p.last_watched_at).toLocaleString()}</span></button>`;
          })
          .join('')
      : '<div class="library-empty">尚無觀看紀錄</div>';
  $$('.home-resume').forEach(b => (b.onclick = () => resumeWork(b.dataset.id)));
  $$('.home-view').forEach(b => (b.onclick = () => openWorkView(b.dataset.id)));
}

/** Load queue item i and record watch progress. */
function playerLoad(i, autoplay = false) {
  playerLoadSource(i, autoplay);
  watchRecord(playerQueue[i], false, true);
}
