import {useMemo, useRef, useState} from 'react';
import {
  Anchor,
  BookOpen,
  Bug,
  Building2,
  Castle,
  CloudLightning,
  Coins,
  Compass,
  Crop,
  Crosshair,
  Crown,
  Droplet,
  Eye,
  Feather,
  Flag,
  Flame,
  Gem,
  Ghost,
  Globe,
  Heart,
  ImagePlus,
  KeyRound,
  Landmark,
  Leaf,
  MapPin,
  Moon,
  Mountain,
  Scale,
  ScrollText,
  Search,
  Shield,
  Skull,
  Snowflake,
  Sparkles,
  Star,
  Sun,
  Swords,
  Tent,
  TowerControl,
  Trees,
  Waves,
  Wheat,
  X,
} from 'lucide-react';
import type {ImageFrame, MapPinIcon} from '../types.ts';
import {getImageFrameStyle} from '../utils/imageFrame.ts';
import {ImageCropModal, readFileAsRawDataUrl} from './ImageCropModal.tsx';

export interface MapPinIconOption {
  id: MapPinIcon;
  label: string;
  keywords: string;
  Icon: typeof MapPin;
}

export const MAP_PIN_ICON_OPTIONS: MapPinIconOption[] = [
  {id: 'pin', label: 'Pin', keywords: 'marker dot place spot', Icon: MapPin},
  {id: 'city', label: 'City', keywords: 'town village capital urban buildings', Icon: Building2},
  {id: 'castle', label: 'Castle', keywords: 'fortress keep citadel stronghold wall', Icon: Castle},
  {id: 'tower', label: 'Tower', keywords: 'spire lighthouse watchtower wizard', Icon: TowerControl},
  {id: 'temple', label: 'Temple', keywords: 'shrine cathedral sanctuary ruin landmark', Icon: Landmark},
  {id: 'mountain', label: 'Peak', keywords: 'mountain hill ridge volcano cliff', Icon: Mountain},
  {id: 'forest', label: 'Woods', keywords: 'forest trees jungle grove', Icon: Trees},
  {id: 'port', label: 'Port', keywords: 'harbor dock ship anchor coast sea', Icon: Anchor},
  {id: 'waves', label: 'Water', keywords: 'ocean sea river lake tide waterfall', Icon: Waves},
  {id: 'camp', label: 'Camp', keywords: 'fire bonfire outpost flame burn', Icon: Flame},
  {id: 'tent', label: 'Tent', keywords: 'nomad encampment village market', Icon: Tent},
  {id: 'wheat', label: 'Farm', keywords: 'crop field plains harvest food', Icon: Wheat},
  {id: 'swords', label: 'Battle', keywords: 'war fight conflict siege combat clash', Icon: Swords},
  {id: 'shield', label: 'Defense', keywords: 'guard bastion garrison border treaty', Icon: Shield},
  {id: 'crown', label: 'Royal', keywords: 'king queen palace throne coronation empire', Icon: Crown},
  {id: 'flag', label: 'Banner', keywords: 'claim outpost conquer territory treaty', Icon: Flag},
  {id: 'danger', label: 'Danger', keywords: 'skull death ruin plague cursed graveyard', Icon: Skull},
  {id: 'scroll', label: 'Scroll', keywords: 'treaty lore document pact archive letter', Icon: ScrollText},
  {id: 'book', label: 'Library', keywords: 'academy archive knowledge study lore', Icon: BookOpen},
  {id: 'coins', label: 'Market', keywords: 'trade gold vault bank bazaar wealth', Icon: Coins},
  {id: 'gem', label: 'Treasure', keywords: 'mine crystal jewel cave ore relic', Icon: Gem},
  {id: 'key', label: 'Gate', keywords: 'pass lock vault secret portal door', Icon: KeyRound},
  {id: 'compass', label: 'Waymark', keywords: 'discovery explore crossroad route travel', Icon: Compass},
  {id: 'star', label: 'Star', keywords: 'capital notable landmark important highlight', Icon: Star},
  {id: 'sparkles', label: 'Magic', keywords: 'arcane ritual spell wonder miracle anomaly', Icon: Sparkles},
  {id: 'lightning', label: 'Storm', keywords: 'disaster strike thunder tempest cataclysm', Icon: CloudLightning},
  {id: 'moon', label: 'Moon', keywords: 'night eclipse lunar shadow cult', Icon: Moon},
  {id: 'sun', label: 'Sun', keywords: 'dawn light desert solstice day', Icon: Sun},
  {id: 'eye', label: 'Watch', keywords: 'oracle secret spy omen vision tower', Icon: Eye},
  {id: 'ghost', label: 'Haunted', keywords: 'spirit tomb crypt undead phantom', Icon: Ghost},
  {id: 'heart', label: 'Haven', keywords: 'wedding sanctuary love peace memorial', Icon: Heart},
  {id: 'feather', label: 'Guild', keywords: 'messenger rookery treaty write bard', Icon: Feather},
  {id: 'leaf', label: 'Flora', keywords: 'garden orchard druid herb meadow', Icon: Leaf},
  {id: 'bug', label: 'Swarm', keywords: 'insect plague hive beast nest', Icon: Bug},
  {id: 'droplet', label: 'Spring', keywords: 'oasis well fountain blood rain', Icon: Droplet},
  {id: 'snowflake', label: 'Frost', keywords: 'ice glacier winter tundra snow', Icon: Snowflake},
  {id: 'globe', label: 'World', keywords: 'nexus realm portal sphere', Icon: Globe},
  {id: 'scale', label: 'Court', keywords: 'justice law council senate treaty', Icon: Scale},
  {id: 'crosshair', label: 'Site', keywords: 'target siege ambush marker', Icon: Crosshair},
];

export const QUICK_EMOJIS = [
  '⚔️', '🛡️', '🔥', '💀', '👑', '🏰', '🏛️', '⚓',
  '🌲', '⛰️', '🌋', '🌊', '🏜️', '❄️', '⚡', '☄️',
  '📜', '💎', '💰', '🗝️', '🚩', '🏕️', '🧭', '✨',
  '🌙', '☀️', '🩸', '🕊️', '🐉', '🕯️', '⚖️', '🔮',
];

export function getPinIconComponent(icon?: MapPinIcon): typeof MapPin {
  return MAP_PIN_ICON_OPTIONS.find((o) => o.id === icon)?.Icon ?? MapPin;
}

export async function resizeMapIconToDataUrl(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Please choose an image file.');
  }
  const rawUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Could not read image.'));
    reader.readAsDataURL(file);
  });

  return await new Promise<string>((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const maxSize = 128;
      const scale = Math.min(1, maxSize / Math.max(img.width || 1, img.height || 1));
      const w = Math.max(1, Math.round(img.width * scale));
      const h = Math.max(1, Math.round(img.height * scale));
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        reject(new Error('Could not process image.'));
        return;
      }
      ctx.drawImage(img, 0, 0, w, h);
      resolve(canvas.toDataURL('image/png'));
    };
    img.onerror = () => reject(new Error('Unsupported image format.'));
    img.src = rawUrl;
  });
}

interface MapSymbolPickerProps {
  icon?: MapPinIcon;
  customEmoji?: string;
  customImageUrl?: string;
  customImageFrame?: ImageFrame;
  onChange: (patch: {
    icon?: MapPinIcon;
    customEmoji?: string;
    customImageUrl?: string;
    customImageFrame?: ImageFrame;
  }) => void;
  onNotice?: (text: string, tone?: 'info' | 'error') => void;
}

export function MapSymbolPicker({
  icon,
  customEmoji,
  customImageUrl,
  customImageFrame,
  onChange,
  onNotice,
}: MapSymbolPickerProps) {
  const [mode, setMode] = useState<'icons' | 'emoji' | 'image'>(
    customImageUrl ? 'image' : customEmoji ? 'emoji' : 'icons'
  );
  const [query, setQuery] = useState('');
  const [cropSrc, setCropSrc] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const filteredIcons = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return MAP_PIN_ICON_OPTIONS;
    return MAP_PIN_ICON_OPTIONS.filter(
      (opt) =>
        opt.label.toLowerCase().includes(q) ||
        opt.keywords.toLowerCase().includes(q) ||
        opt.id.toLowerCase().includes(q)
    );
  }, [query]);

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const rawUrl = await readFileAsRawDataUrl(file);
      setCropSrc(rawUrl);
    } catch (err) {
      onNotice?.(err instanceof Error ? err.message : 'Could not load image.', 'error');
    }
  };

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between">
        <span className="text-[10px] font-semibold uppercase tracking-wide text-zinc-500">
          Symbol
        </span>
        <div className="flex items-center gap-0.5 rounded-lg bg-zinc-900/[0.06] p-0.5 dark:bg-white/[0.08]">
          {(
            [
              {id: 'icons', label: 'Icons'},
              {id: 'emoji', label: 'Emoji'},
              {id: 'image', label: 'Image'},
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setMode(t.id)}
              className={`rounded-md px-1.5 py-0.5 text-[10px] font-medium transition ${
                mode === t.id
                  ? 'bg-white text-[#0058B8] shadow-sm dark:bg-white/20 dark:text-white'
                  : 'text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {mode === 'icons' && (
        <div className="space-y-1.5">
          <div className="relative">
            <Search className="pointer-events-none absolute left-2 top-1/2 h-3 w-3 -translate-y-1/2 text-zinc-400" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search icons (battle, sea, magic...)"
              className="glass-input w-full py-1 pl-6 pr-2 text-[11px] outline-none"
            />
          </div>
          <div className="grid max-h-32 grid-cols-6 gap-1 overflow-y-auto pr-0.5">
            {filteredIcons.map(({id: icId, label: icLabel, Icon: Ic}) => {
              const active = !customEmoji && !customImageUrl && (icon ?? 'pin') === icId;
              return (
                <button
                  key={icId}
                  type="button"
                  title={icLabel}
                  aria-label={`Icon ${icLabel}`}
                  onClick={() =>
                    onChange({icon: icId, customEmoji: undefined, customImageUrl: undefined})
                  }
                  className={`flex h-7 items-center justify-center rounded-lg border transition ${
                    active
                      ? 'border-[#007AFF] bg-[#007AFF]/15 text-[#0058B8] dark:border-[#5AC8FA] dark:text-[#5AC8FA]'
                      : 'border-zinc-900/10 bg-white/50 text-zinc-600 hover:bg-white dark:border-white/10 dark:bg-zinc-800/60 dark:text-zinc-300'
                  }`}
                >
                  <Ic className="h-3.5 w-3.5" />
                </button>
              );
            })}
            {filteredIcons.length === 0 && (
              <p className="col-span-6 py-2 text-center text-[10.5px] text-zinc-400">
                No matching icons
              </p>
            )}
          </div>
        </div>
      )}

      {mode === 'emoji' && (
        <div className="space-y-1.5">
          <div className="flex items-center gap-1.5">
            <input
              type="text"
              value={customEmoji ?? ''}
              onChange={(e) => {
                const val = e.target.value.slice(0, 12);
                onChange({
                  customEmoji: val.trim() ? val : undefined,
                  customImageUrl: undefined,
                });
              }}
              placeholder="Paste any emoji (e.g. ⚔️)"
              className="glass-input min-w-0 flex-1 px-2 py-1 text-xs outline-none"
            />
            {customEmoji && (
              <button
                type="button"
                onClick={() => onChange({customEmoji: undefined})}
                className="glass-icon-btn h-7 w-7 shrink-0"
                title="Clear emoji"
                aria-label="Clear emoji"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
          <div className="grid grid-cols-8 gap-1">
            {QUICK_EMOJIS.map((em) => {
              const active = customEmoji === em && !customImageUrl;
              return (
                <button
                  key={em}
                  type="button"
                  onClick={() => onChange({customEmoji: em, customImageUrl: undefined})}
                  className={`flex h-7 items-center justify-center rounded-lg border text-sm transition ${
                    active
                      ? 'border-[#007AFF] bg-[#007AFF]/15 dark:border-[#5AC8FA]'
                      : 'border-zinc-900/10 bg-white/50 hover:bg-white dark:border-white/10 dark:bg-zinc-800/60'
                  }`}
                >
                  {em}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {mode === 'image' && (
        <div className="flex items-center gap-2">
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            onChange={handleUpload}
            className="hidden"
          />
          {customImageUrl ? (
            <img
              src={customImageUrl}
              alt="Custom symbol"
              style={getImageFrameStyle(customImageFrame)}
              className="h-9 w-9 shrink-0 rounded-full border border-white/80 object-cover shadow"
            />
          ) : (
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-dashed border-zinc-400/50 bg-white/40 text-zinc-400 dark:bg-zinc-800/50">
              <ImagePlus className="h-4 w-4" />
            </span>
          )}
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="glass-btn flex-1 py-1.5 text-[11px] font-medium"
          >
            <ImagePlus className="h-3.5 w-3.5" />
            {customImageUrl ? 'Replace Image' : 'Upload Image'}
          </button>
          {customImageUrl && (
            <>
              <button
                type="button"
                onClick={() => setCropSrc(customImageUrl)}
                className="glass-icon-btn h-7 w-7 shrink-0"
                title="Reposition symbol"
                aria-label="Reposition custom image"
              >
                <Crop className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() =>
                  onChange({customImageUrl: undefined, customImageFrame: undefined})
                }
                className="glass-icon-btn h-7 w-7 shrink-0 text-red-500"
                title="Remove image"
                aria-label="Remove custom image"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </>
          )}
        </div>
      )}
      <ImageCropModal
        open={Boolean(cropSrc)}
        src={cropSrc}
        title="Reposition Map Pin Symbol"
        defaultAspect="1:1"
        initialFrame={cropSrc === customImageUrl ? customImageFrame : undefined}
        defaultMaxDim={512}
        outputMime="image/png"
        onCancel={() => setCropSrc(null)}
        onConfirm={(dataUrl, frame) => {
          onChange({
            customImageUrl: dataUrl,
            customImageFrame: frame,
            customEmoji: undefined,
          });
          setCropSrc(null);
        }}
      />
    </div>
  );
}
