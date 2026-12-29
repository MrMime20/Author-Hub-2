import {useEffect, useMemo, useState} from 'react';
import {
  ChevronDown,
  Compass,
  FileText,
  FlaskConical,
  Gauge,
  GitBranch,
  Image as ImageIcon,
  Keyboard,
  LayoutGrid,
  Lightbulb,
  Link2,
  MapPin,
  Search,
  Share2,
  Sparkles,
  Users,
  X,
} from 'lucide-react';

interface KeyboardShortcutsModalProps {
  open: boolean;
  onClose: () => void;
}

interface ShortcutItem {
  keys: string[];
  label: string;
}

const GROUPS: Array<{title: string; items: ShortcutItem[]}> = [
  {
    title: 'Writing Speed (WPM) & Focus',
    items: [
      {keys: ['Alt', 'Shift', 'W'], label: 'Start WPM tracker, or Pause / Resume if running'},
      {keys: ['Alt', 'Shift', 'S'], label: 'Stop & save active WPM session'},
      {keys: ['Ctrl / ⌘', 'Shift', 'F'], label: 'Enter or exit distraction-free Focus Mode'},
      {keys: ['Esc'], label: 'Exit Focus Mode or close active dialog'},
    ],
  },
  {
    title: 'Global & Quick Navigation',
    items: [
      {keys: ['⌘ / Ctrl', 'K'], label: 'Quick jump (outside editor) to any note, character, place, or map'},
      {keys: ['⌘ / Ctrl', 'Shift', 'J'], label: 'Toggle global Scratchpad drawer from any tab'},
      {keys: ['⌘ / Ctrl', 'Shift', 'H'], label: 'Open Book-Wide Find & Replace'},
      {keys: ['Shift', '?'], label: 'Open this Help, Capabilities & Shortcuts guide'},
    ],
  },
  {
    title: 'Text Formatting & Editing',
    items: [
      {keys: ['Ctrl', 'B'], label: 'Bold'},
      {keys: ['Ctrl', 'I'], label: 'Italic'},
      {keys: ['Ctrl', 'U'], label: 'Underline'},
      {keys: ['Ctrl', 'A'], label: 'Select all'},
      {keys: ['Ctrl', 'Z'], label: 'Undo'},
      {keys: ['Ctrl', 'Y / Ctrl + Shift + Z'], label: 'Redo'},
      {keys: ['Shift', 'Alt', '1–6'], label: 'Heading 1 through Heading 6'},
      {keys: ['Shift', 'Alt', '7'], label: 'Paragraph'},
      {keys: ['Ctrl', 'K'], label: 'Insert link (inside editor)'},
      {keys: ['Ctrl', 'S'], label: 'Save note immediately'},
      {keys: ['Ctrl', 'F'], label: 'Find / Find & Replace inside current note'},
    ],
  },
  {
    title: 'Mind Map, Maps & Corkboard',
    items: [
      {keys: ['⌘ / Ctrl', 'Z'], label: 'Undo last edit (Mind Map, Map, or Corkboard)'},
      {keys: ['⌘ / Ctrl', 'Shift', 'Z'], label: 'Redo last undone change'},
      {keys: ['Shift', 'Click'], label: 'Multi-select Mind Map nodes to drag, pin, or delete together'},
      {keys: ['Delete / Backspace'], label: 'Delete selected Mind Map nodes or connection'},
      {keys: ['Ctrl / ⌘', 'Scroll'], label: 'Smooth zoom on Corkboard, Map, or Mind Map'},
      {keys: ['Double-Click'], label: 'Rename a Corkboard tab in place or open a Swimlane lane'},
    ],
  },
  {
    title: 'Editor Accessibility',
    items: [
      {keys: ['Alt', '0'], label: 'Open TinyMCE help dialog'},
      {keys: ['Alt', 'F9 / F10 / F11'], label: 'Focus menubar / toolbar / element path'},
      {keys: ['Ctrl', 'F9'], label: 'Focus contextual toolbar'},
      {keys: ['Shift', 'Enter'], label: 'Open popup menu for split buttons'},
    ],
  },
  {
    title: 'Workspace Jump Shortcuts',
    items: [
      {keys: ['Alt', '1 – 8'], label: 'Jump to Notes, Characters, Timelines, Mind Map, Maps, Generators, World DB, or Stats'},
      {keys: ['Alt', 'D'], label: 'Open World Dictionaries inside World DB'},
      {keys: ['Alt', 'R'], label: 'Toggle finished-book Reader Mode'},
      {keys: ['Alt', 'Shift', 'B'], label: 'Open Break / Sedentary Timer settings'},
    ],
  },
];

const TIPS = [
  {
    title: 'Link any lore straight to a phrase inside your note',
    body: 'Highlight a word or sentence inside the editor, click the Link Lore icon, and attach a character, place, map pin, timeline event, full timeline, or mind map. Hover any link to see a smart preview card that stays on screen, and Ctrl/Cmd+Click to jump straight there.',
  },
  {
    title: 'Lock traits you love while generating',
    body: 'In Generators (Places, Nature/Flora/Fauna/Fungi/Insects, Materials, Spells, Factions, and Relics), click the lock icon on any trait before hitting Roll again—and promote favorites straight into your World DB or a new note with one click.',
  },
  {
    title: 'Keep drafts safe across multiple Corkboards',
    body: 'Removing a scene from a corkboard only unpins it from that board—it never deletes the actual chapter. Use standalone Sticky notes for loose beats, drag a Group header to move stickies together, and hit Line up for instant beat rows.',
  },
  {
    title: 'Pin anchor nodes before running Tidy Loose',
    body: 'In a Mind Map, click the pin icon on your main characters or core plot beats so Tidy Loose arranges the loose nodes around them without scrambling the spots you already like.',
  },
  {
    title: 'Carry worldbuilding between books in a series',
    body: 'On the Bookshelf Dashboard, link two or more books into a series to copy over selected characters, World DB entries, timelines, or notes with their cross-links remapped automatically.',
  },
  {
    title: 'Make any custom wallpaper easy to read',
    body: 'Open Appearance & Background to raise Panel opacity for busy photos, or toggle Auto-contrast text so the interface flips dark/light text automatically based on your background brightness.',
  },
  {
    title: 'Compare earlier drafts side by side',
    body: 'Save a local Snapshot before making big edits to a chapter so you can inspect a side-by-side diff and restore any earlier version with a single click.',
  },
  {
    title: 'Track WPM anywhere with one shortcut',
    body: 'Hit Alt + Shift + W while writing to start, pause, or resume your WPM tracker without touching your mouse—and Alt + Shift + S to stop and save the session. It stays visible right inside Focus Mode (Ctrl+Shift+F).',
  },
];

type CapabilityCategory =
  | 'All'
  | 'Writing'
  | 'Maps'
  | 'Mind Maps'
  | 'Timelines'
  | 'World DB'
  | 'Characters'
  | 'Corkboard'
  | 'Generators'
  | 'Appearance & Sync'
  | 'Creative Hacks';

type CapabilityLevel = 'Basic' | 'Advanced' | 'Creative Hack';

type DiagramKind =
  | 'node-place'
  | 'link-sync'
  | 'wallpaper'
  | 'swimlane'
  | 'lore-hover'
  | 'wpm-focus'
  | 'split-ref'
  | 'pin-tidy'
  | 'label-toggle'
  | 'corkboard-board'
  | 'gen-lock'
  | 'ruler-region'
  | 'snapshot-diff'
  | 'series-carry'
  | 'readability'
  | 'scratchpad'
  | 'map-event-play'
  | 'comments'
  | 'quick-jump'
  | 'timeline-dual';

interface CapabilityItem {
  id: string;
  title: string;
  category: Exclude<CapabilityCategory, 'All'>;
  level: CapabilityLevel;
  summary: string;
  steps: string[];
  proTip?: string;
  shortcut?: string;
  diagram?: DiagramKind;
}

const CAPABILITY_CATEGORIES: CapabilityCategory[] = [
  'All',
  'Writing',
  'Mind Maps',
  'Maps',
  'Timelines',
  'World DB',
  'Characters',
  'Corkboard',
  'Generators',
  'Appearance & Sync',
  'Creative Hacks',
];

const CAPABILITIES: CapabilityItem[] = [
  {
    id: 'place-node',
    title: 'Place & Connect a Mind Map Node',
    category: 'Mind Maps',
    level: 'Basic',
    summary: 'Drop idea nodes anywhere on an infinite canvas and link them with labeled, color-coded connections.',
    steps: [
      'Open the Mind Maps tab in the left sidebar.',
      'Select the Add Node tool (or double-click an empty spot on the canvas).',
      'Type a title, pick a category color, and optionally link it to a Character, Note, or World DB entry.',
      'Drag from a node’s connector handle onto another node to create a labeled relationship line.',
      'Use Ctrl/Cmd + Z to undo and Ctrl/Cmd + Shift + Z to redo any move or edit.',
    ],
    proTip: 'Shift+Click multiple nodes to move, pin, recolor, or delete a whole cluster at once.',
    shortcut: 'Ctrl/Cmd + Z',
    diagram: 'node-place',
  },
  {
    id: 'change-wallpaper',
    title: 'Change Wallpaper, Opacity & Auto-Contrast',
    category: 'Appearance & Sync',
    level: 'Basic',
    summary: 'Personalize your writing atmosphere with built-in scenes or your own image while keeping every button readable.',
    steps: [
      'Click the image icon in the top-right sidebar toolbar.',
      'Pick a preset backdrop or upload any custom wallpaper image from your device.',
      'Drag the Panel Opacity slider up if your photo is busy or high-contrast.',
      'Toggle Auto-Contrast Text so the app automatically switches dark or light text to match your background.',
    ],
    proTip: 'Use dark mode with a moody low-opacity dusk wallpaper at night, and raise opacity to 75%+ for editing spreadsheets or timelines.',
    diagram: 'wallpaper',
  },
  {
    id: 'wpm-tracker',
    title: 'Live WPM Tracker & Focus Mode',
    category: 'Writing',
    level: 'Basic',
    summary: 'Track your genuine typing speed (ignoring pastes and long idle breaks) and write without distractions.',
    steps: [
      'Open any note and press Alt + Shift + W (or open Tools → Start WPM Tracker).',
      'Start typing—the timer waits until your first keystroke and auto-pauses if you pause for 3+ seconds.',
      'Press Alt + Shift + W anytime to manually pause or resume.',
      'Press Alt + Shift + S to stop and save the session to your Writing Stats history.',
      'Combine with Ctrl/Cmd + Shift + F to enter full Focus Mode with a floating WPM pill.',
    ],
    proTip: 'Pastes, cuts, undos, and huge drag-drops are automatically ignored so your WPM reflects true drafting speed.',
    shortcut: 'Alt + Shift + W',
    diagram: 'wpm-focus',
  },
  {
    id: 'scene-details',
    title: 'Scene Details, Status & Word Targets',
    category: 'Writing',
    level: 'Basic',
    summary: 'Keep track of each chapter’s draft stage, POV character, target length, and one-line synopsis right above the page.',
    steps: [
      'In the Notes editor, click the compact status pill (Draft, Revision, Final, etc.) above the toolbar.',
      'Click "Scene details" on the right side of that strip to smoothly expand the planning drawer.',
      'Choose a POV character, set a chapter word target to unlock the live progress bar, and write a synopsis.',
    ],
    proTip: 'Scene synopses also appear on your Corkboard cards and inside lore-link hover previews.',
  },
  {
    id: 'lore-links',
    title: 'Lore Links & Smart Hover Preview Cards',
    category: 'Writing',
    level: 'Basic',
    summary: 'Turn any phrase in your manuscript into an interactive link with instant on-screen preview cards.',
    steps: [
      'Type @ anywhere in a note to open the instant lore-link autocomplete popup (use ↑/↓ + Enter or click to insert).',
      'Or highlight any phrase and click Link to Lore in Tools (or inside the editor).',
      'Pick a Note, Character, World DB entry, Map, Map Pin, Timeline, Event, or Mind Map.',
      'Hover over any linked phrase to see its portrait, summary, and details card—it automatically flips upward or left to stay on screen.',
      'Ctrl/Cmd + Click the link to jump straight to that item.',
    ],
    proTip: 'Use lore links to turn your manuscript into a clickable personal wiki during revisions.',
    diagram: 'lore-hover',
  },
  {
    id: 'comments-panel',
    title: 'Inline Comments, Replies & Resolve Flow',
    category: 'Writing',
    level: 'Basic',
    summary: 'Attach revision notes directly to highlighted sentences without cluttering your manuscript text.',
    steps: [
      'Highlight a line or place your cursor inside a paragraph.',
      'Click the speech bubble icon in the header bar (or Tools → Add Comment).',
      'Write your revision note and hit Comment—the text stays subtly highlighted.',
      'Reply to keep a running thread, click a card to scroll straight to that highlight, and hit the check icon to resolve it.',
    ],
    diagram: 'comments',
  },
  {
    id: 'snapshots-diff',
    title: 'Version Snapshots & Side-by-Side Diff',
    category: 'Writing',
    level: 'Advanced',
    summary: 'Freeze any draft before a major rewrite, compare added/removed lines side by side, or restore instantly.',
    steps: [
      'Open Tools → Version Snapshots to slide out the snapshots drawer.',
      'Type an optional label (like "Before Act 2 twist") and click Save Snapshot.',
      'Click any saved snapshot card to smoothly expand its excerpt preview.',
      'Click Diff for aligned word-by-word comparison (red/green highlights), and use the dropdown to compare against your current draft OR any other saved snapshot.',
    ],
    proTip: 'Creative use: save snapshots as "Alternate Ending A" and "Alternate Ending B" so you can safely test bold plot turns without losing the original.',
    diagram: 'snapshot-diff',
  },
  {
    id: 'link-unlink-events',
    title: 'Strategically Linking & Unlinking Map & Timeline Events',
    category: 'Creative Hacks',
    level: 'Creative Hack',
    summary: 'Keep map battles and timeline beats synced live in both directions—or intentionally decouple them for hidden plot threads.',
    steps: [
      'In a Map, select the Event tool and click the canvas—choose "Create new" or "Link existing timeline event".',
      'While linked, renaming, recoloring, editing dates/summaries, or updating notes syncs automatically both ways.',
      'To unlink strategically, open the event inspector on the map (or Timeline modal) and disconnect the link.',
      'Once unlinked, you can move the map marker or rewrite its public description without touching your master timeline.',
    ],
    proTip: 'Use linked events for canon plot history. Unlink a copy for "rumored history", unreliable narrator accounts, or decoy battle markers on reader-facing maps.',
    diagram: 'link-sync',
  },
  {
    id: 'map-playback',
    title: 'Animated Map Event Playback & Auto-Pause',
    category: 'Maps',
    level: 'Advanced',
    summary: 'Play your map timeline like a documentary—events pop in with transitions and optionally pause so you can study battles and movements.',
    steps: [
      'Place Event markers on your map and assign numeric timestamps (e.g., Year 1, Year 4, Day 12).',
      'Click Play on the bottom timeline scrubber.',
      'Toggle Auto-Pause when you want playback to hold briefly on each battle or milestone so its card stays visible.',
      'Adjust speed or drag the scrubber to inspect faction movements and character token states at any moment.',
    ],
    diagram: 'map-event-play',
  },
  {
    id: 'map-labels-spoilers',
    title: 'Hiding Marker Names for Clean or Spoiler-Free Maps',
    category: 'Maps',
    level: 'Creative Hack',
    summary: 'Show or hide the name label on any individual location, event, character token, or region.',
    steps: [
      'Click any pin, event, character token, or region on your map.',
      'In its right-side inspector, toggle the "Show name label" option off.',
      'Keep secret hideouts, mystery sites, or unlabeled wilderness landmarks visible as icons only.',
    ],
    proTip: 'Leave major capitals labeled and hide minor pins until players/readers discover them—then flip names on and export a PNG!',
    diagram: 'label-toggle',
  },
  {
    id: 'ruler-regions',
    title: 'Measuring Inside Regions & Overlapping Points',
    category: 'Maps',
    level: 'Basic',
    summary: 'Measure accurate distances and add journey/region vertices even right on top of existing regions or routes.',
    steps: [
      'Set your map scale in the Ruler or Map settings.',
      'Select the Ruler tool and click directly inside any shaded region—it won’t accidentally steal your click to select the region.',
      'Use the Journey or Region tool to place new points cleanly even where existing paths cross.',
    ],
    diagram: 'ruler-region',
  },
  {
    id: 'custom-symbols',
    title: 'Custom Emojis, Searchable Presets & Uploaded Icons',
    category: 'Maps',
    level: 'Basic',
    summary: 'Give any place, event, or item its own unmistakable visual icon—searchable preset art, any emoji, or a custom image.',
    steps: [
      'Click any map pin or event to open its inspector drawer.',
      'Click the icon/symbol picker to search hundreds of preset icons, type/paste any emoji, or upload a PNG/JPG.',
      'In the World DB and Character profiles, use the Presets button or Upload button straight from where the item lives.',
    ],
  },
  {
    id: 'swimlanes-mastery',
    title: 'Using Swimlanes for Character Arcs, Places & Gap Hunting',
    category: 'Timelines',
    level: 'Advanced',
    summary: 'Switch from a vertical list to an interactive horizontal matrix that reveals who is where, overlaps, and long disappearances.',
    steps: [
      'Open Timelines and switch the top view toggle from List to Swimlanes.',
      'Use Characters mode to trace every character’s arc line from first to last scene—or switch to Places mode to see where each event happens.',
      'Look for the amber "Gap" badge: it flags anyone who vanishes for 2+ consecutive events.',
      'Hover any empty slot along a row and click "+ Assign" to add that character or location directly. Hover a card’s × to remove.',
      'Click any lane name to spotlight just that arc; double-click to open their profile or map; drag column headers to reorder chronologically.',
    ],
    proTip: 'Toggle "Show unused" to catch forgotten side characters or unvisited map locations before your final draft.',
    diagram: 'swimlane',
  },
  {
    id: 'dual-timelines',
    title: 'Dual Timelines: Chronological vs. Reveal Order',
    category: 'Creative Hacks',
    level: 'Creative Hack',
    summary: 'Create multiple timelines inside one book to separate when events actually happened from when the reader learns about them.',
    steps: [
      'Click the + icon next to the timeline dropdown to add a second timeline.',
      'Keep one named "True Chronology" for world history and flashbacks.',
      'Duplicate it as "Reader Reveal Order" and drag columns around to craft mystery pacing, plot twists, and braided POV chapters.',
    ],
    diagram: 'timeline-dual',
  },
  {
    id: 'mindmap-pin-tidy',
    title: 'Pinning Anchor Nodes + Tidy Loose Layout',
    category: 'Mind Maps',
    level: 'Advanced',
    summary: 'Auto-organize sprawling mind maps cleanly without losing the landmarks you already placed by hand.',
    steps: [
      'Click the pin icon on your main characters, core conflict, or act headers.',
      'Click Tidy Loose in the Mind Map toolbar.',
      'Every unpinned node smoothly rearranges around your anchors while your core structure stays locked.',
    ],
    proTip: 'Creative use: pin 3 Act headers in a row and scatter subplot nodes around them—or build a Magic System tree, Royal Family Tree, or Detective Clue Wall.',
    diagram: 'pin-tidy',
  },
  {
    id: 'corkboard-uses',
    title: 'Corkboard Tabs, Stickies, Groups & Kanban Hacks',
    category: 'Corkboard',
    level: 'Creative Hack',
    summary: 'Organize chapter scenes visually—or repurpose extra corkboard tabs for revision checklists, clue boards, and moodboards.',
    steps: [
      'Toggle Corkboard from the top bar of the Notes workspace.',
      'Double-click a board tab to rename it (e.g. "Act II Beats", "Revision Kanban", or "Suspect Clues").',
      'Add standalone Sticky notes for loose ideas, drag Group headers to move clusters together, and hit Line up for clean rows.',
      'Convert any sticky note straight into a real manuscript chapter when it’s ready.',
    ],
    proTip: 'Taking a chapter off a corkboard only unpins it—your actual draft is never deleted.',
    diagram: 'corkboard-board',
  },
  {
    id: 'world-codex',
    title: 'World Database, Backlinks & Custom Artwork',
    category: 'World DB',
    level: 'Basic',
    summary: 'Catalog species, materials, items, spells, places, factions, and cultures with rarity, drawbacks, tags, and live "Used in" backlinks.',
    steps: [
      'Open World DB and click New Entry (the modal smoothly pops in).',
      'Pick a category (Species, Materials, Items, Spells, Places, Factions, or Cultures), enter details, and add preset or uploaded artwork.',
      'Scroll to "Used in" when editing an entry to jump directly to every Note, Map, or Mind Map that references it.',
    ],
  },
  {
    id: 'characters-hub',
    title: 'Character Profiles & Cross-Workspace Links',
    category: 'Characters',
    level: 'Basic',
    summary: 'Store backstories, personalities, goals, voice notes, custom fields, avatars, and see every timeline event they appear in.',
    steps: [
      'Open Characters and click + to create a profile with portrait artwork or a preset image.',
      'Fill in appearance, voice notes, goals, and custom metadata fields tailored to your genre.',
      'Pin your main cast to keep them at the top of the sidebar and open their profile straight from Timeline events or Split-Screen Reference.',
    ],
  },
  {
    id: 'generators-lock',
    title: 'Lock-Trait Generators & Nature Filters',
    category: 'Generators',
    level: 'Advanced',
    summary: 'Generate names (including custom Markov lists!), places, factions, relics, spells, materials, and Nature (flora, fauna, fungi, insects).',
    steps: [
      'Open Generators and pick a category (use Nature sub-filters for Flora, Fauna, Fungi, or Insects).',
      'Hit Roll to spark ideas—when you like one specific trait (like biome, diet, or flaw), click its lock icon.',
      'Roll again to re-spin only the unlocked traits until the whole concept clicks.',
      'Send keepers directly to your World DB or save them as a brand-new Note in one click.',
    ],
    proTip: 'Feed your own invented place names into a Custom Markov List to generate dozens of linguistically matching towns and surnames.',
    diagram: 'gen-lock',
  },
  {
    id: 'split-ref',
    title: 'Split-Screen Reference While Drafting',
    category: 'Writing',
    level: 'Advanced',
    summary: 'Read a character sheet, World DB item, or earlier chapter right beside your live editor without switching tabs.',
    steps: [
      'Open any note and click the split-columns icon in the top header bar.',
      'Use the dropdown to pick another Chapter, a Character profile, or a World DB entry.',
      'Draft on the left while glancing at voice notes, magic rules, or foreshadowing on the right.',
    ],
    diagram: 'split-ref',
  },
  {
    id: 'readability-loop',
    title: 'Readability, Adverb Density & Dialogue Ratio Loop',
    category: 'Writing',
    level: 'Advanced',
    summary: 'Spot heavy -ly adverb usage, check Dialogue vs. Narration balance, and jump directly to overused words.',
    steps: [
      'Open Tools → Readability Check to see Flesch Reading Ease, Grade Level, Dialogue %, and Adverb Density.',
      'Inspect the Whole Book breakdown table to compare pacing across every chapter.',
      'Click any repeated word or adverb chip to jump straight into Find & Replace for that exact word.',
    ],
    diagram: 'readability',
  },
  {
    id: 'book-search-replace',
    title: 'Safe Book-Wide Find & Replace',
    category: 'Writing',
    level: 'Basic',
    summary: 'Rename a character, town, or invented term across every chapter without ever breaking HTML tags or lore links.',
    steps: [
      'Press Ctrl/Cmd + Shift + H (or open Tools → Book-Wide Find & Replace).',
      'Preview every matching chapter, uncheck any scene you want to skip, and click Replace.',
    ],
    shortcut: 'Ctrl/Cmd + Shift + H',
  },
  {
    id: 'quick-jump',
    title: 'Instant Quick Jump Search',
    category: 'Writing',
    level: 'Basic',
    summary: 'Teleport to any note, character, World DB entry, timeline, map, or mind map without lifting your hands off the keyboard.',
    steps: [
      'Click outside the editor text area and press Ctrl/Cmd + K.',
      'Type a few letters and press Enter to jump immediately.',
    ],
    shortcut: 'Ctrl/Cmd + K',
    diagram: 'quick-jump',
  },
  {
    id: 'scratchpad-hack',
    title: 'Global Scratchpad as a Continuity Log',
    category: 'Creative Hacks',
    level: 'Creative Hack',
    summary: 'An auto-saved floating notepad that follows you across every workspace—perfect for catching stray ideas mid-flow.',
    steps: [
      'Click the notepad icon in the top-right sidebar (or press Ctrl/Cmd + Shift + J) from any tab.',
      'Jot down quick plot fixes, dialogue sparks, or name checks while looking at maps or timelines.',
      'Click "To Note" to promote the whole scratchpad into a real chapter note whenever you’re ready.',
    ],
    shortcut: 'Ctrl/Cmd + Shift + J',
    diagram: 'scratchpad',
  },
  {
    id: 'series-carry',
    title: 'Series Linking & Selective World Carry-Over',
    category: 'Appearance & Sync',
    level: 'Advanced',
    summary: 'Link sequels or spin-offs on the Bookshelf Dashboard and import selected lore with internal links automatically remapped.',
    steps: [
      'Go back to the Bookshelf Dashboard and click the Series link button on a book card.',
      'Group two or more books under a shared series name.',
      'Select exactly which Characters, World DB entries, Timelines, or Notes to carry over into Book 2.',
    ],
    diagram: 'series-carry',
  },
  {
    id: 'compile-backups',
    title: 'Compile Manuscript, PNG Exports & Safe IndexedDB Sync',
    category: 'Appearance & Sync',
    level: 'Basic',
    summary: 'Export full manuscripts, save high-res PNG snapshots, and rely on 12 rolling local safety backups plus IndexedDB & Google Drive.',
    steps: [
      'Use Tools → Compile Manuscript to export selected chapters as PDF, HTML, Markdown, or TXT.',
      'Click the green shield icon next to Export/Import in the sidebar to browse, download, create, or safely restore rolling auto-backups (taken every 15 minutes in a separate store).',
      'Open Readability → Continuity tab to catch lifespan paradoxes, impossible map travel speeds, bilocation, and broken links.',
    ],
  },
];

function CapabilityDiagram({kind}: {kind: DiagramKind}) {
  switch (kind) {
    case 'node-place':
      return (
        <div className="flex items-center justify-center gap-3 rounded-xl bg-zinc-900/[0.04] px-4 py-3 dark:bg-white/[0.04]">
          <div className="rounded-lg border border-[#007AFF]/50 bg-white px-2.5 py-1.5 text-[10.5px] font-semibold text-zinc-800 shadow-sm dark:bg-zinc-800 dark:text-zinc-100">
            Hero
          </div>
          <div className="flex flex-col items-center">
            <span className="text-[9px] font-medium text-[#007AFF] dark:text-[#5AC8FA]">rivals</span>
            <div className="h-[2px] w-12 rounded-full bg-[#007AFF]/70" />
          </div>
          <div className="rounded-lg border border-rose-500/50 bg-white px-2.5 py-1.5 text-[10.5px] font-semibold text-zinc-800 shadow-sm dark:bg-zinc-800 dark:text-zinc-100">
            Antagonist
          </div>
          <div className="h-[2px] w-6 rounded-full border-t-2 border-dashed border-zinc-400" />
          <div className="rounded-lg border border-dashed border-zinc-400 px-2.5 py-1.5 text-[10px] text-zinc-500">
            + Drop Node
          </div>
        </div>
      );
    case 'link-sync':
      return (
        <div className="flex flex-wrap items-center justify-center gap-2 rounded-xl bg-zinc-900/[0.04] px-4 py-3 text-[10.5px] dark:bg-white/[0.04]">
          <span className="inline-flex items-center gap-1 rounded-full bg-rose-500/15 px-2.5 py-1 font-semibold text-rose-700 dark:text-rose-200">
            <MapPin className="h-3 w-3" /> Map Battle
          </span>
          <span className="font-mono text-xs text-emerald-600 dark:text-emerald-300">⇄ 2-way sync</span>
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2.5 py-1 font-semibold text-emerald-800 dark:text-emerald-200">
            <GitBranch className="h-3 w-3" /> Timeline Event
          </span>
          <span className="text-[9.5px] text-zinc-500">· Unlink anytime for separate canon vs. rumor</span>
        </div>
      );
    case 'wallpaper':
      return (
        <div className="flex items-center gap-3 rounded-xl bg-gradient-to-r from-indigo-500/20 via-sky-500/20 to-emerald-500/20 px-4 py-3">
          <div className="flex h-10 w-16 items-center justify-center rounded-lg border border-white/70 bg-white/55 text-[10px] font-semibold text-zinc-800 shadow-sm dark:bg-zinc-900/55 dark:text-white">
            Glass
          </div>
          <div className="flex-1 space-y-1">
            <div className="flex justify-between text-[10px] font-medium text-zinc-700 dark:text-zinc-200">
              <span>Panel Opacity</span>
              <span>72%</span>
            </div>
            <div className="h-1.5 overflow-hidden rounded-full bg-black/15 dark:bg-white/15">
              <div className="h-full w-[72%] rounded-full bg-[#007AFF]" />
            </div>
          </div>
          <span className="rounded-full bg-zinc-900 px-2 py-0.5 text-[9.5px] font-semibold text-white dark:bg-white dark:text-zinc-900">
            Auto-Contrast
          </span>
        </div>
      );
    case 'swimlane':
      return (
        <div className="space-y-1.5 rounded-xl bg-zinc-900/[0.04] p-3 text-[10px] dark:bg-white/[0.04]">
          <div className="relative flex items-center gap-2">
            <span className="w-14 shrink-0 font-semibold text-zinc-700 dark:text-zinc-200">Aria</span>
            <div className="relative flex flex-1 items-center justify-between">
              <div className="absolute inset-x-2 top-1/2 h-[2px] -translate-y-1/2 bg-[#007AFF]/50" />
              <span className="relative rounded-md bg-[#007AFF] px-1.5 py-0.5 text-white">Ch 1</span>
              <span className="relative rounded-full bg-amber-500/20 px-1.5 py-0.5 font-semibold text-amber-800 dark:text-amber-200">Gap</span>
              <span className="relative rounded-md bg-[#007AFF] px-1.5 py-0.5 text-white">Ch 5</span>
            </div>
          </div>
          <div className="relative flex items-center gap-2">
            <span className="w-14 shrink-0 font-semibold text-zinc-700 dark:text-zinc-200">Kael</span>
            <div className="relative flex flex-1 items-center justify-between">
              <div className="absolute inset-x-10 top-1/2 h-[2px] -translate-y-1/2 bg-emerald-500/50" />
              <span className="relative rounded-full border border-dashed border-zinc-400 px-1.5 py-0.5 text-zinc-500">+ Assign</span>
              <span className="relative rounded-md bg-emerald-600 px-1.5 py-0.5 text-white">Ch 3</span>
              <span className="relative rounded-md bg-emerald-600 px-1.5 py-0.5 text-white">Ch 5</span>
            </div>
          </div>
        </div>
      );
    case 'lore-hover':
      return (
        <div className="flex flex-wrap items-center justify-center gap-3 rounded-xl bg-zinc-900/[0.04] px-4 py-3 text-[11px] dark:bg-white/[0.04]">
          <span>
            They crossed the{' '}
            <span className="rounded border-b-2 border-dashed border-amber-500 bg-amber-500/15 px-1 font-medium text-amber-800 dark:text-amber-200">
              Ashbridge
            </span>
          </span>
          <span className="text-zinc-400">→</span>
          <div className="rounded-xl border border-zinc-900/12 bg-white px-2.5 py-1.5 text-[10px] shadow-md dark:border-white/15 dark:bg-zinc-800">
            <div className="font-semibold text-zinc-900 dark:text-white">Ashbridge</div>
            <div className="text-zinc-500 dark:text-zinc-300">Map Pin · Stone crossing…</div>
          </div>
        </div>
      );
    case 'wpm-focus':
      return (
        <div className="flex items-center justify-center gap-2 rounded-xl bg-zinc-900/[0.04] px-4 py-3 dark:bg-white/[0.04]">
          <div className="inline-flex items-center gap-2 rounded-full border border-zinc-900/12 bg-white px-3 py-1 text-[10.5px] shadow-sm dark:border-white/15 dark:bg-zinc-800">
            <span className="h-2 w-2 rounded-full bg-emerald-500" />
            <span className="tabular-nums text-zinc-600 dark:text-zinc-300">04:12</span>
            <span className="font-semibold text-[#0058B8] dark:text-[#5AC8FA]">58 WPM</span>
            <span className="text-zinc-500">+244w</span>
          </div>
          <span className="text-[10px] text-zinc-500">Alt+Shift+W · Alt+Shift+S</span>
        </div>
      );
    case 'split-ref':
      return (
        <div className="grid grid-cols-[1.5fr_1fr] gap-2 rounded-xl bg-zinc-900/[0.04] p-2.5 text-[10px] dark:bg-white/[0.04]">
          <div className="rounded-lg bg-white p-2 text-zinc-700 shadow-sm dark:bg-zinc-800 dark:text-zinc-200">
            <strong>Live Draft</strong>
            <div className="mt-1 h-1.5 w-4/5 rounded bg-zinc-200 dark:bg-zinc-600" />
            <div className="mt-1 h-1.5 w-3/5 rounded bg-zinc-200 dark:bg-zinc-600" />
          </div>
          <div className="rounded-lg border border-[#007AFF]/35 bg-[#007AFF]/10 p-2 text-[#0058B8] dark:text-[#7DD3FC]">
            <strong>Reference</strong>
            <div className="mt-1 text-[9.5px] opacity-85">Character sheet or World DB</div>
          </div>
        </div>
      );
    case 'pin-tidy':
      return (
        <div className="flex items-center justify-center gap-3 rounded-xl bg-zinc-900/[0.04] px-4 py-3 text-[10px] dark:bg-white/[0.04]">
          <span className="rounded-lg border-2 border-amber-500 bg-amber-500/15 px-2.5 py-1 font-semibold text-amber-800 dark:text-amber-200">
            Pinned Anchor
          </span>
          <span className="text-zinc-400">↺ Tidy Loose</span>
          <div className="flex gap-1.5">
            <span className="rounded bg-white px-2 py-1 shadow-sm dark:bg-zinc-800">A</span>
            <span className="rounded bg-white px-2 py-1 shadow-sm dark:bg-zinc-800">B</span>
            <span className="rounded bg-white px-2 py-1 shadow-sm dark:bg-zinc-800">C</span>
          </div>
        </div>
      );
    case 'label-toggle':
      return (
        <div className="flex items-center justify-center gap-6 rounded-xl bg-zinc-900/[0.04] px-4 py-3 text-[10.5px] dark:bg-white/[0.04]">
          <div className="flex flex-col items-center gap-0.5">
            <span className="rounded-full bg-[#007AFF] px-2 py-0.5 text-white">🏰</span>
            <span className="font-semibold text-zinc-800 dark:text-zinc-100">Capital</span>
          </div>
          <div className="flex flex-col items-center gap-0.5">
            <span className="rounded-full bg-emerald-600 px-2 py-0.5 text-white">🗝</span>
            <span className="italic text-zinc-400">(label hidden)</span>
          </div>
        </div>
      );
    case 'corkboard-board':
      return (
        <div className="flex items-center justify-center gap-2 rounded-xl bg-amber-900/[0.07] p-2.5 text-[10px] dark:bg-amber-400/[0.08]">
          <span className="rounded-md bg-amber-200 px-2.5 py-1.5 font-medium text-zinc-900 shadow-sm">Beat 1</span>
          <span className="rounded-md bg-sky-200 px-2.5 py-1.5 font-medium text-zinc-900 shadow-sm">Sticky Idea</span>
          <span className="rounded-md bg-emerald-200 px-2.5 py-1.5 font-medium text-zinc-900 shadow-sm">Drafted</span>
        </div>
      );
    case 'gen-lock':
      return (
        <div className="flex flex-wrap items-center justify-center gap-2 rounded-xl bg-zinc-900/[0.04] px-4 py-3 text-[10px] dark:bg-white/[0.04]">
          <span className="rounded-full border border-amber-500/60 bg-amber-500/15 px-2.5 py-1 font-semibold text-amber-800 dark:text-amber-200">
            Biome: Marsh (locked)
          </span>
          <span className="rounded-full bg-white px-2.5 py-1 text-zinc-600 shadow-sm dark:bg-zinc-800 dark:text-zinc-300">
            Trait: Re-rolls
          </span>
          <span className="rounded-full bg-[#007AFF] px-2.5 py-1 font-semibold text-white">
            Roll ↻
          </span>
        </div>
      );
    case 'ruler-region':
      return (
        <div className="flex items-center justify-center gap-2 rounded-xl bg-emerald-500/10 px-4 py-3 text-[10.5px] font-medium text-emerald-800 dark:text-emerald-200">
          <span>●</span>
          <span className="border-t-2 border-dashed border-emerald-600 px-4 pt-0.5 text-[9.5px]">142 mi</span>
          <span>●</span>
          <span className="ml-2 font-normal text-zinc-500">Works right over regions</span>
        </div>
      );
    case 'snapshot-diff':
      return (
        <div className="grid grid-cols-2 gap-2 rounded-xl bg-zinc-900/[0.04] p-2.5 text-[10px] dark:bg-white/[0.04]">
          <div className="rounded bg-rose-500/15 px-2 py-1 text-rose-800 line-through dark:text-rose-200">Old ending line</div>
          <div className="rounded bg-emerald-500/15 px-2 py-1 text-emerald-800 dark:text-emerald-200">New twist ending</div>
        </div>
      );
    case 'series-carry':
      return (
        <div className="flex items-center justify-center gap-2 rounded-xl bg-zinc-900/[0.04] px-4 py-3 text-[10.5px] dark:bg-white/[0.04]">
          <span className="rounded-lg bg-white px-2.5 py-1 font-semibold shadow-sm dark:bg-zinc-800">Book 1</span>
          <span className="text-[#007AFF]">→ copy lore &amp; links →</span>
          <span className="rounded-lg bg-[#007AFF] px-2.5 py-1 font-semibold text-white">Book 2</span>
        </div>
      );
    case 'readability':
      return (
        <div className="space-y-1.5 rounded-xl bg-zinc-900/[0.04] px-4 py-3 text-[10px] dark:bg-white/[0.04]">
          <div className="flex h-2 overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-700">
            <div className="w-[42%] bg-[#007AFF]" />
            <div className="w-[58%] bg-zinc-400/60" />
          </div>
          <div className="flex justify-between text-zinc-600 dark:text-zinc-300">
            <span>42% Dialogue</span>
            <span>58% Narration · Click adverb chips to fix</span>
          </div>
        </div>
      );
    case 'scratchpad':
      return (
        <div className="flex items-center justify-center gap-2 rounded-xl bg-amber-500/10 px-4 py-2.5 text-[10.5px] text-amber-900 dark:text-amber-200">
          <span>Quick note from any tab</span>
          <span className="rounded-full bg-white px-2 py-0.5 text-[9.5px] font-semibold shadow-sm dark:bg-zinc-800">
            → To Note
          </span>
        </div>
      );
    case 'map-event-play':
      return (
        <div className="flex items-center justify-center gap-3 rounded-xl bg-zinc-900/[0.04] px-4 py-3 text-[10.5px] dark:bg-white/[0.04]">
          <span className="rounded-full bg-[#007AFF] px-2 py-0.5 text-white">▶ Play</span>
          <div className="h-1.5 w-28 rounded-full bg-zinc-300 dark:bg-zinc-700">
            <div className="h-full w-1/2 rounded-full bg-rose-500" />
          </div>
          <span className="rounded-full bg-rose-500/15 px-2 py-0.5 font-semibold text-rose-700 dark:text-rose-200">
            Pause 1s
          </span>
        </div>
      );
    case 'comments':
      return (
        <div className="flex items-center justify-center gap-2 rounded-xl bg-zinc-900/[0.04] px-4 py-2.5 text-[10.5px] dark:bg-white/[0.04]">
          <span className="rounded bg-amber-300/45 px-1.5 py-0.5">“highlighted line”</span>
          <span className="text-zinc-400">→</span>
          <span className="rounded-lg bg-white px-2 py-1 shadow-sm dark:bg-zinc-800">Comment · Reply · ✓</span>
        </div>
      );
    case 'quick-jump':
      return (
        <div className="flex items-center justify-center gap-2 rounded-xl bg-zinc-900/[0.04] px-4 py-2.5 text-[10.5px] dark:bg-white/[0.04]">
          <kbd className="rounded border border-zinc-300 bg-white px-1.5 py-0.5 font-mono text-[9.5px] dark:border-white/20 dark:bg-zinc-800">Ctrl+K</kbd>
          <span className="text-zinc-500">→ jump to any chapter, map, character, or event</span>
        </div>
      );
    case 'timeline-dual':
      return (
        <div className="grid grid-cols-2 gap-2 rounded-xl bg-zinc-900/[0.04] p-2.5 text-[10px] dark:bg-white/[0.04]">
          <div className="rounded-lg bg-white px-2.5 py-1.5 font-medium text-zinc-700 shadow-sm dark:bg-zinc-800 dark:text-zinc-200">
            1. True Chronology
          </div>
          <div className="rounded-lg bg-violet-500/15 px-2.5 py-1.5 font-medium text-violet-800 dark:text-violet-200">
            2. Reader Reveal Order
          </div>
        </div>
      );
  }
}

function CategoryIcon({category}: {category: Exclude<CapabilityCategory, 'All'>}) {
  switch (category) {
    case 'Writing':
      return <FileText className="h-3.5 w-3.5 text-[#007AFF] dark:text-[#5AC8FA]" />;
    case 'Maps':
      return <Compass className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />;
    case 'Mind Maps':
      return <Share2 className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-400" />;
    case 'Timelines':
      return <GitBranch className="h-3.5 w-3.5 text-rose-600 dark:text-rose-400" />;
    case 'World DB':
      return <FlaskConical className="h-3.5 w-3.5 text-teal-600 dark:text-teal-400" />;
    case 'Characters':
      return <Users className="h-3.5 w-3.5 text-violet-600 dark:text-violet-400" />;
    case 'Corkboard':
      return <LayoutGrid className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />;
    case 'Generators':
      return <Sparkles className="h-3.5 w-3.5 text-fuchsia-600 dark:text-fuchsia-400" />;
    case 'Appearance & Sync':
      return <ImageIcon className="h-3.5 w-3.5 text-sky-600 dark:text-sky-400" />;
    case 'Creative Hacks':
      return <Link2 className="h-3.5 w-3.5 text-orange-600 dark:text-orange-400" />;
  }
}

export function KeyboardShortcutsModal({open, onClose}: KeyboardShortcutsModalProps) {
  const [view, setView] = useState<'capabilities' | 'shortcuts' | 'tips'>('capabilities');
  const [category, setCategory] = useState<CapabilityCategory>('All');
  const [search, setSearch] = useState('');
  const [expandedId, setExpandedId] = useState<string | null>('place-node');

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const filteredCapabilities = useMemo(() => {
    const q = search.trim().toLowerCase();
    return CAPABILITIES.filter((cap) => {
      if (category !== 'All' && cap.category !== category) return false;
      if (!q) return true;
      return (
        cap.title.toLowerCase().includes(q) ||
        cap.summary.toLowerCase().includes(q) ||
        cap.category.toLowerCase().includes(q) ||
        cap.steps.some((s) => s.toLowerCase().includes(q)) ||
        (cap.proTip ?? '').toLowerCase().includes(q)
      );
    });
  }, [category, search]);

  if (!open) return null;

  return (
    <div
      className="animate-glass-backdrop fixed inset-0 z-[70] flex items-center justify-center bg-black/45 p-4 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-labelledby="shortcuts-modal-title"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="animate-glass-modal flex max-h-[88vh] w-full max-w-3xl flex-col overflow-hidden rounded-[26px] border border-white/60 bg-white/96 shadow-2xl dark:border-white/18 dark:bg-zinc-900/96"
      >
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-zinc-900/10 px-5 py-3.5 dark:border-white/10">
          <div className="flex items-center gap-2">
            {view === 'capabilities' ? (
              <Sparkles className="h-4 w-4 text-[#007AFF] dark:text-[#5AC8FA]" />
            ) : view === 'shortcuts' ? (
              <Keyboard className="h-4 w-4 text-[#007AFF] dark:text-[#5AC8FA]" />
            ) : (
              <Lightbulb className="h-4 w-4 text-amber-500" />
            )}
            <h3
              id="shortcuts-modal-title"
              className="text-base font-semibold text-zinc-900 dark:text-zinc-50"
              style={{fontFamily: 'var(--font-display)'}}
            >
              Help &amp; Guide
            </h3>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex items-center gap-0.5 rounded-full bg-zinc-900/[0.06] p-0.5 text-xs dark:bg-white/[0.08]">
              <button
                type="button"
                onClick={() => setView('capabilities')}
                className={`inline-flex items-center gap-1 rounded-full px-3 py-1 font-medium transition-all ${
                  view === 'capabilities'
                    ? 'bg-white text-zinc-900 shadow-sm dark:bg-white/20 dark:text-white'
                    : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-300 dark:hover:text-white'
                }`}
              >
                <Sparkles className="h-3 w-3" />
                Capabilities
              </button>
              <button
                type="button"
                onClick={() => setView('shortcuts')}
                className={`inline-flex items-center gap-1 rounded-full px-3 py-1 font-medium transition-all ${
                  view === 'shortcuts'
                    ? 'bg-white text-zinc-900 shadow-sm dark:bg-white/20 dark:text-white'
                    : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-300 dark:hover:text-white'
                }`}
              >
                <Keyboard className="h-3 w-3" />
                Shortcuts
              </button>
              <button
                type="button"
                onClick={() => setView('tips')}
                className={`inline-flex items-center gap-1 rounded-full px-3 py-1 font-medium transition-all ${
                  view === 'tips'
                    ? 'bg-white text-zinc-900 shadow-sm dark:bg-white/20 dark:text-white'
                    : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-300 dark:hover:text-white'
                }`}
              >
                <Lightbulb className="h-3 w-3" />
                Pro Tips
              </button>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close help dialog"
              className="glass-icon-btn h-7 w-7"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto p-5">
          {view === 'capabilities' ? (
            <div key="cap-view" className="tab-content-fade space-y-4">
              {/* Quick search + WPM shortcut callout */}
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative min-w-[200px] flex-1">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-400" />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search any ability (e.g. swimlanes, wallpaper, unlink, node, WPM)..."
                    className="glass-input w-full py-1.5 pl-8 pr-7 text-xs text-zinc-900 outline-none dark:text-zinc-100"
                  />
                  {search && (
                    <button
                      type="button"
                      onClick={() => setSearch('')}
                      aria-label="Clear capability search"
                      className="glass-icon-btn absolute right-1 top-1/2 h-5 w-5 -translate-y-1/2"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  )}
                </div>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#007AFF]/10 px-3 py-1.5 text-[11px] font-medium text-[#0058B8] dark:bg-[#5AC8FA]/15 dark:text-[#7DD3FC]">
                  <Gauge className="h-3.5 w-3.5" />
                  WPM: <kbd className="font-mono font-bold">Alt+Shift+W</kbd>
                </span>
              </div>

              {/* Category filter chips */}
              <div className="flex flex-wrap gap-1.5">
                {CAPABILITY_CATEGORIES.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategory(cat)}
                    className={`rounded-full px-2.5 py-1 text-[11px] font-medium transition-all ${
                      category === cat
                        ? 'bg-[#007AFF] text-white shadow-sm'
                        : 'bg-zinc-900/[0.05] text-zinc-600 hover:bg-zinc-900/[0.1] dark:bg-white/[0.07] dark:text-zinc-300 dark:hover:bg-white/[0.14]'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>

              {/* Click-to-expand Capability Cards */}
              {filteredCapabilities.length === 0 ? (
                <div className="py-12 text-center text-xs text-zinc-500 dark:text-zinc-400">
                  No capabilities matched “{search}”. Try clearing your filter.
                </div>
              ) : (
                <div className="space-y-2">
                  {filteredCapabilities.map((cap, idx) => {
                    const isOpen = expandedId === cap.id;
                    return (
                      <div
                        key={cap.id}
                        style={{animationDelay: `${Math.min(idx, 10) * 20}ms`}}
                        className={`animate-card-in perf-card overflow-hidden rounded-2xl border transition-all duration-200 ${
                          isOpen
                            ? 'border-[#007AFF]/45 bg-white shadow-sm dark:border-[#5AC8FA]/45 dark:bg-zinc-800/80'
                            : 'border-zinc-900/10 bg-zinc-900/[0.025] hover:bg-zinc-900/[0.05] dark:border-white/10 dark:bg-white/[0.04] dark:hover:bg-white/[0.07]'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => setExpandedId(isOpen ? null : cap.id)}
                          aria-expanded={isOpen}
                          className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left"
                        >
                          <div className="flex min-w-0 items-center gap-2.5">
                            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-white shadow-sm dark:bg-zinc-900">
                              <CategoryIcon category={cap.category} />
                            </span>
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="text-xs font-semibold text-zinc-900 dark:text-zinc-50">
                                  {cap.title}
                                </span>
                                <span
                                  className={`rounded-full px-1.5 py-0.5 text-[9.5px] font-semibold ${
                                    cap.level === 'Basic'
                                      ? 'bg-emerald-500/12 text-emerald-700 dark:bg-emerald-400/20 dark:text-emerald-300'
                                      : cap.level === 'Advanced'
                                        ? 'bg-indigo-500/12 text-indigo-700 dark:bg-indigo-400/20 dark:text-indigo-300'
                                        : 'bg-amber-500/15 text-amber-800 dark:bg-amber-400/22 dark:text-amber-200'
                                  }`}
                                >
                                  {cap.level}
                                </span>
                                {cap.shortcut && (
                                  <kbd className="rounded border border-zinc-900/12 bg-white px-1.5 py-0.5 font-mono text-[9.5px] font-semibold text-zinc-600 dark:border-white/15 dark:bg-zinc-900 dark:text-zinc-300">
                                    {cap.shortcut}
                                  </kbd>
                                )}
                              </div>
                              <p className="mt-0.5 truncate text-[11px] text-zinc-500 dark:text-zinc-400">
                                {cap.summary}
                              </p>
                            </div>
                          </div>
                          <ChevronDown
                            data-open={isOpen ? 'true' : 'false'}
                            className="chevron-rotate h-4 w-4 shrink-0 text-zinc-400"
                          />
                        </button>

                        <div className="panel-collapse" data-open={isOpen ? 'true' : 'false'}>
                          <div>
                            <div className="space-y-3 border-t border-zinc-900/8 px-4 pb-4 pt-3 dark:border-white/10">
                              <p className="text-[11.5px] leading-relaxed text-zinc-700 dark:text-zinc-200">
                                {cap.summary}
                              </p>

                              {cap.diagram && <CapabilityDiagram kind={cap.diagram} />}

                              <div>
                                <div className="mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                                  How to use it
                                </div>
                                <ol className="space-y-1.5 text-[11.5px] leading-relaxed text-zinc-700 dark:text-zinc-300">
                                  {cap.steps.map((step, sIdx) => (
                                    <li key={step} className="flex gap-2">
                                      <span className="flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded-full bg-[#007AFF]/12 text-[10px] font-bold text-[#0058B8] tabular-nums dark:bg-[#5AC8FA]/20 dark:text-[#7DD3FC]">
                                        {sIdx + 1}
                                      </span>
                                      <span>{step}</span>
                                    </li>
                                  ))}
                                </ol>
                              </div>

                              {cap.proTip && (
                                <div className="flex items-start gap-2 rounded-xl bg-amber-500/10 px-3 py-2 text-[11px] leading-relaxed text-amber-900 dark:bg-amber-400/12 dark:text-amber-200">
                                  <Lightbulb className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-500" />
                                  <span>
                                    <strong>Pro tip:</strong> {cap.proTip}
                                  </span>
                                </div>
                              )}
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          ) : view === 'shortcuts' ? (
            <div key="sc-view" className="tab-content-fade space-y-5">
              {GROUPS.map((group) => (
                <div key={group.title}>
                  <h4 className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                    {group.title}
                  </h4>
                  <ul className="space-y-1.5">
                    {group.items.map((item) => (
                      <li
                        key={`${group.title}-${item.label}`}
                        className="flex items-center justify-between gap-3 rounded-xl bg-zinc-900/[0.035] px-3 py-2 text-xs text-zinc-800 transition-colors hover:bg-zinc-900/[0.06] dark:bg-white/[0.05] dark:text-zinc-200 dark:hover:bg-white/[0.09]"
                      >
                        <span className="leading-snug">{item.label}</span>
                        <span className="flex shrink-0 flex-wrap items-center justify-end gap-1">
                          {item.keys.map((k, idx) => (
                            <span key={`${item.label}-${idx}`} className="inline-flex items-center gap-1">
                              {idx > 0 && (
                                <span className="text-[9.5px] text-zinc-400">+</span>
                              )}
                              <kbd className="rounded-md border border-zinc-900/15 bg-white px-1.5 py-0.5 font-mono text-[10px] font-semibold text-zinc-700 shadow-sm dark:border-white/20 dark:bg-zinc-800 dark:text-zinc-200">
                                {k}
                              </kbd>
                            </span>
                          ))}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          ) : (
            <div key="tips-view" className="tab-content-fade grid grid-cols-1 gap-3 sm:grid-cols-2">
              {TIPS.map((tip, idx) => (
                <div
                  key={tip.title}
                  style={{animationDelay: `${Math.min(idx, 8) * 28}ms`}}
                  className="animate-card-in perf-card rounded-2xl border border-zinc-900/10 bg-zinc-900/[0.03] p-4 transition-all hover:-translate-y-0.5 hover:bg-zinc-900/[0.05] dark:border-white/10 dark:bg-white/[0.04] dark:hover:bg-white/[0.07]"
                >
                  <div className="mb-1.5 flex items-start gap-2">
                    <Lightbulb className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-500" />
                    <h4 className="text-xs font-semibold leading-snug text-zinc-900 dark:text-zinc-50">
                      {tip.title}
                    </h4>
                  </div>
                  <p className="text-[11.5px] leading-relaxed text-zinc-600 dark:text-zinc-300">
                    {tip.body}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
