export function getImageSrc(image) {
  // Use an existing backend image as default to avoid 404s when some placeholders are missing
  const DEFAULT = '/images/cake.jpg';
  if (!image) return DEFAULT;
  if (typeof image !== 'string') return DEFAULT;
  // If image already absolute URL, return as-is
  if (image.startsWith('http')) return image;
  // Derive backend host once so we can map all root-relative or simple names to backend static files
  // Prefer explicit API host if provided; otherwise fall back to default backend on port 5000
  const host = process.env.REACT_APP_API_HOST || (process.env.REACT_APP_API ? process.env.REACT_APP_API.replace(/\/api\/?$/, '') : null) || 'http://localhost:5001';
  // Prefer same-origin relative paths so the frontend dev server serves images from
  // `client/public/images` during development. This avoids relying on the backend
  // for assets that live in the frontend public folder.
  if (image.startsWith('/images')) {
    // Normalize filename and map a few known-missing placeholders to a safe existing image
    const parts = image.split('/');
    const filename = parts[parts.length - 1];
    const missingMap = new Set(['default.png']);
    if (missingMap.has(filename)) {
      return '/images/cake.jpg';
    }
    // Return relative path so CRA dev server serves it from client/public/images
    return image;
  }

  // If path starts with a single slash (but not /images), return as-is
  if (image.startsWith('/')) return image;

  // For bare filenames (e.g. 'logo.png' or 'cake1.jpg'), map to frontend /images/ folder
  return `/images/${image}`;
}
