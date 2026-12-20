export interface WallpaperPreset {
  id: string;
  label: string;
  url: string;
}

export const LIGHT_WALLPAPER_PRESETS: WallpaperPreset[] = [
  {
    id: 'daylight-waves',
    label: 'Daylight Waves',
    url: '/src/assets/images/author_hub_daylight_waves_1797776130499.jpg',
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
];

export const DARK_WALLPAPER_PRESETS: WallpaperPreset[] = [
  {
    id: 'midnight-silk',
    label: 'Midnight Silk',
    url: '/src/assets/images/author_hub_dark_mesh_1797773204191.jpg',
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
