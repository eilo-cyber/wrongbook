const DB_NAME = 'cuotiben-db';
const DB_VERSION = 1;

let dbPromise = null;

function requestToPromise(request) {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error('IndexedDB 请求失败'));
  });
}

function transactionDone(transaction) {
  return new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error || new Error('数据库事务失败'));
    transaction.onabort = () => reject(transaction.error || new Error('数据库事务已取消'));
  });
}

export function openDB() {
  if (dbPromise) return dbPromise;

  dbPromise = new Promise((resolve, reject) => {
    if (!('indexedDB' in window)) {
      reject(new Error('当前浏览器不支持 IndexedDB'));
      return;
    }

    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;

      if (!db.objectStoreNames.contains('items')) {
        const items = db.createObjectStore('items', { keyPath: 'id' });
        items.createIndex('subject', 'subject', { unique: false });
        items.createIndex('type', 'type', { unique: false });
        items.createIndex('createdAt', 'createdAt', { unique: false });
        items.createIndex('updatedAt', 'updatedAt', { unique: false });
        items.createIndex('dueAt', 'dueAt', { unique: false });
      }

      if (!db.objectStoreNames.contains('images')) {
        const images = db.createObjectStore('images', { keyPath: 'id' });
        images.createIndex('itemId', 'itemId', { unique: false });
        images.createIndex('createdAt', 'createdAt', { unique: false });
      }

      if (!db.objectStoreNames.contains('notes')) {
        const notes = db.createObjectStore('notes', { keyPath: 'id' });
        notes.createIndex('updatedAt', 'updatedAt', { unique: false });
        notes.createIndex('linkedItemIds', 'linkedItemIds', { multiEntry: true, unique: false });
      }

      if (!db.objectStoreNames.contains('meta')) {
        db.createObjectStore('meta', { keyPath: 'key' });
      }
    };

    request.onsuccess = () => {
      const db = request.result;
      db.onversionchange = () => {
        db.close();
        dbPromise = null;
      };
      resolve(db);
    };

    request.onerror = () => {
      dbPromise = null;
      reject(request.error || new Error('无法打开数据库'));
    };

    request.onblocked = () => {
      /* 另一个旧版本页面仍开着，交给超时/错误路径处理 */
    };
  });

  return dbPromise;
}

export async function getAllItems() {
  const db = await openDB();
  const tx = db.transaction('items', 'readonly');
  const result = await requestToPromise(tx.objectStore('items').getAll());
  await transactionDone(tx).catch(() => {});
  return result;
}

export async function getItem(id) {
  const db = await openDB();
  const tx = db.transaction('items', 'readonly');
  const result = await requestToPromise(tx.objectStore('items').get(id));
  await transactionDone(tx).catch(() => {});
  return result || null;
}

export async function putItem(item) {
  const db = await openDB();
  const tx = db.transaction('items', 'readwrite');
  tx.objectStore('items').put(item);
  await transactionDone(tx);
}

export async function saveItemWithImages(item, newImages = [], removedImageIds = []) {
  const db = await openDB();
  const tx = db.transaction(['items', 'images'], 'readwrite');
  const done = transactionDone(tx);

  tx.objectStore('items').put(item);
  const imageStore = tx.objectStore('images');
  newImages.forEach((record) => imageStore.put(record));
  removedImageIds.forEach((id) => imageStore.delete(id));

  await done;
}

export async function getImage(id) {
  if (!id) return null;
  const db = await openDB();
  const tx = db.transaction('images', 'readonly');
  const result = await requestToPromise(tx.objectStore('images').get(id));
  await transactionDone(tx).catch(() => {});
  return result || null;
}

export async function getImages(ids = []) {
  const wanted = ids.filter(Boolean);
  if (!wanted.length) return [];
  const db = await openDB();
  const tx = db.transaction('images', 'readonly');
  const store = tx.objectStore('images');
  const records = await Promise.all(wanted.map((id) => requestToPromise(store.get(id))));
  await transactionDone(tx).catch(() => {});
  return records.filter(Boolean);
}

export async function getImagesByItem(itemId) {
  const db = await openDB();
  const tx = db.transaction('images', 'readonly');
  const index = tx.objectStore('images').index('itemId');
  const result = await requestToPromise(index.getAll(IDBKeyRange.only(itemId)));
  await transactionDone(tx).catch(() => {});
  return result;
}

export async function deleteItemCascade(id) {
  const db = await openDB();
  const tx = db.transaction(['items', 'images'], 'readwrite');
  const done = transactionDone(tx);
  tx.objectStore('items').delete(id);

  const imageStore = tx.objectStore('images');
  const index = imageStore.index('itemId');
  const cursorRequest = index.openCursor(IDBKeyRange.only(id));
  cursorRequest.onsuccess = () => {
    const cursor = cursorRequest.result;
    if (!cursor) return;
    cursor.delete();
    cursor.continue();
  };

  await done;
}

export async function getMeta(key) {
  const db = await openDB();
  const tx = db.transaction('meta', 'readonly');
  const record = await requestToPromise(tx.objectStore('meta').get(key));
  await transactionDone(tx).catch(() => {});
  return record ? record.value : null;
}

export async function setMeta(key, value) {
  const db = await openDB();
  const tx = db.transaction('meta', 'readwrite');
  tx.objectStore('meta').put({ key, value });
  await transactionDone(tx);
}

export async function getAllNotes() {
  const db = await openDB();
  const tx = db.transaction('notes', 'readonly');
  const result = await requestToPromise(tx.objectStore('notes').getAll());
  await transactionDone(tx).catch(() => {});
  return result;
}

export async function getNote(id) {
  const db = await openDB();
  const tx = db.transaction('notes', 'readonly');
  const result = await requestToPromise(tx.objectStore('notes').get(id));
  await transactionDone(tx).catch(() => {});
  return result || null;
}

export async function putNote(note) {
  const db = await openDB();
  const tx = db.transaction('notes', 'readwrite');
  tx.objectStore('notes').put(note);
  await transactionDone(tx);
}

export async function deleteNote(id) {
  const db = await openDB();
  const tx = db.transaction('notes', 'readwrite');
  tx.objectStore('notes').delete(id);
  await transactionDone(tx);
}

export async function countItems() {
  const db = await openDB();
  const tx = db.transaction('items', 'readonly');
  const count = await requestToPromise(tx.objectStore('items').count());
  await transactionDone(tx).catch(() => {});
  return count;
}