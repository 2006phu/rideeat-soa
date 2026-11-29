/**
 * Cloudinary Unsigned Cloud Storage Upload Service (RideEat SOA)
 * Uploads Avatar, Food Dish Images & Driver License (GPLX) directly to Cloudinary CDN.
 */

const CLOUDINARY_CLOUD_NAME =
  (import.meta.env.VITE_CLOUDINARY_CLOUD_NAME || '').trim() || 'vv9jickh';
const CLOUDINARY_UPLOAD_PRESET =
  (import.meta.env.VITE_CLOUDINARY_UPLOAD_PRESET || '').trim() || 'rideeat_unsigned';

const MAX_FILE_SIZE_BYTES = 8 * 1024 * 1024; // 8MB

export async function uploadImageToCloud(file, folder = 'general') {
  if (!file) {
    throw new Error('Vui lòng chọn một tệp ảnh.');
  }
  if (!file.type || !file.type.startsWith('image/')) {
    throw new Error('Chỉ hỗ trợ định dạng tệp ảnh (PNG, JPG, WEBP...).');
  }
  if (file.size > MAX_FILE_SIZE_BYTES) {
    throw new Error('Dung lượng ảnh tối đa là 8MB.');
  }

  const formData = new FormData();
  formData.append('file', file);
  formData.append('upload_preset', CLOUDINARY_UPLOAD_PRESET);
  formData.append('folder', `rideeat/${folder}`);

  const response = await fetch(
    `https://api.cloudinary.com/v1_1/${encodeURIComponent(CLOUDINARY_CLOUD_NAME)}/image/upload`,
    {
      method: 'POST',
      body: formData
    }
  );

  const data = await response.json().catch(() => ({}));
  if (!response.ok || !data?.secure_url) {
    const msg = data?.error?.message || `Cloudinary HTTP ${response.status}`;
    throw new Error(`Upload ảnh thất bại: ${msg}`);
  }

  return {
    url: data.secure_url,
    publicId: data.public_id,
    width: data.width,
    height: data.height
  };
}
