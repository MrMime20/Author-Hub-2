import {useEffect, useMemo, useState} from 'react';
import {
  BookOpen,
  Database,
  LayoutTemplate,
  Plus,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import type {CharacterRole, WorldEntryCategory, WorldEntryKind} from '../types.ts';
import {
  addUserTemplate,
  deleteUserTemplate,
  getAllTemplates,
  type TemplateScope,
  type UnifiedTemplate,
} from '../utils/templates.ts';
import {ColorSwatchPicker} from './ColorSwatchPicker.tsx';

const TEMPLATE_SWATCHES = [
  '#007AFF',
  '#5856D6',
  '#AF52DE',
  '#FF2D55',
  '#FF9500',
  '#34C759',
  '#5AC8FA',
  '#8E8E93',
];

const BUILT_IN_WORLD_KINDS: Array<{id: WorldEntryKind; label: string}> = [
  {id: 'species', label: 'Species'},
  {id: 'material', label: 'Material'},
  {id: 'spell', label: 'Spell'},
  {id: 'place', label: 'Place'},
  {id: 'faction', label: 'Faction'},
  {id: 'item', label: 'Item'},
  {id: 'culture', label: 'Culture'},
];

const CHAR_ROLES: CharacterRole[] = [
  'Protagonist',
  'Deuteragonist',
  'Antagonist',
  'Supporting',
  'Mentor',
  'Minor',
  'Other',
];

export interface TemplatesModalProps {
  open: boolean;
  initialScope?: TemplateScope;
  customWorldCategories?: WorldEntryCategory[];
  onApplyTemplate: (template: UnifiedTemplate) => void;
  onClose: () => void;
}

export function TemplatesModal({
  open,
  initialScope = 'world',
  customWorldCategories = [],
  onApplyTemplate,
  onClose,
}: TemplatesModalProps) {
  const [scope, setScope] = useState<TemplateScope>(initialScope);
  const [templates, setTemplates] = useState<UnifiedTemplate[]>(() => getAllTemplates());
  const [creating, setCreating] = useState(false);

  // Create form state
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [color, setColor] = useState('#007AFF');
  const [worldKind, setWorldKind] = useState<WorldEntryKind>('spell');
  const [worldSubtype, setWorldSubtype] = useState('');
  const [worldRarity, setWorldRarity] = useState('');
  const [worldSummary, setWorldSummary] = useState('');
  const [worldProperties, setWorldProperties] = useState('');
  const [worldDrawback, setWorldDrawback] = useState('');
  const [worldTags, setWorldTags] = useState('');
  const [charRole, setCharRole] = useState<CharacterRole>('Supporting');
  const [charGoals, setCharGoals] = useState('');
  const [charPersonality, setCharPersonality] = useState('');
  const [bookCategory, setBookCategory] = useState('Fiction');
  const [bookWordGoal, setBookWordGoal] = useState('50000');

  useEffect(() => {
    if (open) {
      setScope(initialScope);
      setTemplates(getAllTemplates());
      setCreating(false);
    }
  }, [open, initialScope]);

  const worldKindOptions = useMemo(
    () => [
      ...BUILT_IN_WORLD_KINDS,
      ...customWorldCategories.map((c) => ({id: c.id, label: c.label})),
    ],
    [customWorldCategories]
  );

  const visible = useMemo(
    () => templates.filter((t) => t.scope === scope),
    [templates, scope]
  );

  if (!open) return null;

  const resetForm = () => {
    setName('');
    setDescription('');
    setWorldSubtype('');
    setWorldRarity('');
    setWorldSummary('');
    setWorldProperties('');
    setWorldDrawback('');
    setWorldTags('');
    setCharGoals('');
    setCharPersonality('');
    setBookCategory('Fiction');
    setBookWordGoal('50000');
  };

  const handleSaveNew = () => {
    const trimmed = name.trim();
    if (!trimmed) return;
    if (scope === 'world') {
      addUserTemplate({
        scope: 'world',
        name: trimmed,
        description: description.trim() || 'Custom World DB starter template',
        world: {
          kind: worldKind,
          subtype: worldSubtype.trim() || undefined,
          rarity: worldRarity.trim() || undefined,
          summary: worldSummary.trim() || undefined,
          properties: worldProperties.trim() || undefined,
          costOrDrawback: worldDrawback.trim() || undefined,
          tags: worldTags
            .split(',')
            .map((t) => t.trim())
            .filter(Boolean),
          color,
        },
      });
    } else if (scope === 'character') {
      addUserTemplate({
        scope: 'character',
        name: trimmed,
        description: description.trim() || 'Custom character starter template',
        character: {
          role: charRole,
          personality: charPersonality.trim() || undefined,
          goals: charGoals.trim() || undefined,
          accentColor: color,
        },
      });
    } else {
      addUserTemplate({
        scope: 'book',
        name: trimmed,
        description: description.trim() || 'Custom book starter template',
        book: {
          category: bookCategory.trim() || 'Fiction',
          status: 'Outlining',
          accentColor: color,
          wordGoal: Math.max(0, Number(bookWordGoal) || 0) || undefined,
          dailyWordGoal: 1000,
          starterFolders: [
            {
              name: 'Manuscript',
              notes: [{name: 'Chapter 1', content: '<p>Start writing here...</p>'}],
            },
            {
              name: 'Notes',
              notes: [{name: 'Overview', content: '<p>Outline your ideas...</p>'}],
            },
          ],
        },
      });
    }
    setTemplates(getAllTemplates());
    resetForm();
    setCreating(false);
  };

  const handleDelete = (id: string) => {
    deleteUserTemplate(id);
    setTemplates(getAllTemplates());
  };

  const scopeLabel = (s: TemplateScope) =>
    s === 'world' ? 'World DB' : s === 'character' ? 'Characters' : 'Books';

  const resolveKindLabel = (kind: WorldEntryKind) =>
    worldKindOptions.find((o) => o.id === kind)?.label ?? kind;

  return (
    <div
      className="animate-glass-backdrop fixed inset-0 z-[105] flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Starter Templates"
      onClick={onClose}
    >
      <div
        className="animate-glass-modal flex max-h-[85vh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl border border-white/55 bg-white/97 shadow-2xl dark:border-white/15 dark:bg-zinc-900/97"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-900/10 px-5 py-4 dark:border-white/10">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#007AFF]/14 text-[#0058B8] dark:bg-[#5AC8FA]/15 dark:text-[#5AC8FA]">
              <LayoutTemplate className="h-4 w-4" />
            </span>
            <div>
              <h2 className="text-sm font-bold text-zinc-900 dark:text-zinc-50">
                Starter Templates
              </h2>
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                Reusable prompts for World DB entries, custom categories, characters, and books
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setCreating((v) => !v)}
              className="glass-btn px-2.5 py-1 text-xs font-medium"
            >
              <Plus className="h-3.5 w-3.5" />
              {creating ? 'Cancel' : 'New Template'}
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="glass-icon-btn h-8 w-8"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Scope Tabs */}
        <div className="flex items-center gap-1 border-b border-zinc-900/8 px-5 py-2.5 dark:border-white/8">
          {(['world', 'character', 'book'] as TemplateScope[]).map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => {
                setScope(s);
                setCreating(false);
              }}
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-medium transition ${
                scope === s
                  ? 'bg-[#007AFF]/14 text-[#0058B8] dark:bg-[#5AC8FA]/20 dark:text-[#7DD3FC]'
                  : 'text-zinc-600 hover:bg-zinc-900/[0.05] dark:text-zinc-300 dark:hover:bg-white/[0.06]'
              }`}
            >
              {s === 'world' ? (
                <Database className="h-3.5 w-3.5" />
              ) : s === 'character' ? (
                <Users className="h-3.5 w-3.5" />
              ) : (
                <BookOpen className="h-3.5 w-3.5" />
              )}
              {scopeLabel(s)}
            </button>
          ))}
        </div>

        {/* Content */}
        <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-5">
          {creating && (
            <div className="space-y-3 rounded-2xl border border-[#007AFF]/30 bg-[#007AFF]/[0.05] p-4 dark:border-[#5AC8FA]/30 dark:bg-[#5AC8FA]/[0.06]">
              <div className="text-xs font-bold text-zinc-900 dark:text-zinc-50">
                Create {scopeLabel(scope)} Template
              </div>
              <div className="grid gap-2.5 sm:grid-cols-2">
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Template name (e.g. Guild, Relic, Rival)"
                  className="glass-input rounded-xl px-3 py-1.5 text-xs outline-none"
                />
                <input
                  type="text"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Short description"
                  className="glass-input rounded-xl px-3 py-1.5 text-xs outline-none"
                />
              </div>

              {scope === 'world' && (
                <div className="space-y-2.5">
                  <div className="grid gap-2.5 sm:grid-cols-3">
                    <select
                      value={worldKind}
                      onChange={(e) => setWorldKind(e.target.value as WorldEntryKind)}
                      className="glass-input rounded-xl px-2.5 py-1.5 text-xs outline-none"
                    >
                      {worldKindOptions.map((o) => (
                        <option
                          key={o.id}
                          value={o.id}
                          className="bg-white text-zinc-900 dark:bg-zinc-900 dark:text-zinc-100"
                        >
                          {o.label}
                        </option>
                      ))}
                    </select>
                    <input
                      type="text"
                      value={worldSubtype}
                      onChange={(e) => setWorldSubtype(e.target.value)}
                      placeholder="Subtype prompt"
                      className="glass-input rounded-xl px-2.5 py-1.5 text-xs outline-none"
                    />
                    <input
                      type="text"
                      value={worldRarity}
                      onChange={(e) => setWorldRarity(e.target.value)}
                      placeholder="Rarity / tier"
                      className="glass-input rounded-xl px-2.5 py-1.5 text-xs outline-none"
                    />
                  </div>
                  <input
                    type="text"
                    value={worldSummary}
                    onChange={(e) => setWorldSummary(e.target.value)}
                    placeholder="Pre-filled summary prompt"
                    className="glass-input w-full rounded-xl px-3 py-1.5 text-xs outline-none"
                  />
                  <textarea
                    value={worldProperties}
                    onChange={(e) => setWorldProperties(e.target.value)}
                    rows={2}
                    placeholder="Pre-filled properties / fields prompt"
                    className="glass-input w-full rounded-xl px-3 py-1.5 text-xs outline-none"
                  />
                  <div className="grid gap-2.5 sm:grid-cols-2">
                    <input
                      type="text"
                      value={worldDrawback}
                      onChange={(e) => setWorldDrawback(e.target.value)}
                      placeholder="Cost / drawback prompt"
                      className="glass-input rounded-xl px-3 py-1.5 text-xs outline-none"
                    />
                    <input
                      type="text"
                      value={worldTags}
                      onChange={(e) => setWorldTags(e.target.value)}
                      placeholder="Default tags (comma separated)"
                      className="glass-input rounded-xl px-3 py-1.5 text-xs outline-none"
                    />
                  </div>
                </div>
              )}

              {scope === 'character' && (
                <div className="space-y-2.5">
                  <select
                    value={charRole}
                    onChange={(e) => setCharRole(e.target.value as CharacterRole)}
                    className="glass-input rounded-xl px-2.5 py-1.5 text-xs outline-none"
                  >
                    {CHAR_ROLES.map((r) => (
                      <option
                        key={r}
                        value={r}
                        className="bg-white text-zinc-900 dark:bg-zinc-900 dark:text-zinc-100"
                      >
                        {r}
                      </option>
                    ))}
                  </select>
                  <textarea
                    value={charPersonality}
                    onChange={(e) => setCharPersonality(e.target.value)}
                    rows={2}
                    placeholder="Personality prompt"
                    className="glass-input w-full rounded-xl px-3 py-1.5 text-xs outline-none"
                  />
                  <textarea
                    value={charGoals}
                    onChange={(e) => setCharGoals(e.target.value)}
                    rows={2}
                    placeholder="Goals & motivation prompt"
                    className="glass-input w-full rounded-xl px-3 py-1.5 text-xs outline-none"
                  />
                </div>
              )}

              {scope === 'book' && (
                <div className="grid gap-2.5 sm:grid-cols-2">
                  <input
                    type="text"
                    value={bookCategory}
                    onChange={(e) => setBookCategory(e.target.value)}
                    placeholder="Category / Genre"
                    className="glass-input rounded-xl px-3 py-1.5 text-xs outline-none"
                  />
                  <input
                    type="number"
                    value={bookWordGoal}
                    onChange={(e) => setBookWordGoal(e.target.value)}
                    placeholder="Word goal"
                    className="glass-input rounded-xl px-3 py-1.5 text-xs outline-none"
                  />
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <ColorSwatchPicker
                  value={color}
                  onChange={setColor}
                  swatches={TEMPLATE_SWATCHES}
                  size="xs"
                  showHexInput
                  ariaLabel="Template color"
                />
                <button
                  type="button"
                  onClick={handleSaveNew}
                  disabled={!name.trim()}
                  className="rounded-xl bg-[#007AFF] px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-[#0066D6] disabled:opacity-40"
                >
                  Save Template
                </button>
              </div>
            </div>
          )}

          <div className="grid gap-2.5 sm:grid-cols-2">
            {visible.map((tpl) => {
              const badgeColor =
                tpl.world?.color ?? tpl.character?.accentColor ?? tpl.book?.accentColor ?? '#007AFF';
              return (
                <div
                  key={tpl.id}
                  className="flex flex-col justify-between gap-2.5 rounded-2xl border border-zinc-900/10 bg-white/80 p-3.5 dark:border-white/10 dark:bg-zinc-800/55"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-2">
                        <span
                          className="h-3 w-3 shrink-0 rounded-full"
                          style={{backgroundColor: badgeColor}}
                        />
                        <span className="truncate text-xs font-bold text-zinc-900 dark:text-zinc-50">
                          {tpl.name}
                        </span>
                      </div>
                      <span className="shrink-0 rounded-md bg-zinc-900/[0.06] px-1.5 py-0.5 text-[9.5px] font-semibold text-zinc-500 dark:bg-white/10 dark:text-zinc-300">
                        {tpl.scope === 'world' && tpl.world
                          ? resolveKindLabel(tpl.world.kind)
                          : tpl.builtIn
                            ? 'Starter'
                            : 'Custom'}
                      </span>
                    </div>
                    <p className="mt-1.5 text-[11px] leading-relaxed text-zinc-600 dark:text-zinc-300">
                      {tpl.description}
                    </p>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-1">
                    {!tpl.builtIn ? (
                      <button
                        type="button"
                        onClick={() => handleDelete(tpl.id)}
                        className="inline-flex cursor-pointer items-center gap-1 rounded-lg px-2 py-1 text-[10.5px] text-rose-600 hover:bg-rose-500/10 dark:text-rose-400"
                      >
                        <Trash2 className="h-3 w-3" />
                        Delete
                      </button>
                    ) : (
                      <span className="text-[10px] text-zinc-400">Built-in</span>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        onApplyTemplate(tpl);
                        onClose();
                      }}
                      className="rounded-lg bg-[#007AFF] px-3 py-1 text-[11px] font-semibold text-white transition hover:bg-[#0066D6]"
                    >
                      Use Template
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
          <p className="pt-1 text-center text-[10.5px] text-zinc-400">
            Custom templates are stored locally in your browser so your save file format stays untouched.
          </p>
        </div>
      </div>
    </div>
  );
}
