export interface WallpaperPreset {
  id: string;
  label: string;
  url: string;
}

function bgMeshSvg(base: string, c1: string, c2: string, c3: string, accent?: string): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 900">
    <defs>
      <radialGradient id="a" cx="18%" cy="22%" r="60%"><stop offset="0%" stop-color="${c1}" stop-opacity="0.9"/><stop offset="100%" stop-color="${c1}" stop-opacity="0"/></radialGradient>
      <radialGradient id="b" cx="82%" cy="28%" r="58%"><stop offset="0%" stop-color="${c2}" stop-opacity="0.85"/><stop offset="100%" stop-color="${c2}" stop-opacity="0"/></radialGradient>
      <radialGradient id="c" cx="54%" cy="88%" r="64%"><stop offset="0%" stop-color="${c3}" stop-opacity="0.82"/><stop offset="100%" stop-color="${c3}" stop-opacity="0"/></radialGradient>
    </defs>
    <rect width="1600" height="900" fill="${base}"/>
    <rect width="1600" height="900" fill="url(#a)"/>
    <rect width="1600" height="900" fill="url(#b)"/>
    <rect width="1600" height="900" fill="url(#c)"/>
    ${accent ?? ''}
  </svg>`;
  return `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`;
}

export const LIGHT_WALLPAPER_PRESETS: WallpaperPreset[] = [
  {
    id: 'daylight-waves',
    label: 'Daylight Waves',
    url: '/src/assets/images/author_hub_daylight_waves_1797776130499.jpg',
  },
  {
    id: 'morning-haze',
    label: 'Morning Haze',
    url: '/src/assets/images/author_hub_light_wallpaper_1797773193368.jpg',
  },
  {
    id: 'rose-dawn',
    label: 'Rose Dawn',
    url: '/src/assets/images/bg_light_rose_dawn_1797777366751.jpg',
  },
  {
    id: 'prism-glass',
    label: 'Prism Glass',
    url: '/src/assets/images/bg_light_prism_glass_1797777367166.jpg',
  },
  {
    id: 'alpine-lagoon',
    label: 'Alpine Lagoon',
    url: '/src/assets/images/bg_light_alpine_mist_1797777369059.jpg',
  },
  {
    id: 'parchment-glow',
    label: 'Parchment Glow',
    url: bgMeshSvg('#f4ede1', '#fde4b8', '#f2d5c4', '#dce6d5'),
  },
  {
    id: 'seafoam-cloud',
    label: 'Seafoam Cloud',
    url: bgMeshSvg('#e8f1f5', '#b9e3ec', '#d7e3fc', '#c7f0e1'),
  },
];

export const DARK_WALLPAPER_PRESETS: WallpaperPreset[] = [
  {
    id: 'midnight-silk',
    label: 'Midnight Silk',
    url: '/src/assets/images/author_hub_dark_mesh_1797773204191.jpg',
  },
  {
    id: 'twilight-grove',
    label: 'Twilight Grove',
    url: '/src/assets/images/bg_dark_mystic_forest_1797793538517.jpg',
  },
  {
    id: 'aurora-borealis',
    label: 'Aurora',
    url: '/src/assets/images/bg_dark_aurora_borealis_1797777367680.jpg',
  },
  {
    id: 'ember-dusk',
    label: 'Ember Dusk',
    url: '/src/assets/images/bg_dark_ember_dusk_1797777368544.jpg',
  },
  {
    id: 'deep-ocean',
    label: 'Deep Ocean',
    url: '/src/assets/images/bg_dark_deep_ocean_1797777369052.jpg',
  },
  {
    id: 'obsidian-gold',
    label: 'Obsidian Gold',
    url: bgMeshSvg('#0b0c10', '#402c1a', '#1e2f46', '#2e1f3a'),
  },
  {
    id: 'starfield-dusk',
    label: 'Starfield Dusk',
    url: bgMeshSvg(
      '#060a18',
      '#1e3a8a',
      '#581c87',
      '#0f766e',
      `<g fill="#f8fafc" opacity="0.55"><circle cx="240" cy="180" r="1.8"/><circle cx="480" cy="110" r="1.2"/><circle cx="760" cy="240" r="1.6"/><circle cx="1120" cy="140" r="2"/><circle cx="1380" cy="310" r="1.3"/><circle cx="310" cy="610" r="1.5"/><circle cx="940" cy="700" r="1.7"/><circle cx="1290" cy="620" r="1.2"/></g>`
    ),
  },
];

export const DEFAULT_LIGHT_WALLPAPER = LIGHT_WALLPAPER_PRESETS[0].url;
export const DEFAULT_DARK_WALLPAPER = DARK_WALLPAPER_PRESETS[0].url;

/**
 * Resize and compress a user-uploaded background image so it stays sharp
 * at desktop resolutions while fitting safely inside localStorage / Drive backups.
 */
export async function resizeWallpaperToDataUrl(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Please choose a valid image file (PNG, JPG, WebP, or GIF).');
  }
  if (file.size > 15 * 1024 * 1024) {
    throw new Error('Please choose an image smaller than 15 MB.');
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

  const maxSide = 1440;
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

  const webp = canvas.toDataURL('image/webp', 0.8);
  if (webp.startsWith('data:image/webp')) {
    return webp;
  }
  return canvas.toDataURL('image/jpeg', 0.82);
}
