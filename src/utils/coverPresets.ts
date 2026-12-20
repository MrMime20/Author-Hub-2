import type {ProjectStatus} from '../types.ts';

export interface CoverPreset {
  id: string;
  label: string;
  url: string;
  accentColor: string;
}

export const COVER_PRESETS: CoverPreset[] = [
  {
    id: 'citadel-dawn',
    label: 'Coastal Citadel',
    url: '/src/assets/images/cover_citadel_dawn_1797774738746.jpg',
    accentColor: '#3b6ea5',
  },
  {
    id: 'star-atlas',
    label: 'Midnight Atlas',
    url: '/src/assets/images/cover_star_atlas_1797774739299.jpg',
    accentColor: '#2d3b7d',
  },
  {
    id: 'botanical-tome',
    label: 'Pressed Ferns',
    url: '/src/assets/images/cover_botanical_tome_1797774741704.jpg',
    accentColor: '#2e6a50',
  },
];

export const ACCENT_SWATCHES = [
  '#0071e3',
  '#3b6ea5',
  '#2d3b7d',
  '#2e6a50',
  '#7c4a9c',
  '#a6533e',
  '#8c6a32',
  '#475569',
];

export const PROJECT_STATUSES: ProjectStatus[] = [
  'Outlining',
  'Drafting',
  'Revising',
  'Complete',
];

export const SUGGESTED_CATEGORIES = [
  'Fantasy',
  'Sci-Fi',
  'Mystery',
  'Literary',
  'Short Stories',
  'Worldbuilding',
  'Nonfiction',
];

/**
 * Resize and compress a user-uploaded cover/PFP image in the browser so it
 * fits comfortably within localStorage and Google Drive JSON backups.
 */
export async function resizeImageToDataUrl(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Please choose a valid image file (PNG, JPG, WebP, or GIF).');
  }
  if (file.size > 12 * 1024 * 1024) {
    throw new Error('Please choose an image smaller than 12 MB.');
  }

  const rawDataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ''));
    reader.onerror = () => reject(new Error('Could not read that image file.'));
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('Could not decode that image.'));
    el.src = rawDataUrl;
  });

  const maxSide = 520;
  const scale = Math.min(1, maxSide / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
  const width = Math.max(1, Math.round(img.naturalWidth * scale));
  const height = Math.max(1, Math.round(img.naturalHeight * scale));

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas image resizing is unavailable in this browser.');
  }
  ctx.drawImage(img, 0, 0, width, height);

  // WebP keeps file size very small with crisp cover detail; fallback to JPEG
  const webp = canvas.toDataURL('image/webp', 0.82);
  if (webp.startsWith('data:image/webp')) {
    return webp;
  }
  return canvas.toDataURL('image/jpeg', 0.82);
}
