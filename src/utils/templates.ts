import type {CharacterRole, ProjectStatus, WorldEntryKind} from '../types.ts';

const TEMPLATES_STORAGE_KEY = 'lorecodex_templates_v1';

export type TemplateScope = 'world' | 'character' | 'book';

export interface WorldEntryTemplatePayload {
  kind: WorldEntryKind;
  subtype?: string;
  rarity?: string;
  origin?: string;
  summary?: string;
  properties?: string;
  costOrDrawback?: string;
  notes?: string;
  tags: string[];
  color: string;
}

export interface CharacterTemplatePayload {
  role: CharacterRole;
  species?: string;
  occupation?: string;
  alignment?: string;
  appearance?: string;
  personality?: string;
  goals?: string;
  backstory?: string;
  abilities?: string;
  voiceNotes?: string;
  accentColor: string;
}

export interface BookTemplatePayload {
  category: string;
  status: ProjectStatus;
  subtitle?: string;
  accentColor: string;
  wordGoal?: number;
  dailyWordGoal?: number;
  starterFolders: Array<{name: string; notes: Array<{name: string; content: string}>}>;
}

export interface UnifiedTemplate {
  id: string;
  scope: TemplateScope;
  name: string;
  description: string;
  builtIn?: boolean;
  world?: WorldEntryTemplatePayload;
  character?: CharacterTemplatePayload;
  book?: BookTemplatePayload;
  createdAt: string;
}

export const BUILT_IN_TEMPLATES: UnifiedTemplate[] = [
  // World DB Starter Templates
  {
    id: 'builtin-world-spell',
    scope: 'world',
    name: 'Magic Spell',
    description: 'Pre-filled prompts for school, casting requirements, effects, and drawbacks.',
    builtIn: true,
    createdAt: '2025-01-01T00:00:00.000Z',
    world: {
      kind: 'spell',
      subtype: 'Evocation',
      rarity: 'Uncommon',
      origin: 'Which tradition, order, or era created this spell?',
      summary: 'What visibly happens the moment it is cast?',
      properties: 'Range: \nDuration: \nComponents / Focus: \nPrimary Effect: ',
      costOrDrawback: 'Mana / stamina cost, backlash, or unintended side effect:',
      tags: ['magic', 'spell'],
      color: '#5856D6',
    },
  },
  {
    id: 'builtin-world-city',
    scope: 'world',
    name: 'City / Settlement',
    description: 'Structured template for geography, governance, trade, landmarks, and tensions.',
    builtIn: true,
    createdAt: '2025-01-01T00:00:00.000Z',
    world: {
      kind: 'place',
      subtype: 'City',
      rarity: 'Common',
      origin: 'Founding history, region, and climate:',
      summary: 'One-sentence vibe (what a traveler notices first):',
      properties: 'Population: \nRuler / Council: \nMain Exports: \nKey Landmarks: ',
      costOrDrawback: 'Current crisis, rival threat, or hidden underbelly:',
      tags: ['location', 'city'],
      color: '#007AFF',
    },
  },
  {
    id: 'builtin-world-house',
    scope: 'world',
    name: 'Noble House / Faction',
    description: 'Track motto, seat of power, allies, rivals, and secret agendas.',
    builtIn: true,
    createdAt: '2025-01-01T00:00:00.000Z',
    world: {
      kind: 'faction',
      subtype: 'House',
      rarity: 'Rare',
      origin: 'Seat of power, lineage, and emblem:',
      summary: 'Public reputation and house motto:',
      properties: 'Leader: \nAllies: \nRivals: \nResources / Military: ',
      costOrDrawback: 'Internal rift, ancient debt, or taboo secret:',
      tags: ['faction', 'politics'],
      color: '#AF52DE',
    },
  },
  {
    id: 'builtin-world-relic',
    scope: 'world',
    name: 'Relic / Artifact',
    description: 'Design magical items, weapons, or ancient curiosities with rules & limits.',
    builtIn: true,
    createdAt: '2025-01-01T00:00:00.000Z',
    world: {
      kind: 'item',
      subtype: 'Artifact',
      rarity: 'Legendary',
      origin: 'Maker, age, and last known owner:',
      summary: 'Physical appearance and unmistakable detail:',
      properties: 'Primary Power: \nActivation Trigger: \nWho can wield it: ',
      costOrDrawback: 'Curse, recharge limit, or price of overuse:',
      tags: ['artifact', 'relic'],
      color: '#FF9500',
    },
  },
  {
    id: 'builtin-world-creature',
    scope: 'world',
    name: 'Creature / Species',
    description: 'Habitat, anatomy, temperament, ecology, and story role.',
    builtIn: true,
    createdAt: '2025-01-01T00:00:00.000Z',
    world: {
      kind: 'species',
      subtype: 'Fauna',
      rarity: 'Uncommon',
      origin: 'Native biome and lifecycle:',
      summary: 'Distinctive silhouette, sound, or behavior:',
      properties: 'Diet / Ecology: \nDefenses / Abilities: \nRelation to mortals: ',
      costOrDrawback: 'Vulnerabilities, predators, or danger signs:',
      tags: ['creature', 'bestiary'],
      color: '#34C759',
    },
  },
  {
    id: 'builtin-world-material',
    scope: 'world',
    name: 'Raw Material',
    description: 'Metals, herbs, crystals, or fuels used in crafting and alchemy.',
    builtIn: true,
    createdAt: '2025-01-01T00:00:00.000Z',
    world: {
      kind: 'material',
      subtype: 'Ore',
      rarity: 'Rare',
      origin: 'Where it is mined, harvested, or refined:',
      summary: 'Color, texture, and sensory trait:',
      properties: 'Refining Method: \nCommon Uses: \nTrade Value: ',
      costOrDrawback: 'Scarcity, toxicity, or side effect when worked:',
      tags: ['material', 'crafting'],
      color: '#5AC8FA',
    },
  },

  // Character Starter Templates
  {
    id: 'builtin-char-protagonist',
    scope: 'character',
    name: 'Protagonist Blueprint',
    description: 'Goal, flaw, arc wound, and distinct dialogue voice prompts.',
    builtIn: true,
    createdAt: '2025-01-01T00:00:00.000Z',
    character: {
      role: 'Protagonist',
      appearance: 'One unforgettable visual detail + posture/habit:',
      personality: 'Core strength:\nCore flaw / blind spot:',
      goals: 'External goal (wants):\nInternal need (actually needs):',
      backstory: 'Defining wound or turning point before Chapter 1:',
      voiceNotes: 'Cadence, favorite expressions, or what they refuse to say:',
      accentColor: '#007AFF',
    },
  },
  {
    id: 'builtin-char-antagonist',
    scope: 'character',
    name: 'Antagonist Blueprint',
    description: 'Build a compelling rival who believes they are right.',
    builtIn: true,
    createdAt: '2025-01-01T00:00:00.000Z',
    character: {
      role: 'Antagonist',
      appearance: 'Presence and visual motif:',
      personality: 'Admirable trait:\nLine they are willing to cross:',
      goals: 'Why they believe their plan is necessary or just:',
      backstory: 'How their past mirrors or opposes the protagonist:',
      abilities: 'Leverage, resources, or key advantage:',
      accentColor: '#FF2D55',
    },
  },
  {
    id: 'builtin-char-mentor',
    scope: 'character',
    name: 'Mentor / Ally',
    description: 'Supporting guide with wisdom, blind spots, and personal stakes.',
    builtIn: true,
    createdAt: '2025-01-01T00:00:00.000Z',
    character: {
      role: 'Mentor',
      appearance: 'Key tell or keepsake they always carry:',
      personality: 'Teaching style & patience level:',
      goals: 'What they want to protect or pass on:',
      backstory: 'Their own unfinished regret or failure:',
      accentColor: '#34C759',
    },
  },

  // Book Starter Templates
  {
    id: 'builtin-book-novel',
    scope: 'book',
    name: 'Novel Starter',
    description: 'Act folders, Chapter 1 outline, research folder, and 80k goal.',
    builtIn: true,
    createdAt: '2025-01-01T00:00:00.000Z',
    book: {
      category: 'Fiction',
      status: 'Outlining',
      subtitle: 'Book One',
      accentColor: '#007AFF',
      wordGoal: 80000,
      dailyWordGoal: 1000,
      starterFolders: [
        {
          name: 'Manuscript',
          notes: [
            {
              name: 'Chapter 1',
              content:
                '<h2>Chapter 1</h2><p><strong>POV:</strong> </p><p><strong>Scene Goal:</strong> </p><p>Start writing here...</p>',
            },
          ],
        },
        {
          name: 'Outline & Notes',
          notes: [
            {
              name: 'Story Premise',
              content:
                '<h2>Core Premise</h2><p><strong>Logline:</strong> </p><p><strong>Central Conflict:</strong> </p><p><strong>Stakes:</strong> </p>',
            },
            {
              name: 'Act Beats',
              content:
                '<h3>Act I</h3><p>Inciting incident:</p><h3>Act II</h3><p>Midpoint shift:</p><h3>Act III</h3><p>Climax &amp; resolution:</p>',
            },
          ],
        },
      ],
    },
  },
  {
    id: 'builtin-book-short',
    scope: 'book',
    name: 'Short Story Starter',
    description: 'Lean single-draft setup with scene beats and 5,000-word target.',
    builtIn: true,
    createdAt: '2025-01-01T00:00:00.000Z',
    book: {
      category: 'Short Fiction',
      status: 'Drafting',
      accentColor: '#FF9500',
      wordGoal: 5000,
      dailyWordGoal: 500,
      starterFolders: [
        {
          name: 'Draft',
          notes: [
            {
              name: 'Story Draft',
              content: '<p>Open on tension or a vivid image...</p>',
            },
            {
              name: 'Scene Beat Sheet',
              content: '<ol><li>Hook</li><li>Turn</li><li>Climax</li><li>Echo</li></ol>',
            },
          ],
        },
      ],
    },
  },
  {
    id: 'builtin-book-bible',
    scope: 'book',
    name: 'Worldbuilding Bible',
    description: 'Organized lore binder for history, magic rules, cultures, and mysteries.',
    builtIn: true,
    createdAt: '2025-01-01T00:00:00.000Z',
    book: {
      category: 'Worldbuilding',
      status: 'Outlining',
      subtitle: 'Lore Codex',
      accentColor: '#5856D6',
      wordGoal: 25000,
      dailyWordGoal: 500,
      starterFolders: [
        {
          name: 'Lore Pillars',
          notes: [
            {
              name: 'World Overview',
              content: '<h2>Setting Snapshot</h2><p>Tone, themes, tech level, and defining laws of this world.</p>',
            },
            {
              name: 'Magic & Rules',
              content: '<h2>Magic / Technology Rules</h2><p>Costs, limits, taboos, and everyday impact.</p>',
            },
            {
              name: 'Open Mysteries',
              content: '<ul><li>Unanswered lore question #1</li><li>Unanswered lore question #2</li></ul>',
            },
          ],
        },
      ],
    },
  },
];

export function loadUserTemplates(): UnifiedTemplate[] {
  try {
    const raw = localStorage.getItem(TEMPLATES_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (t): t is UnifiedTemplate =>
        Boolean(t) &&
        typeof t.id === 'string' &&
        typeof t.name === 'string' &&
        (t.scope === 'world' || t.scope === 'character' || t.scope === 'book')
    );
  } catch {
    return [];
  }
}

export function saveUserTemplates(templates: UnifiedTemplate[]): void {
  try {
    const customOnly = templates.filter((t) => !t.builtIn);
    localStorage.setItem(TEMPLATES_STORAGE_KEY, JSON.stringify(customOnly));
  } catch {
    // Ignore storage quota issues — never corrupt main save file
  }
}

export function getAllTemplates(scope?: TemplateScope): UnifiedTemplate[] {
  const all = [...loadUserTemplates(), ...BUILT_IN_TEMPLATES];
  return scope ? all.filter((t) => t.scope === scope) : all;
}

export function addUserTemplate(
  draft: Omit<UnifiedTemplate, 'id' | 'builtIn' | 'createdAt'>
): UnifiedTemplate {
  const created: UnifiedTemplate = {
    ...draft,
    id: `tpl_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    builtIn: false,
    createdAt: new Date().toISOString(),
  };
  const existing = loadUserTemplates();
  saveUserTemplates([created, ...existing]);
  return created;
}

export function deleteUserTemplate(id: string): void {
  const existing = loadUserTemplates();
  saveUserTemplates(existing.filter((t) => t.id !== id));
}
