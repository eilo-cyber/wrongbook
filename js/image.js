const MAX_EDGE = 1600;
const JPEG_QUALITY = 0.82;

export function isImageFile(file) {
  if (!file) return false;
  if (file.type && file.type.startsWith('image/')) return true;
  return /\.(jpe?g|png|webp|gif|bmp|heic|heif|avif)$/i.test(file.name || '');
}

function loadHtmlImage(url) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.decoding = 'async';
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('图片解码失败'));
    image.src = url;
  });
}

async function decodeImage(file) {
  if (typeof createImageBitmap === 'function') {
    try {
      const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
      return {
        source: bitmap,
        width: bitmap.width,
        height: bitmap.height,
        cleanup: () => bitmap.close && bitmap.close(),
      };
    } catch {
      /* 某些浏览器不支持 imageOrientation 参数，继续尝试其他方式 */
    }
    try {
      const bitmap = await createImageBitmap(file);
      return {
        source: bitmap,
        width: bitmap.width,
        height: bitmap.height,
        cleanup: () => bitmap.close && bitmap.close(),
      };
    } catch {
      /* 回退到 <img> 解码 */
    }
  }

  const url = URL.createObjectURL(file);
  try {
    const image = await loadHtmlImage(url);
    return {
      source: image,
      width: image.naturalWidth || image.width,
      height: image.naturalHeight || image.height,
      cleanup: () => URL.revokeObjectURL(url),
    };
  } catch (error) {
    URL.revokeObjectURL(url);
    throw error;
  }
}

function canvasToBlob(canvas, type, quality) {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('图片压缩失败'));
    }, type, quality);
  });
}

export async function compressImage(file) {
  if (!file) throw new Error('没有选择图片');
  if (!isImageFile(file)) throw new Error('请选择图片文件');
  if (!file.size) throw new Error('图片文件为空');

  const decoded = await decodeImage(file);
  try {
    const { source, width, height } = decoded;
    if (!width || !height) throw new Error('图片尺寸无效');

    const scale = Math.min(1, MAX_EDGE / Math.max(width, height));
    const targetWidth = Math.max(1, Math.round(width * scale));
    const targetHeight = Math.max(1, Math.round(height * scale));

    const canvas = document.createElement('canvas');
    canvas.width = targetWidth;
    canvas.height = targetHeight;
    const context = canvas.getContext('2d', { alpha: false });
    if (!context) throw new Error('浏览器无法处理图片');

    context.fillStyle = '#ffffff';
    context.fillRect(0, 0, targetWidth, targetHeight);
    context.imageSmoothingEnabled = true;
    context.imageSmoothingQuality = 'high';
    context.drawImage(source, 0, 0, targetWidth, targetHeight);

    const blob = await canvasToBlob(canvas, 'image/jpeg', JPEG_QUALITY);
    if (!blob.size) throw new Error('图片压缩结果为空');

    return {
      blob,
      width: targetWidth,
      height: targetHeight,
      mime: 'image/jpeg',
      originalName: file.name || '',
    };
  } finally {
    decoded.cleanup();
  }
}

export function imageErrorMessage(error) {
  const message = String(error?.message || '');
  if (/decode|解码|image/i.test(message)) {
    return '这张图片无法读取，请换一张，或先截屏后再选择';
  }
  if (/space|quota/i.test(message)) {
    return '手机存储空间不足，请删除一些照片后重试';
  }
  return '图片处理失败，请再试一次';
}