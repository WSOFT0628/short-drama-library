/* Images attached during smart paste (actor + work). */

const smartImages = { actor: [], work: [] };

function hasExistingImage(kind) {
  return kind === 'actor'
    ? !actorCreateSmartMode && !!actorById(editingActorId)?.portrait_image_id
    : !!workById(smartTargetWorkId)?.poster_image_id;
}

function clearSmartImages(kind) {
  smartImages[kind].forEach(x => URL.revokeObjectURL(x.url));
  smartImages[kind] = [];
  renderSmartImages(kind);
}

function addSmartImages(kind, files) {
  const valid = [...files].filter(f => /^image\/(jpeg|png|webp)$/.test(f.type));
  if (!valid.length) return showToast('請選擇 JPG、PNG 或 WebP 圖片');
  if (kind === 'actor' && smartImages.actor.length + valid.length > 8)
    return showToast('人物影像一次最多加入 8 張');
  valid.forEach(file =>
    smartImages[kind].push({ id: makeId('pending_image'), file, url: URL.createObjectURL(file) })
  );
  const hasExisting = hasExistingImage(kind);
  if (!hasExisting && !smartImages[kind].some(x => x.primary)) smartImages[kind][0].primary = true;
  renderSmartImages(kind);
  if (kind === 'actor') {
    $('#actorSmartApplySelectedBtn').disabled = false;
    if (!actorCreateSmartMode) $('#actorSmartApplyBlankBtn').disabled = false;
  } else $('#smartPasteApplyBtn').disabled = !(smartTargetWorkId || smartParsed?.title);
}

function renderSmartImages(kind) {
  const section = $(kind === 'actor' ? '#actorSmartImages' : '#smartPasteImages'),
    host = $(kind === 'actor' ? '#actorSmartImageList' : '#smartPasteImageList');
  if (!section || !host) return;
  const list = smartImages[kind];
  section.hidden = !list.length;
  host.innerHTML = list
    .map(
      x =>
        `<div class="smart-image-card ${kind}"><img src="${x.url}" alt="${esc(x.file.name)}"><button class="danger smart-remove" data-kind="${kind}" data-id="${x.id}" type="button" aria-label="移除圖片">✕</button><div class="smart-image-info"><b>${esc(x.file.name)}</b><label><input type="radio" name="smart-image-${kind}-primary" data-kind="${kind}" data-primary="${x.id}" ${x.primary ? 'checked' : ''}> ${kind === 'actor' ? '設為主要肖像' : '設為主海報'}</label></div></div>`
    )
    .join('');
  host.querySelectorAll('.smart-remove').forEach(b =>
    b.addEventListener('click', () => {
      const arr = smartImages[kind],
        i = arr.findIndex(x => x.id === b.dataset.id);
      if (i < 0) return;
      const was = arr[i].primary;
      URL.revokeObjectURL(arr[i].url);
      arr.splice(i, 1);
      if (was && arr[0] && !hasExistingImage(kind)) arr[0].primary = true;
      renderSmartImages(kind);
    })
  );
  host.querySelectorAll('[data-primary]').forEach(r =>
    r.addEventListener('change', () => {
      smartImages[kind].forEach(x => (x.primary = x.id === r.dataset.primary));
      renderSmartImages(kind);
    })
  );
}

async function saveActorSmartImage(a) {
  if (!a || !smartImages.actor.length) return 0;
  if (!Array.isArray(a.images)) a.images = [];
  let added = 0;
  for (const item of smartImages.actor) {
    const made = await prepareImage(item.file),
      id = makeId('actor_image');
    await imagePut({
      id,
      actorId: a.id,
      name: item.file.name,
      type: made.blob.type,
      blob: made.blob,
      thumb: made.thumb,
      created_at: new Date().toISOString()
    });
    a.images.push({ id, name: item.file.name, created_at: new Date().toISOString() });
    if (item.primary) a.portrait_image_id = id;
    else if (!a.portrait_image_id && added === 0) a.portrait_image_id = id;
    added++;
  }
  return added;
}

async function saveWorkSmartImages(w) {
  if (!w || !smartImages.work.length) return 0;
  if (!Array.isArray(w.images)) w.images = [];
  let added = 0;
  for (const item of smartImages.work) {
    const made = await prepareImage(item.file),
      id = makeId('image');
    await imagePut({
      id,
      workId: w.id,
      name: item.file.name,
      type: made.blob.type,
      blob: made.blob,
      thumb: made.thumb,
      created_at: new Date().toISOString()
    });
    w.images.push({
      id,
      role: item.primary ? 'poster' : 'still',
      name: item.file.name,
      note: '',
      created_at: new Date().toISOString()
    });
    if (item.primary) w.poster_image_id = id;
    added++;
  }
  return added;
}
