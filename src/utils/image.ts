import type { ImageAttachment } from '../types/tutor';

const ACCEPTED_TYPES = new Set(['image/png', 'image/jpeg', 'image/webp']);
const MAX_DIMENSION = 1600;

export async function processImageFile(file: File): Promise<ImageAttachment> {
  if (!ACCEPTED_TYPES.has(file.type)) {
    throw new Error('Please upload a PNG, JPEG, or WebP image.');
  }
  if (file.size > 10 * 1024 * 1024) {
    throw new Error('Image is larger than 10 MB. Please choose a smaller photo.');
  }

  const dataUrl = await readAsDataUrl(file);
  const img = await loadImage(dataUrl);

  const needsResize = img.width > MAX_DIMENSION || img.height > MAX_DIMENSION;
  if (!needsResize) {
    const [, base64] = dataUrl.split(',');
    return {
      mimeType: file.type as ImageAttachment['mimeType'],
      data: base64,
      previewUrl: dataUrl,
      name: file.name,
    };
  }

  const scale = MAX_DIMENSION / Math.max(img.width, img.height);
  const targetWidth = Math.round(img.width * scale);
  const targetHeight = Math.round(img.height * scale);

  const canvas = document.createElement('canvas');
  canvas.width = targetWidth;
  canvas.height = targetHeight;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    const [, base64] = dataUrl.split(',');
    return {
      mimeType: file.type as ImageAttachment['mimeType'],
      data: base64,
      previewUrl: dataUrl,
      name: file.name,
    };
  }

  ctx.drawImage(img, 0, 0, targetWidth, targetHeight);
  const outputMime: ImageAttachment['mimeType'] =
    file.type === 'image/png' ? 'image/png' : 'image/jpeg';
  const compressedDataUrl = canvas.toDataURL(outputMime, 0.88);
  const [, base64] = compressedDataUrl.split(',');

  return {
    mimeType: outputMime,
    data: base64,
    previewUrl: compressedDataUrl,
    name: file.name,
  };
}

function readAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Could not read the selected image.'));
      }
    };
    reader.onerror = () => reject(new Error('Could not read the selected image.'));
    reader.readAsDataURL(file);
  });
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Invalid or corrupted image file.'));
    img.src = src;
  });
}
