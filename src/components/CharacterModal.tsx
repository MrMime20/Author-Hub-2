import {useEffect, useRef, useState} from 'react';
import {Check, Crop, ImagePlus, Link2, Pin, Plus, Sparkles, Trash2, X} from 'lucide-react';
import type {
  CalendarDateRef,
  CharacterLinkRef,
  CharacterProfile,
  CharacterRole,
  CustomMetadataCategory,
  ImageFrame,
  WorldCalendar,
} from '../types.ts';
import {calculateAgeBetweenDates, findCalendarOrDefault} from '../utils/calendar.ts';
import {ACCENT_SWATCHES} from '../utils/coverPresets.ts';
import {DEFAULT_PORTRAIT_FRAME} from '../utils/imageFrame.ts';
import {generateId} from '../utils/storage.ts';
import {CalendarDatePicker} from './CalendarDatePicker.tsx';
import {CharacterAvatar} from './CharacterAvatar.tsx';
import {ImageCropModal, readFileAsRawDataUrl} from './ImageCropModal.tsx';
import {PresetImagePicker} from './PresetImagePicker.tsx';

const CHARACTER_ROLES: CharacterRole[] = [
  'Protagonist',
  'Deuteragonist',
  'Antagonist',
  'Supporting',
  'Mentor',
  'Minor',
  'Other',
];

const STATUS_SUGGESTIONS = ['Alive', 'Missing', 'Unknown', 'Deceased'];

const ALIGNMENT_SUGGESTIONS = [
  'Lawful Good',
  'Neutral Good',
  'Chaotic Good',
  'Lawful Neutral',
  'True Neutral',
  'Chaotic Neutral',
  'Lawful Evil',
  'Neutral Evil',
  'Chaotic Evil',
];

export interface CharacterDraft {
  name: string;
  alias: string;
  role: CharacterRole;
  age: string;
  birthDate: string;
  deathDate: string;
  birthCalendarDate?: CalendarDateRef;
  deathCalendarDate?: CalendarDateRef;
  pronouns: string;
  species: string;
  occupation: string;
  faction: string;
  origin: string;
  status: string;
  height: string;
  eyeColor: string;
  hairColor: string;
  alignment: string;
  appearance: string;
  personality: string;
  abilities: string;
  goals: string;
  backstory: string;
  voiceNotes: string;
  relationshipsNote: string;
  customFields: Record<string, string>;
  customTags: Record<string, string[]>;
  avatarUrl?: string;
  avatarFrame?: ImageFrame;
  accentColor: string;
  pinned: boolean;
  links: CharacterLinkRef[];
}

interface CharacterModalProps {
  open: boolean;
  mode: 'create' | 'edit';
  initialCharacter?: CharacterProfile | null;
  allCharacters: CharacterProfile[];
  customCategories: CustomMetadataCategory[];
  calendars?: WorldCalendar[];
  onChangeCustomCategories: (next: CustomMetadataCategory[]) => void;
  onSave: (draft: CharacterDraft) => void;
  onCancel: () => void;
  onError: (message: string) => void;
}

type ModalTab = 'basics' | 'profile' | 'custom' | 'links';

export function CharacterModal({
  open,
  mode,
  initialCharacter,
  allCharacters,
  customCategories,
  calendars = [],
  onChangeCustomCategories,
  onSave,
  onCancel,
  onError,
}: CharacterModalProps) {
  const [tab, setTab] = useState<ModalTab>('basics');
  const [cropSrc, setCropSrc] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [alias, setAlias] = useState('');
  const [role, setRole] = useState<CharacterRole>('Supporting');
  const [age, setAge] = useState('');
  const [birthDate, setBirthDate] = useState('');
  const [deathDate, setDeathDate] = useState('');
  const [birthCalendarDate, setBirthCalendarDate] = useState<CalendarDateRef | undefined>(undefined);
  const [deathCalendarDate, setDeathCalendarDate] = useState<CalendarDateRef | undefined>(undefined);
  const [pronouns, setPronouns] = useState('');
  const [species, setSpecies] = useState('');
  const [occupation, setOccupation] = useState('');
  const [faction, setFaction] = useState('');
  const [origin, setOrigin] = useState('');
  const [status, setStatus] = useState('Alive');
  const [height, setHeight] = useState('');
  const [eyeColor, setEyeColor] = useState('');
  const [hairColor, setHairColor] = useState('');
  const [alignment, setAlignment] = useState('');
  const [appearance, setAppearance] = useState('');
  const [personality, setPersonality] = useState('');
  const [abilities, setAbilities] = useState('');
  const [goals, setGoals] = useState('');
  const [backstory, setBackstory] = useState('');
  const [voiceNotes, setVoiceNotes] = useState('');
  const [relationshipsNote, setRelationshipsNote] = useState('');
  const [customFields, setCustomFields] = useState<Record<string, string>>({});
  const [customTags, setCustomTags] = useState<Record<string, string[]>>({});
  const [newCategoryName, setNewCategoryName] = useState('');
  const [newTagInputs, setNewTagInputs] = useState<Record<string, string>>({});
  const [avatarUrl, setAvatarUrl] = useState<string | undefined>(undefined);
  const [avatarFrame, setAvatarFrame] = useState<ImageFrame | undefined>(undefined);
  const [accentColor, setAccentColor] = useState(ACCENT_SWATCHES[0]);
  const [pinned, setPinned] = useState(false);
  const [links, setLinks] = useState<CharacterLinkRef[]>([]);
  const [linkTargetId, setLinkTargetId] = useState('');
  const [linkLabel, setLinkLabel] = useState('');
  const [uploading, setUploading] = useState(false);
  const [presetPickerOpen, setPresetPickerOpen] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const nameInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    setTab('basics');
    setLinkTargetId('');
    setLinkLabel('');
    setNewCategoryName('');
    setNewTagInputs({});
    if (mode === 'edit' && initialCharacter) {
      setName(initialCharacter.name);
      setAlias(initialCharacter.alias ?? '');
      setRole(initialCharacter.role);
      setAge(initialCharacter.age ?? '');
      setBirthDate(initialCharacter.birthDate ?? '');
      setDeathDate(initialCharacter.deathDate ?? '');
      setBirthCalendarDate(initialCharacter.birthCalendarDate);
      setDeathCalendarDate(initialCharacter.deathCalendarDate);
      setPronouns(initialCharacter.pronouns ?? '');
      setSpecies(initialCharacter.species ?? '');
      setOccupation(initialCharacter.occupation ?? '');
      setFaction(initialCharacter.faction ?? '');
      setOrigin(initialCharacter.origin ?? '');
      setStatus(initialCharacter.status ?? 'Alive');
      setHeight(initialCharacter.height ?? '');
      setEyeColor(initialCharacter.eyeColor ?? '');
      setHairColor(initialCharacter.hairColor ?? '');
      setAlignment(initialCharacter.alignment ?? '');
      setAppearance(initialCharacter.appearance ?? '');
      setPersonality(initialCharacter.personality ?? '');
      setAbilities(initialCharacter.abilities ?? '');
      setGoals(initialCharacter.goals ?? '');
      setBackstory(initialCharacter.backstory ?? '');
      setVoiceNotes(initialCharacter.voiceNotes ?? '');
      setRelationshipsNote(initialCharacter.relationshipsNote ?? '');
      setCustomFields({...((initialCharacter.customFields) ?? {})});
      const copiedTags: Record<string, string[]> = {};
      for (const [k, v] of Object.entries(initialCharacter.customTags ?? {})) {
        copiedTags[k] = [...v];
      }
      setCustomTags(copiedTags);
      setAvatarUrl(initialCharacter.avatarUrl);
      setAvatarFrame(initialCharacter.avatarFrame);
      setAccentColor(initialCharacter.accentColor);
      setPinned(Boolean(initialCharacter.pinned));
      setLinks(initialCharacter.links ?? []);
    } else {
      setName('');
      setAlias('');
      setRole('Supporting');
      setAge('');
      setBirthDate('');
      setDeathDate('');
      setBirthCalendarDate(undefined);
      setDeathCalendarDate(undefined);
      setPronouns('');
      setSpecies('');
      setOccupation('');
      setFaction('');
      setOrigin('');
      setStatus('Alive');
      setHeight('');
      setEyeColor('');
      setHairColor('');
      setAlignment('');
      setAppearance('');
      setPersonality('');
      setAbilities('');
      setGoals('');
      setBackstory('');
      setVoiceNotes('');
      setRelationshipsNote('');
      setCustomFields({});
      setCustomTags({});
      setAvatarUrl(undefined);
      setAccentColor(ACCENT_SWATCHES[Math.floor(Math.random() * ACCENT_SWATCHES.length)]);
      setPinned(false);
      setLinks([]);
    }
    const timer = window.setTimeout(() => nameInputRef.current?.focus(), 60);
    return () => window.clearTimeout(timer);
  }, [open, mode, initialCharacter]);

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCancel();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onCancel]);

  if (!open) return null;

  const linkableCharacters = allCharacters.filter((c) => c.id !== initialCharacter?.id);

  const totalCustomTagsSelected = Object.values(customTags).reduce(
    (sum, arr) => sum + arr.length,
    0
  );

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploading(true);
    try {
      const rawUrl = await readFileAsRawDataUrl(file);
      setCropSrc(rawUrl);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Could not load portrait image.');
    } finally {
      setUploading(false);
    }
  };

  const handleAddLink = () => {
    if (!linkTargetId) return;
    if (links.some((l) => l.targetType === 'character' && l.targetId === linkTargetId)) {
      onError('That character is already linked.');
      return;
    }
    setLinks((prev) => [
      ...prev,
      {
        id: generateId('link'),
        targetType: 'character',
        targetId: linkTargetId,
        label: linkLabel.trim() || 'Connected to',
      },
    ]);
    setLinkTargetId('');
    setLinkLabel('');
  };

  const handleToggleTag = (categoryId: string, tag: string) => {
    setCustomTags((prev) => {
      const current = prev[categoryId] ?? [];
      const exists = current.includes(tag);
      const nextList = exists ? current.filter((t) => t !== tag) : [...current, tag];
      return {...prev, [categoryId]: nextList};
    });
  };

  const handleQuickCreateCategory = () => {
    const trimmed = newCategoryName.trim();
    if (!trimmed) return;
    if (customCategories.some((c) => c.name.toLowerCase() === trimmed.toLowerCase())) {
      onError('A category with that name already exists.');
      return;
    }
    const created: CustomMetadataCategory = {
      id: generateId('cat'),
      name: trimmed,
      color: ACCENT_SWATCHES[customCategories.length % ACCENT_SWATCHES.length],
      tags: [],
    };
    onChangeCustomCategories([...customCategories, created]);
    setNewCategoryName('');
  };

  const handleQuickCreateTag = (categoryId: string) => {
    const raw = (newTagInputs[categoryId] ?? '').trim();
    if (!raw) return;
    const cat = customCategories.find((c) => c.id === categoryId);
    if (!cat) return;
    const existing = cat.tags.find((t) => t.toLowerCase() === raw.toLowerCase());
    if (!existing) {
      onChangeCustomCategories(
        customCategories.map((c) =>
          c.id === categoryId ? {...c, tags: [...c.tags, raw]} : c
        )
      );
    }
    const tagToSelect = existing ?? raw;
    setCustomTags((prev) => {
      const current = prev[categoryId] ?? [];
      if (current.includes(tagToSelect)) return prev;
      return {...prev, [categoryId]: [...current, tagToSelect]};
    });
    setNewTagInputs((prev) => ({...prev, [categoryId]: ''}));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      setTab('basics');
      onError('Please enter a name for the character.');
      window.setTimeout(() => nameInputRef.current?.focus(), 40);
      return;
    }
    const cleanFields: Record<string, string> = {};
    for (const [k, v] of Object.entries(customFields)) {
      if (v.trim()) cleanFields[k] = v.trim();
    }
    const cleanTags: Record<string, string[]> = {};
    for (const [k, arr] of Object.entries(customTags)) {
      if (arr.length > 0) cleanTags[k] = arr;
    }
    onSave({
      name: trimmed,
      alias: alias.trim(),
      role,
      age: age.trim(),
      birthDate: birthDate.trim(),
      deathDate: deathDate.trim(),
      birthCalendarDate,
      deathCalendarDate,
      pronouns: pronouns.trim(),
      species: species.trim(),
      occupation: occupation.trim(),
      faction: faction.trim(),
      origin: origin.trim(),
      status: status.trim() || 'Alive',
      height: height.trim(),
      eyeColor: eyeColor.trim(),
      hairColor: hairColor.trim(),
      alignment: alignment.trim(),
      appearance: appearance.trim(),
      personality: personality.trim(),
      abilities: abilities.trim(),
      goals: goals.trim(),
      backstory: backstory.trim(),
      voiceNotes: voiceNotes.trim(),
      relationshipsNote: relationshipsNote.trim(),
      customFields: cleanFields,
      customTags: cleanTags,
      avatarUrl,
      avatarFrame,
      accentColor,
      pinned,
      links,
    });
  };

  const fieldCls =
    'glass-input w-full rounded-xl px-3 py-2 text-sm text-zinc-900 placeholder:text-zinc-500 outline-none dark:text-zinc-100 dark:placeholder:text-zinc-400';
  const labelCls = 'mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-200';

  return (
    <div
      className="animate-glass-backdrop fixed inset-0 z-50 flex items-center justify-center bg-black/38 p-4 backdrop-blur-lg dark:bg-black/60"
      role="dialog"
      aria-modal="true"
      aria-labelledby="character-modal-title"
      onClick={onCancel}
    >
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="animate-glass-modal flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-[28px] border border-white/62 bg-white/90 shadow-[inset_0_1px_0.5px_rgba(255,255,255,0.92),0_32px_72px_-20px_rgba(15,23,42,0.44)] backdrop-blur-md dark:border-white/18 dark:bg-zinc-900/92 dark:shadow-[inset_0_1px_0.5px_rgba(255,255,255,0.22),0_32px_72px_-20px_rgba(0,0,0,0.82)]"
      >
        {/* Header */}
        <div className="flex shrink-0 items-center justify-between gap-4 border-b border-zinc-900/10 px-6 py-4 dark:border-white/10">
          <div className="flex items-center gap-3.5">
            <CharacterAvatar
              name={name || 'New'}
              avatarUrl={avatarUrl}
              avatarFrame={avatarFrame}
              accentColor={accentColor}
              className="h-12 w-12 shrink-0 rounded-full border border-white/50 shadow-sm dark:border-white/15"
              textClassName="text-base"
            />
            <div>
              <h2
                id="character-modal-title"
                className="text-lg font-semibold tracking-tight text-zinc-900 dark:text-zinc-50"
                style={{fontFamily: 'var(--font-display)'}}
              >
                {mode === 'edit' ? `Edit ${initialCharacter?.name}` : 'New Character'}
              </h2>
              <p className="text-xs text-zinc-600 dark:text-zinc-300/80">
                Vital dates, physical traits, backstory, custom tags, and links.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Close modal"
            className="glass-icon-btn h-8 w-8 shrink-0"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Tab strip */}
        <div className="flex shrink-0 items-center justify-between gap-3 px-6 pt-3">
          <div className="flex items-center gap-1 overflow-x-auto rounded-xl bg-zinc-900/[0.06] p-1 dark:bg-white/[0.07]">
            {(
              [
                ['basics', 'Identity'],
                ['profile', 'Traits & Story'],
                [
                  'custom',
                  totalCustomTagsSelected > 0
                    ? `Custom Tags (${totalCustomTagsSelected})`
                    : 'Custom Tags',
                ],
                ['links', `Links (${links.length})`],
              ] as Array<[ModalTab, string]>
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setTab(key)}
                className={`whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-medium transition-all ${
                  tab === key
                    ? 'bg-white text-zinc-900 shadow-sm dark:bg-white/18 dark:text-white'
                    : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-300/80 dark:hover:text-white'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setPinned((prev) => !prev)}
            className={`glass-btn px-3 py-1 text-xs font-medium ${
              pinned
                ? '!border-[#007AFF]/45 !bg-[#007AFF]/14 !text-[#0058B8] dark:!text-[#7CC4FF]'
                : ''
            }`}
          >
            <Pin className={`h-3 w-3 ${pinned ? 'fill-current' : ''}`} />
            {pinned ? 'Pinned' : 'Pin'}
          </button>
        </div>

        {/* Scrollable body */}
        <div className="min-h-0 flex-1 overflow-y-auto px-6 py-5">
          {tab === 'basics' && (
            <div className="grid gap-6 md:grid-cols-[164px_minmax(0,1fr)]">
              {/* PFP uploader & swatches */}
              <div className="flex flex-col gap-3">
                <CharacterAvatar
                  name={name || 'New'}
                  avatarUrl={avatarUrl}
                  avatarFrame={avatarFrame}
                  accentColor={accentColor}
                  className="aspect-square w-full rounded-2xl border border-white/50 shadow-md dark:border-white/15"
                  textClassName="text-4xl"
                />
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={uploading}
                    className="glass-btn flex-1 px-2 py-1.5 text-xs font-medium"
                  >
                    <ImagePlus className="h-3.5 w-3.5" />
                    {uploading ? '...' : 'Upload'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setPresetPickerOpen(true)}
                    title="Choose preset portrait or art"
                    aria-label="Choose preset portrait or art"
                    className="glass-btn px-2 py-1.5 text-xs font-medium"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                  </button>
                  {avatarUrl && (
                    <>
                      <button
                        type="button"
                        onClick={() => setCropSrc(avatarUrl)}
                        title="Reposition & frame portrait"
                        aria-label="Reposition portrait"
                        className="glass-btn h-7 w-7 p-0"
                      >
                        <Crop className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setAvatarUrl(undefined);
                          setAvatarFrame(undefined);
                        }}
                        title="Remove portrait"
                        aria-label="Remove portrait"
                        className="glass-btn h-7 w-7 p-0"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </>
                  )}
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/gif"
                    className="hidden"
                    onChange={handleUpload}
                  />
                </div>
                <div>
                  <span className="text-[11px] font-medium text-zinc-600 dark:text-zinc-300/80">
                    Accent color
                  </span>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {ACCENT_SWATCHES.map((hex) => {
                      const selected = accentColor.toLowerCase() === hex.toLowerCase();
                      return (
                        <button
                          key={hex}
                          type="button"
                          onClick={() => setAccentColor(hex)}
                          aria-label={`Select color ${hex}`}
                          className={`flex h-5.5 w-5.5 items-center justify-center rounded-full border transition-transform hover:scale-110 ${
                            selected
                              ? 'border-white ring-2 ring-[#007AFF]/60'
                              : 'border-white/40 dark:border-white/20'
                          }`}
                          style={{backgroundColor: hex}}
                        >
                          {selected && <Check className="h-3 w-3 text-white" />}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Identity & vital dates fields */}
              <div className="grid gap-3.5 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label htmlFor="char-name" className={labelCls}>
                    Full name
                  </label>
                  <input
                    ref={nameInputRef}
                    id="char-name"
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g., Lyra Vance"
                    maxLength={120}
                    className={fieldCls}
                  />
                </div>

                <div className="sm:col-span-2">
                  <label htmlFor="char-alias" className={labelCls}>
                    Alias, nickname, or title
                  </label>
                  <input
                    id="char-alias"
                    type="text"
                    value={alias}
                    onChange={(e) => setAlias(e.target.value)}
                    placeholder="e.g., The Saltwind Courier"
                    maxLength={120}
                    className={fieldCls}
                  />
                </div>

                <div>
                  <label htmlFor="char-role" className={labelCls}>
                    Story role
                  </label>
                  <select
                    id="char-role"
                    value={role}
                    onChange={(e) => setRole(e.target.value as CharacterRole)}
                    className={`${fieldCls} cursor-pointer`}
                  >
                    {CHARACTER_ROLES.map((r) => (
                      <option
                        key={r}
                        value={r}
                        className="bg-white text-zinc-900 dark:bg-zinc-900 dark:text-zinc-100"
                      >
                        {r}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="char-status" className={labelCls}>
                    Status
                  </label>
                  <input
                    id="char-status"
                    type="text"
                    list="char-status-suggestions"
                    value={status}
                    onChange={(e) => setStatus(e.target.value)}
                    placeholder="Alive, Missing, Deceased..."
                    maxLength={60}
                    className={fieldCls}
                  />
                  <datalist id="char-status-suggestions">
                    {STATUS_SUGGESTIONS.map((s) => (
                      <option key={s} value={s} />
                    ))}
                  </datalist>
                </div>

                <div>
                  <label htmlFor="char-birth" className={labelCls}>
                    Birthdate
                  </label>
                  <input
                    id="char-birth"
                    type="text"
                    value={birthDate}
                    onChange={(e) => setBirthDate(e.target.value)}
                    placeholder="e.g., 14 Frostfall, 412 AE"
                    maxLength={80}
                    className={fieldCls}
                  />
                  {calendars.length > 0 && (
                    <div className="mt-1.5">
                      <CalendarDatePicker
                        calendars={calendars}
                        value={birthCalendarDate}
                        compact
                        label="Pick birthday"
                        onChange={(ref, formatted) => {
                          setBirthCalendarDate(ref);
                          if (formatted) setBirthDate(formatted);
                        }}
                      />
                    </div>
                  )}
                </div>

                <div>
                  <label htmlFor="char-death" className={labelCls}>
                    Deathdate
                  </label>
                  <input
                    id="char-death"
                    type="text"
                    value={deathDate}
                    onChange={(e) => setDeathDate(e.target.value)}
                    placeholder="Optional (if deceased)"
                    maxLength={80}
                    className={fieldCls}
                  />
                  {calendars.length > 0 && (
                    <div className="mt-1.5">
                      <CalendarDatePicker
                        calendars={calendars}
                        value={deathCalendarDate}
                        compact
                        label="Pick deathday"
                        onChange={(ref, formatted) => {
                          setDeathCalendarDate(ref);
                          if (formatted) setDeathDate(formatted);
                        }}
                      />
                    </div>
                  )}
                </div>

                {calendars.length > 0 && birthCalendarDate && (() => {
                  const refCal = findCalendarOrDefault(calendars, birthCalendarDate.calendarId);
                  const compareTo = deathCalendarDate ?? refCal?.currentDate;
                  const computed = compareTo
                    ? calculateAgeBetweenDates(calendars, birthCalendarDate, compareTo)
                    : null;
                  if (computed === null) return null;
                  return (
                    <div className="sm:col-span-2 rounded-xl border border-emerald-500/25 bg-emerald-500/10 px-3 py-1.5 text-xs text-emerald-800 dark:text-emerald-200">
                      Calculated age from calendar:{' '}
                      <strong>
                        {computed} {computed === 1 ? 'year' : 'years'}
                      </strong>{' '}
                      {deathCalendarDate ? '(at death)' : '(as of story present)'}
                    </div>
                  );
                })()}

                <div>
                  <label htmlFor="char-age" className={labelCls}>
                    Age
                  </label>
                  <input
                    id="char-age"
                    type="text"
                    value={age}
                    onChange={(e) => setAge(e.target.value)}
                    placeholder="e.g., 26 or 340 winters"
                    maxLength={60}
                    className={fieldCls}
                  />
                </div>

                <div>
                  <label htmlFor="char-pronouns" className={labelCls}>
                    Pronouns
                  </label>
                  <input
                    id="char-pronouns"
                    type="text"
                    value={pronouns}
                    onChange={(e) => setPronouns(e.target.value)}
                    placeholder="e.g., she/her, they/them"
                    maxLength={60}
                    className={fieldCls}
                  />
                </div>

                <div>
                  <label htmlFor="char-species" className={labelCls}>
                    Species / Ancestry
                  </label>
                  <input
                    id="char-species"
                    type="text"
                    value={species}
                    onChange={(e) => setSpecies(e.target.value)}
                    placeholder="Human, Elf, Android..."
                    maxLength={80}
                    className={fieldCls}
                  />
                </div>

                <div>
                  <label htmlFor="char-alignment" className={labelCls}>
                    Alignment / Archetype
                  </label>
                  <input
                    id="char-alignment"
                    type="text"
                    list="char-alignment-suggestions"
                    value={alignment}
                    onChange={(e) => setAlignment(e.target.value)}
                    placeholder="e.g., Chaotic Good, Rebel"
                    maxLength={80}
                    className={fieldCls}
                  />
                  <datalist id="char-alignment-suggestions">
                    {ALIGNMENT_SUGGESTIONS.map((a) => (
                      <option key={a} value={a} />
                    ))}
                  </datalist>
                </div>

                <div>
                  <label htmlFor="char-occupation" className={labelCls}>
                    Occupation / Craft
                  </label>
                  <input
                    id="char-occupation"
                    type="text"
                    value={occupation}
                    onChange={(e) => setOccupation(e.target.value)}
                    placeholder="Cartographer, Knight..."
                    maxLength={120}
                    className={fieldCls}
                  />
                </div>

                <div>
                  <label htmlFor="char-faction" className={labelCls}>
                    Faction / Group
                  </label>
                  <input
                    id="char-faction"
                    type="text"
                    value={faction}
                    onChange={(e) => setFaction(e.target.value)}
                    placeholder="Order of Glass, Free Fleet..."
                    maxLength={120}
                    className={fieldCls}
                  />
                </div>

                <div className="sm:col-span-2">
                  <label htmlFor="char-origin" className={labelCls}>
                    Origin / Hometown
                  </label>
                  <input
                    id="char-origin"
                    type="text"
                    value={origin}
                    onChange={(e) => setOrigin(e.target.value)}
                    placeholder="Port Veren, Spire Nine..."
                    maxLength={120}
                    className={fieldCls}
                  />
                </div>
              </div>
            </div>
          )}

          {tab === 'profile' && (
            <div className="space-y-4">
              {/* Quick physical details */}
              <div className="grid gap-3.5 sm:grid-cols-3">
                <div>
                  <label htmlFor="char-height" className={labelCls}>
                    Height / Build
                  </label>
                  <input
                    id="char-height"
                    type="text"
                    value={height}
                    onChange={(e) => setHeight(e.target.value)}
                    placeholder="e.g., 5'9&quot;, wiry"
                    maxLength={60}
                    className={fieldCls}
                  />
                </div>
                <div>
                  <label htmlFor="char-eyes" className={labelCls}>
                    Eye color
                  </label>
                  <input
                    id="char-eyes"
                    type="text"
                    value={eyeColor}
                    onChange={(e) => setEyeColor(e.target.value)}
                    placeholder="e.g., Amber, slate blue"
                    maxLength={60}
                    className={fieldCls}
                  />
                </div>
                <div>
                  <label htmlFor="char-hair" className={labelCls}>
                    Hair color / style
                  </label>
                  <input
                    id="char-hair"
                    type="text"
                    value={hairColor}
                    onChange={(e) => setHairColor(e.target.value)}
                    placeholder="e.g., Braided silver"
                    maxLength={80}
                    className={fieldCls}
                  />
                </div>
              </div>

              <div>
                <label htmlFor="char-appearance" className={labelCls}>
                  Appearance & style
                </label>
                <textarea
                  id="char-appearance"
                  value={appearance}
                  onChange={(e) => setAppearance(e.target.value)}
                  rows={2}
                  placeholder="Clothing, scars, posture, distinguishing details..."
                  className={`${fieldCls} resize-y rounded-xl leading-relaxed`}
                />
              </div>

              <div>
                <label htmlFor="char-abilities" className={labelCls}>
                  Abilities, skills & magic
                </label>
                <textarea
                  id="char-abilities"
                  value={abilities}
                  onChange={(e) => setAbilities(e.target.value)}
                  rows={2}
                  placeholder="Signature skills, combat style, powers, limitations..."
                  className={`${fieldCls} resize-y rounded-xl leading-relaxed`}
                />
              </div>

              <div>
                <label htmlFor="char-personality" className={labelCls}>
                  Personality, strengths & flaws
                </label>
                <textarea
                  id="char-personality"
                  value={personality}
                  onChange={(e) => setPersonality(e.target.value)}
                  rows={3}
                  placeholder="Temperament, habits, fears, moral code, contradictions..."
                  className={`${fieldCls} resize-y rounded-xl leading-relaxed`}
                />
              </div>

              <div>
                <label htmlFor="char-goals" className={labelCls}>
                  Goals & inner conflict
                </label>
                <textarea
                  id="char-goals"
                  value={goals}
                  onChange={(e) => setGoals(e.target.value)}
                  rows={2}
                  placeholder="What they want, what stands in their way, and what they need to learn..."
                  className={`${fieldCls} resize-y rounded-xl leading-relaxed`}
                />
              </div>

              <div>
                <label htmlFor="char-backstory" className={labelCls}>
                  Backstory & secrets
                </label>
                <textarea
                  id="char-backstory"
                  value={backstory}
                  onChange={(e) => setBackstory(e.target.value)}
                  rows={3}
                  placeholder="Defining moments, history, turning points, hidden truths..."
                  className={`${fieldCls} resize-y rounded-xl leading-relaxed`}
                />
              </div>

              <div>
                <label htmlFor="char-voice" className={labelCls}>
                  Voice & mannerisms
                </label>
                <textarea
                  id="char-voice"
                  value={voiceNotes}
                  onChange={(e) => setVoiceNotes(e.target.value)}
                  rows={2}
                  placeholder="Speech cadence, slang, gestures, sample quote..."
                  className={`${fieldCls} resize-y rounded-xl leading-relaxed`}
                />
              </div>

              <div>
                <label htmlFor="char-relnote" className={labelCls}>
                  Relationship notes
                </label>
                <textarea
                  id="char-relnote"
                  value={relationshipsNote}
                  onChange={(e) => setRelationshipsNote(e.target.value)}
                  rows={2}
                  placeholder="Key bonds, rivalries, family dynamics, loyalties..."
                  className={`${fieldCls} resize-y rounded-xl leading-relaxed`}
                />
              </div>
            </div>
          )}

          {tab === 'custom' && (
            <div className="space-y-5">
              <div>
                <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-50">
                  Shared custom metadata & tags
                </h3>
                <p className="mt-0.5 text-xs text-zinc-600 dark:text-zinc-300/75">
                  Categories and tags added here become available across every character in this book.
                </p>

                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <input
                    type="text"
                    value={newCategoryName}
                    onChange={(e) => setNewCategoryName(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleQuickCreateCategory();
                      }
                    }}
                    placeholder="New shared category (e.g., Element, House, Arc)..."
                    maxLength={60}
                    className={`${fieldCls} min-w-[210px] flex-1`}
                  />
                  <button
                    type="button"
                    onClick={handleQuickCreateCategory}
                    disabled={!newCategoryName.trim()}
                    className="glass-btn px-3.5 py-2 text-xs font-medium"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add category
                  </button>
                </div>
              </div>

              {customCategories.length === 0 ? (
                <p className="rounded-xl bg-zinc-900/[0.04] px-4 py-5 text-center text-xs text-zinc-600 dark:bg-white/[0.05] dark:text-zinc-300/75">
                  No custom categories yet. Create one above to tag characters by magic system, faction rank, story arc, or anything you like.
                </p>
              ) : (
                <div className="space-y-4">
                  {customCategories.map((cat) => {
                    const color = cat.color || '#0071e3';
                    const selected = customTags[cat.id] ?? [];
                    const freeValue = customFields[cat.id] ?? '';
                    return (
                      <div
                        key={cat.id}
                        className="rounded-2xl border border-zinc-900/10 bg-white/45 p-4 dark:border-white/10 dark:bg-white/[0.04]"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span
                              className="h-2.5 w-2.5 rounded-full"
                              style={{backgroundColor: color}}
                              aria-hidden="true"
                            />
                            <span className="text-sm font-semibold text-zinc-900 dark:text-zinc-50">
                              {cat.name}
                            </span>
                          </div>
                          <span className="text-[11px] text-zinc-500 tabular-nums dark:text-zinc-400">
                            {selected.length} selected
                          </span>
                        </div>

                        {/* Reusable tags selector */}
                        <div className="mt-3 flex flex-wrap gap-1.5">
                          {cat.tags.map((tag) => {
                            const active = selected.includes(tag);
                            return (
                              <button
                                key={tag}
                                type="button"
                                onClick={() => handleToggleTag(cat.id, tag)}
                                className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-medium transition-all ${
                                  active
                                    ? 'text-zinc-950 shadow-sm dark:text-white'
                                    : 'border-zinc-900/12 bg-white/55 text-zinc-600 hover:bg-white/90 hover:text-zinc-900 dark:border-white/12 dark:bg-white/[0.05] dark:text-zinc-300 dark:hover:bg-white/[0.12]'
                                }`}
                                style={
                                  active
                                    ? {
                                        borderColor: `${color}85`,
                                        backgroundColor: `${color}26`,
                                      }
                                    : undefined
                                }
                              >
                                {active && <Check className="h-3 w-3" style={{color}} />}
                                {tag}
                              </button>
                            );
                          })}
                          {cat.tags.length === 0 && (
                            <span className="text-xs text-zinc-400 dark:text-zinc-500">
                              No tags yet — add one below.
                            </span>
                          )}
                        </div>

                        {/* Inline new tag & optional freeform value */}
                        <div className="mt-3 grid gap-2 sm:grid-cols-2">
                          <div className="flex items-center gap-1.5">
                            <input
                              type="text"
                              value={newTagInputs[cat.id] ?? ''}
                              onChange={(e) =>
                                setNewTagInputs((prev) => ({...prev, [cat.id]: e.target.value}))
                              }
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  e.preventDefault();
                                  handleQuickCreateTag(cat.id);
                                }
                              }}
                              placeholder={`New shared tag in ${cat.name}...`}
                              maxLength={50}
                              className="glass-input flex-1 rounded-lg px-2.5 py-1.5 text-xs text-zinc-900 placeholder:text-zinc-500 outline-none dark:text-zinc-100 dark:placeholder:text-zinc-400"
                            />
                            <button
                              type="button"
                              onClick={() => handleQuickCreateTag(cat.id)}
                              disabled={!(newTagInputs[cat.id] ?? '').trim()}
                              className="glass-btn px-2.5 py-1.5 text-xs font-medium"
                            >
                              <Plus className="h-3 w-3" />
                            </button>
                          </div>

                          <input
                            type="text"
                            value={freeValue}
                            onChange={(e) =>
                              setCustomFields((prev) => ({...prev, [cat.id]: e.target.value}))
                            }
                            placeholder={`Optional note for ${cat.name}...`}
                            maxLength={240}
                            className="glass-input rounded-lg px-2.5 py-1.5 text-xs text-zinc-900 placeholder:text-zinc-500 outline-none dark:text-zinc-100 dark:placeholder:text-zinc-400"
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {tab === 'links' && (
            <div className="space-y-5">
              <div>
                <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-50">
                  Character relationships
                </h3>
                <p className="mt-0.5 text-xs text-zinc-600 dark:text-zinc-300/75">
                  Connect this character to others in this book. Linked characters appear on their profile card.
                </p>

                {linkableCharacters.length === 0 ? (
                  <p className="mt-3 rounded-xl bg-zinc-900/[0.04] px-4 py-3 text-xs text-zinc-600 dark:bg-white/[0.05] dark:text-zinc-300/75">
                    Add another character to this book first to link relationships between them.
                  </p>
                ) : (
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <select
                      value={linkTargetId}
                      onChange={(e) => setLinkTargetId(e.target.value)}
                      aria-label="Choose character to link"
                      className={`${fieldCls} min-w-[180px] flex-1 cursor-pointer`}
                    >
                      <option
                        value=""
                        className="bg-white text-zinc-900 dark:bg-zinc-900 dark:text-zinc-100"
                      >
                        Select character...
                      </option>
                      {linkableCharacters.map((c) => (
                        <option
                          key={c.id}
                          value={c.id}
                          className="bg-white text-zinc-900 dark:bg-zinc-900 dark:text-zinc-100"
                        >
                          {c.name}
                        </option>
                      ))}
                    </select>
                    <input
                      type="text"
                      value={linkLabel}
                      onChange={(e) => setLinkLabel(e.target.value)}
                      placeholder="Relationship (e.g., Sister, Rival)"
                      maxLength={60}
                      className={`${fieldCls} min-w-[160px] flex-1`}
                    />
                    <button
                      type="button"
                      onClick={handleAddLink}
                      disabled={!linkTargetId}
                      className="glass-btn px-3 py-2 text-xs font-medium"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Add link
                    </button>
                  </div>
                )}
                {linkableCharacters.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {['Ally', 'Rival', 'Sibling', 'Parent', 'Partner', 'Mentor', 'Student', 'Enemy', 'Betrayer'].map(
                      (preset) => (
                        <button
                          key={preset}
                          type="button"
                          onClick={() => setLinkLabel(preset)}
                          className={`rounded-md border px-2 py-0.5 text-[10.5px] font-medium transition ${
                            linkLabel === preset
                              ? 'border-[#007AFF] bg-[#007AFF]/15 text-[#0058B8] dark:border-[#5AC8FA] dark:text-[#7DD3FC]'
                              : 'border-zinc-900/10 bg-white/40 text-zinc-600 hover:bg-white/75 dark:border-white/10 dark:bg-white/[0.05] dark:text-zinc-300'
                          }`}
                        >
                          {preset}
                        </button>
                      )
                    )}
                  </div>
                )}

                {links.length > 0 && (
                  <ul className="mt-3 divide-y divide-zinc-900/[0.08] rounded-xl border border-zinc-900/10 bg-white/40 dark:divide-white/[0.08] dark:border-white/10 dark:bg-white/[0.04]">
                    {links.map((link) => {
                      const target = allCharacters.find((c) => c.id === link.targetId);
                      return (
                        <li
                          key={link.id}
                          className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-sm"
                        >
                          <div className="flex min-w-0 items-center gap-2.5">
                            {target ? (
                              <CharacterAvatar
                                name={target.name}
                                avatarUrl={target.avatarUrl}
                                accentColor={target.accentColor}
                                className="h-7 w-7 shrink-0 rounded-full"
                                textClassName="text-[11px]"
                              />
                            ) : (
                              <Link2 className="h-4 w-4 shrink-0 text-zinc-500" />
                            )}
                            <span className="truncate font-medium text-zinc-900 dark:text-zinc-100">
                              {target?.name ?? 'Removed character'}
                            </span>
                            <span className="truncate text-xs text-zinc-500 dark:text-zinc-400">
                              · {link.label || 'Connected'}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              setLinks((prev) => prev.filter((item) => item.id !== link.id))
                            }
                            aria-label="Remove link"
                            className="tree-icon-btn tree-icon-btn-danger h-6 w-6"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>

              <div className="border-t border-zinc-900/10 pt-4 dark:border-white/10">
                <h3 className="text-xs font-semibold text-zinc-700 dark:text-zinc-200">
                  Timelines & maps
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-zinc-500 dark:text-zinc-400">
                  Link this character directly inside any event in the Timelines tab — linked events appear automatically on this character&apos;s dossier.
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex shrink-0 items-center justify-end gap-2.5 border-t border-zinc-900/10 px-6 py-4 dark:border-white/10">
          <button
            type="button"
            onClick={onCancel}
            className="glass-btn px-4 py-2 text-sm font-medium"
          >
            Cancel
          </button>
          <button type="submit" className="glass-btn-primary px-5 py-2 text-sm font-medium">
            {mode === 'edit' ? 'Save Character' : 'Add Character'}
          </button>
        </div>
      </form>
      <PresetImagePicker
        open={presetPickerOpen}
        defaultCategory="people"
        selectedUrl={avatarUrl}
        title="Choose Character Artwork"
        onSelect={(preset) => {
          setAvatarUrl(preset.url);
          setAvatarFrame(undefined);
          setAccentColor(preset.accentColor);
        }}
        onClose={() => setPresetPickerOpen(false)}
      />
      <ImageCropModal
        open={Boolean(cropSrc)}
        src={cropSrc}
        title="Reposition Portrait"
        defaultAspect="1:1"
        initialFrame={cropSrc === avatarUrl ? avatarFrame : undefined}
        fallbackFrame={DEFAULT_PORTRAIT_FRAME}
        defaultMaxDim={1024}
        onCancel={() => setCropSrc(null)}
        onConfirm={(dataUrl, frame) => {
          setAvatarUrl(dataUrl);
          setAvatarFrame(frame);
          setCropSrc(null);
        }}
      />
    </div>
  );
}
