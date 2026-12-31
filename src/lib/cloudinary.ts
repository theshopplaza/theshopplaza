export const CLOUDINARY_CLOUD_NAME =
  (import.meta.env.VITE_CLOUDINARY_CLOUD_NAME as string | undefined)?.trim() || 'bpfvefli';

export const CLOUDINARY_UPLOAD_PRESET =
  (import.meta.env.VITE_CLOUDINARY_UPLOAD_PRESET as string | undefined)?.trim() ||
  'shopplaza product';

const ALLOWED_IMAGE_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
  'image/avif',
];

const MAX_IMAGE_BYTES = 10 * 1024 * 1024; // 10 MB

interface CloudinaryUploadResponse {
  secure_url?: string;
  error?: { message?: string };
}

/**
 * Uploads an image directly to Cloudinary using the configured unsigned upload preset
 * and returns a validated HTTPS URL safe to save in Firestore.
 */
export async function uploadImageToCloudinary(file: File): Promise<string> {
  if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
    throw new Error('Please upload a JPG, PNG, WebP, GIF, or AVIF image.');
  }
  if (file.size > MAX_IMAGE_BYTES) {
    throw new Error('Image must be smaller than 10 MB.');
  }

  const endpoint = `https://api.cloudinary.com/v1_1/${encodeURIComponent(
    CLOUDINARY_CLOUD_NAME
  )}/image/upload`;

  const formData = new FormData();
  formData.append('file', file);
  formData.append('upload_preset', CLOUDINARY_UPLOAD_PRESET);

  let response: Response;
  try {
    response = await fetch(endpoint, {
      method: 'POST',
      body: formData,
    });
  } catch {
    throw new Error(
      'Could not reach Cloudinary. Please check your internet connection and try again.'
    );
  }

  let data: CloudinaryUploadResponse = {};
  try {
    data = (await response.json()) as CloudinaryUploadResponse;
  } catch {
    // non-JSON response handled below
  }

  if (!response.ok) {
    const apiMessage = data?.error?.message?.trim();
    if (apiMessage && /upload preset/i.test(apiMessage)) {
      throw new Error(
        `Cloudinary upload preset error: "${CLOUDINARY_UPLOAD_PRESET}". Make sure this preset exists in Cloudinary Settings → Upload and is set to Unsigned.`
      );
    }
    throw new Error(apiMessage || `Cloudinary upload failed (HTTP ${response.status}).`);
  }

  const secureUrl = data?.secure_url?.trim() || '';
  if (!secureUrl.startsWith('https://') || secureUrl.length > 1000) {
    throw new Error('Cloudinary did not return a valid HTTPS image URL.');
  }

  return secureUrl;
}
