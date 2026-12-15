export const api = async (path, { method = 'GET', body } = {}) => {
  const t = localStorage.getItem('swms_token');
  const r = await fetch('/api' + path, {
    method,
    headers: { 'Content-Type': 'application/json', ...(t && { Authorization: `Bearer ${t}` }) },
    body: body && JSON.stringify(body),
  });
  const d = await r.json().catch(() => ({}));
  if (!r.ok || d.success === false) throw new Error(d.message || 'Request failed');
  return d;
};

const CLOUD = import.meta.env.VITE_CLOUDINARY_CLOUD, PRESET = import.meta.env.VITE_CLOUDINARY_PRESET;
export const canUpload = !!(CLOUD && PRESET);
export const uploadImage = async (file) => {
  const fd = new FormData();
  fd.append('file', file);
  fd.append('upload_preset', PRESET);
  const r = await fetch(`https://api.cloudinary.com/v1_1/${CLOUD}/image/upload`, { method: 'POST', body: fd });
  const d = await r.json();
  if (!d.secure_url) throw new Error(d.error?.message || 'Photo upload failed');
  return d.secure_url;
};
