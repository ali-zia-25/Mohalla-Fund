const ALLOWED_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_FILE_BYTES = 2 * 1024 * 1024; // 2 MB
const MAX_PIXELS = 40_000_000;
const MAX_EDGE = 1600;

export function validateImageFile(file: File | null | undefined): string | null {
  if (!file) return 'Select an image file.';
  if (!ALLOWED_MIME_TYPES.includes(file.type)) {
    return 'Choose a JPG, PNG, or WebP image.';
  }
  if (file.size <= 0) {
    return 'The selected file is empty.';
  }
  if (file.size > MAX_FILE_BYTES) {
    return 'Image must be smaller than 2 MB.';
  }
  return null;
}

/**
 * Decodes and re-encodes an uploaded image through an HTML canvas to strip
 * embedded EXIF/GPS metadata while honoring EXIF orientation when supported.
 *
 * NOTE: Re-encoding does NOT remove visible faces, addresses, or number plates.
 * Privacy review is still required before publishing images publicly.
 */
export async function sanitizeImageFile(file: File): Promise<string> {
  const validationError = validateImageFile(file);
  if (validationError) {
    throw new Error(validationError);
  }

  let bitmap: ImageBitmap | null = null;
  if (typeof globalThis.createImageBitmap === 'function') {
    try {
      bitmap = await globalThis.createImageBitmap(file, { imageOrientation: 'from-image' });
    } catch {
      bitmap = null;
    }
  }

  if (bitmap) {
    try {
      const { width, height } = bitmap;
      if (!width || !height || width * height > MAX_PIXELS) {
        throw new Error('Image dimensions are invalid or too large.');
      }
      const scale = Math.min(1, MAX_EDGE / Math.max(width, height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(width * scale));
      canvas.height = Math.max(1, Math.round(height * scale));
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Image processing is unavailable in this browser.');
      ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      const dataUrl = canvas.toDataURL('image/jpeg', 0.86);
      if (!dataUrl.startsWith('data:image/jpeg;base64,')) {
        throw new Error('Image re-encoding failed.');
      }
      return dataUrl;
    } finally {
      bitmap.close();
    }
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = new Image();
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error('The image could not be decoded.'));
      img.src = objectUrl;
    });
    if (!img.naturalWidth || !img.naturalHeight || img.naturalWidth * img.naturalHeight > MAX_PIXELS) {
      throw new Error('Image dimensions are invalid or too large.');
    }
    const scale = Math.min(1, MAX_EDGE / Math.max(img.naturalWidth, img.naturalHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Image processing is unavailable in this browser.');
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.86);
    if (!dataUrl.startsWith('data:image/jpeg;base64,')) {
      throw new Error('Image re-encoding failed.');
    }
    return dataUrl;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
