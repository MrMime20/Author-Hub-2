export type FaunaBiome =
  | 'All'
  | 'Forest'
  | 'Ocean'
  | 'Mountain'
  | 'Desert'
  | 'Sky'
  | 'Underdark';

export const FAUNA_BIOMES: FaunaBiome[] = [
  'All',
  'Forest',
  'Ocean',
  'Mountain',
  'Desert',
  'Sky',
  'Underdark',
];

export const FAUNA_GENERATOR = {
  namePrefixes: [
    'Ash', 'Amber', 'Barrow', 'Blight', 'Brine', 'Cinder', 'Cloud', 'Copper', 'Dawn',
    'Dusk', 'Frost', 'Gale', 'Glass', 'Gloom', 'Hollow', 'Iron', 'Jade', 'Lantern',
    'Lichen', 'Mire', 'Moon', 'Moss', 'Night', 'Ochre', 'Pale', 'Quill', 'Reed',
    'Rime', 'Saffron', 'Salt', 'Shadow', 'Shale', 'Silver', 'Silt', 'Spore', 'Star',
    'Stone', 'Storm', 'Sun', 'Thistle', 'Thorn', 'Tide', 'Timber', 'Umber', 'Velvet',
  ],
  nameDescriptors: [
    'back', 'bell', 'claw', 'crest', 'fang', 'fin', 'fur', 'horn', 'hide', 'maw',
    'plume', 'scale', 'shell', 'snout', 'spine', 'step', 'tail', 'tooth', 'wing', 'weaver',
  ],
  nameNounsByBiome: {
    Forest: ['Stag', 'Fox', 'Boar', 'Owl', 'Lynx', 'Hound', 'Beetle', 'Moth', 'Wren', 'Serpent', 'Badger', 'Mantis'],
    Ocean: ['Leviathan', 'Ray', 'Eel', 'Nautilus', 'Seal', 'Heron', 'Urchin', 'Shark', 'Whale', 'Crab', 'Drake', 'Tern'],
    Mountain: ['Ram', 'Eagle', 'Ibex', 'Wolf', 'Yak', 'Viper', 'Condor', 'Lion', 'Hare', 'Bear', 'Pika', 'Hawk'],
    Desert: ['Jackal', 'Scarab', 'Addax', 'Kestrel', 'Gecko', 'Scorpion', 'Vulture', 'Jerboa', 'Cobra', 'Antelope', 'Hyena'],
    Sky: ['Albatross', 'Swift', 'Kite', 'Manta', 'Gryph', 'Falcon', 'Heron', 'Swallow', 'Roc', 'Glider', 'Harrier'],
    Underdark: ['Blindfish', 'Crawler', 'Stalker', 'Bat', 'Newt', 'Centipede', 'Toad', 'Snail', 'Spider', 'Mole', 'Leech'],
  } as Record<Exclude<FaunaBiome, 'All'>, string[]>,
  classifications: [
    'Mammalian beast',
    'Avian predator',
    'Amphibian scavenger',
    'Armored insectoid',
    'Deep-water leviathan',
    'Pack-hunting reptile',
    'Migratory grazer',
    'Semi-sentient mimic',
    'Symbiotic colony creature',
    'Burrowing omnivore',
  ],
  habitatsByBiome: {
    Forest: [
      'Moss-heavy cedar canopies and sunken root hollows',
      'Misty fern ravines near cold forest springs',
      'Old-growth burned clearings regrowing in silver birch',
      'Tangled bramble thickets bordering ancient logging roads',
    ],
    Ocean: [
      'Sunlit kelp cathedrals above shelf drop-offs',
      'Thermal vents and cracked basalt trenches',
      'Tidal sea caves flooded twice daily with green brine',
      'Open pelagic currents far outside shipping lanes',
    ],
    Mountain: [
      'Wind-scoured scree slopes above the treeline',
      'Limestone cliff ledges warmed by morning sun',
      'Glacial meltwater basins ringed with slate',
      'Cloud-wrapped alpine saddles used by winter caravans',
    ],
    Desert: [
      'Shaded canyon cisterns carved through red sandstone',
      'Salt-crusted dry lakebeds beneath blistering haze',
      'Dune slip-faces cooled by sudden night winds',
      'Scrubland oases ringed with thorn acacia',
    ],
    Sky: [
      'Thermal updraft columns rising off coastal cliffs',
      'High storm fronts where thunderheads gather',
      'Floating mist banks clinging to spire ridges',
      'Upper trade-wind highways crossed by air-couriers',
    ],
    Underdark: [
      'Damp cathedral caverns lit by slow-glowing fungi',
      'Flooded sinkhole tunnels feeding subterranean rivers',
      'Dry chalk galleries hollowed by ancient aquifers',
      'Warm volcanic fissures smelling faintly of sulfur',
    ],
  } as Record<Exclude<FaunaBiome, 'All'>, string[]>,
  diets: [
    'Feeds exclusively on bioluminescent lichen and damp bark',
    'Ambush carnivore hunting weak or straggling travelers along game trails',
    'Filter-feeds on airborne pollen, mist insects, and ash motes',
    'Scavenges iron-rich bones, carrion, and rusted armor fragments',
    'Omnivorous forager raiding grain cellars and orchard windfalls',
    'Grazer that swallows small pebbles to digest tough silica grasses',
    'Symbiotic feeder cleaning parasites from larger migratory megafauna',
    'Nocturnal hunter tracking prey solely by heartbeat vibration',
    'Collects nectar and resin to ferment sweet winter stores inside nests',
    'Preys on burrowing worms by mimicking rainfall drumming on soil',
  ],
  adaptations: [
    'Plates along its spine shift hue to match wet stone or fog',
    'Emits a hollow bell-like resonance that disorients pursuers',
    'Secretes a waxy, frost-proof coat prized for waterproof stitching',
    'Sheds brittle outer quills that rattle warnings before a charge',
    'Stores weeks of clean water inside pleated throat pouches',
    'Eyes reflect faint lantern light across a quarter mile of darkness',
    'Jointed limbs lock rigid so it can sleep upright disguised as driftwood',
    'Tracks magnetic iron veins beneath earth during seasonal migrations',
    'Sweats a bitter copper-scented oil that wards off biting flies',
    'Glides silently for half a league using stretched rib-membranes',
  ],
  roles: [
    'Keystone pollinator keeping high-valley orchards alive each spring',
    'Tracks approaching storms hours ahead by dropping close to ground',
    'Hunted illegally for lantern oil that burns clean with zero smoke',
    'Tamed by border couriers as reliable, sure-footed night mounts',
    'Clears diseased carcasses before rot can foul village wells',
    'Considered a living boundary marker between rival clans',
    'Indicates hidden underground springs wherever its burrows cluster',
    'Disrupts caravan bells and compasses when passing in migrating herds',
    'Forms unexpected alliances with lighthouse keepers for scrap fish',
    'Marks old battlefields where its nesting mounds glow pale green',
  ],
  threats: [
    'Territorial during autumn rut — knocks pack mules clean off narrow trails',
    'Mild venom numbs fingertips for a day, spoiling archery or lockpicking',
    'Hunts in coordinated quiet rings, testing campfires before closing in',
    'Harmless alone, yet swarms strip sails and ropeways down to bare wood',
    'Attracts apex predators whenever its loud mating call echoes across valleys',
    'Spreads stubborn spore-rash to handlers who neglect thick oiled gloves',
    'Unpredictably bold near salt sacks, lanterns, and shiny brass buttons',
    'Stomps hollow ground causing hidden sinkholes beneath careless riders',
    'Protective mothers defend nests fiercely for a full mile around cliffs',
    'Rarely attacks directly, preferring to lure hunters toward sheer drops',
  ],
  harvests: [
    'Supple water-tight pelts traded high at coastal shipyards',
    'Translucent shed shells ground into luminous mapmaker ink',
    'Hard ivory horns carved into weather-sealed scroll cases',
    'Dense tail feathers prized for silent long-range fletching',
    'Refined oil keeps steel blades bright against salt air rust',
    'Dried glands steep into bitter fever-breaking trail tea',
    'Flexible tendons braid into bowstrings that resist rain stretch',
    'Mineral-rich dung serves as prized black-market gunpowder binder',
    'Hollow wing bones fashion clear-voiced signal whistles',
    'Resin-coated nests burn slow as stormproof watch-torches',
  ],
};

export type MaterialCategory =
  | 'All'
  | 'Metal'
  | 'Mineral'
  | 'Herb'
  | 'Timber'
  | 'Textile'
  | 'Alchemical';

export const MATERIAL_CATEGORIES: MaterialCategory[] = [
  'All',
  'Metal',
  'Mineral',
  'Herb',
  'Timber',
  'Textile',
  'Alchemical',
];

export const MATERIAL_GENERATOR = {
  adjectives: [
    'Ash', 'Bitter', 'Brine', 'Cinder', 'Cloud', 'Cold-drawn', 'Copper', 'Dawn',
    'Deep', 'Ember', 'Frost', 'Gilded', 'Glass', 'Gloom', 'Hollow', 'Iron', 'Lantern',
    'Lichen', 'Moon', 'Pale', 'Pitch', 'Quick', 'Raw', 'Red', 'Rime', 'Salt',
    'Sea-washed', 'Shadow', 'Silt', 'Silver', 'Smoke', 'Star', 'Storm', 'Sun-bleached',
    'Thorn', 'Tide', 'Veiled', 'Verdigris', 'White', 'Winter',
  ],
  nounsByCategory: {
    Metal: ['Iron', 'Bronze', 'Steel', 'Tin', 'Pewter', 'Silver', 'Brass', 'Alloy', 'Lead', 'Orichalc'],
    Mineral: ['Quartz', 'Slate', 'Obsidian', 'Marble', 'Shale', 'Chalk', 'Amber', 'Basalt', 'Opal', 'Flint'],
    Herb: ['Moss', 'Root', 'Sage', 'Lichen', 'Fern', 'Nettle', 'Bloom', 'Clover', 'Thyme', 'Bramble'],
    Timber: ['Cedar', 'Ashwood', 'Yew', 'Birch', 'Ironwood', 'Driftwood', 'Pine', 'Oak', 'Heartwood', 'Willow'],
    Textile: ['Silk', 'Linen', 'Felt', 'Canvas', 'Wool', 'Hemp', 'Velvet', 'Lace', 'Cord', 'Sackcloth'],
    Alchemical: ['Resin', 'Ash', 'Salt', 'Oil', 'Ichor', 'Dust', 'Tallow', 'Tar', 'Quicksilver', 'Vitriol'],
  } as Record<Exclude<MaterialCategory, 'All'>, string[]>,
  rarities: ['Common', 'Uncommon', 'Rare', 'Very Rare', 'Restricted'],
  origins: [
    'Quarried exclusively from flooded coastal sea-cliffs during spring low tides',
    'Harvested from high-altitude lightning-struck groves after autumn storms',
    'Refined from kiln slag left behind by a vanished pre-treaty empire',
    'Scraped off damp stone walls inside deep hot-spring caverns',
    'Collected as drift deposits along volcanic delta sandbars',
    'Traded downriver by nomadic guilds guarding secret processing camps',
    'Grown only in shaded ash-beds fertilized by volcanic winter fallout',
    'Recovered from sunken galleys resting below cold northern currents',
    'Distilled over three full nights from resinous pine knots and sea salt',
    'Smelted beside wind-fed ridge furnaces where air runs thin and cold',
  ],
  appearances: [
    'Matte blue-gray surface flecked with fine copper-colored veins',
    'Translucent pale honey glow when held before open flame',
    'Fibrous dark bark striated with silvery threads that snap straight',
    'Fine dusty powder that clings to fingertips and smells of wet flint',
    'Brittle glassy sheen fracturing cleanly into razor-edged crescents',
    'Heavy warm weight with an oil-slick iridescence in overcast light',
    'Soft cream-colored strands that turn dark indigo after rainwater exposure',
    'Pitted charcoal crust hiding a polished mirror-bright core',
    'Dull olive tint brightening sharply when rubbed with beeswax',
    'Crisp crystalline needles arranged like frost across a windowpane',
  ],
  properties: [
    'Stays noticeably cool to the touch even inside forge fires',
    'Resists saltwater corrosion for decades without paint or grease',
    'Absorbs vibration and muffles footsteps across hollow stone',
    'Holds a sharp edge twice as long yet shatters if bent sharply sideways',
    'Burns slow and odorless with a faint green-gold halo',
    'Swells gently when damp, sealing ship hulls and cistern cracks tight',
    'Repels insects, moths, and dry-rot mold from stored scrolls',
    'Conducts weak electrical or arcane current with audible humming',
    'Lighter than pine yet bears loads equal to seasoned oak beams',
    'Changes color slightly whenever storm pressure drops suddenly',
  ],
  uses: [
    'Woven into weatherproof courier cloaks and long-voyage sailcloth',
    'Forged into lantern frames, compass needles, and treaty signet rings',
    'Ground into pigment for royal maps that refuse to fade in sunlight',
    'Steeped into poultices easing joint ache and high-altitude frostbite',
    'Inlaid across vault doors to reveal tampering through hairline cracks',
    'Mixed into mortar for seawalls, aqueduct arches, and bell towers',
    'Used as crisp currency weights by impartial harbor assay offices',
    'Braided into snare wire, harp strings, and delicate surgical sutures',
    'Distilled into preservative oil protecting parchment for centuries',
    'Carved into counterweight gears inside astronomical clocktowers',
  ],
  drawbacks: [
    'Emits toxic yellow fumes unless worked beneath roaring chimney drafts',
    'Degrades rapidly in direct midday sunlight without heavy wax sealing',
    'Requires three times the fuel weight to refine into usable ingots',
    'Strictly taxed or monopolized by crown guilds with harsh smuggling fines',
    'Triggers migraines and dry coughs for craftsmen after long exposure',
    'Spoils completely if touched by raw iron during curing',
    'Only harvests cleanly during two narrow moonless weeks per year',
    'Attracts rust-beetles and damp rot when packed near ordinary grain',
    'Leaves indelible crimson stains on bare hands for weeks afterward',
    'Supply veins run thin, sparking bitter border disputes between towns',
  ],
  rumors: [
    'Blacksmiths swear a single shard tucked beneath a threshold stops nightmares',
    'Old smugglers claim the finest grade only washes ashore after royal funerals',
    'Scholars suspect the modern veins are slowly migrating deeper underground',
    'A rival port secretly hoards half the harvest to corner lighthouse maintenance',
    'Local miners refuse to whistle while carrying raw sacks out of the pit',
    'Forged weapons of this stuff reportedly ring a half-note flat before bloodshed',
    'Apothecaries pay triple for unwashed batches still carrying cave dew',
    'Guild masters keep the refining recipe split across three locked ledgers',
  ],
};

function pick<T>(arr: readonly T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

export interface GeneratedFauna {
  name: string;
  biome: Exclude<FaunaBiome, 'All'>;
  classification: string;
  habitat: string;
  diet: string;
  adaptation: string;
  role: string;
  threat: string;
  harvest: string;
}

export function rollFauna(biomeFilter: FaunaBiome = 'All'): GeneratedFauna {
  const biomes = Object.keys(FAUNA_GENERATOR.nameNounsByBiome) as Exclude<FaunaBiome, 'All'>[];
  const biome = biomeFilter === 'All' ? pick(biomes) : biomeFilter;
  const prefix = pick(FAUNA_GENERATOR.namePrefixes);
  const desc = pick(FAUNA_GENERATOR.nameDescriptors);
  const noun = pick(FAUNA_GENERATOR.nameNounsByBiome[biome]);
  const useCompound = Math.random() > 0.3;
  const name = useCompound ? `${prefix}${desc} ${noun}` : `${prefix} ${noun}`;

  return {
    name,
    biome,
    classification: pick(FAUNA_GENERATOR.classifications),
    habitat: pick(FAUNA_GENERATOR.habitatsByBiome[biome]),
    diet: pick(FAUNA_GENERATOR.diets),
    adaptation: pick(FAUNA_GENERATOR.adaptations),
    role: pick(FAUNA_GENERATOR.roles),
    threat: pick(FAUNA_GENERATOR.threats),
    harvest: pick(FAUNA_GENERATOR.harvests),
  };
}

export interface GeneratedMaterial {
  name: string;
  category: Exclude<MaterialCategory, 'All'>;
  rarity: string;
  origin: string;
  appearance: string;
  properties: string;
  uses: string;
  drawback: string;
  rumor: string;
}

export function rollMaterial(categoryFilter: MaterialCategory = 'All'): GeneratedMaterial {
  const cats = Object.keys(MATERIAL_GENERATOR.nounsByCategory) as Exclude<
    MaterialCategory,
    'All'
  >[];
  const category = categoryFilter === 'All' ? pick(cats) : categoryFilter;
  const name = `${pick(MATERIAL_GENERATOR.adjectives)} ${pick(
    MATERIAL_GENERATOR.nounsByCategory[category]
  )}`;
  return {
    name,
    category,
    rarity: pick(MATERIAL_GENERATOR.rarities),
    origin: pick(MATERIAL_GENERATOR.origins),
    appearance: pick(MATERIAL_GENERATOR.appearances),
    properties: pick(MATERIAL_GENERATOR.properties),
    uses: pick(MATERIAL_GENERATOR.uses),
    drawback: pick(MATERIAL_GENERATOR.drawbacks),
    rumor: pick(MATERIAL_GENERATOR.rumors),
  };
}
