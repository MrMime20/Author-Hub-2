import type {ProjectStatus} from '../types.ts';

export interface CoverPreset {
  id: string;
  label: string;
  url: string;
  accentColor: string;
}

function coverSvg(bg1: string, bg2: string, orb: string, art: string): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 480">
    <defs>
      <linearGradient id="cb" x1="0" y1="0" x2="0.8" y2="1">
        <stop offset="0%" stop-color="${bg1}"/>
        <stop offset="100%" stop-color="${bg2}"/>
      </linearGradient>
    </defs>
    <rect width="360" height="480" fill="url(#cb)"/>
    <circle cx="180" cy="182" r="98" fill="${orb}" fill-opacity="0.22"/>
    <circle cx="180" cy="182" r="64" fill="${orb}" fill-opacity="0.78"/>
    ${art}
    <rect x="22" y="22" width="316" height="436" fill="none" stroke="rgba(255,255,255,0.28)" stroke-width="1.5" rx="8"/>
  </svg>`;
  return `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`;
}

export const COVER_PRESETS: CoverPreset[] = [
  {
    id: 'citadel-dawn',
    label: 'Coastal Citadel',
    url: '/src/assets/images/cover_citadel_dawn_1797774738746.jpg',
    accentColor: '#3b6ea5',
  },
  {
    id: 'gilded-archive',
    label: 'Gilded Archive',
    url: '/src/assets/images/cover_sunken_archive_1797793538921.jpg',
    accentColor: '#2d3b7d',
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
  {
    id: 'sky-citadel-cover',
    label: 'Cloud Spire',
    url: '/src/assets/images/preset_place_sky_citadel_1797793540270.jpg',
    accentColor: '#3b6ea5',
  },
  {
    id: 'crimson-horizon',
    label: 'Crimson Dunes',
    url: coverSvg(
      '#581c36',
      '#1e0b16',
      '#f59e0b',
      `<path d="M0 330 Q 110 260 220 320 T 360 295 L360 480 L0 480 Z" fill="#9d174d" fill-opacity="0.72"/>
       <path d="M0 385 Q 150 320 360 390 L360 480 L0 480 Z" fill="#2e0f1f"/>`
    ),
    accentColor: '#a6533e',
  },
  {
    id: 'frost-spire',
    label: 'Frost Spire',
    url: coverSvg(
      '#1e3a5f',
      '#0b1526',
      '#bae6fd',
      `<path d="M0 340 L90 215 L165 315 L220 190 L315 320 L360 265 L360 480 L0 480 Z" fill="#334f75"/>
       <path d="M0 390 L135 280 L235 375 L360 315 L360 480 L0 480 Z" fill="#0f1e38"/>`
    ),
    accentColor: '#3b6ea5',
  },
  {
    id: 'amber-arch',
    label: 'Amber Arch',
    url: coverSvg(
      '#4a2e16',
      '#1a1008',
      '#fcd34d',
      `<path d="M0 480 L0 265 Q 180 120 360 265 L360 480 Z" fill="none" stroke="#fde68a" stroke-opacity="0.35" stroke-width="6"/>
       <path d="M0 365 Q 180 310 360 365 L360 480 L0 480 Z" fill="#2b190a"/>`
    ),
    accentColor: '#8c6a32',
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
