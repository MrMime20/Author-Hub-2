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
  {
    id: 'preset-isles',
    name: 'Isles & Coasts',
    category: 'Place',
    entries: [
      'Skellig', 'Calmera', 'Osprey', 'Pelagos', 'Verveil', 'Coralline', 'Tidewatch', 'Driftwood',
      'Brineisle', 'Skerry', 'Marrowbay', 'Albatross', 'Gullhaven', 'Shingle', 'Stormcay', 'Kestrel',
      'Saltwind', 'Reefhold', 'Nautilus', 'Seaford', 'Breezholm', 'Breakwater', 'Shoal', 'Barnacle',
      'Rimecliff', 'Tidepool', 'Cove', 'Harborlight', 'Lagoons', 'Mariner', 'Sirenrock', 'Spindrift',
    ],
  },
  {
    id: 'preset-factions',
    name: 'Factions & Orders',
    category: 'Other',
    entries: [
      'Bellwardens', 'Ashborne', 'Lanternwrights', 'Silverloom', 'Keykeepers', 'Saltguild', 'Oathbreakers', 'Dawnwatch',
      'Cindercloaks', 'Ledgerbound', 'Vaelcourt', 'Rookcircle', 'Starweavers', 'Chalkmen', 'Tidecallers', 'Irongate',
      'Mothsyndic', 'Hearthguard', 'Quillconcord', 'Thornpact', 'Sablehand', 'Bridgewrights', 'Glasswrights', 'Nightwatch',
    ],
  },
  {
    id: 'preset-houses',
    name: 'Noble Houses',
    category: 'Other',
    entries: [
      'Ashford', 'Bellmont', 'Caldwell', 'Delacroix', 'Evershade', 'Fairfax', 'Garrick', 'Halcyon',
      'Ironwood', 'Kestrel', 'Lancaster', 'Montclair', 'Nightingale', 'Oakhart', 'Pendleton', 'Ravencrest',
      'Sinclair', 'Thornbury', 'Vane', 'Whitmore', 'Yarrow', 'Alder', 'Bramwell', 'Corvane',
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

export const PLACE_GENERATOR = {
  types: [
    'Cliffside harbor town built in stacked terraces',
    'Bridge-city spanning a wide misty canyon',
    'Sunken archive monastery carved into limestone',
    'Floating market fleet lashed to anchor buoys',
    'Frontier fort town circling a dry salt crater',
    'Walled orchard borough famous for winter cider',
    'High-altitude observatory village above the cloudline',
    'River-delta trading hub crisscrossed by rope ferries',
    'Ruined amphitheater repurposed as a lantern bazaar',
    'Quarried glass-mining settlement beside a black lake',
    'Fog-wrapped lighthouse spit connected at low tide',
    'Caravan oasis ringed by carved sandstone cisterns',
  ],
  atmospheres: [
    'Brisk, pragmatic, and smelling faintly of coal and wet pine',
    'Hushed and ceremonial, where locals lower voices indoors',
    'Bustling, colorful, and slightly chaotic after dusk',
    'Wind-scoured and austere, lit mostly by tallow lanterns',
    'Warm and neighborly on the surface, watchful underneath',
    'Sun-bleached and slow-paced until the noon bell strikes',
    'Cluttered with chalk notices, bunting, and half-finished repairs',
    'Crisp and damp, echoing with distant bells and gull cries',
    'Polite, manicured, and quietly obsessed with social rank',
    'Scrappy and resourceful, built from salvaged ship timber',
  ],
  features: [
    'A tidal bronze bell that rings by itself before heavy storms',
    'A single ancient bridge whose center stone is worn smooth like glass',
    'Public murals repainted every autumn to record the year’s gossip',
    'A clocktower missing its minute hand because nobody dares fix it',
    'Rooftop ropeways letting couriers cross town without touching mud',
    'A heated spring running straight beneath the main market hall',
    'Seven stone arches leaning slightly inward toward a dry well',
    'Rows of numbered brass lockboxes bolted into the harbor wall',
    'An overgrown conservatory where rare night-blooms thrive wild',
    'A colossal sundial carved across the entire cobblestone square',
  ],
  tensions: [
    'Merchants are quietly buying up land before an unannounced tax hike',
    'Two rival guilds refuse to share the only safe mountain pass',
    'A string of minor thefts targets only old maps and ledgers',
    'Refugees arriving from the border are straining winter grain stores',
    'Local watchmen are loyal to a retired captain instead of the mayor',
    'The water table is dropping an inch each month and officials deny it',
    'An heirloom monument cracked open during a festival, revealing hollow stone',
    'A popular healer announced they are leaving unless old debts are forgiven',
    'Strangers keep offering triple wages for guides into a sealed valley',
    'The town council is split over whether to honor a century-old truce',
  ],
  economies: [
    'Smoked river trout, willow baskets, and waterproof waxed canvas',
    'Rare cobalt pigments scraped from high quarry veins',
    'Precision lens grinding, pocket compasses, and glass chimes',
    'Salted kelp oil, hemp rigging, and salvaged hull iron',
    'Spiced orchard wines, cured cheeses, and dyed woolens',
    'Toll collection on the only sturdy bridge within forty miles',
    'Bookbinding, parchment tanning, and archival translation',
    'Apothecary tinctures distilled from high-ridge evergreens',
    'Tilework, glazed brick, and carved limestone gargoyles',
    'Courier pigeons, coded signal mirrors, and transit permits',
  ],
  hooks: [
    'The only boat leaving before the storm refuses passengers unless they carry a sealed crate.',
    'A stranger slips the exact coin owed to the protagonist’s missing relative into their cup.',
    'The innkeeper hangs a fresh brass key on the board bearing a character’s initials.',
    'Every notice board in town has just been scrubbed clean except for one pinned warning.',
    'An old ally was spotted crossing the north gate yesterday—using a dead person’s name.',
    'A ferryman offers free passage in exchange for delivering one unspoken message ashore.',
    'Local bells are ringing an hour early, and shutters are slamming shut up the hill.',
    'A festival auction is selling off a locked trunk pulled fresh from the river silt.',
  ],
};

export interface ScenePromptItem {
  tone: 'Tension' | 'Drama' | 'Banter' | 'Mystery' | 'Action';
  situation: string;
  conflict: string;
  subtext: string;
  beat: string;
  complication: string;
}

export const SCENE_PROMPTS: ScenePromptItem[] = [
  {
    tone: 'Tension',
    situation: 'Two characters share a small lamp-lit room while waiting out a storm.',
    conflict: 'One knows the other broke a promise; neither wants to speak it first.',
    subtext: 'Every polite question about the weather is really testing how far the lie goes.',
    beat: 'Pouring tea slowly enough that the steam hides a trembling hand.',
    complication: 'A third knock sounds at the door—from the exact person they were avoiding.',
  },
  {
    tone: 'Tension',
    situation: 'A negotiation over a single crucial map across a narrow tavern table.',
    conflict: 'Both sides desperately need the other’s backing, yet neither can afford to show weakness.',
    subtext: 'They are actually arguing about an old failure neither has forgiven.',
    beat: 'Sliding a coin back and forth across a deep groove in the tabletop.',
    complication: 'The map’s wax seal turns out to already be cracked beneath the ribbon.',
  },
  {
    tone: 'Drama',
    situation: 'Packing up a childhood bedroom or abandoned workshop before dawn.',
    conflict: 'One wants to burn the past and leave; the other wants to salvage one last memory.',
    subtext: 'Staying silent hurts less than admitting they are scared of parting ways.',
    beat: 'Discovering an unsent letter tucked between folded linens.',
    complication: 'The buyer arrives early with laborers holding crowbars at the gate.',
  },
  {
    tone: 'Drama',
    situation: 'A quiet apology in the aftermath of a public mistake.',
    conflict: 'The wronged character is willing to forgive, but refuses to pretend it didn’t cost them.',
    subtext: 'Pride keeps turning sincere sentences into stiff formality.',
    beat: 'Mending a torn strap or cleaning soot from a sleeve while avoiding eye contact.',
    complication: 'An outsider interrupts to praise the very outcome that tore them apart.',
  },
  {
    tone: 'Banter',
    situation: 'Two reluctant partners forced to share one horse, cart, or cramped hiding spot.',
    conflict: 'They disagree on the plan, the route, and who actually got them into this mess.',
    subtext: 'Beneath the bickering, they are starting to genuinely trust each other’s instincts.',
    beat: 'Passing snacks back and forth while refusing to smile first.',
    complication: 'Their hushed argument wakes a sleeping watchdog or passing patrol.',
  },
  {
    tone: 'Banter',
    situation: 'Pretending to be a wealthy couple or mismatched merchants to slip past a checkpoint.',
    conflict: 'One improvises far too flamboyantly while the other tries desperately to keep cover.',
    subtext: 'Each tries to catch the other off-guard without dropping their charming smile.',
    beat: 'Pinching a wrist just beneath the cloak line while bowing politely to the guard.',
    complication: 'The guard unexpectedly recognizes one of their fabricated hometowns.',
  },
  {
    tone: 'Mystery',
    situation: 'Inspecting a locked study or cabin right after a disappearance.',
    conflict: 'Two investigators read the exact same clue as pointing to opposite suspects.',
    subtext: 'One of them quietly pockets a small object before the other looks up.',
    beat: 'Holding a fresh candle stub close to dust to see which way footprints moved.',
    complication: 'A clock chimes inside a locked desk drawer that wasn’t ticking a minute ago.',
  },
  {
    tone: 'Mystery',
    situation: 'Questioning an eyewitness who refuses to drop a mundane chore.',
    conflict: 'Every detail sounds completely ordinary—except one date or color is impossible.',
    subtext: 'The witness isn’t protecting the culprit; they are terrified of being dragged back in.',
    beat: 'Stopping mid-sentence to stare past the protagonist’s shoulder at the street window.',
    complication: 'The witness gives the exact same alibi they gave a different stranger last night.',
  },
  {
    tone: 'Action',
    situation: 'Escaping a crowded market square right after a cover is blown.',
    conflict: 'Staying together slows them down; splitting up leaves one unarmed.',
    subtext: 'One character secretly chooses the riskier lane to draw pursuit away.',
    beat: 'Tipping a spice stall or hanging awning to break line of sight cleanly.',
    complication: 'The shortcut bridge has just been raised to let a barge through.',
  },
  {
    tone: 'Action',
    situation: 'Holding a narrow staircase or doorway with seconds before reinforcements arrive.',
    conflict: 'The lock won’t catch, and the improvised barricade is already cracking.',
    subtext: 'Someone has to decide whether to retreat with the objective or go back for a friend.',
    beat: 'Wedging a snapped hilt into the hinge seam as boots hammer closer.',
    complication: 'Smoke begins pouring upward from the cellar beneath their feet.',
  },
];

export const FACTION_GENERATOR = {
  archetypes: [
    'Archival guild controlling maps, deeds, and verified history',
    'Coastal smuggling ring disguised as a lighthouse repair charity',
    'Civic watch fraternity answering to nobody on the crown council',
    'Traveling apothecaries bound by an unspoken vow of neutrality',
    'Disgraced noble house quietly buying up city mortgages',
    'Underground courier network using street musicians as relays',
    'Artisan union that secretly enforces trade embargoes',
    'Religious order tasked with tending forgotten border shrines',
    'Academic circle chasing dangerous pre-collapse engineering',
    'Mercenary cooperative paid exclusively in land or favors',
  ],
  publicGoals: [
    'Keep trade roads clear and toll rates fair for working merchants',
    'Preserve ancient manuscripts before damp and war erase them',
    'Provide clean water, shelter, and winter firewood to lower wards',
    'Mediate border disputes without summoning royal armies',
    'Maintain harbor beacons, buoys, and safe sea charts',
    'Train reliable apprentices and certify fair weights and measures',
    'Protect pilgrims crossing the high passes between seasons',
    'Fund public hospitals and apothecary stalls during fevers',
  ],
  secretAgendas: [
    'Quietly rigging succession votes by erasing inconvenient birth records',
    'Stockpiling rare ore to break the capital’s monopoly within five years',
    'Searching for a sealed chamber directly beneath the royal courthouse',
    'Helping wanted dissidents vanish under new coastal identities',
    'Forcing two rival towns to feud so both rely on their mediation fees',
    'Tracking a lineage of descendants tied to a vanished expedition',
    'Collecting blackmail leverage on every magistrate who owes them favors',
    'Preparing an evacuation plan for a disaster only they noticed coming',
  ],
  emblems: [
    'A chipped silver key crossed over a sprig of dried lavender',
    'Three chalk dashes slanted beneath an open crescent',
    'A folded paper lantern pinned inside a cloak lapel',
    'An iron compass rose missing its eastern point',
    'A coiled hemp knot tied with one strand of crimson twine',
    'A wax seal stamped with a resting moth over twin waves',
    'A brass coin filed flat on one side so it rests flush on palms',
    'An amber glass bead threaded onto the left bootlace',
  ],
  rifts: [
    'Younger members want open confrontation; elders swear by quiet patience',
    'Two regional chapters disagree over who truly inherited the founder’s seal',
    'Half the leadership wants to accept a lucrative crown charter; half calls it a trap',
    'A charismatic quartermaster is skimming funds to bankroll an unauthorized rescue',
    'Old debts to an unsavory financier are coming due at the worst possible moment',
    'One inner circle refuses to share vital intelligence with the rank and file',
  ],
  weaknesses: [
    'Relies entirely on a single coded ledger stored inside one fragile safe',
    'Owes its safe harbor to a magistrate who is about to retire',
    'Struggles to recruit quickly because initiation takes a full year',
    'Cannot operate in broad daylight without ruining its spotless public reputation',
    'All revenue funnels through one heavily taxed mountain customs house',
    'Bound by a strict code that enemies can easily exploit against them',
  ],
};

export const RELIC_GENERATOR = {
  forms: [
    'Tarnished brass pocket astrolabe with one crooked ring',
    'Bone-handled letter opener etched with hairline waves',
    'Woven scarf dyed deep indigo that never stays damp',
    'Pocket journal whose pages only accept iron-gall ink',
    'Cracked porcelain teacup banded neatly with copper wire',
    'Small silver bell lacking an internal clapper',
    'Pair of amber spectacles fitted with mismatched lenses',
    'Hollow wooden flute carved from lightning-split ash',
    'Signet ring engraved with a constellation no longer visible',
    'Leather satchel lined internally with thin hammered tin',
  ],
  effects: [
    'Reveals the last emotion felt strongly inside any empty room',
    'Silences footsteps and creaking boards within a ten-pace circle for five minutes',
    'Translates handwritten ink from one forgotten script into the reader’s tongue',
    'Pulls tiny metal objects—keys, needles, loose latches—smoothly toward the palm',
    'Preserves a single fragile blossom, document, or vial completely unchanged by time',
    'Projects a faint glowing map of corridors the bearer has already walked today',
    'Lets two holders hear one whispered sentence across any distance once per dusk',
    'Hardens rain, mist, or smoke into a brief veil sturdy enough to block arrows',
    'Binds a spoken promise so tightly that breaking it snaps the cord aloud',
    'Detects concealed hinges, hollow masonry, and false floors by warming slightly',
  ],
  triggers: [
    'Activated only while holding a single steady breath',
    'Works when bathed in indirect moonlight or reflected lantern glare',
    'Requires tapping three slow beats against wood or stone',
    'Wakes after rubbing a pinch of coarse salt across the rim',
    'Triggers automatically whenever the bearer tells a complete truth',
    'Needs a single drop of cold rainwater placed inside the groove',
    'Unlocks when turned three clicks counterclockwise against the wrist',
    'Responds only to someone who genuinely does not want to use it',
  ],
  drawbacks: [
    'Borrows the user’s sense of taste for several hours afterward',
    'Leaves frost crystals ringing the holder’s fingertips for half a day',
    'Drains lamp oil and extinguishes open candles within two paces',
    'Quietly erases the memory of the user’s own minor errands from that morning',
    'Causes dogs, horses, and crows nearby to stare uneasily until sheathed',
    'Turns one tiny thread on the bearer’s clothing silver with every use',
    'Produces a faint ringing hum audible to anyone with keen hearing',
    'Refuses to trigger twice for the same question or target in one week',
  ],
  tells: [
    'Smells sharply of crushed thyme and cold ozone when active',
    'Vibrates like a tuning fork struck underwater',
    'Draws tiny dust motes into slow vertical spirals above it',
    'Turns lukewarm even on the coldest winter pass',
    'Casts a shadow leaning slightly opposite the nearest lamp',
    'Beads with clean condensation even in desert dry heat',
  ],
  origins: [
    'Recovered from a sunken mail barge after a century of low tides',
    'Left behind as collateral by a traveler who never returned for their coat',
    'Crafted by an eccentric watchmaker trying to outsmart a royal curfew',
    'Smuggled out of a dissolving abbey tucked inside a hollowed loaf',
    'Won in a midnight dice game against a courier wearing no insignia',
    'Found sealed inside a brick wall during tavern chimney repairs',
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
    {
      id: generateId('we'),
      kind: 'place',
      name: 'Saltspire Harbor',
      subtype: 'Harbor',
      rarity: 'Common',
      origin: 'Western Breakwater Coast',
      summary: 'Tiered limestone port built around a tidal bronze bell that rings automatically before gales.',
      properties: 'Protected deep-water anchorage, rooftop courier ropeways, and the realm’s oldest lens-grinding guild.',
      costOrDrawback: 'Steep customs tolls and dense autumn fog that swallows ships for days.',
      notes: 'Neutral ground during the coastal treaties; no banners allowed on the pier.',
      tags: ['Port', 'Trade', 'Coastal'],
      color: '#b8761b',
      pinned: true,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: generateId('we'),
      kind: 'place',
      name: 'The Sunken Cloister',
      subtype: 'Ruins',
      rarity: 'Rare',
      origin: 'Pale Mire Lowlands',
      summary: 'Partially submerged limestone abbey whose upper lantern gallery stays dry at low water.',
      properties: 'Echoing stone vaults lined with wax-sealed chronicle jars and subterranean warm springs.',
      costOrDrawback: 'Rising evening tides trap anyone unfamiliar with the high-causeway stairs.',
      notes: 'Rumored to hold pre-treaty maps erased from the capital’s archives.',
      tags: ['Ruins', 'Archive', 'Mystery'],
      color: '#475569',
      pinned: false,
      createdAt: now,
      updatedAt: now,
    },
  ];
}
