/* Playback workspace: queue, HLS/YouTube, controls, shortcuts. */

let playerQueue = [],
  playerIndex = -1,
  currentUrl = null,
  subtitleUrl = null;

const PLAYER_LINK = { workId: '', workTitle: '', season: '', startEpisode: 1 };

let returnWorkId = '';

let playerHls = null;

function playerSourceType(url) {
  const u = String(url || '').trim();
  if (/(?:youtube\.com\/(?:watch\?.*v=|shorts\/|embed\/)|youtu\.be\/)/i.test(u)) return 'youtube';
  if (/\.m3u8(?:[?#].*)?$/i.test(u)) return 'hls';
  if (/\.(?:mp4|webm|m4v|mov|ogg)(?:[?#].*)?$/i.test(u)) return 'direct';
  return 'direct';
}

function youTubeId(url) {
  try {
    const u = new URL(url);
    if (u.hostname.includes('youtu.be')) return u.pathname.split('/').filter(Boolean)[0] || '';
    const m = u.pathname.match(/\/(?:shorts|embed)\/([^/?]+)/);
    if (m) return m[1];
    return u.searchParams.get('v') || '';
  } catch (e) {
    return '';
  }
}

function nameForUrl(url, type) {
  if (type === 'youtube') {
    const id = youTubeId(url);
    return id ? `YouTube｜${id}` : 'YouTube 影片';
  }
  try {
    const u = new URL(url),
      n = decodeURIComponent(u.pathname.split('/').filter(Boolean).pop() || u.hostname);
    return n || url;
  } catch (e) {
    return url;
  }
}

function cleanupSource() {
  if (playerHls) {
    try {
      playerHls.destroy();
    } catch (e) {}
    playerHls = null;
  }
  const yt = $('#youTube');
  if (yt) {
    yt.src = 'about:blank';
    yt.style.display = 'none';
  }
  const fb = $('#youTubeFallback');
  if (fb) fb.style.display = 'none';
  const stage = $('#fullscreenStage');
  stage?.classList.remove('player-youtube');
}

function addUrl() {
  const input = $('#sourceUrl'),
    url = String(input?.value || '').trim();
  if (!url) return showToast('請貼上影音網址');
  let parsed;
  try {
    parsed = new URL(url);
  } catch (e) {
    return showToast('網址格式不正確');
  }
  if (!/^https?:$/.test(parsed.protocol)) return showToast('目前僅支援 http / https 網址');
  const type = playerSourceType(url),
    name = nameForUrl(url, type);
  if (type === 'youtube' && !youTubeId(url)) return showToast('無法辨識 YouTube 影片 ID');
  if (playerQueue.some(q => q.url === url)) return showToast('這個網址已在播放清單中');
  playerQueue.push({
    file: {
      name,
      size: 0,
      type:
        type === 'hls' ? 'application/vnd.apple.mpegurl' : type === 'youtube' ? 'video/youtube' : 'video/url',
      lastModified: 0
    },
    url,
    sourceType: type,
    link: null
  });
  if (PLAYER_LINK.workTitle) playerApply(false);
  renderQueue();
  if (playerIndex < 0) playerLoad(0, false);
  input.value = '';
  showToast(type === 'youtube' ? '已加入 YouTube' : type === 'hls' ? '已加入 HLS 串流' : '已加入影片網址');
}

function playerNatural(a, b) {
  const af = a.file || a,
    bf = b.file || b;
  return af.name.localeCompare(bf.name, undefined, { numeric: true, sensitivity: 'base' });
}

function fmtTime(sec) {
  if (!Number.isFinite(sec)) return '00:00';
  sec = Math.max(0, Math.floor(sec));
  const h = Math.floor(sec / 3600),
    m = Math.floor((sec % 3600) / 60),
    s = sec % 60;
  return (
    (h ? String(h).padStart(2, '0') + ':' : '') +
    String(m).padStart(2, '0') +
    ':' +
    String(s).padStart(2, '0')
  );
}

function fmtBytes(n) {
  if (!Number.isFinite(n)) return '—';
  const u = ['B', 'KB', 'MB', 'GB'];
  let i = 0;
  while (n >= 1024 && i < u.length - 1) {
    n /= 1024;
    i++;
  }
  return `${n.toFixed(i ? 1 : 0)} ${u[i]}`;
}

function playerRecords() {
  return Array.isArray(historyData) ? historyData : [];
}

function playerTitle(r) {
  return r?.title || r?.name || r?.cnTitle || r?.chineseName || r?.['中文名'] || r?.workTitle || '未命名作品';
}

function playerId(r, i) {
  return String(r?.id || r?.workId || r?.uid || r?.key || `work_${i}`);
}

function playerSeasons(r) {
  const a = r?.seasons || r?.seasonList || r?.parts || r?.chapters || r?.季度 || [];
  if (Array.isArray(a))
    return a.map((x, i) => (typeof x === 'string' ? x : x?.name || x?.title || x?.label || `第 ${i + 1} 季`));
  const n = Number(r?.seasonCount || r?.seasonsCount || 0);
  return n ? Array.from({ length: n }, (_, i) => `第 ${i + 1} 季`) : [];
}

function renderWorkOptions() {
  const s = $('#playerWork');
  if (!s) return;
  const q = String($('#workSearch')?.value || '')
    .trim()
    .toLowerCase();
  const current = s.value;
  const a = playerRecords();
  const filtered = q ? a.filter(r => playerTitle(r).toLowerCase().includes(q)) : a;
  s.innerHTML =
    '<option value="">請選擇作品…</option>' +
    filtered
      .map((r, i) => {
        const realIndex = a.indexOf(r);
        return `<option value="${playerId(r, realIndex)}">${esc(playerTitle(r))}</option>`;
      })
      .join('');
  if ([...s.options].some(o => o.value === current)) s.value = current;
  if ($('#linkSummary') && !a.length)
    $('#linkSummary').textContent = '目前沒有讀到作品資料；快速播放仍可使用。';
}

function playerInit() {
  renderWorkOptions();
  const a = playerRecords();
  if ($('#linkSummary') && a.length)
    $('#linkSummary').textContent = `已連動典藏庫 ${a.length} 部作品。選擇作品後會立即套用至播放清單。`;
}

function workChanged() {
  const a = playerRecords(),
    s = $('#playerWork'),
    r = a.find((x, i) => playerId(x, i) === s.value),
    ss = $('#playerSeason');
  PLAYER_LINK.workId = s.value;
  PLAYER_LINK.workTitle = r ? playerTitle(r) : '';
  ss.innerHTML =
    '<option value="">未指定</option>' +
    (r ? playerSeasons(r) : []).map(x => `<option>${esc(x)}</option>`).join('');
  playerRefresh();
  if (playerQueue.length && PLAYER_LINK.workTitle) playerApply(true);
  else if (playerQueue.length && !PLAYER_LINK.workTitle) {
    playerQueue.forEach(q => (q.link = null));
    renderQueue();
    if (playerIndex >= 0) setInfo(playerQueue[playerIndex]);
  }
}

function playerRefresh() {
  PLAYER_LINK.season = $('#playerSeason')?.value || '';
  PLAYER_LINK.startEpisode = Math.max(1, +($('#playerStartEpisode')?.value || 1));
  $('#linkState').textContent = PLAYER_LINK.workTitle ? '已對應' : '未對應';
  $('#linkSummary').textContent = PLAYER_LINK.workTitle
    ? `${PLAYER_LINK.workTitle}${PLAYER_LINK.season ? '｜' + PLAYER_LINK.season : ''}｜由第 ${PLAYER_LINK.startEpisode} 集起配對${playerQueue.length ? `｜目前 ${playerQueue.length} 部影片` : ''}`
    : '選擇作品後，已載入與之後加入的影片都會立即套用關聯。';
}

function playerEpisode(name, fallback) {
  const b = String(name || '').replace(/\.[^.]+$/, '');
  for (const p of [
    /(?:EP|E|第)\s*0*(\d{1,4})\s*(?:集)?/i,
    /(?:^|[\s_.\-\[\(])0*(\d{1,4})(?:$|[\s_.\-\]\)])/
  ]) {
    const m = b.match(p);
    if (m && +m[1] > 0) return +m[1];
  }
  return fallback;
}

function playerApply(force = false) {
  if (!PLAYER_LINK.workTitle) return;
  playerRefresh();
  playerQueue.forEach((q, i) => {
    if (force || !q.link)
      q.link = {
        workId: PLAYER_LINK.workId,
        workTitle: PLAYER_LINK.workTitle,
        season: PLAYER_LINK.season,
        episode: playerEpisode(q.file.name, PLAYER_LINK.startEpisode + i)
      };
  });
  renderQueue();
  if (playerIndex >= 0) setInfo(playerQueue[playerIndex]);
  showToast(`已配對 ${playerQueue.length} 部影片`);
}

function renderQueue() {
  const box = $('#playerQueue');
  if (!box) return;
  $('#queueCount').textContent = `${playerQueue.length} 部`;
  box.innerHTML = playerQueue.length
    ? playerQueue
        .map((x, i) => {
          const type = x.sourceType || 'local';
          const icon = type === 'youtube' ? '▶' : type === 'hls' ? '📡' : type === 'direct' ? '🌐' : '•';
          return `<div class="player-item${i === playerIndex ? ' active' : ''}" data-i="${i}"><span>${i === playerIndex ? '▶' : icon}</span><span class="name">${esc(x.file.name)}<span class="player-qmeta">${x.link ? esc(`${x.link.workTitle}${x.link.season ? '｜' + x.link.season : ''}｜第 ${x.link.episode} 集`) : '未對應作品'}</span></span></div>`;
        })
        .join('')
    : '<div class="meta">尚無影片</div>';
  $$('.player-item').forEach(el => el.addEventListener('click', () => playerLoad(+el.dataset.i, true)));
}

function setInfo(item) {
  const file = item?.file || item,
    v = $('#playerVideo'),
    tr = v?.querySelector('track');
  const source = item?.sourceType || 'local';
  const sourceLabel =
    source === 'youtube'
      ? 'YouTube'
      : source === 'hls'
        ? 'HLS .m3u8'
        : source === 'direct'
          ? '影片 URL'
          : '本機檔案';
  $('#mediaInfo').innerHTML =
    `<div class="k">名稱</div><div>${esc(file?.name || '—')}</div><div class="k">來源</div><div>${sourceLabel}</div><div class="k">大小</div><div>${source === 'local' || !item?.sourceType ? fmtBytes(file?.size) : '—'}</div><div class="k">類型</div><div>${esc(file?.type || '—')}</div><div class="k">長度</div><div>${source === 'youtube' ? '由 YouTube 顯示' : fmtTime(v?.duration)}</div><div class="k">字幕</div><div>${tr ? esc(tr.label) : source === 'youtube' ? '由 YouTube 控制' : '—'}</div><div class="k">典藏關聯</div><div>${item?.link ? esc(`${item.link.workTitle}${item.link.season ? '｜' + item.link.season : ''}｜第 ${item.link.episode} 集`) : '—'}</div>`;
}

function canEmbedYouTube() {
  return location.protocol === 'http:' || location.protocol === 'https:';
}

function showYouTubeFallback(url) {
  const fb = $('#youTubeFallback'),
    btn = $('#openYouTube'),
    txt = $('#youTubeFallbackText');
  if (!fb) return;
  fb.style.display = 'flex';
  if (txt) {
    txt.textContent =
      location.protocol === 'file:'
        ? '目前這份典藏庫是直接以本機 HTML（file://）開啟。YouTube 官方要求嵌入請求帶有 HTTP Referer，因此即使影片是公開的，也可能出現錯誤 153。請改用 localhost 或 GitHub Pages 開啟典藏庫，再測試內嵌播放。'
        : '這部影片目前無法在內嵌播放器中播放，可改至 YouTube 觀看。';
  }
  if (btn) btn.onclick = () => window.open(url, '_blank', 'noopener');
}

function playerLoadSource(i, autoplay = false) {
  if (i < 0 || i >= playerQueue.length) return;
  playerIndex = i;
  const item = playerQueue[i],
    f = item.file,
    v = $('#playerVideo'),
    yt = $('#youTube'),
    stage = $('#fullscreenStage');
  cleanupSource();
  if (currentUrl) {
    try {
      URL.revokeObjectURL(currentUrl);
    } catch (e) {}
    currentUrl = null;
  }
  v.pause();
  v.removeAttribute('src');
  v.load();
  v.style.display = 'none';
  $('#playerEmpty').style.display = 'none';

  const type = item.sourceType || 'local';
  if (type === 'youtube') {
    const id = youTubeId(item.url);
    stage?.classList.add('player-youtube');
    if (canEmbedYouTube()) {
      yt.src = `https://www.youtube.com/embed/${encodeURIComponent(id)}?autoplay=${autoplay ? 1 : 0}&controls=1&rel=0&playsinline=1`;
      yt.style.display = 'block';
    } else {
      showYouTubeFallback(item.url);
    }
  } else if (type === 'hls') {
    v.style.display = 'block';
    if (v.canPlayType('application/vnd.apple.mpegurl')) {
      v.src = item.url;
      if (autoplay) v.play().catch(() => {});
    } else if (window.Hls && Hls.isSupported()) {
      playerHls = new Hls();
      playerHls.loadSource(item.url);
      playerHls.attachMedia(v);
      if (autoplay) playerHls.on(Hls.Events.MANIFEST_PARSED, () => v.play().catch(() => {}));
      playerHls.on(Hls.Events.ERROR, (_, data) => {
        if (data?.fatal) showToast('HLS 串流載入失敗，請確認網址或 CORS');
      });
    } else {
      showToast('此瀏覽器目前無法播放 HLS');
    }
  } else if (type === 'direct') {
    v.style.display = 'block';
    v.src = item.url;
    if (autoplay) v.play().catch(() => showToast('網址影片無法自動播放或來源拒絕存取'));
  } else {
    v.style.display = 'block';
    currentUrl = URL.createObjectURL(f);
    v.src = currentUrl;
    if (autoplay) v.play().catch(() => {});
  }

  $('#nowPlaying').textContent = f.name;
  renderQueue();
  setInfo(item);
}

function addFiles(files) {
  const vids = [...files].filter(
    f => f.type.startsWith('video/') || /\.(mp4|m4v|webm|mov|mkv)$/i.test(f.name)
  );
  if (!vids.length) {
    showToast('沒有可加入的影片檔');
    return;
  }
  const keys = new Set(playerQueue.map(q => `${q.file.name}|${q.file.size}|${q.file.lastModified}`));
  vids.forEach(f => {
    const k = `${f.name}|${f.size}|${f.lastModified}`;
    if (!keys.has(k)) {
      playerQueue.push({ file: f, link: null });
      keys.add(k);
    }
  });
  playerQueue.sort(playerNatural);
  if (PLAYER_LINK.workTitle) playerApply(false);
  if (playerIndex < 0) playerLoad(0);
  else renderQueue();
  showToast(`已加入 ${vids.length} 個影片檔`);
}

function loadSubtitle(file) {
  if (!file) return;
  if (!playerQueue.length) {
    showToast('請先載入影片');
    return;
  }
  if ((playerQueue[playerIndex]?.sourceType || 'local') === 'youtube') {
    showToast('YouTube 字幕請使用官方播放器設定');
    return;
  }
  const reader = new FileReader();
  reader.onload = () => {
    let text = String(reader.result || '');
    if (/\.srt$/i.test(file.name))
      text = 'WEBVTT\n\n' + text.replace(/\r/g, '').replace(/(\d{2}:\d{2}:\d{2}),(\d{3})/g, '$1.$2');
    if (subtitleUrl) URL.revokeObjectURL(subtitleUrl);
    subtitleUrl = URL.createObjectURL(new Blob([text], { type: 'text/vtt' }));
    const v = $('#playerVideo');
    v.querySelectorAll('track').forEach(t => t.remove());
    const tr = document.createElement('track');
    tr.kind = 'subtitles';
    tr.label = file.name;
    tr.srclang = 'zh';
    tr.default = true;
    tr.src = subtitleUrl;
    v.appendChild(tr);
    tr.addEventListener('load', () => {
      try {
        tr.track.mode = 'showing';
      } catch (e) {}
      setInfo(playerQueue[playerIndex]);
    });
    showToast(`已載入字幕：${file.name}`);
  };
  reader.readAsText(file);
}

function playerClear() {
  cleanupSource();
  const v = $('#playerVideo');
  v.pause();
  v.removeAttribute('src');
  v.load();
  if (currentUrl) URL.revokeObjectURL(currentUrl);
  if (subtitleUrl) URL.revokeObjectURL(subtitleUrl);
  playerQueue = [];
  playerIndex = -1;
  currentUrl = subtitleUrl = null;
  v.style.display = 'none';
  $('#playerEmpty').style.display = 'block';
  $('#nowPlaying').textContent = '尚未載入影片';
  $('#playerCurrentTime').textContent = $('#playerDuration').textContent = '00:00';
  $('#playerProgress').value = 0;
  renderQueue();
  setInfo(null);
  returnWorkId = '';
  const back = $('#returnWork');
  if (back) back.style.display = 'none';
}

let controlsTimer = null;

function showControls() {
  const stage = $('#fullscreenStage');
  if (!stage) return;
  stage.classList.remove('controls-hidden');
  clearTimeout(controlsTimer);
  if (document.fullscreenElement === stage) {
    controlsTimer = setTimeout(() => {
      if (document.fullscreenElement === stage && !$('#playerVideo')?.paused) {
        stage.classList.add('controls-hidden');
      }
    }, 2200);
  }
}

function isTypingTarget(el) {
  return !!el?.closest?.('input,textarea,select,[contenteditable="true"]');
}

function playerSeek(delta) {
  const v = $('#playerVideo');
  if (!v || !Number.isFinite(v.duration)) return;
  v.currentTime = Math.max(0, Math.min(v.duration, v.currentTime + delta));
  showControls();
}

let hudTimer = null;

function showVolumeHud() {
  const v = $('#playerVideo'),
    hud = $('#volumeHud');
  if (!v || !hud) return;
  hud.textContent = v.muted ? '已靜音' : `音量 ${Math.round(v.volume * 100)}%`;
  hud.classList.add('show');
  clearTimeout(hudTimer);
  hudTimer = setTimeout(() => hud.classList.remove('show'), 900);
}

function syncVolumeUI() {
  const v = $('#playerVideo');
  if (!v) return;
  if ($('#playerVolumeSlider')) $('#playerVolumeSlider').value = Math.round(v.volume * 100);
  if ($('#playerMute'))
    $('#playerMute').textContent = v.muted || v.volume === 0 ? '🔇' : v.volume < 0.5 ? '🔉' : '🔊';
}

function setVolume(value, showHud = true) {
  const v = $('#playerVideo');
  if (!v) return;
  v.volume = Math.max(0, Math.min(1, Number(value)));
  if (v.volume > 0) v.muted = false;
  syncVolumeUI();
  if (showHud) showVolumeHud();
  showControls();
}

function playerVolume(delta) {
  const v = $('#playerVideo');
  if (!v) return;
  setVolume(v.volume + delta, true);
}

function toggleFullscreen() {
  const stage = $('#fullscreenStage');
  if (!stage) return;
  if (document.fullscreenElement) document.exitFullscreen?.();
  else stage.requestFullscreen?.();
}

function handleKey(e) {
  const page = $('#page-player');
  if (!page?.classList.contains('active') || isTypingTarget(e.target)) return;
  const v = $('#playerVideo');
  if (!v) return;
  if ((playerQueue[playerIndex]?.sourceType || 'local') === 'youtube') return;
  if (e.code === 'Space') {
    e.preventDefault();
    v.paused ? v.play() : v.pause();
    showControls();
  } else if (e.key === 'ArrowLeft') {
    e.preventDefault();
    playerSeek(-10);
  } else if (e.key === 'ArrowRight') {
    e.preventDefault();
    playerSeek(10);
  } else if (e.key === 'ArrowUp') {
    e.preventDefault();
    playerVolume(0.05);
  } else if (e.key === 'ArrowDown') {
    e.preventDefault();
    playerVolume(-0.05);
  } else if (e.key.toLowerCase() === 'm') {
    e.preventDefault();
    v.muted = !v.muted;
    syncVolumeUI();
    showVolumeHud();
    showControls();
  } else if (e.key.toLowerCase() === 'f') {
    e.preventDefault();
    toggleFullscreen();
  }
}

function playerBind() {
  const v = $('#playerVideo'),
    drop = $('#dropZone'),
    stage = $('#fullscreenStage');
  if (!v || v.dataset.bound) return;
  v.dataset.bound = '1';
  ['mousemove', 'mousedown', 'touchstart', 'pointermove'].forEach(ev =>
    stage?.addEventListener(ev, showControls, { passive: true })
  );
  stage?.addEventListener(
    'wheel',
    e => {
      e.preventDefault();
      playerVolume(e.deltaY < 0 ? 0.05 : -0.05);
    },
    { passive: false }
  );
  stage?.addEventListener('mouseleave', () => {
    if (document.fullscreenElement === stage && !v.paused) {
      clearTimeout(controlsTimer);
      controlsTimer = setTimeout(() => stage.classList.add('controls-hidden'), 700);
    }
  });
  if (!document.body.dataset.playerKeys) {
    document.body.dataset.playerKeys = '1';
    document.addEventListener('keydown', handleKey);
  }
  document.addEventListener('fullscreenchange', () => {
    stage?.classList.remove('controls-hidden');
    showControls();
  });
  $('#pickVideos').onclick = () => $('#videoInput').click();
  $('#videoInput').onchange = e => {
    addFiles(e.target.files);
    e.target.value = '';
  };
  $('#pickSubtitle').onclick = () => $('#subtitleInput').click();
  $('#subtitleInput').onchange = e => {
    loadSubtitle(e.target.files[0]);
    e.target.value = '';
  };
  ['dragenter', 'dragover'].forEach(ev =>
    drop.addEventListener(ev, e => {
      e.preventDefault();
      drop.classList.add('dragover');
    })
  );
  ['dragleave', 'drop'].forEach(ev =>
    drop.addEventListener(ev, e => {
      e.preventDefault();
      drop.classList.remove('dragover');
    })
  );
  drop.addEventListener('drop', e => addFiles(e.dataTransfer.files));
  $('#playerPlay').onclick = () => (v.paused ? v.play() : v.pause());
  $('#playerPrev').onclick = () => playerLoad(playerIndex - 1, true);
  $('#playerNext').onclick = () => playerLoad(playerIndex + 1, true);
  $('#playerMute').onclick = () => {
    v.muted = !v.muted;
    syncVolumeUI();
    showVolumeHud();
    showControls();
  };
  $('#playerVolumeSlider').oninput = e => setVolume(+e.target.value / 100, true);
  $('#playerSpeed').onchange = e => (v.playbackRate = +e.target.value || 1);
  $('#playerFullscreen').onclick = toggleFullscreen;
  $('#clearQueue').onclick = () => {
    if (!playerQueue.length || confirm('清空目前播放清單？')) playerClear();
  };
  $('#playerProgress').oninput = e => {
    if (v.duration) v.currentTime = (+e.target.value / 1000) * v.duration;
  };
  v.addEventListener('play', () => {
    $('#playerPlay').textContent = '⏸';
    showControls();
  });
  v.addEventListener('pause', () => {
    $('#playerPlay').textContent = '▶';
    showControls();
  });
  v.addEventListener('timeupdate', () => {
    $('#playerCurrentTime').textContent = fmtTime(v.currentTime);
    if (v.duration) $('#playerProgress').value = Math.round((v.currentTime / v.duration) * 1000);
  });
  v.addEventListener('loadedmetadata', () => {
    $('#playerDuration').textContent = fmtTime(v.duration);
    setInfo(playerQueue[playerIndex]);
  });
  v.addEventListener('ended', () => {
    if (playerIndex < playerQueue.length - 1) playerLoad(playerIndex + 1, true);
  });
  v.addEventListener('dblclick', toggleFullscreen);
  syncVolumeUI();
  playerInit();
  $('#addUrl').onclick = addUrl;
  $('#sourceUrl').addEventListener('keydown', e => {
    if (e.key === 'Enter') {
      e.preventDefault();
      addUrl();
    }
  });
  $('#workSearch').oninput = renderWorkOptions;
  $('#playerWork').onchange = workChanged;
  $('#playerSeason').onchange = () => {
    playerRefresh();
    if (playerQueue.length && PLAYER_LINK.workTitle) playerApply(true);
  };
  $('#playerStartEpisode').onchange = () => {
    playerRefresh();
    if (playerQueue.length && PLAYER_LINK.workTitle) playerApply(true);
  };
  $('#playerStartEpisode').oninput = playerRefresh;
  $('#autoMatch').onclick = () => playerApply(true);
}
