/* IndexedDB image store. */

const IMAGE_DB = 'short_drama_library_images',
  IMAGE_STORE = 'images';

let objectUrls = [];

function imageDb() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(IMAGE_DB, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(IMAGE_STORE)) db.createObjectStore(IMAGE_STORE, { keyPath: 'id' });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function imagePut(record) {
  const db = await imageDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(IMAGE_STORE, 'readwrite');
    tx.objectStore(IMAGE_STORE).put(record);
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => reject(tx.error);
  });
}

async function imageGet(id) {
  const db = await imageDb();
  return new Promise((resolve, reject) => {
    const req = db.transaction(IMAGE_STORE).objectStore(IMAGE_STORE).get(id);
    req.onsuccess = () => {
      db.close();
      resolve(req.result || null);
    };
    req.onerror = () => reject(req.error);
  });
}

async function deleteBlob(id) {
  const db = await imageDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(IMAGE_STORE, 'readwrite');
    tx.objectStore(IMAGE_STORE).delete(id);
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => reject(tx.error);
  });
}

async function canvasBlob(source, maxSide, quality = 0.88) {
  const bitmap = await createImageBitmap(source),
    scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height)),
    w = Math.max(1, Math.round(bitmap.width * scale)),
    h = Math.max(1, Math.round(bitmap.height * scale)),
    canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  canvas.getContext('2d').drawImage(bitmap, 0, 0, w, h);
  bitmap.close();
  const type = source.type === 'image/png' ? 'image/png' : 'image/jpeg';
  return new Promise(resolve => canvas.toBlob(resolve, type, type === 'image/jpeg' ? quality : undefined));
}

async function prepareImage(file) {
  if (!/^image\/(jpeg|png|webp)$/.test(file.type)) throw new Error('僅支援 JPG、PNG、WebP');
  const [blob, thumb] = await Promise.all([canvasBlob(file, 2000, 0.88), canvasBlob(file, 480, 0.82)]);
  return { blob, thumb };
}

function clearUrls() {
  objectUrls.forEach(URL.revokeObjectURL);
  objectUrls = [];
}
