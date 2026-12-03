import {
  getAllItems,
  getAllNotes,
  getImages,
  getItem,
  getNote,
  putNote,
  saveItemWithImages,
} from './db.js';

const BACKUP_VERSION = 1;

function blobToDataUrl(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error || new Error('读取图片失败'));
    reader.readAsDataURL(blob);
  });
}

function dataUrlToBlob(dataUrl) {
  const comma = dataUrl.indexOf(',');
  if (comma < 0) throw new Error('图片数据不完整');
  const header = dataUrl.slice(0, comma);
  const b64 = dataUrl.slice(comma + 1);
  const mimeMatch = header.match(/data:([^;]+)/);
  const mime = mimeMatch ? mimeMatch[1] : 'image/jpeg';
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return new Blob([bytes], { type: mime });
}

export async function buildBackup() {
  const items = await getAllItems();
  const notes = await getAllNotes();

  const images = {};
  for (const item of items) {
    const ids = (Array.isArray(item.images) ? item.images : []).filter(Boolean);
    if (!ids.length) continue;
    const records = await getImages(ids);
    for (const record of records) {
      if (!record || !record.id) continue;
      images[record.id] = {
        id: record.id,
        itemId: record.itemId,
        mime: record.mime || 'image/jpeg',
        width: record.width || 0,
        height: record.height || 0,
        createdAt: record.createdAt || null,
        dataUrl: await blobToDataUrl(record.blob),
      };
    }
  }

  const stamp = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  const filename = `错题本备份-${stamp.getFullYear()}${pad(stamp.getMonth() + 1)}${pad(stamp.getDate())}-${pad(stamp.getHours())}${pad(stamp.getMinutes())}.json`;

  return {
    filename,
    json: JSON.stringify({
      app: 'cuotiben',
      version: BACKUP_VERSION,
      exportedAt: stamp.toISOString(),
      items,
      notes,
      images,
    }),
  };
}

export async function exportBackup() {
  const { filename, json } = await buildBackup();
  const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return filename;
}

export async function importBackup(file) {
  const text = await file.text();
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error('这个文件不是有效的 JSON，无法导入。');
  }
  if (!data || data.app !== 'cuotiben' || !Array.isArray(data.items)) {
    throw new Error('这不是「错题笔记本」的备份文件。');
  }

  const items = data.items;
  const notes = Array.isArray(data.notes) ? data.notes : [];
  const images = (data.images && typeof data.images === 'object') ? data.images : {};

  const result = { addedItems: 0, skippedItems: 0, addedNotes: 0, skippedNotes: 0 };

  for (const item of items) {
    if (!item || !item.id || !item.type) continue;
    const exists = await getItem(item.id);
    if (exists) {
      result.skippedItems += 1;
      continue;
    }
    const restoredIds = (Array.isArray(item.images) ? item.images : []).filter((id) => images[id]);
    item.images = restoredIds;
    const newImages = restoredIds.map((id) => {
      const record = images[id];
      return {
        id: record.id || id,
        itemId: item.id,
        blob: dataUrlToBlob(record.dataUrl),
        mime: record.mime || 'image/jpeg',
        width: record.width || 0,
        height: record.height || 0,
        createdAt: record.createdAt || new Date().toISOString(),
      };
    });
    await saveItemWithImages(item, newImages, []);
    result.addedItems += 1;
  }

  for (const note of notes) {
    if (!note || !note.id) continue;
    const exists = await getNote(note.id);
    if (exists) {
      result.skippedNotes += 1;
      continue;
    }
    await putNote(note);
    result.addedNotes += 1;
  }

  return result;
}