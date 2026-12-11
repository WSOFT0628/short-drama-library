/* Work cover / still library, role images and image viewer. */

async function setRoleImage(work, actor, file) {
  if (!work || !actor || !file) return;
  try {
    const current = castMetaForCard(work, actor),
      made = await prepareImage(file),
      id = makeId('role_image');
    if (current.role_image_id) await deleteBlob(current.role_image_id).catch(() => {});
    await imagePut({
      id,
      workId: work.id,
      actorId: actor.id,
      role: 'character',
      name: file.name,
      type: made.blob.type,
      blob: made.blob,
      thumb: made.thumb,
      created_at: new Date().toISOString()
    });
    setCastMeta(work, actor, { role_image_id: id, source: 'manual', status: 'confirmed' });
    work.updated_at = new Date().toISOString();
    saveData();
    renderWorkActorsEditor(work);
    showToast('角色圖已更新');
  } catch (err) {
    console.warn(err);
    showToast(err.message || '角色圖處理失敗');
  }
}

async function removeRoleImage(work, actor) {
  const meta = castMetaForCard(work, actor);
  if (!meta.role_image_id) return;
  if (!confirm(`確定移除「${actor.name}」在本作品中的角色圖？`)) return;
  await deleteBlob(meta.role_image_id).catch(() => {});
  setCastMeta(work, actor, { role_image_id: '', source: 'manual', status: 'confirmed' });
  work.updated_at = new Date().toISOString();
  saveData();
  renderWorkActorsEditor(work);
  showToast('角色圖已移除');
}

async function renderImages(w) {
  const hosts = [$('#imageGallery'), $('#editImageGallery')].filter(Boolean);
  if (!hosts.length || !w) return;
  clearUrls();
  const refs = Array.isArray(w.images) ? w.images : [];
  if (!refs.length) {
    hosts.forEach(host => (host.innerHTML = '<div class="image-empty">尚未加入主海報或劇照。</div>'));
    return;
  }
  hosts.forEach(host => (host.innerHTML = '<div class="image-empty">正在載入圖片…</div>'));
  const cards = [];
  for (const ref of refs) {
    const rec = await imageGet(ref.id).catch(() => null);
    if (!rec) {
      cards.push(
        `<div class="image-card"><div class="image-body"><b>${esc(ref.name || '圖片')}</b><div class="meta">圖片檔已不在此瀏覽器</div><div class="image-actions"><button class="danger image-remove" data-id="${esc(ref.id)}">移除紀錄</button></div></div></div>`
      );
      continue;
    }
    const url = URL.createObjectURL(rec.thumb || rec.blob);
    objectUrls.push(url);
    const main = w.poster_image_id === ref.id;
    cards.push(
      `<div class="image-card"><img src="${url}" data-full-id="${esc(ref.id)}" alt="${esc(ref.note || ref.name || '作品圖片')}"><div class="image-body">${main ? '<span class="poster-mark">主海報</span>' : `<span class="player-badge">${ref.role === 'poster' ? '海報' : '劇照'}</span>`}<div style="margin-top:7px"><b>${esc(ref.note || ref.name || '未命名圖片')}</b></div><div class="meta">${new Date(ref.created_at).toLocaleString()}</div><div class="image-actions">${main ? '' : `<button class="ghost set-poster" data-id="${esc(ref.id)}">設為主海報</button>`}<button class="danger image-remove" data-id="${esc(ref.id)}">刪除</button></div></div></div>`
    );
  }
  hosts.forEach(host => {
    host.innerHTML = cards.join('');
    host
      .querySelectorAll('[data-full-id]')
      .forEach(img => img.addEventListener('click', () => openLightbox(img.dataset.fullId)));
    host
      .querySelectorAll('.set-poster')
      .forEach(b => b.addEventListener('click', () => setPoster(w, b.dataset.id)));
    host
      .querySelectorAll('.image-remove')
      .forEach(b => b.addEventListener('click', () => removeImage(w, b.dataset.id)));
  });
}

async function addImages(files, scope = 'view') {
  const w =
    workById(scope === 'edit' ? editingWorkId : viewingWorkId) ||
    workById(editingWorkId) ||
    workById(viewingWorkId);
  if (!w) return showToast('請先儲存作品，再加入圖片');
  const list = [...files];
  if (!list.length) return;
  if (!Array.isArray(w.images)) w.images = [];
  if (typeof w.poster_image_id !== 'string') w.poster_image_id = '';
  const fields =
      scope === 'edit'
        ? { role: '#editImageRole', note: '#editImageNote' }
        : { role: '#imageRole', note: '#imageNote' },
    role = $(fields.role).value,
    note = $(fields.note).value.trim();
  showToast(`正在處理 ${list.length} 張圖片…`);
  let added = 0;
  for (const file of list) {
    try {
      const id = makeId('image'),
        made = await prepareImage(file);
      await imagePut({
        id,
        workId: w.id,
        name: file.name,
        type: made.blob.type,
        blob: made.blob,
        thumb: made.thumb,
        created_at: new Date().toISOString()
      });
      w.images.push({ id, role, name: file.name, note, created_at: new Date().toISOString() });
      if (role === 'poster' && !w.poster_image_id) w.poster_image_id = id;
      added++;
    } catch (err) {
      console.warn(err);
      showToast(`${file.name}：${err.message}`);
    }
  }
  w.updated_at = new Date().toISOString();
  saveData();
  $(fields.note).value = '';
  await renderImages(w);
  renderHistoryPage();
  showToast(`已加入 ${added} 張圖片`);
}

async function setPoster(w, id) {
  w.poster_image_id = id;
  const ref = w.images.find(x => x.id === id);
  if (ref) ref.role = 'poster';
  w.updated_at = new Date().toISOString();
  saveData();
  await renderImages(w);
  showToast('主海報已更新');
}

async function removeImage(w, id) {
  const ref = w.images.find(x => x.id === id);
  if (!confirm(`確定刪除「${ref?.note || ref?.name || '這張圖片'}」？`)) return;
  await deleteBlob(id).catch(console.warn);
  w.images = w.images.filter(x => x.id !== id);
  if (w.poster_image_id === id) w.poster_image_id = w.images.find(x => x.role === 'poster')?.id || '';
  w.updated_at = new Date().toISOString();
  saveData();
  await renderImages(w);
  renderHistoryPage();
  showToast('圖片已刪除');
}

let lightboxRecords = [],
  lightboxIndex = 0;

async function openLightbox(id) {
  const w =
      [workById(viewingWorkId), workById(editingWorkId)].find(x =>
        (x?.images || []).some(r => r.id === id)
      ) ||
      workById(viewingWorkId) ||
      workById(editingWorkId),
    refs = w?.images?.length ? w.images : [{ id }];
  lightboxRecords = [];
  for (const ref of refs) {
    const rec = await imageGet(ref.id).catch(() => null);
    if (!rec) continue;
    const url = URL.createObjectURL(rec.blob || rec.thumb);
    objectUrls.push(url);
    lightboxRecords.push({ id: ref.id, url, name: ref.note || ref.name || '作品圖片' });
  }
  if (!lightboxRecords.length) return showToast('找不到圖片檔');
  lightboxIndex = Math.max(
    0,
    lightboxRecords.findIndex(x => x.id === id)
  );
  imageViewerShowLightbox();
}

function imageViewerShowLightbox() {
  if (!lightboxRecords.length) return;
  const rec = lightboxRecords[lightboxIndex];
  $('#lightboxImage').src = rec.url;
  $('#lightboxImage').alt = rec.name;
  $('#imageViewerLightbox').classList.add('show');
  $('#imageViewerLightbox').setAttribute('aria-hidden', 'false');
  document.body.style.overflow = 'hidden';
}

function imageViewerMoveLightbox(delta) {
  if (!lightboxRecords.length) return;
  lightboxIndex = (lightboxIndex + delta + lightboxRecords.length) % lightboxRecords.length;
  imageViewerShowLightbox();
}

function imageViewerCloseLightbox() {
  $('#imageViewerLightbox').classList.remove('show');
  $('#imageViewerLightbox').setAttribute('aria-hidden', 'true');
  $('#lightboxImage').removeAttribute('src');
  document.body.style.overflow = '';
}
