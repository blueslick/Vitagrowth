// Reads a photo from a file input and shrinks it so the request stays small
// (phone photos are several MB; route bodies have a size limit).
const MAX_EDGE_PX = 1024;
const JPEG_QUALITY = 0.85;

export interface PhotoData {
  previewUrl: string; // data URL, used for the <img> preview
  imageBase64: string; // JPEG bytes without the data: prefix, sent to the route
}

export async function readPhoto(file: File): Promise<PhotoData> {
  const original = await readAsDataUrl(file);
  const img = await loadImage(original);
  const scale = Math.min(1, MAX_EDGE_PX / Math.max(img.width, img.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(img.width * scale);
  canvas.height = Math.round(img.height * scale);
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('canvas unavailable');
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  const previewUrl = canvas.toDataURL('image/jpeg', JPEG_QUALITY);
  return { previewUrl, imageBase64: previewUrl.split(',')[1] ?? '' };
}

function readAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('could not read file'));
    reader.readAsDataURL(file);
  });
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('not an image'));
    img.src = src;
  });
}
