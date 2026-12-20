import type {MarkovList, WorldEntry} from '../types.ts';
import {generateId} from './storage.ts';

export const MARKOV_PRESET_LISTS: MarkovList[] = [
  {
    id: 'preset-sylvan',
    name: 'Sylvan / Elvish',
    category: 'Character',
    entries: [
      'Aelindra', 'Caelen', 'Thalorien', 'Lirael', 'Saelis', 'Faelora', 'Elowen', 'Vaelen',
      'Sylvara', 'Orien', 'Nimue', 'Aurelia', 'Ilyana', 'Taelin', 'Caladwen', 'Sereniel',
      'Lyrian', 'Elaria', 'Myrith', 'Vaeril', 'Thalion', 'Isilme', 'Alariel', 'Celandine',
      'Faelen', 'Luthien', 'Nerissa', 'Aerin', 'Baelen', 'Sylphie', 'Elenya', 'Olorin',
    ],
  },
  {
    id: 'preset-dwarven',
    name: 'Stone / Dwarven',
    category: 'Character',
    entries: [
      'Thrain', 'Bromir', 'Dagna', 'Kragor', 'Brynja', 'Durin', 'Haldor', 'Grenda',
      'Torin', 'Orsik', 'Magni', 'Helga', 'Bardin', 'Kildrak', 'Vestra', 'Skald',
      'Grimnir', 'Runa', 'Dwalin', 'Thora', 'Fargrim', 'Bofur', 'Sigrid', 'Brog',
      'Kharak', 'Ingrid', 'Ulfar', 'Torga', 'Rurik', 'Mordra', 'Gundar', 'Nora',
    ],
  },
  {
    id: 'preset-nordic',
    name: 'Nordic / Frost',
    category: 'Character',
    entries: [
      'Astrid', 'Soren', 'Freya', 'Bjorn', 'Inga', 'Leif', 'Signe', 'Halvar',
      'Linnea', 'Ragnar', 'Yrsa', 'Eirik', 'Alva', 'Ivar', 'Thyra', 'Gunnar',
      'Kari', 'Vidar', 'Sif', 'Torsten', 'Maren', 'Stellan', 'Bodil', 'Henrik',
      'Revna', 'Oskar', 'Hilde', 'Mikkel', 'Nanna', 'Tove', 'Ulf', 'Viggo',
    ],
  },
  {
    id: 'preset-imperial',
    name: 'Imperial / Courtly',
    category: 'Character',
    entries: [
      'Cassian', 'Vespera', 'Lucian', 'Octavia', 'Aurelius', 'Marcella', 'Julian', 'Livia',
      'Valerian', 'Camilla', 'Darius', 'Cornelia', 'Sebastian', 'Sabina', 'Severin', 'Helena',
      'Corvin', 'Beatrice', 'Adrian', 'Seraphina', 'Fabian', 'Claudius', 'Isolde', 'Tiberius',
      'Evander', 'Celia', 'Cyrus', 'Renata', 'Marcus', 'Portia', 'Dorian', 'Augusta',
    ],
  },
  {
    id: 'preset-desert',
    name: 'Sun / Dune',
    category: 'Character',
    entries: [
      'Tariq', 'Zahara', 'Qasim', 'Amira', 'Samir', 'Nadia', 'Kareem', 'Layla',
      'Rashid', 'Soraya', 'Idris', 'Yasmine', 'Malik', 'Dalia', 'Farid', 'Salma',
      'Hakim', 'Rania', 'Zayd', 'Lina', 'Omar', 'Hana', 'Nasir', 'Mina',
      'Jafar', 'Talia', 'Bilal', 'Noor', 'Rafiq', 'Sana', 'Kamal', 'Zoya',
    ],
  },
  {
    id: 'preset-scifi',
    name: 'Astral / Sci-Fi',
    category: 'Character',
    entries: [
      'Kael', 'Vex', 'Nova', 'Zeph', 'Orin', 'Lyra', 'Jax', 'Sera',
      'Talon', 'Nyx', 'Cypher', 'Vega', 'Riven', 'Kira', 'Axen', 'Solis',
      'Echo', 'Jyn', 'Thane', 'Miro', 'Zara', 'Pulse', 'Quin', 'Cade',
      'Aegis', 'Kora', 'Dex', 'Valkyr', 'Ion', 'Sable', 'Tars', 'Ryn',
    ],
  },
  {
    id: 'preset-kingdoms',
    name: 'Realms & Kingdoms',
    category: 'Place',
    entries: [
      'Valoria', 'Eldoria', 'Caledon', 'Aurelia', 'Durnhelm', 'Solhaven', 'Veridian', 'Kaldor',
      'Oakhaven', 'Thornwall', 'Ravenscroft', 'Alderney', 'Mireille', 'Sunspire', 'Stormwatch', 'Frostmarch',
      'Cinderfell', 'Highgard', 'Silvermere', 'Ironhold', 'Westreach', 'Dawnbreak', 'Briarwood', 'Starfall',
      'Ashenvale', 'Goldcrest', 'Mistral', 'Bracken', 'Wyrmrest', 'Larkspur', 'Sablehold', 'Veyra',
    ],
  },
  {
    id: 'preset-cities',
    name: 'Cities & Harbors',
    category: 'Place',
    entries: [
      'Saltport', 'Brinehaven', 'Redford', 'Ashwick', 'Millbrook', 'Crestfall', 'Stonebridge', 'Galeport',
      'Dunwich', 'Brambleton', 'Coldwater', 'Fairhaven', 'Copperhill', 'Harrow', 'Linden', 'Marlow',
      'Northgate', 'Oarlock', 'Pinehurst', 'Quarry', 'Rookery', 'Shellbay', 'Thistle', 'Umber',
      'Vaelport', 'Westwick', 'Yarrow', 'Alderford', 'Bellmere', 'Cairn', 'Deepwell', 'Eastmarch',
    ],
  },
  {
    id: 'preset-taverns',
    name: 'Taverns & Landmarks',
    category: 'Place',
    entries: [
      'Lantern', 'Anchor', 'Thistle', 'Compass', 'Hearth', 'Bramble', 'Sparrow', 'Badger',
      'Barrow', 'Chalise', 'Whisper', 'Hollow', 'Saddle', 'Kettle', 'Spindle', 'Feather',
      'Pebble', 'Goblet', 'Tinder', 'Warden', 'Cradle', 'Beacon', 'Pillar', 'Gable',
      'Clover', 'Quill', 'Fallow', 'Marrow', 'Nettle', 'Belfry', 'Cobble', 'Plume',
    ],
  },
];

export interface MarkovOptions {
  order: 1 | 2 | 3;
  count: number;
  minLength: number;
  maxLength: number;
  startsWith?: string;
}

/**
 * Character-level Markov chain generator trained directly on the selected seed list.
 */
export function generateMarkovNames(rawEntries: string[], opts: MarkovOptions): string[] {
  const seeds = rawEntries
    .map((s) => s.trim())
    .filter((s) => s.length >= 2);
  if (seeds.length < 2) return [];

  const order = opts.order;
  const seedSet = new Set(seeds.map((s) => s.toLowerCase()));
  const table = new Map<string, string[]>();
  const startGrams: string[] = [];

  for (const raw of seeds) {
    const word = raw.toLowerCase();
    const padded = `${'^'.repeat(order)}${word}$`;
    startGrams.push(padded.slice(0, order));
    for (let i = 0; i <= padded.length - order - 1; i++) {
      const gram = padded.slice(i, i + order);
      const next = padded[i + order];
      const bucket = table.get(gram);
      if (bucket) bucket.push(next);
      else table.set(gram, [next]);
    }
  }

  const pick = <T,>(arr: T[]): T => arr[Math.floor(Math.random() * arr.length)];
  const prefix = (opts.startsWith ?? '').trim().toLowerCase();
  const results: string[] = [];
  const used = new Set<string>();
  const maxAttempts = opts.count * 45;

  for (let attempt = 0; attempt < maxAttempts && results.length < opts.count; attempt++) {
    let current = '^'.repeat(order);
    let out = '';

    if (prefix) {
      out = prefix;
      const tail = `${'^'.repeat(order)}${prefix}`.slice(-order);
      current = tail;
    } else if (startGrams.length > 0) {
      current = pick(startGrams);
    }

    for (let step = 0; step < opts.maxLength + 4; step++) {
      const nextOptions = table.get(current);
      if (!nextOptions || nextOptions.length === 0) break;
      const ch = pick(nextOptions);
      if (ch === '$') break;
      out += ch;
      current = (current + ch).slice(-order);
      if (out.length >= opts.maxLength) break;
    }

    if (out.length < opts.minLength || out.length > opts.maxLength) continue;
    if (seedSet.has(out)) continue;
    if (used.has(out)) continue;
    if (prefix && !out.startsWith(prefix)) continue;

    used.add(out);
    const capitalized = out
      .split(/([\s'-])/)
      .map((part) => (part.length > 0 && /[a-z]/i.test(part[0]) ? part[0].toUpperCase() + part.slice(1) : part))
      .join('');
    results.push(capitalized);
  }

  return results;
}

export interface PlotTwistItem {
  category: 'Betrayal' | 'Mystery' | 'World' | 'Character' | 'Escalation' | 'Ending';
  text: string;
}

export const PLOT_TWISTS: PlotTwistItem[] = [
  // Betrayal (11)
  {category: 'Betrayal', text: 'The mentor who trained the protagonist did so specifically to make them the ideal decoy for the real heir.'},
  {category: 'Betrayal', text: 'A loyal ally has been leaving coded warnings—not for the heroes, but to keep the villain from killing one specific person.'},
  {category: 'Betrayal', text: 'The rescue mission succeeds only because the captor wanted the prisoner placed back inside the heroes’ fortress.'},
  {category: 'Betrayal', text: 'Two rival factions are secretly run by siblings who trade power every generation to crush any true outsider.'},
  {category: 'Betrayal', text: 'The protagonist’s oldest letter was never lost; a trusted friend intercepted it and built their entire alliance on the silence.'},
  {category: 'Betrayal', text: 'The traitor isn’t motivated by greed—they discovered the heroes’ victory will collapse the region’s water supply or trade.'},
  {category: 'Betrayal', text: 'A character fakes their own capture just to read the enemy’s ledger before returning with altered pages.'},
  {category: 'Betrayal', text: 'The healer curing the town is subtly dosing the council so only they know how to reverse the blight.'},
  {category: 'Betrayal', text: 'The bounty hunter hired to stop the team was paid by a future version of the protagonist’s own guild.'},
  {category: 'Betrayal', text: 'One member of the group quietly took the blame for a crime someone else hasn’t realized they committed yet.'},
  {category: 'Betrayal', text: 'The peace envoy destroys the treaty right after signing because the real threat lives behind the sealed border.'},

  // Mystery (11)
  {category: 'Mystery', text: 'Every witness agrees on what happened, except their stories skip the exact same twelve minutes.'},
  {category: 'Mystery', text: 'The murder weapon belongs to someone who died seven years ago—and carries a fresh fingerprint.'},
  {category: 'Mystery', text: 'The missing map isn’t hiding a treasure; it shows which towns have already been moved off the official records.'},
  {category: 'Mystery', text: 'The anonymous tipster turns out to be the victim trying to prevent their own cover from blowing.'},
  {category: 'Mystery', text: 'A locked vault is opened after a century, revealing a freshly lit lamp and a note dated tomorrow.'},
  {category: 'Mystery', text: 'Every suspect has a flawless alibi, which proves the event occurred a full day earlier than everyone believes.'},
  {category: 'Mystery', text: 'The forged painting is actually the real one, hidden in plain sight beneath a decoy signature.'},
  {category: 'Mystery', text: 'Two strangers share the exact same childhood scar and insist they grew up in different kingdoms.'},
  {category: 'Mystery', text: 'The ship arrives intact with warm food on the table, an anchor dropped, and every compass spinning northwest.'},
  {category: 'Mystery', text: 'A coded diary stops mid-sentence—not in fear, but because someone tore out the page that explains who is writing.'},
  {category: 'Mystery', text: 'The legend’s monster doesn’t exist; the village invented it to explain why travelers keep leaving with stolen memories.'},

  // World (11)
  {category: 'World', text: 'The ancient border wall wasn’t built to keep monsters out—it was built to keep a sleeping city inside.'},
  {category: 'World', text: 'Magic or high technology works only near salt water, leaving inland capitals secretly dependent on smugglers.'},
  {category: 'World', text: 'The calendar is off by two hundred years, and an old treaty is about to expire months ahead of schedule.'},
  {category: 'World', text: 'The ruins beneath the capital are actually a mirrored version of the city built upside down.'},
  {category: 'World', text: 'The curse that plagues the valley is actually a quarantine system keeping a worse contagion asleep.'},
  {category: 'World', text: 'Seasons stopped rotating decades ago; the empire survives by physically migrating its borders every harvest.'},
  {category: 'World', text: 'Every coin minted by the crown contains trace dust from the fallen moon, quietly draining vitality from those who hoard wealth.'},
  {category: 'World', text: 'The sacred mountain is an overgrown wreck of a much older civilization’s lighthouse.'},
  {category: 'World', text: 'Maps sold in the capital intentionally omit a fertile island because exiles built a thriving republic there.'},
  {category: 'World', text: 'The desert was a shallow sea within living memory—and the tides are slowly beginning to return.'},
  {category: 'World', text: 'Time runs slightly faster in the lower districts, aging workers a decade for every seven years nobles live.'},

  // Character (11)
  {category: 'Character', text: 'The timid sidekick is actually the legendary outlaw everyone thinks is dead, simply tired of running.'},
  {category: 'Character', text: 'The protagonist realizes their sharpest childhood memory happened to someone else—they inherited a story, not a past.'},
  {category: 'Character', text: 'The antagonist genuinely respects the hero and offers a fair compromise that exposes the hero’s own hypocrisy.'},
  {category: 'Character', text: 'A bitter enemy refuses to fight when they realize they’ve been protecting the same orphan from opposite sides.'},
  {category: 'Character', text: 'The hero’s prized relic refuses to work because they finally stopped needing what it represented.'},
  {category: 'Character', text: 'Someone famous for never lying omits one crucial word that flips their entire confession upside down.'},
  {category: 'Character', text: 'The rival wasn’t trying to beat the protagonist—they were racing to reach the goal first so they could destroy it.'},
  {category: 'Character', text: 'A stoic soldier breaks character when they hear a lullaby from a homeland that officially never existed.'},
  {category: 'Character', text: 'The protagonist discovers their flaw is the exact reason they were chosen over stronger candidates.'},
  {category: 'Character', text: 'A character who hates crowds secretly runs the city’s most generous midnight soup kitchen.'},
  {category: 'Character', text: 'The villain’s grand speech ends with them handing over the keys—they’re exhausted and want out.'},

  // Escalation (11)
  {category: 'Escalation', text: 'The decoy plan works so well that the real threat now thinks the protagonist is the mastermind.'},
  {category: 'Escalation', text: 'Solving the local crisis accidentally cuts off the only route back home before winter hits.'},
  {category: 'Escalation', text: 'A minor character returns with proof that the protagonist’s quiet mistake triggered a regional war.'},
  {category: 'Escalation', text: 'The party splits to cover more ground—and both halves discover the same person waiting at different destinations.'},
  {category: 'Escalation', text: 'Reinforcements finally arrive, only wearing the crest of a dynasty that fell a generation ago.'},
  {category: 'Escalation', text: 'The stolen item begins broadcasting its location to every rival hunter in the city.'},
  {category: 'Escalation', text: 'A neutral third party buys the debt of the tavern, harbor, and bridge overnight, trapping everyone without drawing a blade.'},
  {category: 'Escalation', text: 'The storm clears early, exposing the secret camp to the fortress watchtowers miles away.'},
  {category: 'Escalation', text: 'The safest disguise belongs to someone who is scheduled to stand trial at dawn.'},
  {category: 'Escalation', text: 'An urgent message arrives from two factions simultaneously, each claiming the other just assassinated the mediator.'},
  {category: 'Escalation', text: 'The key breaks inside the lock right as footsteps echo down the corridor.'},

  // Ending (11)
  {category: 'Ending', text: 'The prophecy is fulfilled literally—just not by the person or in the gentle way anyone imagined.'},
  {category: 'Ending', text: 'Victory requires letting the antagonist’s plan succeed halfway so a hidden flaw collapses it from within.'},
  {category: 'Ending', text: 'The hero chooses to preserve a small, ordinary promise over winning historic glory.'},
  {category: 'Ending', text: 'After the final battle, the quietest background character turns out to be the narrator recording history.'},
  {category: 'Ending', text: 'The portal stays open—giving everyone a chance to go home, and revealing who chooses to stay.'},
  {category: 'Ending', text: 'The weapon that ended the war becomes the very artifact the next generation argues over hiding.'},
  {category: 'Ending', text: 'The two rivals share a silent toast across a ruined table, realizing nobody else understands what it cost.'},
  {category: 'Ending', text: 'The protagonist destroys the crown rather than claiming it, leaving a messy, hopeful vacuum instead of a ruler.'},
  {category: 'Ending', text: 'A single unopened letter left behind on the windowsill promises the story isn’t finished.'},
  {category: 'Ending', text: 'The town rebuilds slightly off-center from the old map—refusing to erase the scar, turning it into a garden.'},
  {category: 'Ending', text: 'The final twist reframes the very first scene of chapter one as an act of mercy instead of cruelty.'},
];

export type SensoryEnv =
  | 'Forest'
  | 'City'
  | 'Ocean'
  | 'Dungeon'
  | 'Tavern'
  | 'Desert'
  | 'Storm'
  | 'Court';

export interface SensoryBundle {
  sight: string;
  sound: string;
  smell: string;
  taste: string;
  touch: string;
}

export const SENSORY_BANK: Record<SensoryEnv, SensoryBundle[]> = {
  Forest: [
    {sight: 'Slanted emerald shafts catching floating pollen above mossy roots', sound: 'Pine needles ticking as wind combs high crowns', smell: 'Crushed fern, wet loam, and sweet cedar sap', taste: 'Sharp resin and rain on the air', touch: 'Cool bark dampened beneath creeping lichen'},
    {sight: 'Pale shelf fungi stair-stepping up a split birch', sound: 'A hidden creek clicking softly over slate', smell: 'Decaying oak leaves turning sour-sweet after dusk', taste: 'Clean minty chill along the back of the throat', touch: 'Gossamer cobwebs parting against the cheek'},
    {sight: 'Amber mushrooms glowing faintly beside hoofprints in mud', sound: 'A jay warning three ridges away', smell: 'Freshly stripped willow and cold river stone', taste: 'Earth and wild clover mist', touch: 'Spongy needle-bed giving softly underfoot'},
  ],
  City: [
    {sight: 'Lantern halos pooling in oil-slick cobblestones', sound: 'Cart iron rattling over uneven flagstones beneath distant bells', smell: 'Coal smoke, roasting chestnuts, and brass polish', taste: 'Sooty fog clinging to the teeth', touch: 'Warm oven-vent air hitting a wind-chilled neck'},
    {sight: 'Laundry banners crisscrossing narrow sunlit alleys', sound: 'Shutters banging shut and a fiddle practicing scales upstairs', smell: 'Wet wool, baker’s yeast, and river brine', taste: 'Salt dust carried off the quay', touch: 'Smooth worn limestone polished by generations of sleeves'},
    {sight: 'Chalk glyphs fading beside chalky rain puddles', sound: 'Boots hurrying past a whistling kettle vendor', smell: 'Stale hops, wet ink, and crushed orange peel', taste: 'Metallic drizzle drifting from copper roofs', touch: 'Grit vibrating through a wooden railing'},
  ],
  Ocean: [
    {sight: 'Glass-green swells curling white against dark basalt', sound: 'Ropes groaning like bowed wood against mast stays', smell: 'Sharp iodine, tarred hemp, and sunlit kelp', taste: 'Brine drying tight across the lips', touch: 'Fine cold spray pricking exposed knuckles'},
    {sight: 'Bioluminescent flecks swirling in the rudder wake', sound: 'Hull ribs ticking as deep currents shift beneath', smell: 'Ozone and wet canvas heavy with salt', taste: 'Coppery mist riding a stiff crosswind', touch: 'Sticky salt crust stiffening hair and collar'},
    {sight: 'Flat silver horizon where sky dissolves into haze', sound: 'Gulls crying flat and hollow above the rigging', smell: 'Warm driftwood and sun-baked rope', taste: 'Bitter sea air cooled by a northern squall', touch: 'Slick deck planks pitching rhythmically under heels'},
  ],
  Dungeon: [
    {sight: 'Tallow flame shuddering across sweat-beaded stone seams', sound: 'A single slow drip echoing twice too far away', smell: 'Old iron, damp chalk, and cold extinguished candlewick', taste: 'Dust thick and dry as ground bone', touch: 'Sweating granite chilling the palm through leather'},
    {sight: 'Rust streaks weeping like scars from iron wall rings', sound: 'Gravel shifting softly inside an unseen vent', smell: 'Stale vinegar, mildew, and faint charcoal', taste: 'Flat stale air untouched by wind', touch: 'Gritty mortar flaking off beneath anxious fingers'},
    {sight: 'Hairline cracks glowing pale with distant seepage', sound: 'A chain clinking once when nobody moved', smell: 'Cold copper and sour subterranean clay', taste: 'Chalky bitterness clinging to the tongue', touch: 'Drafty coolness sliding low along the ankles'},
  ],
  Tavern: [
    {sight: 'Beehive candlelight flickering off battered pewter mugs', sound: 'Boots scraping benches beneath a low tide of laughter', smell: 'Hearth ash, spiced cider, and seared mutton fat', taste: 'Warm cloves and toasted barley foam', touch: 'Sticky pine tabletop grooved by old knife marks'},
    {sight: 'Rain beading on warped bottle-glass windowpanes', sound: 'Dice skittering across wool and a sharp groan', smell: 'Pipe leaf, tallow wax, and wet wool cloaks steaming', taste: 'Dark molasses ale with a bitter hop finish', touch: 'Fire-warmed brass rail against cold thumbs'},
    {sight: 'Dust motes spiraling inside a single doorway beam', sound: 'A hearth log popping sparks into the fender', smell: 'Garlic broth, cedar smoke, and saddle leather', taste: 'Salted butter crust breaking crisp between teeth', touch: 'Rough linen napkin warmed by steam'},
  ],
  Desert: [
    {sight: 'Heat ribbons warping the ridge line like rippling glass', sound: 'Dry sand hissing softly as grains roll downhill', smell: 'Baked clay, dry sage, and hot stone dust', taste: 'Parched chalk coating the roof of the mouth', touch: 'Blistering wind whipping fabric flat against ribs'},
    {sight: 'Blue shadow pooling sharp inside wind-carved arches', sound: 'A solitary hawk whistling far above red scree', smell: 'Warm juniper sap and sun-scorched linen', taste: 'Tinny lukewarm canteen water with a hint of dust', touch: 'Silky cool sand just two inches under the hot crust'},
    {sight: 'Starlight silvering dune crests after sudden chill', sound: 'Cooling boulders ticking softly in the dark', smell: 'Faint wild thyme drifting off dry wadis', taste: 'Crisp cold night air after dry afternoon grit', touch: 'Rapidly chilling air raising goosebumps beneath wool'},
  ],
  Storm: [
    {sight: 'Cloud-belly bruised slate-violet split by white veins', sound: 'Low thunder rolling up through the floorboards', smell: 'Electric ozone and crushed grass turning sweet', taste: 'Cold rainwater tasting faintly of iron sky', touch: 'Static lifting fine hairs across the forearm'},
    {sight: 'Sheets of rain tilting sideways across lantern posts', sound: 'Hail pinging sharp off tin gutters in rising bursts', smell: 'Drenched asphalt, wet pine, and stirred mud', taste: 'Crisp windswept chill on every breath', touch: 'Heavy sodden cloak dragging cold across the shoulders'},
    {sight: 'Sudden amber stillness glowing behind low black clouds', sound: 'Wind howling flat through keyhole and chimney flue', smell: 'Wet soot flushed downward by rushing air', taste: 'Sharp mineral tang before the downpour breaks', touch: 'Window glass buzzing faintly against the fingertip'},
  ],
  Court: [
    {sight: 'Gold leaf catching prism shafts from tall leaded windows', sound: 'Silk hems whispering across marble beneath hushed gossip', smell: 'Beeswax, bergamot perfume, and pressed velvet', taste: 'Chilled sugared wine with bright citrus peel', touch: 'Icy carved armrest smoothed to a mirror sheen'},
    {sight: 'Candle chandeliers mirrored twice in lacquered floor panels', sound: 'Crystal stems chiming softly during polite applause', smell: 'White iris, sandalwood, and cooling ink', taste: 'Bitter saffron broth served scalding in porcelain', touch: 'Stiff brocade collar grazing the jawline'},
    {sight: 'Painted ceilings watching down on crisp ivory chessmen', sound: 'A fan snapping shut in the beat before a lie', smell: 'Cedar chests, wax seals, and lemon polish', taste: 'Dry spiced pear tart lingering sweet', touch: 'Cool ring metal slipping slightly when hands sweat'},
  ],
};

export const CHARACTER_SPARKS = {
  goals: [
    'Clear the name of a disgraced parent without exposing the real culprit',
    'Smuggle a fragile artifact across three borders before the eclipse',
    'Buy back a ruined childhood estate before strangers demolish it',
    'Break a blood oath that keeps them from telling a single truth',
    'Find the missing apprentice who stole their unfinished masterpiece',
    'Prove a long-mocked theory about the vanished northern fleet',
    'Protect a rival’s younger sibling from their own ruthless faction',
    'Earn enough silver to retire quietly—then accidentally become indispensable',
    'Destroy a dangerous ledger without letting anyone learn their own name is on it',
    'Reunite two estranged orders before an old treaty expires',
  ],
  flaws: [
    'Refuses to ask for help even when a single conversation would save days',
    'Over-promises peace to avoid watching anyone leave angry',
    'Keeps backup plans secret from allies, breeding quiet distrust',
    'Treats every setback as a personal betrayal',
    'Underestimates people who speak softly or dress plainly',
    'Clings to outdated rules long after the world moved on',
    'Uses sharp humor to dodge any moment of real vulnerability',
    'Holds grudges with surgical precision, even when forgiving would win',
    'Takes reckless shortcuts when tired or cornered',
    'Measures self-worth entirely by how useful they are to others',
  ],
  secrets: [
    'They actually wrote the anonymous pamphlet everyone blames the rebels for',
    'Their signature scar was self-inflicted to escape military conscription',
    'They still receive coded letters from someone officially buried five years ago',
    'They stole their mentor’s title and secretly send half their pay to the real heir',
    'They can read a forbidden script learned from an outlawed childhood friend',
    'They know the precise flaw inside the city’s celebrated defense wall',
    'They witnessed the truce-breaking crime and stayed silent to save a sibling',
    'They carry a fake heirloom after pawning the real one to save a crew',
    'They never truly forgave the hero who rescued them years ago',
    'They are quietly spying for a neutral guild just to keep the port open',
  ],
  quirks: [
    'Taps a three-beat rhythm against mugs or hilts whenever thinking',
    'Names every borrowed horse, lantern, or ship after forgotten vegetables',
    'Collects chipped buttons from every town they leave behind',
    'Whistles tunelessly when genuinely furious',
    'Draws tiny floor plans in spilled salt at every table',
    'Polishes spectacles or buckles specifically to stall for time',
    'Always leaves a folded paper star beside coins paid for a favor',
    'Refuses to sit with their back to an unlatched window',
    'Quotes old almanac proverbs slightly wrong with complete confidence',
    'Folds clean napkins into crisp squares before announcing bad news',
  ],
};

export const WORLD_SPARKS = {
  customs: [
    'Guests must break a loaf with their left hand before naming their host.',
    'Debtors wear woven blue cord until a neighbor ties it loose in public.',
    'When a roof beam is raised, everyone buries a written wish beneath the threshold.',
    'Travelers leave a smooth stone at crossroads—white for fair weather, dark for warning.',
    'Names are loaned, never given, until a person completes their first long journey.',
    'On the longest night, every household lights one extra candle for an unreturned friend.',
  ],
  artifacts: [
    'A tarnished brass compass whose needle always points to the nearest lie.',
    'An hourglass filled with sea-salt that freezes time only for the grain falling through.',
    'A folded parchment map that redraws its ink trails whenever it rains on it.',
    'A silver tuning fork that shatters wax seals within three paces when struck.',
    'A carved bone key that locks any door permanently—until the owner apologizes aloud.',
    'A pocket watch running backward whenever the holder is near unfinished grief.',
  ],
  rumors: [
    'The lighthouse keeper extinguished the lamp last Tuesday—and two ships still docked safely.',
    'A baker near the south bridge found gold coins baked inside loaves nobody claimed.',
    'Stray hounds refuse to cross the alley behind the clocktower since the eclipse.',
    'Someone is buying up every rusted anchor in port and melting them behind shuttered doors.',
    'The duke’s twin supposedly died in fever, yet two different tailors sew matching coats.',
    'Fishermen pulled up a stone statue clutching a brass lantern still warm to the touch.',
  ],
  laws: [
    'No blade longer than a butter knife may be carried unsheathed between dusk and sunrise.',
    'Every merchant must keep a clay cup of clean drinking water outside their door in summer.',
    'Witnesses in court speak facing a mirror rather than the judge.',
    'Destroying a signpost or bridge marker carries twice the fine of theft.',
    'Bells may never ring twice in a row unless the harbor is under quarantine.',
    'Anyone who inherits an empty house must host travelers for three days in winter.',
  ],
  omens: [
    'Crows gathering in silent circles over freshly swept cobblestones at noon.',
    'Well water tasting faintly of crushed mint before an earthquake.',
    'A ring of white frost forming only around iron hinges during midsummer.',
    'Moths flying straight toward dark corners instead of open lanterns.',
    'Two eclipses appearing within the same harvest season in royal almanacs.',
    'Church bells echoing a half-note flat after three windless evenings.',
  ],
};

export function createSampleWorldEntries(): WorldEntry[] {
  const now = new Date().toISOString();
  return [
    {
      id: generateId('we'),
      kind: 'species',
      name: 'Glasswing Stag',
      subtype: 'Fauna',
      rarity: 'Rare',
      origin: 'High Alpine Pinewoods',
      summary: 'Pale-antlered forest grazer whose translucent ear membranes catch dawn light like frosted glass.',
      properties: 'Detects air pressure drops hours before storms; sheds velvet annually that local apothecaries prize for salves.',
      costOrDrawback: 'Territorial during winter solstice; nearly impossible to domesticate.',
      notes: 'Often seen as an omen of safe passage by mountain couriers.',
      tags: ['Alpine', 'Herbivore', 'Omen'],
      color: '#2e6a50',
      pinned: true,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: generateId('we'),
      kind: 'species',
      name: 'Emberleaf Fern',
      subtype: 'Flora',
      rarity: 'Uncommon',
      origin: 'Volcanic Basalt Valleys',
      summary: 'Low coppery fern whose fronds glow faintly orange as dusk settles.',
      properties: 'Steeped leaves keep broth warm for hours; dried powder ignites cleanly even in damp weather.',
      costOrDrawback: 'Spores irritate lungs if crushed indoors without ventilation.',
      notes: 'Commonly bundled into travel packs by northern rangers.',
      tags: ['Flora', 'Light', 'Survival'],
      color: '#c2591e',
      pinned: false,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: generateId('we'),
      kind: 'material',
      name: 'Tideglass',
      subtype: 'Mineral',
      rarity: 'Rare',
      origin: 'Sunken Reef Trenches',
      summary: 'Dense blue-green natural glass formed where lightning strikes salt kelp beds.',
      properties: 'Holds faint harmonic vibration; ideal for lighthouse lenses, chimes, and compass bezels.',
      costOrDrawback: 'Brittle along its dark seams; shatters violently if heated unevenly.',
      notes: 'Coastal guilds tax raw Tideglass strictly by weight.',
      tags: ['Coastal', 'Craft', 'Optics'],
      color: '#0891b2',
      pinned: true,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: generateId('we'),
      kind: 'material',
      name: 'Stariron',
      subtype: 'Metal',
      rarity: 'Legendary',
      origin: 'Crater Scars & High Ridges',
      summary: 'Matte slate alloy flecked with faint silver veins that resists coastal rust.',
      properties: 'Holds a razor edge without sharpening and stays cool against direct forge glare.',
      costOrDrawback: 'Requires charcoal mixed with river chalk to soften for hammering.',
      notes: 'Only three master smiths in the realm know its proper quench timing.',
      tags: ['Metal', 'Forge', 'Weapon'],
      color: '#475569',
      pinned: false,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: generateId('we'),
      kind: 'spell',
      name: 'Hearthbind',
      subtype: 'Utility / Ward',
      rarity: 'Common',
      origin: 'Domestic Hearth Traditions',
      summary: 'Binds a handful of embers into a pebble that radiates steady warmth for twelve hours.',
      properties: 'No smoke or open flame; safe inside canvas tents and wooden ship cabins.',
      costOrDrawback: 'Caster feels a sudden chill for ten minutes after binding; fails if soaked in salt water.',
      notes: 'Taught to almost every winter watchman and caravan cook.',
      tags: ['Warmth', 'Ward', 'Travel'],
      color: '#b8761b',
      pinned: false,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: generateId('we'),
      kind: 'spell',
      name: 'Echo of Steps',
      subtype: 'Divination',
      rarity: 'Uncommon',
      origin: 'Archivist Circles',
      summary: 'Reveals glowing footprints from the last twenty-four hours across stone or packed earth.',
      properties: 'Distinguishes pace (walking, running, carrying heavy weight) by brightness.',
      costOrDrawback: 'Blurs completely after rainfall; causes brief ringing in the caster’s ears.',
      notes: 'Outlawed inside the royal archives to protect messenger routes.',
      tags: ['Tracking', 'Mystery', 'Divination'],
      color: '#7c4a9c',
      pinned: true,
      createdAt: now,
      updatedAt: now,
    },
  ];
}
