/* System page: storage meter, maintenance tools. */

function storageBytes(n) {
  n = Number(n) || 0;
  if (n < 1024) return n + ' B';
  const u = ['KB', 'MB', 'GB'];
  let v = n / 1024,
    i = 0;
  while (v >= 1024 && i < u.length - 1) {
    v /= 1024;
    i++;
  }
  return (v >= 10 ? v.toFixed(1) : v.toFixed(2)) + ' ' + u[i];
}

async function refreshStorageMeter() {
  const U = document.getElementById('storageUsed');
  if (!U) return;
  let usage = 0,
    quota = 0;
  try {
    for (let i = 0; i < localStorage.length; i++) {
      let k = localStorage.key(i),
        v = localStorage.getItem(k) || '';
      usage += (k.length + v.length) * 2;
    }
  } catch (e) {}
  try {
    if (navigator.storage?.estimate) {
      let e = await navigator.storage.estimate();
      usage = e.usage || usage;
      quota = e.quota || 0;
    }
  } catch (e) {}
  U.textContent = storageBytes(usage);
  document.getElementById('storageQuota').textContent = quota ? storageBytes(quota) : '未提供';
  let p = quota ? Math.min(100, (usage / quota) * 100) : 0;
  document.getElementById('storageBar').style.width = p + '%';
  document.getElementById('storagePct').textContent = quota
    ? '估計使用率 ' + p.toFixed(p < 1 ? 2 : 1) + '%'
    : '瀏覽器未提供配額估計';
  document.getElementById('storageHealth').textContent = p >= 85 ? '空間偏高' : '正常';
  document.getElementById('lastBackup').textContent =
    localStorage.getItem('shortDramaLibraryLastBackup') || '尚無紀錄';
}

function storageInit() {
  const c = document.getElementById('clearTemp'),
    r = document.getElementById('storageReset');
  if (c)
    c.onclick = () => {
      try {
        sessionStorage.clear();
      } catch (e) {}
      showToast('已清除此應用暫存；正式資料均保留');
      refreshStorageMeter();
    };
  if (r)
    r.onclick = () => {
      if (!confirm('這會刪除短劇典藏庫目前瀏覽器中的所有本機資料。建議先備份。確定繼續？')) return;
      let t = prompt('請輸入 DELETE 確認：');
      if (t !== 'DELETE') {
        showToast('操作已取消');
        return;
      }
      try {
        localStorage.clear();
        sessionStorage.clear();
      } catch (e) {}
      showToast('本機資料已清除');
      location.reload();
    };
  document.addEventListener('click', e => {
    let b = e.target?.closest?.('button');
    if (b && /匯出完整備份/.test(b.textContent || '')) {
      try {
        localStorage.setItem('shortDramaLibraryLastBackup', new Date().toLocaleString());
      } catch (e) {}
      setTimeout(refreshStorageMeter, 100);
    }
  });
  refreshStorageMeter();
}

function traditionalizeExistingTitlesAndActors() {
  if (!ccS2T) {
    showToast('繁簡轉換元件尚未載入，請重新整理後再試');
    return;
  }
  if (!historyData.length && !actors.length) {
    showToast('目前沒有可整理的資料');
    return;
  }
  if (
    !confirm(
      '將把目前資料庫中的「劇名」與「演員顯示姓名」統一轉為繁體中文。\n\n若繁簡轉換後出現同一位演員，系統會自動合併演員 ID 與使用資料。作品不會因同名而合併。建議先匯出完整備份。\n\n確定繼續？'
    )
  )
    return;

  let titleChanged = 0,
    actorChanged = 0,
    mergedCount = 0;
  const groups = new Map();

  actors.forEach(a => {
    const oldName = String(a.name || '').trim();
    const trad = forceTraditionalText(oldName).trim();
    if (trad && trad !== oldName) actorChanged++;
    const key = actorKey(trad || oldName);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push({ ...a, name: trad || oldName, __oldName: oldName });
  });

  const idMap = new Map();
  const newActors = [];
  groups.forEach(group => {
    group.sort((a, b) => (b.use_count || 0) - (a.use_count || 0) || Number(b.favorite) - Number(a.favorite));
    const keep = { ...group[0] };
    delete keep.__oldName;
    if (group.length > 1) mergedCount += group.length - 1;
    keep.use_count = group.reduce((s, a) => s + (a.use_count || 0), 0);
    keep.favorite = group.some(a => a.favorite);
    keep.last_used =
      group
        .map(a => a.last_used)
        .filter(Boolean)
        .sort()
        .at(-1) || null;
    keep.images = [...new Map(group.flatMap(a => a.images || []).map(x => [x.id, x])).values()];
    if (!keep.portrait_image_id)
      keep.portrait_image_id =
        group.find(a => a.portrait_image_id)?.portrait_image_id || keep.images[0]?.id || '';
    if (keep.gender === 'unknown') {
      const known = group.find(a => a.gender && a.gender !== 'unknown');
      if (known) keep.gender = known.gender;
    }
    const aliases = new Set(Array.isArray(keep.aliases) ? keep.aliases : []);
    group.forEach(a => {
      idMap.set(a.id, keep.id);
      if (a.__oldName && a.__oldName !== keep.name) aliases.add(a.__oldName);
      (a.aliases || []).forEach(v => aliases.add(v));
    });
    keep.aliases = [...aliases].filter(Boolean);
    newActors.push(keep);
  });
  actors = newActors;

  historyData.forEach(w => {
    const oldTitle = String(w.title || '');
    const tradTitle = forceTraditionalText(oldTitle);
    if (tradTitle !== oldTitle) {
      w.title = tradTitle;
      titleChanged++;
    }

    if (Array.isArray(w.actor_ids)) {
      w.actor_ids = [
        ...new Set(w.actor_ids.map(id => idMap.get(id) || id).filter(id => actors.some(a => a.id === id)))
      ];
    }
    const tradNames = arr =>
      Array.isArray(arr) ? [...new Set(arr.map(forceTraditionalText).filter(Boolean))] : arr;
    w.actors = tradNames(w.actors);
    w.male_actors = tradNames(w.male_actors);
    w.female_actors = tradNames(w.female_actors);
    if (w.output && oldTitle && tradTitle !== oldTitle)
      w.output = String(w.output).replaceAll(oldTitle, tradTitle);
    if (w.id && Array.isArray(w.actor_ids)) syncWorkLegacyFields(w);
  });

  selectedMale = [...new Set(selectedMale.map(forceTraditionalText))];
  selectedFemale = [...new Set(selectedFemale.map(forceTraditionalText))];

  saveData();
  update();
  renderActorPage();
  renderHistoryPage();
  renderSystemPage();
  renderRecent();
  renderRelationBrowser();
  renderStoriesPage();
  showToast(
    `繁體化完成：劇名 ${titleChanged} 筆、演員 ${actorChanged} 筆${mergedCount ? `，合併 ${mergedCount} 筆重複演員` : ''}`
  );
}

function mergeTraditionalSimplifiedActors() {
  const groups = new Map();
  actors.forEach(a => {
    const key = actorKey(a.name);
    if (!key) return;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(a);
  });
  const dupGroups = [...groups.values()].filter(g => g.length > 1);
  if (!dupGroups.length) {
    showToast('沒有發現繁簡重複演員');
    return;
  }
  if (
    !confirm(
      `找到 ${dupGroups.length} 組可能因繁簡造成的重複演員。\\n\\n將保留較常使用的名稱，並合併使用次數、最近使用、最愛與性別。是否繼續？`
    )
  )
    return;

  const renameMap = new Map();
  const merged = [];
  groups.forEach(group => {
    if (group.length === 1) {
      merged.push(group[0]);
      return;
    }
    group.sort((a, b) => (b.use_count || 0) - (a.use_count || 0) || Number(b.favorite) - Number(a.favorite));
    const keep = { ...group[0] };
    keep.use_count = group.reduce((s, a) => s + (a.use_count || 0), 0);
    keep.favorite = group.some(a => a.favorite);
    keep.last_used =
      group
        .map(a => a.last_used)
        .filter(Boolean)
        .sort()
        .at(-1) || null;
    if (keep.gender === 'unknown') {
      const known = group.find(a => a.gender !== 'unknown');
      if (known) keep.gender = known.gender;
    }
    group.forEach(a => renameMap.set(a.name, keep.name));
    merged.push(keep);
  });
  actors = merged;

  historyData.forEach(h => {
    const mapName = n => renameMap.get(n) || n;
    if (Array.isArray(h.actors)) h.actors = [...new Set(h.actors.map(mapName))];
    if (Array.isArray(h.male_actors)) h.male_actors = [...new Set(h.male_actors.map(mapName))];
    if (Array.isArray(h.female_actors)) h.female_actors = [...new Set(h.female_actors.map(mapName))];
  });
  selectedMale = [...new Set(selectedMale.map(n => renameMap.get(n) || n))];
  selectedFemale = [...new Set(selectedFemale.map(n => renameMap.get(n) || n))];

  saveData();
  update();
  renderActorPage();
  renderHistoryPage();
  renderSystemPage();
  renderRecent();
  showToast(`已合併 ${dupGroups.length} 組繁簡重複演員`);
}

function renderSystemPage() {
  if (!$('#statActors')) return;
  $('#statActors').textContent = actors.length;
  $('#statHistory').textContent = historyData.length;
  if ($('#statAudit')) $('#statAudit').textContent = auditRead().length;
  $('#statFavorites').textContent = actors.filter(a => a.favorite).length;
}
