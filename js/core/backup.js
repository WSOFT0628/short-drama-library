/* Backup export / import (JSON + images). */

function blobToDataUrl(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

async function readAllImages() {
  const db = await imageDb();
  return new Promise((resolve, reject) => {
    const req = db.transaction(IMAGE_STORE).objectStore(IMAGE_STORE).getAll();
    req.onsuccess = () => {
      db.close();
      resolve(req.result || []);
    };
    req.onerror = () => {
      db.close();
      reject(req.error);
    };
  });
}

async function backupImages() {
  const rows = await readAllImages();
  const out = [];
  for (const row of rows) {
    out.push({
      id: row.id,
      workId: row.workId,
      actorId: row.actorId,
      role: row.role,
      name: row.name,
      type: row.type,
      created_at: row.created_at,
      blob_data: row.blob ? await blobToDataUrl(row.blob) : '',
      thumb_data: row.thumb ? await blobToDataUrl(row.thumb) : ''
    });
  }
  return out;
}

async function dataUrlBlob(value) {
  if (!value) return null;
  return fetch(value).then(r => r.blob());
}

async function restoreImages(rows) {
  if (!Array.isArray(rows)) return 0;
  let restored = 0;
  for (const row of rows) {
    try {
      const blob = await dataUrlBlob(row.blob_data),
        thumb = await dataUrlBlob(row.thumb_data);
      if (!blob) continue;
      await imagePut({
        id: row.id,
        workId: row.workId,
        actorId: row.actorId,
        role: row.role,
        name: row.name,
        type: row.type || blob.type,
        created_at: row.created_at,
        blob,
        thumb: thumb || blob
      });
      restored++;
    } catch (err) {
      console.warn('圖片還原失敗', row?.id, err);
    }
  }
  return restored;
}

async function exportBackup() {
  const auditLog = auditRead();
  showToast(settings.backup_images === false ? '正在整理文字備份…' : '正在整理作品與圖片備份…');
  const images =
    settings.backup_images === false
      ? []
      : await backupImages().catch(err => {
          console.warn(err);
          showToast('部分圖片無法讀取，將繼續匯出');
          return [];
        });
  const data = {
    app: '短劇典藏庫',
    format: 9,
    version: '3.6.0 Beta RC1',
    created_at: new Date().toISOString(),
    actors,
    history: historyData,
    story_groups: storyGroups,
    templates,
    audit_log: auditLog,
    images,
    settings: { ...settings, rating_mode: 'multi', actor_gender_split: true, watch_progress: true }
  };
  downloadFile(`短劇典藏庫_備份_${dateStamp()}.wsbackup`, JSON.stringify(data, null, 2));
  showToast(images.length ? `完整備份已匯出，包含 ${images.length} 張圖片` : '備份已匯出');
}

async function importBackup(file) {
  if (!file) return;
  try {
    const data = JSON.parse(await file.text());
    if (data.app !== '短劇典藏庫' || !Array.isArray(data.actors) || !Array.isArray(data.history))
      throw new Error('格式錯誤');
    if (
      !confirm('匯入會以備份資料取代目前的作品、演員、族譜與設定；若備份包含異動紀錄也會一併套回。確定繼續？')
    )
      return;
    actors = data.actors.map(normalizeActor).filter(a => a.name);
    historyData = data.history;
    storyGroups = Array.isArray(data.story_groups) ? data.story_groups : [];
    saveStoryGroups();
    // 備份中的作品 actor_ids 必須與匯入演員的穩定 ID 對上。
    // 若舊備份沒有 actor_ids 或 ID 已失效，則由作品內保留的演員姓名重新建立關聯。
    historyData.forEach(w => {
      const validIds = Array.isArray(w.actor_ids) ? w.actor_ids.filter(id => actorById(id)) : [];
      if (!validIds.length && Array.isArray(w.actors)) {
        w.actor_ids = w.actors.map(name => findActorByEquivalentName(name)?.id).filter(Boolean);
      } else {
        w.actor_ids = validIds;
      }
    });
    ensureStableIds();
    if (data.settings && typeof data.settings === 'object') settings = { ...settings, ...data.settings };
    if (Array.isArray(data.templates) && data.templates.length) templates = data.templates;
    if (Array.isArray(data.audit_log)) auditWrite(data.audit_log);
    const restoredImages = await restoreImages(data.images);
    selectedMale = [];
    selectedFemale = [];
    saveData();
    renderRecent();
    applySettingsToHome();
    restoreDraft();
    renderTemplateOptions();
    update();
    renderHistoryPage();
    renderActorPage();
    renderTemplatesPage();
    renderSystemPage();
    renderSettingsPage();
    showToast('備份已成功套回');
    if (restoredImages) showToast(`備份已套回，還原 ${restoredImages} 張圖片`);
  } catch (err) {
    showToast('備份檔格式不正確或已損毀');
  }
}
