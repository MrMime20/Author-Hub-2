import {useMemo, useState} from 'react';
import {
  Bookmark,
  BookmarkCheck,
  Bug,
  Check,
  Copy,
  Dices,
  Eye,
  FilePlus2,
  Flame,
  Gem,
  Leaf,
  Lock,
  MapPin,
  PawPrint,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Shield,
  Sparkles,
  Sprout,
  Trash2,
  Unlock,
  UserPlus,
  Wand2,
  X,
} from 'lucide-react';
import type {MarkovList, MarkovListCategory, WorldEntry, WorldEntryKind} from '../types.ts';
import {
  MATERIAL_CATEGORIES,
  NATURE_BIOMES,
  NATURE_FIELD_LABELS,
  NATURE_KINDS,
  NATURE_RARITIES,
  rollMaterial,
  rollNature,
  type FaunaBiome,
  type GeneratedMaterial,
  type GeneratedNatureEntry,
  type MaterialCategory,
  type NatureKind,
  type NatureRarity,
} from '../utils/faunaMaterialData.ts';
import {
  CHARACTER_SPARKS,
  FACTION_GENERATOR,
  generateMarkovNames,
  MARKOV_PRESET_LISTS,
  PLACE_GENERATOR,
  PLOT_TWISTS,
  RELIC_GENERATOR,
  SCENE_PROMPTS,
  SENSORY_BANK,
  WORLD_SPARKS,
  type PlotTwistItem,
  type ScenePromptItem,
  type SensoryEnv,
} from '../utils/generatorsData.ts';
import {generateId} from '../utils/storage.ts';

export type GeneratorTab =
  | 'markov'
  | 'places'
  | 'fauna'
  | 'materials'
  | 'scenes'
  | 'factions'
  | 'relics'
  | 'twists'
  | 'sensory'
  | 'characters'
  | 'world'
  | 'saved';

interface GeneratorsWorkspaceProps {
  activeTab?: GeneratorTab;
  onChangeTab?: (tab: GeneratorTab) => void;
  customMarkovLists: MarkovList[];
  savedIdeas: string[];
  onChangeMarkovLists: (next: MarkovList[]) => void;
  onChangeSavedIdeas: (next: string[]) => void;
  onCreateCharacterFromSpark: (draft: {
    name: string;
    goals?: string;
    personality?: string;
    backstory?: string;
  }) => void;
  onCreateWorldEntryFromGenerator?: (
    draft: Omit<WorldEntry, 'id' | 'createdAt' | 'updatedAt'>
  ) => void;
  onCreateNoteFromGenerator?: (title: string, htmlContent: string) => void;
  onNotice: (text: string, tone?: 'info' | 'error') => void;
}

const TWIST_CATEGORIES: ('All' | PlotTwistItem['category'])[] = [
  'All',
  'Betrayal',
  'Mystery',
  'World',
  'Character',
  'Escalation',
  'Ending',
];

const SENSORY_ENVS = Object.keys(SENSORY_BANK) as SensoryEnv[];
const SCENE_TONES: ('All' | ScenePromptItem['tone'])[] = [
  'All',
  'Tension',
  'Drama',
  'Banter',
  'Mystery',
  'Action',
];

function pickRandom<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

function rollPresetName(listId: string, fallback: string): string {
  const list = MARKOV_PRESET_LISTS.find((l) => l.id === listId);
  if (!list) return fallback;
  const out = generateMarkovNames(list.entries, {
    order: 2,
    count: 1,
    minLength: 5,
    maxLength: 13,
  });
  return out[0] ?? pickRandom(list.entries);
}

function detectIdeaCategory(text: string): {
  label: string;
  kind?: WorldEntryKind;
} {
  const lower = text.toLowerCase();
  if (lower.startsWith('fauna:') || lower.startsWith('creature:')) {
    return {label: 'Fauna', kind: 'species'};
  }
  if (lower.startsWith('flora:') || lower.startsWith('plant:')) {
    return {label: 'Flora', kind: 'species'};
  }
  if (lower.startsWith('fungi:') || lower.startsWith('fungus:')) {
    return {label: 'Fungi', kind: 'species'};
  }
  if (lower.startsWith('insects:') || lower.startsWith('insect:')) {
    return {label: 'Insects', kind: 'species'};
  }
  if (lower.startsWith('nature:')) {
    return {label: 'Nature', kind: 'species'};
  }
  if (lower.startsWith('material:')) {
    return {label: 'Material', kind: 'material'};
  }
  if (lower.startsWith('relic:') || lower.startsWith('relic (')) {
    return {label: 'Relic', kind: 'spell'};
  }
  if (lower.startsWith('scene (')) return {label: 'Scene'};
  if (
    /^(custom \/ tradition|artifact \/ relic|local rumor|strange law|omen \/ sign):/.test(lower)
  ) {
    return {label: 'World'};
  }
  if (/^(forest|ocean|mountain|desert|city|tavern|library|ruins|castle|market)\b/.test(lower)) {
    return {label: 'Sensory'};
  }
  if (text.includes(': ') && lower.includes('secret:')) return {label: 'Faction'};
  if (text.includes(': ') && text.includes('·')) return {label: 'Place', kind: 'place'};
  if (text.split(/\s+/).length <= 3 && !text.includes(':')) return {label: 'Name'};
  return {label: 'Twist / Idea'};
}

function escapeHtmlBasic(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function parseSavedTitle(text: string): string {
  const colonIdx = text.indexOf(':');
  if (colonIdx > 0 && colonIdx <= 44) {
    const lead = text.slice(0, colonIdx).trim();
    if (!/^(fauna|flora|fungi|insects|insect|nature|material|relic|scene|twist)$/i.test(lead)) return lead;
    const after = text.slice(colonIdx + 1).trim();
    const dash = after.indexOf(' — ');
    return (dash > 0 ? after.slice(0, dash) : after.slice(0, 42)).trim();
  }
  return text.slice(0, 42).trim() + (text.length > 42 ? '…' : '');
}

export function GeneratorsWorkspace({
  activeTab: controlledTab,
  onChangeTab,
  customMarkovLists,
  savedIdeas,
  onChangeMarkovLists,
  onChangeSavedIdeas,
  onCreateCharacterFromSpark,
  onCreateWorldEntryFromGenerator,
  onCreateNoteFromGenerator,
  onNotice,
}: GeneratorsWorkspaceProps) {
  const [localTab, setLocalTab] = useState<GeneratorTab>('markov');
  const tab = controlledTab ?? localTab;
  const setTab = (next: GeneratorTab) => {
    setLocalTab(next);
    onChangeTab?.(next);
  };

  // --- Markov State ---
  const allLists = useMemo(
    () => [...MARKOV_PRESET_LISTS, ...customMarkovLists],
    [customMarkovLists]
  );
  const [selectedListId, setSelectedListId] = useState<string>(MARKOV_PRESET_LISTS[0].id);
  const [order, setOrder] = useState<1 | 2 | 3>(2);
  const [minLen, setMinLen] = useState(4);
  const [maxLen, setMaxLen] = useState(11);
  const [count, setCount] = useState(10);
  const [startsWith, setStartsWith] = useState('');
  const [generatedNames, setGeneratedNames] = useState<string[]>(() =>
    generateMarkovNames(MARKOV_PRESET_LISTS[0].entries, {
      order: 2,
      count: 10,
      minLength: 4,
      maxLength: 11,
    })
  );
  const [listModal, setListModal] = useState<{
    open: boolean;
    editId: string | null;
    name: string;
    category: MarkovListCategory;
    rawEntries: string;
  }>({open: false, editId: null, name: '', category: 'Character', rawEntries: ''});

  // --- Twists State ---
  const [twistCat, setTwistCat] = useState<'All' | PlotTwistItem['category']>('All');
  const [twistQuery, setTwistQuery] = useState('');
  const [twistVisibleLimit, setTwistVisibleLimit] = useState(60);
  const [spotlightTwist, setSpotlightTwist] = useState<PlotTwistItem>(() => pickRandom(PLOT_TWISTS));

  // --- Sensory State ---
  const [sensoryEnv, setSensoryEnv] = useState<SensoryEnv>('Forest');
  const [sensoryIdx, setSensoryIdx] = useState(0);

  // --- Character Spark State ---
  const [charSpark, setCharSpark] = useState(() => ({
    goal: pickRandom(CHARACTER_SPARKS.goals),
    flaw: pickRandom(CHARACTER_SPARKS.flaws),
    secret: pickRandom(CHARACTER_SPARKS.secrets),
    quirk: pickRandom(CHARACTER_SPARKS.quirks),
  }));

  // --- World Spark State ---
  const [worldSpark, setWorldSpark] = useState(() => ({
    custom: pickRandom(WORLD_SPARKS.customs),
    artifact: pickRandom(WORLD_SPARKS.artifacts),
    rumor: pickRandom(WORLD_SPARKS.rumors),
    law: pickRandom(WORLD_SPARKS.laws),
    omen: pickRandom(WORLD_SPARKS.omens),
  }));

  // --- Place Builder State ---
  const [placeSpark, setPlaceSpark] = useState(() => ({
    name: rollPresetName('preset-cities', 'Saltport'),
    type: pickRandom(PLACE_GENERATOR.types),
    atmosphere: pickRandom(PLACE_GENERATOR.atmospheres),
    feature: pickRandom(PLACE_GENERATOR.features),
    tension: pickRandom(PLACE_GENERATOR.tensions),
    economy: pickRandom(PLACE_GENERATOR.economies),
    hook: pickRandom(PLACE_GENERATOR.hooks),
  }));

  // --- Scene Prompt State ---
  const [sceneTone, setSceneTone] = useState<'All' | ScenePromptItem['tone']>('All');
  const [scenePrompt, setScenePrompt] = useState<ScenePromptItem>(() => pickRandom(SCENE_PROMPTS));

  // --- Faction Builder State ---
  const [factionSpark, setFactionSpark] = useState(() => ({
    name: rollPresetName('preset-factions', 'Bellwardens'),
    archetype: pickRandom(FACTION_GENERATOR.archetypes),
    publicGoal: pickRandom(FACTION_GENERATOR.publicGoals),
    secretAgenda: pickRandom(FACTION_GENERATOR.secretAgendas),
    emblem: pickRandom(FACTION_GENERATOR.emblems),
    rift: pickRandom(FACTION_GENERATOR.rifts),
    weakness: pickRandom(FACTION_GENERATOR.weaknesses),
  }));

  // --- Relic / Spell Creator State ---
  const [relicSpark, setRelicSpark] = useState(() => ({
    form: pickRandom(RELIC_GENERATOR.forms),
    effect: pickRandom(RELIC_GENERATOR.effects),
    trigger: pickRandom(RELIC_GENERATOR.triggers),
    drawback: pickRandom(RELIC_GENERATOR.drawbacks),
    tell: pickRandom(RELIC_GENERATOR.tells),
    origin: pickRandom(RELIC_GENERATOR.origins),
  }));

  // --- Nature Generator State (Fauna, Flora, Fungi, Insects) ---
  const [natureKind, setNatureKind] = useState<NatureKind>('All');
  const [natureBiome, setNatureBiome] = useState<FaunaBiome>('All');
  const [natureRarity, setNatureRarity] = useState<NatureRarity>('All');
  const [natureSpark, setNatureSpark] = useState<GeneratedNatureEntry>(() =>
    rollNature('All', 'All', 'All')
  );

  // --- Materials & Resources State ---
  const [materialCategory, setMaterialCategory] = useState<MaterialCategory>('All');
  const [materialSpark, setMaterialSpark] = useState<GeneratedMaterial>(() => rollMaterial('All'));

  // --- Field Locking (keeps traits you love when rerolling) ---
  const [lockedFields, setLockedFields] = useState<Record<string, boolean>>({});
  const toggleLock = (lockKey: string) =>
    setLockedFields((prev) => ({...prev, [lockKey]: !prev[lockKey]}));

  // --- Saved Ideas Vault Filters ---
  const [savedSearch, setSavedSearch] = useState('');
  const [savedCategory, setSavedCategory] = useState('All');

  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const selectedList = allLists.find((l) => l.id === selectedListId) ?? allLists[0];
  const isCustomSelected = customMarkovLists.some((l) => l.id === selectedList?.id);

  const handleCopy = async (text: string, key: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey(null), 1400);
      onNotice('Copied to clipboard.');
    } catch {
      onNotice('Could not copy automatically.', 'error');
    }
  };

  const toggleSaveIdea = (text: string) => {
    const trimmed = text.trim();
    if (!trimmed) return;
    if (savedIdeas.includes(trimmed)) {
      onChangeSavedIdeas(savedIdeas.filter((s) => s !== trimmed));
    } else {
      onChangeSavedIdeas([trimmed, ...savedIdeas]);
      onNotice('Saved to your Ideas list.');
    }
  };

  const runMarkov = (list = selectedList, nextOrder = order) => {
    if (!list) return;
    const out = generateMarkovNames(list.entries, {
      order: nextOrder,
      count,
      minLength: Math.max(2, minLen),
      maxLength: Math.max(minLen + 1, maxLen),
      startsWith,
    });
    setGeneratedNames(out);
    if (out.length === 0) {
      onNotice('Try loosening the length or prefix filter, or add more words to your list.', 'error');
    }
  };

  const handleSaveCustomList = (e: React.FormEvent) => {
    e.preventDefault();
    const name = listModal.name.trim();
    const entries = listModal.rawEntries
      .split(/[\n,;]+/)
      .map((s) => s.trim())
      .filter((s) => s.length >= 2);
    if (!name) {
      onNotice('Give your list a name first.', 'error');
      return;
    }
    if (entries.length < 3) {
      onNotice('Add at least 3 example names so the Markov generator has enough patterns.', 'error');
      return;
    }
    if (listModal.editId) {
      const updated = customMarkovLists.map((l) =>
        l.id === listModal.editId ? {...l, name, category: listModal.category, entries} : l
      );
      onChangeMarkovLists(updated);
      runMarkov({id: listModal.editId, name, category: listModal.category, entries});
      onNotice(`Updated "${name}".`);
    } else {
      const created: MarkovList = {
        id: generateId('mlist'),
        name,
        category: listModal.category,
        entries,
      };
      onChangeMarkovLists([created, ...customMarkovLists]);
      setSelectedListId(created.id);
      runMarkov(created);
      onNotice(`Created list "${name}".`);
    }
    setListModal({open: false, editId: null, name: '', category: 'Character', rawEntries: ''});
  };

  const filteredTwists = useMemo(() => {
    const q = twistQuery.trim().toLowerCase();
    return PLOT_TWISTS.filter((item) => {
      if (twistCat !== 'All' && item.category !== twistCat) return false;
      if (q && !item.text.toLowerCase().includes(q) && !item.category.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [twistCat, twistQuery]);

  const activeSensoryBundle =
    SENSORY_BANK[sensoryEnv][sensoryIdx % SENSORY_BANK[sensoryEnv].length];

  return (
    <div className="animate-glass-note flex h-full min-h-0 flex-col overflow-hidden">
      {/* Top Sub-Navigation Bar */}
      <div className="shrink-0 border-b border-white/35 px-5 py-3 dark:border-white/10">
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              {id: 'markov', label: 'Names'},
              {id: 'places', label: 'Places'},
              {id: 'fauna', label: 'Nature'},
              {id: 'materials', label: 'Materials'},
              {id: 'scenes', label: 'Scenes'},
              {id: 'factions', label: 'Factions'},
              {id: 'relics', label: 'Relics'},
              {id: 'twists', label: 'Plot Twists'},
              {id: 'sensory', label: 'Sensory'},
              {id: 'characters', label: 'Characters'},
              {id: 'world', label: 'World Sparks'},
              {id: 'saved', label: `Saved · ${savedIdeas.length}`},
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition-all ${
                tab === item.id
                  ? 'bg-white text-[#0058B8] shadow-sm dark:bg-white/20 dark:text-white'
                  : 'text-zinc-600 hover:bg-zinc-900/[0.05] hover:text-zinc-900 dark:text-zinc-300 dark:hover:bg-white/[0.08] dark:hover:text-white'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {/* Scrollable Body */}
      <div className="min-h-0 flex-1 overflow-y-auto p-5 sm:p-6">
        <div className="mx-auto max-w-4xl">
          {/* ===== MARKOV NAME GENERATOR ===== */}
          {tab === 'markov' && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={selectedList?.id ?? ''}
                    onChange={(e) => {
                      const next = allLists.find((l) => l.id === e.target.value);
                      if (!next) return;
                      setSelectedListId(next.id);
                      runMarkov(next);
                    }}
                    aria-label="Choose name dataset"
                    className="glass-input cursor-pointer py-2 pl-3.5 pr-8 text-sm font-semibold text-zinc-900 outline-none dark:text-zinc-50"
                  >
                    <optgroup label="Preset Lists">
                      {MARKOV_PRESET_LISTS.map((l) => (
                        <option key={l.id} value={l.id} className="bg-white text-zinc-900 dark:bg-zinc-900 dark:text-zinc-100">
                          {l.name} ({l.category})
                        </option>
                      ))}
                    </optgroup>
                    {customMarkovLists.length > 0 && (
                      <optgroup label="Your Custom Lists">
                        {customMarkovLists.map((l) => (
                          <option key={l.id} value={l.id} className="bg-white text-zinc-900 dark:bg-zinc-900 dark:text-zinc-100">
                            {l.name} ({l.category})
                          </option>
                        ))}
                      </optgroup>
                    )}
                  </select>

                  <button
                    type="button"
                    onClick={() =>
                      setListModal({open: true, editId: null, name: '', category: 'Character', rawEntries: ''})
                    }
                    className="glass-btn px-3 py-2 text-xs font-medium"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    New List
                  </button>

                  {isCustomSelected && selectedList && (
                    <>
                      <button
                        type="button"
                        onClick={() =>
                          setListModal({
                            open: true,
                            editId: selectedList.id,
                            name: selectedList.name,
                            category: selectedList.category,
                            rawEntries: selectedList.entries.join('\n'),
                          })
                        }
                        aria-label="Edit custom list"
                        className="glass-icon-btn h-8 w-8"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onChangeMarkovLists(customMarkovLists.filter((l) => l.id !== selectedList.id));
                          setSelectedListId(MARKOV_PRESET_LISTS[0].id);
                          runMarkov(MARKOV_PRESET_LISTS[0]);
                          onNotice('Custom list deleted.');
                        }}
                        aria-label="Delete custom list"
                        className="glass-icon-btn h-8 w-8 hover:!text-red-500"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => runMarkov()}
                  className="glass-btn-primary px-5 py-2 text-sm font-medium"
                >
                  <Dices className="h-4 w-4" />
                  Generate Names
                </button>
              </div>

              {/* Compact Tuning Strip */}
              <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-white/50 bg-white/48 px-4 py-3 text-xs dark:border-white/12 dark:bg-zinc-900/42">
                <label className="flex items-center gap-2">
                  <span className="text-zinc-500 dark:text-zinc-400">Creativity</span>
                  <select
                    value={order}
                    onChange={(e) => {
                      const next = Number(e.target.value) as 1 | 2 | 3;
                      setOrder(next);
                      runMarkov(selectedList, next);
                    }}
                    className="glass-input cursor-pointer px-2.5 py-1 outline-none"
                  >
                    <option value={1} className="bg-white text-zinc-900 dark:bg-zinc-900 dark:text-zinc-100">Wild (1)</option>
                    <option value={2} className="bg-white text-zinc-900 dark:bg-zinc-900 dark:text-zinc-100">Balanced (2)</option>
                    <option value={3} className="bg-white text-zinc-900 dark:bg-zinc-900 dark:text-zinc-100">Close (3)</option>
                  </select>
                </label>

                <label className="flex items-center gap-2">
                  <span className="text-zinc-500 dark:text-zinc-400">Length</span>
                  <input
                    type="number"
                    min={2}
                    max={14}
                    value={minLen}
                    onChange={(e) => setMinLen(Number(e.target.value))}
                    className="glass-input w-14 px-2 py-1 text-center tabular-nums outline-none"
                  />
                  <span className="text-zinc-400">–</span>
                  <input
                    type="number"
                    min={4}
                    max={22}
                    value={maxLen}
                    onChange={(e) => setMaxLen(Number(e.target.value))}
                    className="glass-input w-14 px-2 py-1 text-center tabular-nums outline-none"
                  />
                </label>

                <label className="flex items-center gap-2">
                  <span className="text-zinc-500 dark:text-zinc-400">Starts with</span>
                  <input
                    type="text"
                    value={startsWith}
                    onChange={(e) => setStartsWith(e.target.value)}
                    placeholder="Any"
                    className="glass-input w-20 px-2.5 py-1 outline-none"
                  />
                </label>

                <label className="flex items-center gap-2">
                  <span className="text-zinc-500 dark:text-zinc-400">Count</span>
                  <select
                    value={count}
                    onChange={(e) => setCount(Number(e.target.value))}
                    className="glass-input cursor-pointer px-2.5 py-1 outline-none"
                  >
                    {[6, 10, 16, 24].map((n) => (
                      <option key={n} value={n} className="bg-white text-zinc-900 dark:bg-zinc-900 dark:text-zinc-100">
                        {n}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              {/* Generated Name Grid */}
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {generatedNames.map((name, idx) => {
                  const saved = savedIdeas.includes(name);
                  return (
                    <div
                      key={`${name}-${idx}`}
                      className="project-card flex items-center justify-between gap-2 rounded-2xl border border-white/55 bg-white/64 px-4 py-3 dark:border-white/14 dark:bg-zinc-900/58"
                    >
                      <span
                        className="truncate text-base font-semibold text-zinc-900 dark:text-zinc-50"
                        style={{fontFamily: 'var(--font-display)'}}
                      >
                        {name}
                      </span>
                      <div className="flex shrink-0 items-center gap-1">
                        <button
                          type="button"
                          onClick={() => handleCopy(name, `name-${idx}`)}
                          title="Copy name"
                          aria-label={`Copy ${name}`}
                          className="glass-icon-btn h-7 w-7"
                        >
                          {copiedKey === `name-${idx}` ? (
                            <Check className="h-3.5 w-3.5 text-emerald-500" />
                          ) : (
                            <Copy className="h-3.5 w-3.5" />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => toggleSaveIdea(name)}
                          title={saved ? 'Remove from saved' : 'Save name'}
                          aria-label={saved ? 'Unsave' : 'Save'}
                          className={`glass-icon-btn h-7 w-7 ${saved ? '!text-amber-500' : ''}`}
                        >
                          {saved ? <BookmarkCheck className="h-3.5 w-3.5" /> : <Bookmark className="h-3.5 w-3.5" />}
                        </button>
                        {selectedList?.category === 'Character' && (
                          <button
                            type="button"
                            onClick={() => onCreateCharacterFromSpark({name})}
                            title="Create character with this name"
                            aria-label={`Create character ${name}`}
                            className="glass-icon-btn h-7 w-7"
                          >
                            <UserPlus className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              <p className="text-[11.5px] text-zinc-500 dark:text-zinc-400">
                Trained on {selectedList?.entries.length ?? 0} seed words from <strong>{selectedList?.name}</strong>. Add your own list to match your world’s exact language and rhythm.
              </p>
            </div>
          )}

          {/* ===== PLACE BUILDER ===== */}
          {tab === 'places' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <MapPin className="h-4 w-4 text-[#007AFF] dark:text-[#5AC8FA]" />
                  <h3
                    className="text-xl font-semibold text-zinc-900 dark:text-zinc-50"
                    style={{fontFamily: 'var(--font-display)'}}
                  >
                    {placeSpark.name}
                  </h3>
                  <button
                    type="button"
                    onClick={() =>
                      setPlaceSpark((p) => ({
                        ...p,
                        name: rollPresetName(
                          Math.random() > 0.5 ? 'preset-cities' : 'preset-isles',
                          'Saltport'
                        ),
                      }))
                    }
                    title="Reroll place name"
                    aria-label="Reroll place name"
                    className="glass-icon-btn h-7 w-7"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                  </button>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const summary = `${placeSpark.name} — ${placeSpark.type}. Atmosphere: ${placeSpark.atmosphere}. Feature: ${placeSpark.feature}. Tension: ${placeSpark.tension}. Economy: ${placeSpark.economy}. Hook: ${placeSpark.hook}`;
                      handleCopy(summary, 'place-all');
                    }}
                    className="glass-btn px-3.5 py-1.5 text-xs font-medium"
                  >
                    {copiedKey === 'place-all' ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
                    Copy All
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      toggleSaveIdea(
                        `${placeSpark.name}: ${placeSpark.type} · ${placeSpark.feature} (${placeSpark.tension})`
                      )
                    }
                    className="glass-btn px-3.5 py-1.5 text-xs font-medium"
                  >
                    <Bookmark className="h-3.5 w-3.5" />
                    Save
                  </button>
                  {onCreateWorldEntryFromGenerator && (
                    <button
                      type="button"
                      onClick={() =>
                        onCreateWorldEntryFromGenerator({
                          kind: 'place',
                          name: placeSpark.name,
                          subtype: placeSpark.type,
                          rarity: 'Common',
                          origin: placeSpark.atmosphere,
                          summary: placeSpark.feature,
                          properties: placeSpark.economy,
                          costOrDrawback: placeSpark.tension,
                          notes: placeSpark.hook,
                          tags: ['Place', 'Generated'],
                          color: '#b8761b',
                          pinned: false,
                        })
                      }
                      className="glass-btn px-3.5 py-1.5 text-xs font-medium"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      World DB
                    </button>
                  )}
                  {onCreateNoteFromGenerator && (
                    <button
                      type="button"
                      onClick={() =>
                        onCreateNoteFromGenerator(
                          placeSpark.name,
                          `<h2>${escapeHtmlBasic(placeSpark.name)}</h2><ul><li><strong>Type:</strong> ${escapeHtmlBasic(placeSpark.type)}</li><li><strong>Atmosphere:</strong> ${escapeHtmlBasic(placeSpark.atmosphere)}</li><li><strong>Feature:</strong> ${escapeHtmlBasic(placeSpark.feature)}</li><li><strong>Tension:</strong> ${escapeHtmlBasic(placeSpark.tension)}</li><li><strong>Economy:</strong> ${escapeHtmlBasic(placeSpark.economy)}</li><li><strong>Hook:</strong> ${escapeHtmlBasic(placeSpark.hook)}</li></ul>`
                        )
                      }
                      className="glass-btn px-3.5 py-1.5 text-xs font-medium"
                    >
                      <FilePlus2 className="h-3.5 w-3.5" />
                      Note
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() =>
                      setPlaceSpark((prev) => ({
                        name: lockedFields['place-name']
                          ? prev.name
                          : rollPresetName(
                              Math.random() > 0.5 ? 'preset-cities' : 'preset-isles',
                              'Saltport'
                            ),
                        type: lockedFields['place-type'] ? prev.type : pickRandom(PLACE_GENERATOR.types),
                        atmosphere: lockedFields['place-atmosphere']
                          ? prev.atmosphere
                          : pickRandom(PLACE_GENERATOR.atmospheres),
                        feature: lockedFields['place-feature']
                          ? prev.feature
                          : pickRandom(PLACE_GENERATOR.features),
                        tension: lockedFields['place-tension']
                          ? prev.tension
                          : pickRandom(PLACE_GENERATOR.tensions),
                        economy: lockedFields['place-economy']
                          ? prev.economy
                          : pickRandom(PLACE_GENERATOR.economies),
                        hook: lockedFields['place-hook'] ? prev.hook : pickRandom(PLACE_GENERATOR.hooks),
                      }))
                    }
                    className="glass-btn-primary px-4 py-1.5 text-xs font-medium"
                  >
                    <Dices className="h-3.5 w-3.5" />
                    Roll Place
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {(
                  [
                    {key: 'type', label: 'Location Type', pool: PLACE_GENERATOR.types},
                    {key: 'atmosphere', label: 'Atmosphere', pool: PLACE_GENERATOR.atmospheres},
                    {key: 'feature', label: 'Signature Feature', pool: PLACE_GENERATOR.features},
                    {key: 'tension', label: 'Local Tension', pool: PLACE_GENERATOR.tensions},
                    {key: 'economy', label: 'Trade & Craft', pool: PLACE_GENERATOR.economies},
                    {key: 'hook', label: 'Story Hook', pool: PLACE_GENERATOR.hooks},
                  ] as const
                ).map((item) => (
                  <div
                    key={item.key}
                    className="rounded-2xl border border-white/55 bg-white/64 p-4 dark:border-white/14 dark:bg-zinc-900/58"
                  >
                    <div className="mb-1 flex items-center justify-between">
                      <span className="text-[11px] font-semibold uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
                        {item.label}
                      </span>
                      <div className="flex gap-1">
                        <button
                          type="button"
                          onClick={() =>
                            setPlaceSpark((prev) => ({...prev, [item.key]: pickRandom([...item.pool])}))
                          }
                          title={`Reroll ${item.label}`}
                          aria-label={`Reroll ${item.label}`}
                          className="glass-icon-btn h-6 w-6"
                        >
                          <RefreshCw className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => toggleLock(`place-${item.key}`)}
                          title={lockedFields[`place-${item.key}`] ? 'Unlock trait' : 'Lock trait when rolling'}
                          aria-label={`Lock ${item.label}`}
                          className={`glass-icon-btn h-6 w-6 ${lockedFields[`place-${item.key}`] ? '!text-[#007AFF] dark:!text-[#5AC8FA]' : ''}`}
                        >
                          {lockedFields[`place-${item.key}`] ? <Lock className="h-3 w-3" /> : <Unlock className="h-3 w-3" />}
                        </button>
                        <button
                          type="button"
                          onClick={() => toggleSaveIdea(`${placeSpark.name} (${item.label}): ${placeSpark[item.key]}`)}
                          aria-label={`Save ${item.label}`}
                          className="glass-icon-btn h-6 w-6"
                        >
                          <Bookmark className="h-3 w-3" />
                        </button>
                      </div>
                    </div>
                    <p className="text-sm leading-relaxed text-zinc-900 dark:text-zinc-50">
                      {placeSpark[item.key]}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ===== NATURE GENERATOR (FAUNA, FLORA, FUNGI, INSECTS) ===== */}
          {tab === 'fauna' && (() => {
            const labels = NATURE_FIELD_LABELS[natureSpark.kind];
            const kindStyle =
              natureSpark.kind === 'Flora'
                ? {
                    Icon: Leaf,
                    iconCls: 'text-green-600 dark:text-green-400',
                    badgeCls: 'bg-green-500/12 text-green-700 dark:bg-green-400/15 dark:text-green-300',
                    color: '#1f8a4c',
                  }
                : natureSpark.kind === 'Fungi'
                  ? {
                      Icon: Sprout,
                      iconCls: 'text-purple-600 dark:text-purple-400',
                      badgeCls: 'bg-purple-500/12 text-purple-700 dark:bg-purple-400/15 dark:text-purple-300',
                      color: '#7c3aed',
                    }
                  : natureSpark.kind === 'Insects'
                    ? {
                        Icon: Bug,
                        iconCls: 'text-amber-600 dark:text-amber-400',
                        badgeCls: 'bg-amber-500/14 text-amber-800 dark:bg-amber-400/18 dark:text-amber-300',
                        color: '#d97706',
                      }
                    : {
                        Icon: PawPrint,
                        iconCls: 'text-emerald-600 dark:text-emerald-400',
                        badgeCls: 'bg-emerald-500/12 text-emerald-700 dark:bg-emerald-400/15 dark:text-emerald-300',
                        color: '#2e8b67',
                      };
            const KindIcon = kindStyle.Icon;

            const rollRespectingLocks = (
              nextKind: NatureKind = natureKind,
              nextBiome: FaunaBiome = natureBiome,
              nextRarity: NatureRarity = natureRarity
            ) => {
              const rolled = rollNature(nextKind, nextBiome, nextRarity);
              setNatureSpark((prev) => ({
                name: lockedFields['nature-name'] ? prev.name : rolled.name,
                kind: nextKind === 'All' ? rolled.kind : nextKind,
                biome: lockedFields['nature-habitat'] ? prev.biome : rolled.biome,
                rarity: nextRarity === 'All' ? rolled.rarity : nextRarity,
                classification: lockedFields['nature-classification']
                  ? prev.classification
                  : rolled.classification,
                habitat: lockedFields['nature-habitat'] ? prev.habitat : rolled.habitat,
                behavior: lockedFields['nature-behavior'] ? prev.behavior : rolled.behavior,
                adaptation: lockedFields['nature-adaptation'] ? prev.adaptation : rolled.adaptation,
                role: lockedFields['nature-role'] ? prev.role : rolled.role,
                threat: lockedFields['nature-threat'] ? prev.threat : rolled.threat,
                harvest: lockedFields['nature-harvest'] ? prev.harvest : rolled.harvest,
              }));
            };

            return (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <KindIcon className={`h-4 w-4 ${kindStyle.iconCls}`} />
                    <h3
                      className="text-xl font-semibold text-zinc-900 dark:text-zinc-50"
                      style={{fontFamily: 'var(--font-display)'}}
                    >
                      {natureSpark.name}
                    </h3>
                    <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${kindStyle.badgeCls}`}>
                      {natureSpark.kind}
                    </span>
                    <span className="rounded-full bg-zinc-900/[0.07] px-2.5 py-0.5 text-[11px] font-semibold text-zinc-700 dark:bg-white/[0.12] dark:text-zinc-200">
                      {natureSpark.biome}
                    </span>
                    <span className="rounded-full bg-sky-500/12 px-2.5 py-0.5 text-[11px] font-semibold text-sky-700 dark:bg-sky-400/15 dark:text-sky-300">
                      {natureSpark.rarity}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        const summary = `${natureSpark.name} (${natureSpark.kind} · ${natureSpark.biome} · ${natureSpark.rarity}). ${labels.classification}: ${natureSpark.classification}. Habitat: ${natureSpark.habitat}. ${labels.behavior}: ${natureSpark.behavior}. Adaptation: ${natureSpark.adaptation}. Ecological Role: ${natureSpark.role}. ${labels.threat}: ${natureSpark.threat}. Harvest/Use: ${natureSpark.harvest}.`;
                        handleCopy(summary, 'nature-all');
                      }}
                      className="glass-btn px-3 py-1.5 text-xs font-medium"
                    >
                      {copiedKey === 'nature-all' ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
                      Copy
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        toggleSaveIdea(
                          `${natureSpark.kind}: ${natureSpark.name} — ${natureSpark.biome} ${natureSpark.rarity} ${natureSpark.classification} · ${natureSpark.adaptation}`
                        )
                      }
                      className="glass-btn px-3 py-1.5 text-xs font-medium"
                    >
                      <Bookmark className="h-3.5 w-3.5" />
                      Save
                    </button>
                    {onCreateWorldEntryFromGenerator && (
                      <button
                        type="button"
                        onClick={() =>
                          onCreateWorldEntryFromGenerator({
                            kind: 'species',
                            name: natureSpark.name,
                            subtype: `${natureSpark.kind} · ${natureSpark.classification}`,
                            rarity: natureSpark.rarity,
                            origin: `${natureSpark.biome} — ${natureSpark.habitat}`,
                            summary: `${natureSpark.behavior}. ${natureSpark.role}.`,
                            properties: natureSpark.adaptation,
                            costOrDrawback: natureSpark.threat,
                            notes: `Harvest / Use: ${natureSpark.harvest}`,
                            tags: [natureSpark.kind, natureSpark.biome, natureSpark.rarity, 'Generated'],
                            color: kindStyle.color,
                            pinned: false,
                          })
                        }
                        className="glass-btn px-3 py-1.5 text-xs font-medium"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        World DB
                      </button>
                    )}
                    {onCreateNoteFromGenerator && (
                      <button
                        type="button"
                        onClick={() =>
                          onCreateNoteFromGenerator(
                            natureSpark.name,
                            `<h2>${escapeHtmlBasic(natureSpark.name)}</h2><p><em>${escapeHtmlBasic(natureSpark.kind)} · ${escapeHtmlBasic(natureSpark.biome)} · ${escapeHtmlBasic(natureSpark.rarity)}</em></p><ul><li><strong>${escapeHtmlBasic(labels.classification)}:</strong> ${escapeHtmlBasic(natureSpark.classification)}</li><li><strong>Habitat:</strong> ${escapeHtmlBasic(natureSpark.habitat)}</li><li><strong>${escapeHtmlBasic(labels.behavior)}:</strong> ${escapeHtmlBasic(natureSpark.behavior)}</li><li><strong>Adaptation:</strong> ${escapeHtmlBasic(natureSpark.adaptation)}</li><li><strong>Ecological Role:</strong> ${escapeHtmlBasic(natureSpark.role)}</li><li><strong>${escapeHtmlBasic(labels.threat)}:</strong> ${escapeHtmlBasic(natureSpark.threat)}</li><li><strong>Harvest / Use:</strong> ${escapeHtmlBasic(natureSpark.harvest)}</li></ul>`
                          )
                        }
                        className="glass-btn px-3 py-1.5 text-xs font-medium"
                      >
                        <FilePlus2 className="h-3.5 w-3.5" />
                        Note
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => rollRespectingLocks()}
                      className="glass-btn-primary px-4 py-1.5 text-xs font-medium"
                    >
                      <Dices className="h-3.5 w-3.5" />
                      Roll {natureKind === 'All' ? 'Nature' : natureKind}
                    </button>
                  </div>
                </div>

                {/* Filters: Kingdom, Biome, Rarity */}
                <div className="space-y-2 rounded-2xl border border-white/50 bg-white/50 p-3 dark:border-white/12 dark:bg-zinc-900/45">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="mr-1 w-14 text-[10.5px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                      Type
                    </span>
                    {NATURE_KINDS.map((k) => {
                      const active = natureKind === k;
                      const PillIcon =
                        k === 'Fauna'
                          ? PawPrint
                          : k === 'Flora'
                            ? Leaf
                            : k === 'Fungi'
                              ? Sprout
                              : k === 'Insects'
                                ? Bug
                                : Dices;
                      return (
                        <button
                          key={k}
                          type="button"
                          onClick={() => {
                            setNatureKind(k);
                            setNatureSpark(rollNature(k, natureBiome, natureRarity));
                          }}
                          className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11.5px] font-medium transition-colors ${
                            active
                              ? 'bg-[#007AFF] text-white shadow-sm dark:bg-[#0A84FF]'
                              : 'bg-zinc-900/[0.06] text-zinc-600 hover:bg-zinc-900/[0.1] dark:bg-white/[0.08] dark:text-zinc-300'
                          }`}
                        >
                          <PillIcon className="h-3 w-3" />
                          {k}
                        </button>
                      );
                    })}
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="mr-1 w-14 text-[10.5px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                      Biome
                    </span>
                    {NATURE_BIOMES.map((biome) => (
                      <button
                        key={biome}
                        type="button"
                        onClick={() => {
                          setNatureBiome(biome);
                          setNatureSpark(rollNature(natureKind, biome, natureRarity));
                        }}
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium transition-colors ${
                          natureBiome === biome
                            ? 'bg-zinc-900 text-white dark:bg-white dark:text-zinc-900'
                            : 'bg-zinc-900/[0.06] text-zinc-600 hover:bg-zinc-900/[0.1] dark:bg-white/[0.08] dark:text-zinc-300'
                        }`}
                      >
                        {biome}
                      </button>
                    ))}
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="mr-1 w-14 text-[10.5px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                      Rarity
                    </span>
                    {NATURE_RARITIES.map((rarity) => (
                      <button
                        key={rarity}
                        type="button"
                        onClick={() => {
                          setNatureRarity(rarity);
                          setNatureSpark(rollNature(natureKind, natureBiome, rarity));
                        }}
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium transition-colors ${
                          natureRarity === rarity
                            ? 'bg-zinc-900 text-white dark:bg-white dark:text-zinc-900'
                            : 'bg-zinc-900/[0.06] text-zinc-600 hover:bg-zinc-900/[0.1] dark:bg-white/[0.08] dark:text-zinc-300'
                        }`}
                      >
                        {rarity}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {(
                    [
                      {key: 'classification', label: labels.classification},
                      {key: 'habitat', label: 'Habitat'},
                      {key: 'behavior', label: labels.behavior},
                      {key: 'adaptation', label: 'Distinctive Adaptation'},
                      {key: 'role', label: 'Ecological Role'},
                      {key: 'threat', label: labels.threat},
                      {key: 'harvest', label: 'Harvest / Utility'},
                    ] as const
                  ).map((item) => (
                    <div
                      key={item.key}
                      className={`rounded-2xl border border-white/55 bg-white/64 p-4 dark:border-white/14 dark:bg-zinc-900/58 ${
                        item.key === 'harvest' ? 'sm:col-span-2' : ''
                      }`}
                    >
                      <div className="mb-1 flex items-center justify-between">
                        <span className="text-[11px] font-semibold uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
                          {item.label}
                        </span>
                        <div className="flex gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              const next = rollNature(natureSpark.kind, natureBiome, natureRarity);
                              setNatureSpark((prev) => ({
                                ...prev,
                                [item.key]: next[item.key],
                                ...(item.key === 'habitat' ? {biome: next.biome} : {}),
                              }));
                            }}
                            aria-label={`Reroll ${item.label}`}
                            className="glass-icon-btn h-6 w-6"
                          >
                            <RefreshCw className="h-3 w-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => toggleLock(`nature-${item.key}`)}
                            title={lockedFields[`nature-${item.key}`] ? 'Unlock trait' : 'Lock trait'}
                            aria-label={`Lock ${item.label}`}
                            className={`glass-icon-btn h-6 w-6 ${lockedFields[`nature-${item.key}`] ? '!text-[#007AFF] dark:!text-[#5AC8FA]' : ''}`}
                          >
                            {lockedFields[`nature-${item.key}`] ? <Lock className="h-3 w-3" /> : <Unlock className="h-3 w-3" />}
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              toggleSaveIdea(`${natureSpark.kind}: ${natureSpark.name} (${item.label}) — ${natureSpark[item.key]}`)
                            }
                            aria-label={`Save ${item.label}`}
                            className="glass-icon-btn h-6 w-6"
                          >
                            <Bookmark className="h-3 w-3" />
                          </button>
                        </div>
                      </div>
                      <p className="text-sm leading-relaxed text-zinc-900 dark:text-zinc-50">
                        {natureSpark[item.key]}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            );
          })()}

          {/* ===== MATERIALS & RESOURCES GENERATOR ===== */}
          {tab === 'materials' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <Gem className="h-4 w-4 text-amber-600 dark:text-amber-400" />
                  <h3
                    className="text-xl font-semibold text-zinc-900 dark:text-zinc-50"
                    style={{fontFamily: 'var(--font-display)'}}
                  >
                    {materialSpark.name}
                  </h3>
                  <span className="rounded-full bg-amber-500/12 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800 dark:bg-amber-400/15 dark:text-amber-300">
                    {materialSpark.category} · {materialSpark.rarity}
                  </span>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const summary = `${materialSpark.name} (${materialSpark.category}, ${materialSpark.rarity}). Origin: ${materialSpark.origin}. Appearance: ${materialSpark.appearance}. Properties: ${materialSpark.properties}. Uses: ${materialSpark.uses}. Drawback: ${materialSpark.drawback}. Rumor: ${materialSpark.rumor}.`;
                      handleCopy(summary, 'mat-all');
                    }}
                    className="glass-btn px-3 py-1.5 text-xs font-medium"
                  >
                    {copiedKey === 'mat-all' ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
                    Copy
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      toggleSaveIdea(
                        `Material: ${materialSpark.name} — ${materialSpark.category} (${materialSpark.rarity}) · ${materialSpark.properties}`
                      )
                    }
                    className="glass-btn px-3 py-1.5 text-xs font-medium"
                  >
                    <Bookmark className="h-3.5 w-3.5" />
                    Save
                  </button>
                  {onCreateWorldEntryFromGenerator && (
                    <button
                      type="button"
                      onClick={() =>
                        onCreateWorldEntryFromGenerator({
                          kind: 'material',
                          name: materialSpark.name,
                          subtype: materialSpark.category,
                          rarity: materialSpark.rarity,
                          origin: materialSpark.origin,
                          summary: materialSpark.appearance,
                          properties: `${materialSpark.properties}. Uses: ${materialSpark.uses}`,
                          costOrDrawback: materialSpark.drawback,
                          notes: materialSpark.rumor,
                          tags: [materialSpark.category, materialSpark.rarity, 'Generated'],
                          color: '#a16207',
                          pinned: false,
                        })
                      }
                      className="glass-btn px-3 py-1.5 text-xs font-medium"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      World DB
                    </button>
                  )}
                  {onCreateNoteFromGenerator && (
                    <button
                      type="button"
                      onClick={() =>
                        onCreateNoteFromGenerator(
                          materialSpark.name,
                          `<h2>${escapeHtmlBasic(materialSpark.name)}</h2><p><em>${escapeHtmlBasic(materialSpark.category)} · ${escapeHtmlBasic(materialSpark.rarity)}</em></p><ul><li><strong>Origin:</strong> ${escapeHtmlBasic(materialSpark.origin)}</li><li><strong>Appearance:</strong> ${escapeHtmlBasic(materialSpark.appearance)}</li><li><strong>Properties:</strong> ${escapeHtmlBasic(materialSpark.properties)}</li><li><strong>Crafting Uses:</strong> ${escapeHtmlBasic(materialSpark.uses)}</li><li><strong>Drawback / Scarcity:</strong> ${escapeHtmlBasic(materialSpark.drawback)}</li><li><strong>Rumor:</strong> ${escapeHtmlBasic(materialSpark.rumor)}</li></ul>`
                        )
                      }
                      className="glass-btn px-3 py-1.5 text-xs font-medium"
                    >
                      <FilePlus2 className="h-3.5 w-3.5" />
                      Note
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      const rolled = rollMaterial(materialCategory);
                      setMaterialSpark((prev) => ({
                        name: lockedFields['mat-name'] ? prev.name : rolled.name,
                        category: lockedFields['mat-origin'] ? prev.category : rolled.category,
                        rarity: lockedFields['mat-rarity'] ? prev.rarity : rolled.rarity,
                        origin: lockedFields['mat-origin'] ? prev.origin : rolled.origin,
                        appearance: lockedFields['mat-appearance']
                          ? prev.appearance
                          : rolled.appearance,
                        properties: lockedFields['mat-properties']
                          ? prev.properties
                          : rolled.properties,
                        uses: lockedFields['mat-uses'] ? prev.uses : rolled.uses,
                        drawback: lockedFields['mat-drawback'] ? prev.drawback : rolled.drawback,
                        rumor: lockedFields['mat-rumor'] ? prev.rumor : rolled.rumor,
                      }));
                    }}
                    className="glass-btn-primary px-4 py-1.5 text-xs font-medium"
                  >
                    <Dices className="h-3.5 w-3.5" />
                    Roll Material
                  </button>
                </div>
              </div>

              {/* Category Filter Pills */}
              <div className="flex flex-wrap items-center gap-1.5">
                {MATERIAL_CATEGORIES.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => {
                      setMaterialCategory(cat);
                      setMaterialSpark(rollMaterial(cat));
                    }}
                    className={`rounded-full px-3 py-1 text-[11.5px] font-medium transition-colors ${
                      materialCategory === cat
                        ? 'bg-zinc-900 text-white dark:bg-white dark:text-zinc-900'
                        : 'bg-zinc-900/[0.06] text-zinc-600 hover:bg-zinc-900/[0.1] dark:bg-white/[0.08] dark:text-zinc-300'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {(
                  [
                    {key: 'origin', label: 'Source / Origin'},
                    {key: 'appearance', label: 'Physical Appearance'},
                    {key: 'properties', label: 'Key Properties'},
                    {key: 'uses', label: 'Crafting Uses'},
                    {key: 'drawback', label: 'Drawback / Scarcity'},
                    {key: 'rumor', label: 'Trade Rumor'},
                  ] as const
                ).map((item) => (
                  <div
                    key={item.key}
                    className="rounded-2xl border border-white/55 bg-white/64 p-4 dark:border-white/14 dark:bg-zinc-900/58"
                  >
                    <div className="mb-1 flex items-center justify-between">
                      <span className="text-[11px] font-semibold uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
                        {item.label}
                      </span>
                      <div className="flex gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            const next = rollMaterial(materialCategory);
                            setMaterialSpark((prev) => ({...prev, [item.key]: next[item.key]}));
                          }}
                          aria-label={`Reroll ${item.label}`}
                          className="glass-icon-btn h-6 w-6"
                        >
                          <RefreshCw className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => toggleLock(`mat-${item.key}`)}
                          title={lockedFields[`mat-${item.key}`] ? 'Unlock trait' : 'Lock trait'}
                          aria-label={`Lock ${item.label}`}
                          className={`glass-icon-btn h-6 w-6 ${lockedFields[`mat-${item.key}`] ? '!text-[#007AFF] dark:!text-[#5AC8FA]' : ''}`}
                        >
                          {lockedFields[`mat-${item.key}`] ? <Lock className="h-3 w-3" /> : <Unlock className="h-3 w-3" />}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            toggleSaveIdea(
                              `Material: ${materialSpark.name} (${item.label}) — ${materialSpark[item.key]}`
                            )
                          }
                          aria-label={`Save ${item.label}`}
                          className="glass-icon-btn h-6 w-6"
                        >
                          <Bookmark className="h-3 w-3" />
                        </button>
                      </div>
                    </div>
                    <p className="text-sm leading-relaxed text-zinc-900 dark:text-zinc-50">
                      {materialSpark[item.key]}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ===== SCENE & DIALOGUE PROMPTS ===== */}
          {tab === 'scenes' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap gap-1.5">
                  {SCENE_TONES.map((tone) => (
                    <button
                      key={tone}
                      type="button"
                      onClick={() => {
                        setSceneTone(tone);
                        const pool =
                          tone === 'All'
                            ? SCENE_PROMPTS
                            : SCENE_PROMPTS.filter((s) => s.tone === tone);
                        setScenePrompt(pickRandom(pool));
                      }}
                      className={`rounded-full px-3 py-1 text-[11.5px] font-medium transition-colors ${
                        sceneTone === tone
                          ? 'bg-zinc-900 text-white dark:bg-white dark:text-zinc-900'
                          : 'bg-zinc-900/[0.06] text-zinc-600 hover:bg-zinc-900/[0.1] dark:bg-white/[0.08] dark:text-zinc-300'
                      }`}
                    >
                      {tone}
                    </button>
                  ))}
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const text = `[${scenePrompt.tone}] ${scenePrompt.situation} Conflict: ${scenePrompt.conflict} Subtext: ${scenePrompt.subtext} Beat: ${scenePrompt.beat} Complication: ${scenePrompt.complication}`;
                      handleCopy(text, 'scene-all');
                    }}
                    className="glass-btn px-3.5 py-1.5 text-xs font-medium"
                  >
                    {copiedKey === 'scene-all' ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
                    Copy
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      toggleSaveIdea(
                        `Scene (${scenePrompt.tone}): ${scenePrompt.situation} — ${scenePrompt.complication}`
                      )
                    }
                    className="glass-btn px-3.5 py-1.5 text-xs font-medium"
                  >
                    <Bookmark className="h-3.5 w-3.5" />
                    Save
                  </button>
                  {onCreateNoteFromGenerator && (
                    <button
                      type="button"
                      onClick={() =>
                        onCreateNoteFromGenerator(
                          `Scene — ${scenePrompt.tone}`,
                          `<h2>${escapeHtmlBasic(scenePrompt.tone)} Scene Prompt</h2><p>${escapeHtmlBasic(scenePrompt.situation)}</p><ul><li><strong>Conflict:</strong> ${escapeHtmlBasic(scenePrompt.conflict)}</li><li><strong>Subtext:</strong> ${escapeHtmlBasic(scenePrompt.subtext)}</li><li><strong>Physical Beat:</strong> ${escapeHtmlBasic(scenePrompt.beat)}</li><li><strong>Complication:</strong> ${escapeHtmlBasic(scenePrompt.complication)}</li></ul>`
                        )
                      }
                      className="glass-btn px-3.5 py-1.5 text-xs font-medium"
                    >
                      <FilePlus2 className="h-3.5 w-3.5" />
                      Note
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      const pool =
                        sceneTone === 'All'
                          ? SCENE_PROMPTS
                          : SCENE_PROMPTS.filter((s) => s.tone === sceneTone);
                      setScenePrompt(pickRandom(pool));
                    }}
                    className="glass-btn-primary px-4 py-1.5 text-xs font-medium"
                  >
                    <Dices className="h-3.5 w-3.5" />
                    Roll Scene
                  </button>
                </div>
              </div>

              <div className="rounded-3xl border border-white/60 bg-white/70 p-5 shadow-sm dark:border-white/15 dark:bg-zinc-900/66">
                <span className="text-xs font-semibold text-[#007AFF] dark:text-[#5AC8FA]">
                  {scenePrompt.tone}
                </span>
                <p
                  className="mt-1.5 text-lg font-medium leading-relaxed text-zinc-900 dark:text-zinc-50"
                  style={{fontFamily: 'var(--font-display)'}}
                >
                  {scenePrompt.situation}
                </p>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {(
                  [
                    {label: 'Core Conflict', value: scenePrompt.conflict},
                    {label: 'Subtext / Hidden Agenda', value: scenePrompt.subtext},
                    {label: 'Physical Beat', value: scenePrompt.beat},
                    {label: 'Complication / Turn', value: scenePrompt.complication},
                  ] as const
                ).map((item) => (
                  <div
                    key={item.label}
                    className="rounded-2xl border border-white/55 bg-white/64 p-4 dark:border-white/14 dark:bg-zinc-900/58"
                  >
                    <span className="text-[11px] font-semibold uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
                      {item.label}
                    </span>
                    <p className="mt-1 text-sm leading-relaxed text-zinc-900 dark:text-zinc-50">
                      {item.value}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ===== FACTIONS & GUILDS ===== */}
          {tab === 'factions' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Shield className="h-4 w-4 text-[#007AFF] dark:text-[#5AC8FA]" />
                  <h3
                    className="text-xl font-semibold text-zinc-900 dark:text-zinc-50"
                    style={{fontFamily: 'var(--font-display)'}}
                  >
                    {factionSpark.name}
                  </h3>
                  <button
                    type="button"
                    onClick={() =>
                      setFactionSpark((f) => ({
                        ...f,
                        name: rollPresetName(
                          Math.random() > 0.35 ? 'preset-factions' : 'preset-houses',
                          'Bellwardens'
                        ),
                      }))
                    }
                    title="Reroll faction name"
                    aria-label="Reroll faction name"
                    className="glass-icon-btn h-7 w-7"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                  </button>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const summary = `${factionSpark.name} — ${factionSpark.archetype}. Public Goal: ${factionSpark.publicGoal}. Secret Agenda: ${factionSpark.secretAgenda}. Emblem: ${factionSpark.emblem}. Internal Rift: ${factionSpark.rift}. Weakness: ${factionSpark.weakness}`;
                      handleCopy(summary, 'faction-all');
                    }}
                    className="glass-btn px-3.5 py-1.5 text-xs font-medium"
                  >
                    {copiedKey === 'faction-all' ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
                    Copy All
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      toggleSaveIdea(
                        `${factionSpark.name}: ${factionSpark.archetype} · Secret: ${factionSpark.secretAgenda}`
                      )
                    }
                    className="glass-btn px-3.5 py-1.5 text-xs font-medium"
                  >
                    <Bookmark className="h-3.5 w-3.5" />
                    Save
                  </button>
                  {onCreateNoteFromGenerator && (
                    <button
                      type="button"
                      onClick={() =>
                        onCreateNoteFromGenerator(
                          factionSpark.name,
                          `<h2>${escapeHtmlBasic(factionSpark.name)}</h2><ul><li><strong>Archetype:</strong> ${escapeHtmlBasic(factionSpark.archetype)}</li><li><strong>Public Goal:</strong> ${escapeHtmlBasic(factionSpark.publicGoal)}</li><li><strong>Secret Agenda:</strong> ${escapeHtmlBasic(factionSpark.secretAgenda)}</li><li><strong>Emblem:</strong> ${escapeHtmlBasic(factionSpark.emblem)}</li><li><strong>Internal Rift:</strong> ${escapeHtmlBasic(factionSpark.rift)}</li><li><strong>Weakness:</strong> ${escapeHtmlBasic(factionSpark.weakness)}</li></ul>`
                        )
                      }
                      className="glass-btn px-3.5 py-1.5 text-xs font-medium"
                    >
                      <FilePlus2 className="h-3.5 w-3.5" />
                      Note
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() =>
                      setFactionSpark((prev) => ({
                        name: lockedFields['faction-name']
                          ? prev.name
                          : rollPresetName(
                              Math.random() > 0.35 ? 'preset-factions' : 'preset-houses',
                              'Bellwardens'
                            ),
                        archetype: lockedFields['faction-archetype']
                          ? prev.archetype
                          : pickRandom(FACTION_GENERATOR.archetypes),
                        publicGoal: lockedFields['faction-publicGoal']
                          ? prev.publicGoal
                          : pickRandom(FACTION_GENERATOR.publicGoals),
                        secretAgenda: lockedFields['faction-secretAgenda']
                          ? prev.secretAgenda
                          : pickRandom(FACTION_GENERATOR.secretAgendas),
                        emblem: lockedFields['faction-emblem']
                          ? prev.emblem
                          : pickRandom(FACTION_GENERATOR.emblems),
                        rift: lockedFields['faction-rift']
                          ? prev.rift
                          : pickRandom(FACTION_GENERATOR.rifts),
                        weakness: lockedFields['faction-weakness']
                          ? prev.weakness
                          : pickRandom(FACTION_GENERATOR.weaknesses),
                      }))
                    }
                    className="glass-btn-primary px-4 py-1.5 text-xs font-medium"
                  >
                    <Dices className="h-3.5 w-3.5" />
                    Roll Faction
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {(
                  [
                    {key: 'archetype', label: 'Archetype', pool: FACTION_GENERATOR.archetypes},
                    {key: 'publicGoal', label: 'Public Goal', pool: FACTION_GENERATOR.publicGoals},
                    {key: 'secretAgenda', label: 'Secret Agenda', pool: FACTION_GENERATOR.secretAgendas},
                    {key: 'emblem', label: 'Emblem / Tell', pool: FACTION_GENERATOR.emblems},
                    {key: 'rift', label: 'Internal Rift', pool: FACTION_GENERATOR.rifts},
                    {key: 'weakness', label: 'Weakness / Leverage', pool: FACTION_GENERATOR.weaknesses},
                  ] as const
                ).map((item) => (
                  <div
                    key={item.key}
                    className="rounded-2xl border border-white/55 bg-white/64 p-4 dark:border-white/14 dark:bg-zinc-900/58"
                  >
                    <div className="mb-1 flex items-center justify-between">
                      <span className="text-[11px] font-semibold uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
                        {item.label}
                      </span>
                      <div className="flex gap-1">
                        <button
                          type="button"
                          onClick={() =>
                            setFactionSpark((prev) => ({...prev, [item.key]: pickRandom([...item.pool])}))
                          }
                          aria-label={`Reroll ${item.label}`}
                          className="glass-icon-btn h-6 w-6"
                        >
                          <RefreshCw className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => toggleLock(`faction-${item.key}`)}
                          title={lockedFields[`faction-${item.key}`] ? 'Unlock trait' : 'Lock trait when rolling'}
                          aria-label={lockedFields[`faction-${item.key}`] ? `Unlock ${item.label}` : `Lock ${item.label}`}
                          className={`glass-icon-btn h-6 w-6 ${lockedFields[`faction-${item.key}`] ? '!text-[#007AFF] dark:!text-[#5AC8FA]' : ''}`}
                        >
                          {lockedFields[`faction-${item.key}`] ? <Lock className="h-3 w-3" /> : <Unlock className="h-3 w-3" />}
                        </button>
                        <button
                          type="button"
                          onClick={() => toggleSaveIdea(`${factionSpark.name} (${item.label}): ${factionSpark[item.key]}`)}
                          aria-label={`Save ${item.label}`}
                          className="glass-icon-btn h-6 w-6"
                        >
                          <Bookmark className="h-3 w-3" />
                        </button>
                      </div>
                    </div>
                    <p className="text-sm leading-relaxed text-zinc-900 dark:text-zinc-50">
                      {factionSpark[item.key]}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ===== RELICS, ITEMS & SPELLS ===== */}
          {tab === 'relics' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="flex items-center gap-1.5 text-xs text-zinc-600 dark:text-zinc-300/80">
                  <Wand2 className="h-3.5 w-3.5 text-[#007AFF] dark:text-[#5AC8FA]" />
                  Balanced magic items, relics, and spell concepts with built-in costs.
                </p>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const summary = `Form: ${relicSpark.form}. Effect: ${relicSpark.effect}. Trigger: ${relicSpark.trigger}. Cost/Drawback: ${relicSpark.drawback}. Tell: ${relicSpark.tell}. Origin: ${relicSpark.origin}`;
                      handleCopy(summary, 'relic-all');
                    }}
                    className="glass-btn px-3.5 py-1.5 text-xs font-medium"
                  >
                    {copiedKey === 'relic-all' ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
                    Copy All
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      toggleSaveIdea(
                        `Relic: ${relicSpark.form} — ${relicSpark.effect} (Cost: ${relicSpark.drawback})`
                      )
                    }
                    className="glass-btn px-3.5 py-1.5 text-xs font-medium"
                  >
                    <Bookmark className="h-3.5 w-3.5" />
                    Save
                  </button>
                  {onCreateWorldEntryFromGenerator && (
                    <button
                      type="button"
                      onClick={() =>
                        onCreateWorldEntryFromGenerator({
                          kind: 'spell',
                          name: relicSpark.form,
                          subtype: 'Relic / Spell',
                          rarity: 'Rare',
                          origin: relicSpark.origin,
                          summary: relicSpark.effect,
                          properties: `Trigger: ${relicSpark.trigger}. Tell: ${relicSpark.tell}`,
                          costOrDrawback: relicSpark.drawback,
                          tags: ['Relic', 'Generated'],
                          color: '#7c4a9c',
                          pinned: false,
                        })
                      }
                      className="glass-btn px-3.5 py-1.5 text-xs font-medium"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      World DB
                    </button>
                  )}
                  {onCreateNoteFromGenerator && (
                    <button
                      type="button"
                      onClick={() =>
                        onCreateNoteFromGenerator(
                          relicSpark.form,
                          `<h2>${escapeHtmlBasic(relicSpark.form)}</h2><ul><li><strong>Effect:</strong> ${escapeHtmlBasic(relicSpark.effect)}</li><li><strong>Trigger:</strong> ${escapeHtmlBasic(relicSpark.trigger)}</li><li><strong>Cost / Drawback:</strong> ${escapeHtmlBasic(relicSpark.drawback)}</li><li><strong>Visual Tell:</strong> ${escapeHtmlBasic(relicSpark.tell)}</li><li><strong>Origin:</strong> ${escapeHtmlBasic(relicSpark.origin)}</li></ul>`
                        )
                      }
                      className="glass-btn px-3.5 py-1.5 text-xs font-medium"
                    >
                      <FilePlus2 className="h-3.5 w-3.5" />
                      Note
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() =>
                      setRelicSpark((prev) => ({
                        form: lockedFields['relic-form']
                          ? prev.form
                          : pickRandom(RELIC_GENERATOR.forms),
                        effect: lockedFields['relic-effect']
                          ? prev.effect
                          : pickRandom(RELIC_GENERATOR.effects),
                        trigger: lockedFields['relic-trigger']
                          ? prev.trigger
                          : pickRandom(RELIC_GENERATOR.triggers),
                        drawback: lockedFields['relic-drawback']
                          ? prev.drawback
                          : pickRandom(RELIC_GENERATOR.drawbacks),
                        tell: lockedFields['relic-tell']
                          ? prev.tell
                          : pickRandom(RELIC_GENERATOR.tells),
                        origin: lockedFields['relic-origin']
                          ? prev.origin
                          : pickRandom(RELIC_GENERATOR.origins),
                      }))
                    }
                    className="glass-btn-primary px-4 py-1.5 text-xs font-medium"
                  >
                    <Dices className="h-3.5 w-3.5" />
                    Roll Relic
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {(
                  [
                    {key: 'form', label: 'Vessel / Form', pool: RELIC_GENERATOR.forms},
                    {key: 'effect', label: 'Core Effect', pool: RELIC_GENERATOR.effects},
                    {key: 'trigger', label: 'Trigger / Method', pool: RELIC_GENERATOR.triggers},
                    {key: 'drawback', label: 'Cost / Drawback', pool: RELIC_GENERATOR.drawbacks},
                    {key: 'tell', label: 'Visual Tell / Sign', pool: RELIC_GENERATOR.tells},
                    {key: 'origin', label: 'Origin / Rumor', pool: RELIC_GENERATOR.origins},
                  ] as const
                ).map((item) => (
                  <div
                    key={item.key}
                    className="rounded-2xl border border-white/55 bg-white/64 p-4 dark:border-white/14 dark:bg-zinc-900/58"
                  >
                    <div className="mb-1 flex items-center justify-between">
                      <span className="text-[11px] font-semibold uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
                        {item.label}
                      </span>
                      <div className="flex gap-1">
                        <button
                          type="button"
                          onClick={() =>
                            setRelicSpark((prev) => ({...prev, [item.key]: pickRandom([...item.pool])}))
                          }
                          aria-label={`Reroll ${item.label}`}
                          className="glass-icon-btn h-6 w-6"
                        >
                          <RefreshCw className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => toggleLock(`relic-${item.key}`)}
                          title={lockedFields[`relic-${item.key}`] ? 'Unlock trait' : 'Lock trait when rolling'}
                          aria-label={lockedFields[`relic-${item.key}`] ? `Unlock ${item.label}` : `Lock ${item.label}`}
                          className={`glass-icon-btn h-6 w-6 ${lockedFields[`relic-${item.key}`] ? '!text-[#007AFF] dark:!text-[#5AC8FA]' : ''}`}
                        >
                          {lockedFields[`relic-${item.key}`] ? <Lock className="h-3 w-3" /> : <Unlock className="h-3 w-3" />}
                        </button>
                        <button
                          type="button"
                          onClick={() => toggleSaveIdea(`Relic (${item.label}): ${relicSpark[item.key]}`)}
                          aria-label={`Save ${item.label}`}
                          className="glass-icon-btn h-6 w-6"
                        >
                          <Bookmark className="h-3 w-3" />
                        </button>
                      </div>
                    </div>
                    <p className="text-sm leading-relaxed text-zinc-900 dark:text-zinc-50">
                      {relicSpark[item.key]}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ===== PLOT TWISTS ===== */}
          {tab === 'twists' && (
            <div className="space-y-5">
              {/* Random Spotlight Card */}
              <div className="rounded-3xl border border-white/60 bg-white/70 p-5 shadow-sm dark:border-white/15 dark:bg-zinc-900/66">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[#007AFF] dark:text-[#5AC8FA]">
                    {spotlightTwist.category}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => toggleSaveIdea(spotlightTwist.text)}
                      className="glass-btn px-2.5 py-1 text-xs"
                    >
                      {savedIdeas.includes(spotlightTwist.text) ? (
                        <BookmarkCheck className="h-3.5 w-3.5 text-amber-500" />
                      ) : (
                        <Bookmark className="h-3.5 w-3.5" />
                      )}
                      Save
                    </button>
                    <button
                      type="button"
                      onClick={() => setSpotlightTwist(pickRandom(filteredTwists.length > 0 ? filteredTwists : PLOT_TWISTS))}
                      className="glass-btn-primary px-3.5 py-1 text-xs font-medium"
                    >
                      <Dices className="h-3.5 w-3.5" />
                      Roll Twist
                    </button>
                  </div>
                </div>
                <p
                  className="text-lg font-medium leading-relaxed text-zinc-900 dark:text-zinc-50"
                  style={{fontFamily: 'var(--font-display)'}}
                >
                  {spotlightTwist.text}
                </p>
              </div>

              {/* Filters & Search */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap gap-1.5">
                  {TWIST_CATEGORIES.map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setTwistCat(cat)}
                      className={`rounded-full px-3 py-1 text-[11.5px] font-medium transition-colors ${
                        twistCat === cat
                          ? 'bg-zinc-900 text-white dark:bg-white dark:text-zinc-900'
                          : 'bg-zinc-900/[0.06] text-zinc-600 hover:bg-zinc-900/[0.1] dark:bg-white/[0.08] dark:text-zinc-300'
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
                <div className="relative w-52">
                  <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-500" />
                  <input
                    type="text"
                    value={twistQuery}
                    onChange={(e) => setTwistQuery(e.target.value)}
                    placeholder="Filter twists..."
                    className="glass-input w-full py-1.5 pl-8 pr-6 text-xs outline-none"
                  />
                </div>
              </div>

              {/* Browse All Matching Twists */}
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {filteredTwists.slice(0, twistVisibleLimit).map((item, idx) => {
                  const saved = savedIdeas.includes(item.text);
                  return (
                    <article
                      key={idx}
                      className="flex flex-col justify-between gap-2 rounded-2xl border border-white/50 bg-white/58 p-4 dark:border-white/12 dark:bg-zinc-900/52"
                    >
                      <div>
                        <span className="text-[10.5px] font-semibold uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
                          {item.category}
                        </span>
                        <p className="mt-1 text-[13px] leading-relaxed text-zinc-800 dark:text-zinc-100">
                          {item.text}
                        </p>
                      </div>
                      <div className="flex justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => handleCopy(item.text, `tw-${idx}`)}
                          aria-label="Copy twist"
                          className="glass-icon-btn h-7 w-7"
                        >
                          {copiedKey === `tw-${idx}` ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
                        </button>
                        <button
                          type="button"
                          onClick={() => toggleSaveIdea(item.text)}
                          aria-label="Save twist"
                          className={`glass-icon-btn h-7 w-7 ${saved ? '!text-amber-500' : ''}`}
                        >
                          {saved ? <BookmarkCheck className="h-3.5 w-3.5" /> : <Bookmark className="h-3.5 w-3.5" />}
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
              {filteredTwists.length > twistVisibleLimit && (
                <div className="flex justify-center pt-1">
                  <button
                    type="button"
                    onClick={() => setTwistVisibleLimit((prev) => prev + 60)}
                    className="glass-btn px-4 py-1.5 text-xs font-medium"
                  >
                    Show more ({filteredTwists.length - twistVisibleLimit} remaining)
                  </button>
                </div>
              )}
            </div>
          )}

          {/* ===== SENSORY GENERATOR ===== */}
          {tab === 'sensory' && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap gap-1.5">
                  {SENSORY_ENVS.map((env) => (
                    <button
                      key={env}
                      type="button"
                      onClick={() => {
                        setSensoryEnv(env);
                        setSensoryIdx(0);
                      }}
                      className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors ${
                        sensoryEnv === env
                          ? 'bg-zinc-900 text-white dark:bg-white dark:text-zinc-900'
                          : 'bg-zinc-900/[0.06] text-zinc-600 hover:bg-zinc-900/[0.1] dark:bg-white/[0.08] dark:text-zinc-300'
                      }`}
                    >
                      {env}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => setSensoryIdx((i) => i + 1)}
                  className="glass-btn-primary px-4 py-1.5 text-xs font-medium"
                >
                  <Dices className="h-3.5 w-3.5" />
                  Next Scene
                </button>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {(
                  [
                    {key: 'sight', label: 'Sight'},
                    {key: 'sound', label: 'Sound'},
                    {key: 'smell', label: 'Smell'},
                    {key: 'taste', label: 'Taste'},
                    {key: 'touch', label: 'Touch'},
                  ] as const
                ).map(({key, label}) => {
                  const value = activeSensoryBundle[key];
                  return (
                    <div
                      key={key}
                      className={`rounded-2xl border border-white/55 bg-white/64 p-4 dark:border-white/14 dark:bg-zinc-900/58 ${
                        key === 'touch' ? 'sm:col-span-2' : ''
                      }`}
                    >
                      <div className="mb-1 flex items-center justify-between">
                        <span className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
                          <Eye className="h-3.5 w-3.5" />
                          {label}
                        </span>
                        <div className="flex gap-1">
                          <button
                            type="button"
                            onClick={() => handleCopy(value, `s-${key}`)}
                            aria-label={`Copy ${label}`}
                            className="glass-icon-btn h-6 w-6"
                          >
                            {copiedKey === `s-${key}` ? <Check className="h-3 w-3 text-emerald-500" /> : <Copy className="h-3 w-3" />}
                          </button>
                          <button
                            type="button"
                            onClick={() => toggleSaveIdea(`${sensoryEnv} (${label}): ${value}`)}
                            aria-label={`Save ${label}`}
                            className="glass-icon-btn h-6 w-6"
                          >
                            <Bookmark className="h-3 w-3" />
                          </button>
                        </div>
                      </div>
                      <p className="text-sm leading-relaxed text-zinc-900 dark:text-zinc-50">
                        {value}
                      </p>
                    </div>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() => {
                  const bundle = `${sensoryEnv}: Sight—${activeSensoryBundle.sight}. Sound—${activeSensoryBundle.sound}. Smell—${activeSensoryBundle.smell}. Taste—${activeSensoryBundle.taste}. Touch—${activeSensoryBundle.touch}.`;
                  handleCopy(bundle, 'sensory-all');
                }}
                className="glass-btn px-4 py-2 text-xs font-medium"
              >
                <Copy className="h-3.5 w-3.5" />
                Copy Full Sensory Bundle
              </button>
            </div>
          )}

          {/* ===== CHARACTER SPARKS ===== */}
          {tab === 'characters' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs text-zinc-600 dark:text-zinc-300/80">
                  Roll a layered character seed, then send it straight to your Character Directory.
                </p>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      setCharSpark({
                        goal: pickRandom(CHARACTER_SPARKS.goals),
                        flaw: pickRandom(CHARACTER_SPARKS.flaws),
                        secret: pickRandom(CHARACTER_SPARKS.secrets),
                        quirk: pickRandom(CHARACTER_SPARKS.quirks),
                      })
                    }
                    className="glass-btn px-4 py-1.5 text-xs font-medium"
                  >
                    <Dices className="h-3.5 w-3.5" />
                    Roll New
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onCreateCharacterFromSpark({
                        name: generatedNames[0] || 'New Character',
                        goals: charSpark.goal,
                        personality: `Flaw: ${charSpark.flaw}\nQuirk: ${charSpark.quirk}`,
                        backstory: `Secret: ${charSpark.secret}`,
                      })
                    }
                    className="glass-btn-primary px-4 py-1.5 text-xs font-medium"
                  >
                    <UserPlus className="h-3.5 w-3.5" />
                    Create Character
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {(
                  [
                    {label: 'Goal', value: charSpark.goal, key: 'goal'},
                    {label: 'Flaw', value: charSpark.flaw, key: 'flaw'},
                    {label: 'Secret', value: charSpark.secret, key: 'secret'},
                    {label: 'Quirk', value: charSpark.quirk, key: 'quirk'},
                  ] as const
                ).map((item) => (
                  <div
                    key={item.key}
                    className="rounded-2xl border border-white/55 bg-white/64 p-4 dark:border-white/14 dark:bg-zinc-900/58"
                  >
                    <span className="text-[11px] font-semibold uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
                      {item.label}
                    </span>
                    <p className="mt-1 text-sm leading-relaxed text-zinc-900 dark:text-zinc-50">
                      {item.value}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ===== WORLD SPARKS ===== */}
          {tab === 'world' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs text-zinc-600 dark:text-zinc-300/80">
                  Instant cultural details, artifacts, laws, rumors, and omens to deepen any setting.
                </p>
                <button
                  type="button"
                  onClick={() =>
                    setWorldSpark({
                      custom: pickRandom(WORLD_SPARKS.customs),
                      artifact: pickRandom(WORLD_SPARKS.artifacts),
                      rumor: pickRandom(WORLD_SPARKS.rumors),
                      law: pickRandom(WORLD_SPARKS.laws),
                      omen: pickRandom(WORLD_SPARKS.omens),
                    })
                  }
                  className="glass-btn-primary px-4 py-1.5 text-xs font-medium"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  Roll World Sparks
                </button>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {(
                  [
                    {label: 'Custom / Tradition', value: worldSpark.custom},
                    {label: 'Artifact / Relic', value: worldSpark.artifact},
                    {label: 'Local Rumor', value: worldSpark.rumor},
                    {label: 'Strange Law', value: worldSpark.law},
                    {label: 'Omen / Sign', value: worldSpark.omen},
                  ] as const
                ).map((item) => (
                  <div
                    key={item.label}
                    className="rounded-2xl border border-white/55 bg-white/64 p-4 dark:border-white/14 dark:bg-zinc-900/58"
                  >
                    <div className="mb-1 flex items-center justify-between">
                      <span className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
                        <Flame className="h-3 w-3" />
                        {item.label}
                      </span>
                      <button
                        type="button"
                        onClick={() => toggleSaveIdea(`${item.label}: ${item.value}`)}
                        className="glass-icon-btn h-6 w-6"
                        aria-label="Save spark"
                      >
                        <Bookmark className="h-3 w-3" />
                      </button>
                    </div>
                    <p className="text-sm leading-relaxed text-zinc-900 dark:text-zinc-50">
                      {item.value}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ===== SAVED IDEAS VAULT ===== */}
          {tab === 'saved' && (() => {
            const enrichedSaved = savedIdeas.map((text, idx) => ({
              text,
              idx,
              meta: detectIdeaCategory(text),
            }));
            const cats = Array.from(new Set(enrichedSaved.map((e) => e.meta.label)));
            const q = savedSearch.trim().toLowerCase();
            const visibleSaved = enrichedSaved.filter(
              (item) =>
                (savedCategory === 'All' || item.meta.label === savedCategory) &&
                (!q ||
                  item.text.toLowerCase().includes(q) ||
                  item.meta.label.toLowerCase().includes(q))
            );
            return (
              <div className="space-y-4">
                {savedIdeas.length > 0 && (
                  <div className="space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="relative min-w-[200px] flex-1 max-w-sm">
                        <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-500" />
                        <input
                          type="text"
                          value={savedSearch}
                          onChange={(e) => setSavedSearch(e.target.value)}
                          placeholder="Search saved ideas..."
                          className="glass-input w-full py-1.5 pl-8 pr-6 text-xs outline-none"
                        />
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            const md = visibleSaved
                              .map((item) => `- **${item.meta.label}:** ${item.text}`)
                              .join('\n');
                            handleCopy(md, 'saved-md');
                          }}
                          className="glass-btn px-3 py-1.5 text-xs font-medium"
                        >
                          {copiedKey === 'saved-md' ? (
                            <Check className="h-3.5 w-3.5 text-emerald-500" />
                          ) : (
                            <Copy className="h-3.5 w-3.5" />
                          )}
                          Copy Markdown
                        </button>
                        {onCreateNoteFromGenerator && (
                          <button
                            type="button"
                            onClick={() => {
                              const items = visibleSaved
                                .map(
                                  (i) =>
                                    `<li><strong>${escapeHtmlBasic(i.meta.label)}:</strong> ${escapeHtmlBasic(i.text)}</li>`
                                )
                                .join('');
                              onCreateNoteFromGenerator(
                                'Saved Ideas Collection',
                                `<h2>Saved Ideas</h2><ul>${items}</ul>`
                              );
                            }}
                            className="glass-btn px-3 py-1.5 text-xs font-medium"
                          >
                            <FilePlus2 className="h-3.5 w-3.5" />
                            Export to Note
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      {['All', ...cats].map((cat) => (
                        <button
                          key={cat}
                          type="button"
                          onClick={() => setSavedCategory(cat)}
                          className={`rounded-full px-3 py-1 text-[11px] font-medium transition-colors ${
                            savedCategory === cat
                              ? 'bg-zinc-900 text-white dark:bg-white dark:text-zinc-900'
                              : 'bg-zinc-900/[0.06] text-zinc-600 hover:bg-zinc-900/[0.1] dark:bg-white/[0.08] dark:text-zinc-300'
                          }`}
                        >
                          {cat}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {savedIdeas.length === 0 ? (
                  <div className="py-16 text-center text-sm text-zinc-500 dark:text-zinc-400">
                    Bookmark any generated name, fauna, material, place, or plot twist and convert it straight into your book here.
                  </div>
                ) : visibleSaved.length === 0 ? (
                  <div className="py-12 text-center text-xs text-zinc-500 dark:text-zinc-400">
                    No saved ideas match that filter.
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {visibleSaved.map(({text, idx, meta}) => (
                      <div
                        key={`${text}-${idx}`}
                        className="flex flex-wrap items-start justify-between gap-3 rounded-2xl border border-white/55 bg-white/64 px-4 py-3 dark:border-white/14 dark:bg-zinc-900/58"
                      >
                        <div className="min-w-0 flex-1">
                          <span className="mb-1 inline-block rounded-full bg-[#007AFF]/10 px-2 py-0.5 text-[10px] font-semibold text-[#0058B8] dark:bg-[#5AC8FA]/15 dark:text-[#7DD3FC]">
                            {meta.label}
                          </span>
                          <p className="text-sm leading-relaxed text-zinc-900 dark:text-zinc-100">
                            {text}
                          </p>
                        </div>
                        <div className="flex shrink-0 flex-wrap items-center gap-1">
                          <button
                            type="button"
                            onClick={() => handleCopy(text, `sav-${idx}`)}
                            title="Copy idea"
                            aria-label="Copy saved idea"
                            className="glass-icon-btn h-7 w-7"
                          >
                            {copiedKey === `sav-${idx}` ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
                          </button>
                          {onCreateNoteFromGenerator && (
                            <button
                              type="button"
                              onClick={() =>
                                onCreateNoteFromGenerator(
                                  parseSavedTitle(text),
                                  `<h2>${escapeHtmlBasic(parseSavedTitle(text))}</h2><p>${escapeHtmlBasic(text)}</p>`
                                )
                              }
                              title="Convert to Note"
                              aria-label="Convert to Note"
                              className="glass-icon-btn h-7 w-7"
                            >
                              <FilePlus2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                          {onCreateWorldEntryFromGenerator && (
                            <button
                              type="button"
                              onClick={() =>
                                onCreateWorldEntryFromGenerator({
                                  kind: meta.kind ?? 'place',
                                  name: parseSavedTitle(text),
                                  subtype: meta.label,
                                  rarity: 'Uncommon',
                                  summary: text,
                                  tags: [meta.label, 'Saved Idea'],
                                  color:
                                    meta.kind === 'species'
                                      ? '#2e8b67'
                                      : meta.kind === 'material'
                                        ? '#a16207'
                                        : meta.kind === 'spell'
                                          ? '#7c4a9c'
                                          : '#b8761b',
                                  pinned: false,
                                })
                              }
                              title={`Send to World DB (${meta.kind ?? 'place'})`}
                              aria-label="Send to World DB"
                              className="glass-icon-btn h-7 w-7"
                            >
                              <Plus className="h-3.5 w-3.5" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() =>
                              onCreateCharacterFromSpark({
                                name: parseSavedTitle(text),
                                backstory: text,
                              })
                            }
                            title="Convert to Character"
                            aria-label="Convert to Character"
                            className="glass-icon-btn h-7 w-7"
                          >
                            <UserPlus className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onChangeSavedIdeas(savedIdeas.filter((_, i) => i !== idx))}
                            title="Remove saved idea"
                            aria-label="Remove saved idea"
                            className="glass-icon-btn h-7 w-7 hover:!text-red-500"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })()}
        </div>
      </div>

      {/* Custom Markov List Modal */}
      {listModal.open && (
        <div
          className="animate-glass-backdrop fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-sm"
          onClick={() => setListModal((m) => ({...m, open: false}))}
        >
          <form
            onSubmit={handleSaveCustomList}
            onClick={(e) => e.stopPropagation()}
            className="animate-glass-modal w-full max-w-md space-y-3.5 rounded-3xl border border-white/55 bg-white/96 p-5 shadow-2xl dark:border-white/15 dark:bg-zinc-900/96"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-semibold text-zinc-900 dark:text-zinc-50" style={{fontFamily: 'var(--font-display)'}}>
                {listModal.editId ? 'Edit Custom Name List' : 'New Custom Name List'}
              </h3>
              <button type="button" onClick={() => setListModal((m) => ({...m, open: false}))} className="glass-icon-btn h-7 w-7" aria-label="Close">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="grid grid-cols-[1fr_120px] gap-2">
              <input
                type="text"
                autoFocus
                value={listModal.name}
                onChange={(e) => setListModal((m) => ({...m, name: e.target.value}))}
                placeholder="List name (e.g. River Towns)"
                className="glass-input px-3 py-2 text-sm outline-none"
              />
              <select
                value={listModal.category}
                onChange={(e) =>
                  setListModal((m) => ({...m, category: e.target.value as MarkovListCategory}))
                }
                className="glass-input cursor-pointer px-2.5 py-2 text-xs outline-none"
              >
                <option value="Character" className="bg-white text-zinc-900 dark:bg-zinc-900 dark:text-zinc-100">Character</option>
                <option value="Place" className="bg-white text-zinc-900 dark:bg-zinc-900 dark:text-zinc-100">Place</option>
                <option value="Other" className="bg-white text-zinc-900 dark:bg-zinc-900 dark:text-zinc-100">Other</option>
              </select>
            </div>
            <label className="block text-xs text-zinc-600 dark:text-zinc-300">
              Seed names (one per line or comma-separated)
              <textarea
                rows={7}
                value={listModal.rawEntries}
                onChange={(e) => setListModal((m) => ({...m, rawEntries: e.target.value}))}
                placeholder={'Thalorien\nAelindra\nOakhaven\nMiravel\n...'}
                className="glass-input mt-1 w-full resize-none rounded-2xl px-3 py-2 text-xs outline-none"
              />
            </label>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setListModal((m) => ({...m, open: false}))} className="glass-btn px-4 py-1.5 text-xs font-medium">
                Cancel
              </button>
              <button type="submit" className="glass-btn-primary px-5 py-1.5 text-xs font-medium">
                Save & Generate
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
