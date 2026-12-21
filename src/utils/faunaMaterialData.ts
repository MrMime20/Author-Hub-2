export type NatureKind = 'All' | 'Fauna' | 'Flora' | 'Fungi' | 'Insects';

export const NATURE_KINDS: NatureKind[] = ['All', 'Fauna', 'Flora', 'Fungi', 'Insects'];

export type NatureRarity = 'All' | 'Common' | 'Uncommon' | 'Rare' | 'Mythic';

export const NATURE_RARITIES: NatureRarity[] = ['All', 'Common', 'Uncommon', 'Rare', 'Mythic'];

export type FaunaBiome =
  | 'All'
  | 'Forest'
  | 'Ocean'
  | 'Mountain'
  | 'Desert'
  | 'Wetland'
  | 'Sky'
  | 'Underdark';

export const FAUNA_BIOMES: FaunaBiome[] = [
  'All',
  'Forest',
  'Ocean',
  'Mountain',
  'Desert',
  'Wetland',
  'Sky',
  'Underdark',
];

export const NATURE_BIOMES: FaunaBiome[] = FAUNA_BIOMES;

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
    Wetland: ['Heron', 'Crocodile', 'Otter', 'Bittern', 'Newt', 'Bullfrog', 'Turtle', 'Mink', 'Ibises', 'Eel', 'Egret', 'Capercaillie'],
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
    Wetland: [
      'Flooded cypress flats tangled with hanging Spanish moss',
      'Peat-dark reed channels shifting between slow river braids',
      'Brackish salt-marsh estuaries flooded twice daily',
      'Sunken willow hummocks rising out of warm marsh fog',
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

export const FLORA_GENERATOR = {
  namePrefixes: [
    'Amber', 'Ash', 'Bell', 'Bitter', 'Blood', 'Brine', 'Cinder', 'Cloud', 'Copper',
    'Dawn', 'Dew', 'Dusk', 'Frost', 'Glass', 'Gloom', 'Honey', 'Iron', 'Lantern',
    'Milk', 'Mist', 'Moon', 'Ochre', 'Pale', 'Red', 'Rime', 'Saffron', 'Salt',
    'Shadow', 'Silk', 'Silver', 'Smoke', 'Star', 'Storm', 'Sun', 'Thorn', 'Tide',
    'Velvet', 'Weeping', 'White', 'Winter',
  ],
  nameDescriptors: [
    'bark', 'bell', 'berry', 'bloom', 'brier', 'bud', 'frond', 'leaf', 'petal',
    'pod', 'root', 'sap', 'seed', 'shade', 'spire', 'stem', 'thorn', 'vine', 'wort',
  ],
  nameNounsByBiome: {
    Forest: ['Oak', 'Fern', 'Ivy', 'Briar', 'Cedar', 'Orchid', 'Hazel', 'Bramble', 'Birch', 'Clover', 'Thistle', 'Alder'],
    Ocean: ['Kelp', 'Seagrass', 'Lotus', 'Sea-Fan', 'Bladderwrack', 'Ribbonweed', 'Tide-Reed', 'Brine-Lily', 'Sargasso'],
    Mountain: ['Pine', 'Edelweiss', 'Juniper', 'Saxifrage', 'Larch', 'Heather', 'Poppy', 'Moss-Mat', 'Yarrow', 'Gentian'],
    Desert: ['Cactus', 'Agave', 'Sage', 'Acacia', 'Yucca', 'Creosote', 'Aloe', 'Ocotillo', 'Saltbush', 'Desert-Rose'],
    Wetland: ['Willow', 'Cypress', 'Lotus', 'Cattail', 'Sundew', 'Mangrove', 'Reed', 'Bog-Lily', 'Pitcher', 'Sedge'],
    Sky: ['Air-Fern', 'Cloud-Moss', 'Wind-Seed', 'Sky-Orchid', 'Drifter', 'Gale-Grass', 'Mist-Vine', 'Thermal-Pod'],
    Underdark: ['Blind-Fern', 'Pale-Vine', 'Drip-Moss', 'Chalk-Root', 'Gloom-Lily', 'Vault-Ivy', 'Seep-Reed', 'Shale-Brier'],
  } as Record<Exclude<FaunaBiome, 'All'>, string[]>,
  classifications: [
    'Old-growth canopy tree',
    'Climbing woody vine',
    'Perennial flowering herb',
    'Water-storing succulent',
    'Carnivorous pitcher plant',
    'Floating aquatic mat',
    'Root-parasitic creeper',
    'Thorny hedgerow shrub',
    'Wind-drifting epiphyte',
    'Deep-rooted tussock grass',
  ],
  habitatsByBiome: {
    Forest: [
      'Dappled sun-breaks where ancient trunks fell decades ago',
      'Cold mossy banks above shaded trout brooks',
      'Deep leaf-litter hollows rich with fallen cedar needles',
      'Tangled woodland edges bordering wet stone walls',
    ],
    Ocean: [
      'Sunlit shallow shoals swept clean by brisk coastal currents',
      'Warm lagoon mudflats exposed during low spring tides',
      'Submerged basalt shelves anchored against storm surge',
      'Drifting pelagic weed-rafts far out along warm currents',
    ],
    Mountain: [
      'Wind-scoured rock crevices catching faint midday warmth',
      'High snowmelt meadows that bloom for six bright weeks',
      'Cracked slate screes directly beneath melting glacier tongues',
      'Exposed ridge crests sculpted flat by winter gales',
    ],
    Desert: [
      'Gravel dry-washes that flood briefly once every few years',
      'Shaded north-facing cliff alcoves fed by mineral seeps',
      'Hard alkali flats crusted white beneath salt haze',
      'Stabilized dune hollows shaded by scrubby thorn thickets',
    ],
    Wetland: [
      'Standing blackwater margins thick with sunken roots',
      'Swaying peat bogs where footsteps sink ankle-deep in moss',
      'Tidal marsh hummocks flooded alternately with salt and rain',
      'Slow oxbow bends blanketed in floating green petals',
    ],
    Sky: [
      'Sun-drenched cliff ledges bathed in upward sea-mist',
      'High spire branches anchored above the low cloud layer',
      'Crumbling viaduct stones swept continuously by wet gusts',
      'Suspended bark-cradles dangling in mountain thermals',
    ],
    Underdark: [
      'Damp limestone drip-curtains beside underground springs',
      'Warm geothermal ledges bathed in mineral vapor',
      'Silt-lined cavern banks washed by slow subterranean streams',
      'Cool chalk fissures lit dimly by pale lichen colonies',
    ],
  } as Record<Exclude<FaunaBiome, 'All'>, string[]>,
  behaviors: [
    'Opens tightly furled blossoms only during rainstorms or heavy evening fog',
    'Fires barbed seed pods with audible snaps when afternoon heat peaks',
    'Tracks shifting sunlight hourly, leaving crisp geometric shadow arcs',
    'Secretes sweet amber dew along leaves to draw protective ant colonies',
    'Sheds thick silver bark each winter to smother competing seedlings below',
    'Blooms once every seven years in synchronized pale drifts across valleys',
    'Curls its fronds shut within seconds when brushed by passing footsteps',
    'Sends fine thread-roots across rock seams seeking iron-rich meltwater',
    'Releases warm cinnamon-like pollen clouds at dusk to summon night moths',
    'Stores sweet milky sap underground through multi-year drought cycles',
  ],
  adaptations: [
    'Waxy blue-green needles shed frost and reflect harsh glare',
    'Leaves exude fine salt crystals that sparkle faintly in low light',
    'Hollow floating bladders hold seeds upright through turbulent currents',
    'Bitter coppery sap rapidly seals torn stems against grazing beasts',
    'Fine translucent hairs capture passing fog straight into root crowns',
    'Deep fireproof bark survives brief brushfires and sprouts fresh shoots',
    'Pale undersides glow softly after dusk after absorbing midday sun',
    'Flexible segmented stems bend flat during gales without snapping',
    'Tiny hooked burrs hitch rides across continents in caravan wool',
    'Acidic root exudate slowly etches handholds straight into bare slate',
  ],
  roles: [
    'Stabilizes loose riverbanks and prevents seasonal mudslides',
    'Provides the sole winter nectar source for migrating mountain birds',
    'Filters brackish bog water clean enough for nearby villages to drink',
    'Marks hidden shallow aquifers wherever its pale crowns cluster',
    'Shades fragile forest seedlings during fierce summer droughts',
    'Acts as a sacred boundary hedge planted between rival baronies',
    'Slowly detoxifies mined slag heaps and ash-ruined battlefields',
    'Signals coming cold snaps hours early by curling inward tightly',
    'Forms living footbridges over narrow ravines when braided young',
    'Anchors drifting coastal dunes before storms bury harbor roads',
  ],
  threats: [
    'Crushed stems release blistering sap that burns unprotected skin for days',
    'Sweet-smelling pollen causes severe drowsiness near dense flowering beds',
    'Razor-serrated leaf edges slice cleanly through damp wool and linen',
    'Aggressive creeping roots crack masonry foundations and cellar floors',
    'Bitter berries mimic edible orchard fruit yet trigger violent cramps',
    'Dry seed husks ignite easily from stray hearth sparks during late summer',
    'Sticky nectar traps songbirds and small lizards inside cupped blooms',
    'Fine airborne needles irritate lungs when burned indoors for warmth',
    'Barbed tendrils tangle pack-animal fetlocks along overgrown trails',
    'Slowly leaches nutrients out of nearby wheat and barley furrows',
  ],
  harvests: [
    'Inner bark beats into silky, rot-resistant cordage prized by sailors',
    'Steeped blossoms brew a steady fever-calming tonic for winter voyages',
    'Pressed seeds yield clean lamp oil burning bright with zero soot',
    'Dried roots grind into vivid fast-dye pigment used on royal banners',
    'Cured sap hardens into waterproof varnish sealing bows and instruments',
    'Roasted taproots serve as nutty trail rations lasting months unspoiled',
    'Flexible green canes weave tight grain baskets and river fish traps',
    'Aromatic resin incense keeps moths and mold out of parchment archives',
    'Crushed leaf poultice numbs toothache and stops shallow field bleeding',
    'Fine seed-down stuffs warm lightweight cloaks for highland couriers',
  ],
};

export const FUNGI_GENERATOR = {
  namePrefixes: [
    'Amber', 'Ash', 'Bone', 'Brim', 'Cinder', 'Cloud', 'Copper', 'Dawn', 'Dew',
    'Dusk', 'Frost', 'Ghost', 'Glass', 'Glow', 'Hollow', 'Ink', 'Iron', 'Lace',
    'Lantern', 'Milk', 'Mire', 'Moon', 'Pale', 'Rust', 'Salt', 'Shadow', 'Silver',
    'Smoke', 'Spore', 'Star', 'Sunken', 'Umber', 'Velvet', 'Whisper', 'White',
  ],
  nameDescriptors: [
    'bell', 'cap', 'cord', 'crown', 'crust', 'cup', 'gill', 'lace', 'puff',
    'ring', 'shelf', 'stalk', 'thread', 'tuft', 'veil', 'web',
  ],
  nameNounsByBiome: {
    Forest: ['Morel', 'Chanterelle', 'Bolete', 'Bracket', 'Truffle', 'Milkcap', 'Coral-Fungus', 'Inkcap', 'Puffball', 'Polypore'],
    Ocean: ['Sea-Mold', 'Brine-Cap', 'Tide-Lichen', 'Kelp-Rust', 'Salt-Crust', 'Drift-Sponge', 'Foam-Web', 'Silt-Truffle'],
    Mountain: ['Frost-Lichen', 'Slate-Cup', 'Rime-Shelf', 'Snow-Mold', 'Scree-Puff', 'Alpine-Morel', 'Ridge-Crust', 'Pine-Rust'],
    Desert: ['Sand-Truffle', 'Dune-Puff', 'Salt-Lichen', 'Alkali-Crust', 'Sun-Cup', 'Canyon-Morel', 'Dry-Rot', 'Dust-Bolete'],
    Wetland: ['Bog-Cap', 'Peat-Cup', 'Marsh-Ink', 'Slime-Web', 'Reed-Rust', 'Fen-Bracket', 'Swamp-Morel', 'Mire-Puff'],
    Sky: ['Mist-Lichen', 'Cloud-Shelf', 'Wind-Spore', 'Spire-Cup', 'Rain-Crust', 'Gale-Puff', 'Thermal-Mold', 'Fog-Veil'],
    Underdark: ['Cave-Cap', 'Gloom-Shelf', 'Mycelium', 'Glow-Gill', 'Vault-Lace', 'Chalk-Truffle', 'Drip-Coral', 'Blind-Morel'],
  } as Record<Exclude<FaunaBiome, 'All'>, string[]>,
  classifications: [
    'Bioluminescent cap mushroom',
    'Wood-eating shelf polypore',
    'Subterranean symbiotic truffle',
    'Spore-puffing ground ball',
    'Lacy parasitic cordyceps',
    'Slow-crawling slime mold',
    'Crustose stone lichen',
    'Extensive root-web mycelium',
    'Dissolving black inkcap',
    'Gelatinous rain-swollen jelly',
  ],
  habitatsByBiome: {
    Forest: [
      'Hollow undersides of fallen mossy oak trunks',
      'Shaded fairy-ring clearings above deep damp loam',
      'Rotting stump collars buried beneath autumn beech leaves',
      'Dripping root arches hugging old charcoal burner pits',
    ],
    Ocean: [
      'Brine-soaked driftwood piles wedged high along rocky coves',
      'Cool sea-cave ceilings above surging winter tide lines',
      'Submerged wooden pilings darkened by years of harbor silt',
      'Damp tidal boulder crevices packed with trapped kelp mats',
    ],
    Mountain: [
      'Exposed granite slabs stained slowly over centuries',
      'Melting snowbanks where cold dark earth breathes early spring',
      'Wind-sheltered pine roots clinging above sheer timberline drops',
      'Cold shale talus dusted in mineral snowmelt silt',
    ],
    Desert: [
      'Shallow clay pockets beneath thorny desert shrubs after rare rain',
      'Deep shaded canyon cracks holding trapped morning condensation',
      'Decaying wood of ancient dead acacias along dry washes',
      'Beneath flat sun-warmed sandstone crusts concealing damp sand',
    ],
    Wetland: [
      'Floating rotting logs drifting quietly through flooded cypress',
      'Warm sour peat mats edged with wet emerald sphagnum',
      'Soggy willow bark ringed by lingering morning marsh mist',
      'Damp mud levees left bare when summer floodwaters drop',
    ],
    Sky: [
      'Windward masonry cracks drenched by constant low cloud-drip',
      'Ancient lichen-draped bark high atop windswept coastal cliffs',
      'Mossy bridge cables swaying through high mountain fog',
      'Saturated roof eaves clinging above steep mist-filled valleys',
    ],
    Underdark: [
      'Vast silent limestone floors threaded with pale glowing nets',
      'Bat-guano chambers pulsing warm beside subterranean pools',
      'Collapsed mine timbers festooned with hanging pale veils',
      'Mineral-stained sinter terraces bathed in warm sulfur steam',
    ],
  } as Record<Exclude<FaunaBiome, 'All'>, string[]>,
  behaviors: [
    'Fruits suddenly overnight after warm thunder-rain and vanishes by noon',
    'Dissolves its own black gills into thick ink to drip spores downward',
    'Pulses faint blue-green light brighter whenever nearby footsteps vibrate stone',
    'Sends fine white threads yards outward trading sugar for mineral salts',
    'Puffs pale golden smoke clouds whenever raindrops strike its papery dome',
    'Crawls millimeter by millimeter toward damp decaying grain or sugar',
    'Forms wide rings expanding outward across pastures by a foot each year',
    'Swells to thrice its dry weight inside ten minutes of damp fog rolling in',
    'Coats dead beetles in crisp pale threads to sprout upright fruiting horns',
    'Emits faint sweet fruit scents only after twilight to summon spore-carrying flies',
  ],
  adaptations: [
    'Thick rubbery cap deflects falling twigs and shrugs off early frosts',
    'Bioluminescent gills illuminate damp rock shelves in soft lantern hues',
    'Dry parchment skin sleeps dormant through years of blistering drought',
    'Heat-loving threads thrive inside cooling volcanic ash beds',
    'Acidic secretions etch faint patterns into copper, limestone, and iron',
    'Waxy outer veil shields fragile gills from heavy horizontal rain',
    'Hollow spongy stem channels warm vapor upward to keep caps unfrozen',
    'Metallic sheen repels snails and burrowing mites from soft flesh',
    'Dense layered shelves support the weight of climbing mice and birds',
    'Sharp peppery aroma deters grazing deer and rooting boars alike',
  ],
  roles: [
    'Breaks down century-old deadwood returning rich dark humus to soil',
    'Links rival tree roots underground to share drought warnings and water',
    'Feeds hibernating rodents and cavern invertebrates through lean winters',
    'Marks hidden mineral veins, old graves, or buried ruins beneath turf',
    'Provides gentle guide-lights along pitch-dark subterranean courier paths',
    'Clears rotting animal waste quickly before disease spreads to wells',
    'Binds loose sand crusts together preventing fierce dust-storm erosion',
    'Tracks shifting air humidity days before storm clouds reach the ridge',
    'Signals pure untouched old-growth forest wherever delicate colonies thrive',
    'Creates soft mossy soil pockets letting rare alpine flowers take root',
  ],
  threats: [
    'Airborne spore bursts trigger hours of wheezing coughs inside tight caves',
    'Deadly lookalike closely resembles prized edible market chanterelles',
    'Digests wet leather boots, ropeways, and parchment maps left on damp floors',
    'Skin contact leaves vivid blue-black stains and persistent prickly rash',
    'Sweet-tasting caps induce vivid waking fever-dreams lasting until dawn',
    'Weakens wooden ship ribs and mine support beams silently from within',
    'Attracts swarms of biting gnats that breed rapidly inside fleshy caps',
    'Releases sour sulfur fumes when crushed underfoot inside enclosed rooms',
    'Faintly glowing rings lure tired night travelers off safe ridge paths',
    'Slowly smothers rare orchard roots if allowed to spread unchecked',
  ],
  harvests: [
    'Dried slices steep into savory umami broth treasured on winter ships',
    'Black dissolving gills bottle directly into permanent mapmaker ink',
    'Slow-smoldering dried shelves work as windproof tinder carrying embers miles',
    'Ground dried powder dyes pale linen rich saffron, rust, or deep indigo',
    'Cured spongy sheets press into supple fire-resistant felt hats and pads',
    'Refined extracts slow mold growth on stored flour, grain, and canvas',
    'Faintly glowing jars serve as heatless reading lamps for archivists',
    'Pounded paste draws splinters and cools stubborn nettle or insect burns',
    'Aged subterranean bulbs fetch high prices at royal banquet auctions',
    'Fine papery spore prints verify vintage scrolls and guild wax seals',
  ],
};

export const INSECT_GENERATOR = {
  namePrefixes: [
    'Amber', 'Ash', 'Brass', 'Brine', 'Cinder', 'Cloud', 'Copper', 'Dawn', 'Dew',
    'Dusk', 'Ember', 'Frost', 'Glass', 'Gloom', 'Honey', 'Iron', 'Jade', 'Lantern',
    'Leaf', 'Mire', 'Moon', 'Ochre', 'Pale', 'Rime', 'Rust', 'Salt', 'Shadow',
    'Silk', 'Silver', 'Smoke', 'Star', 'Storm', 'Sun', 'Thorn', 'Velvet',
  ],
  nameDescriptors: [
    'back', 'buzz', 'claw', 'crest', 'eye', 'glow', 'horn', 'hum', 'jaw',
    'leg', 'shell', 'sting', 'tail', 'wing',
  ],
  nameNounsByBiome: {
    Forest: ['Beetle', 'Moth', 'Mantis', 'Firefly', 'Weevil', 'Stag-Beetle', 'Wasp', 'Cicada', 'Ant', 'Cricket', 'Sawfly'],
    Ocean: ['Water-Strider', 'Brine-Fly', 'Tide-Mite', 'Sea-Skater', 'Kelp-Hopper', 'Salt-Moth', 'Shore-Beetle', 'Sand-Flea'],
    Mountain: ['Snow-Flea', 'Crag-Bee', 'Slate-Moth', 'Frost-Beetle', 'Alpine-Wasp', 'Ridge-Spider', 'Lichen-Weevil', 'Ice-Midge'],
    Desert: ['Scarab', 'Locust', 'Scorpion', 'Ant-Lion', 'Dune-Beetle', 'Sun-Moth', 'Sand-Wasp', 'Solifuge', 'Termite'],
    Wetland: ['Dragonfly', 'Damselfly', 'Mayfly', 'Marsh-Bee', 'Bog-Beetle', 'Reed-Moth', 'Pond-Skater', 'Firefly', 'Midge'],
    Sky: ['Wind-Moth', 'Thermal-Bee', 'Gale-Locust', 'Mist-Fly', 'Spire-Wasp', 'Cloud-Beetle', 'Drift-Spider', 'Swift-Fly'],
    Underdark: ['Cave-Cricket', 'Glow-Worm', 'Pale-Spider', 'Silt-Beetle', 'Blind-Ant', 'Vault-Moth', 'Drip-Mite', 'Centipede'],
  } as Record<Exclude<FaunaBiome, 'All'>, string[]>,
  classifications: [
    'Eusocial colony builder',
    'Solitary ambush predator',
    'Nocturnal light-seeking pollinator',
    'Armored soil detritivore',
    'Synchronized migratory swarmer',
    'Surface-skimming water hunter',
    'Camouflaged leaf or bark mimic',
    'Acoustic singing burrower',
    'Parasitoid nest invader',
    'Silk-spinning trap weaver',
  ],
  habitatsByBiome: {
    Forest: [
      'Deep fissures inside warm sun-facing oak bark',
      'Cool damp galleries beneath rotting cedar leaf-litter',
      'Low fern fronds hanging above quiet woodland paths',
      'High tangled ivy drapes buzzing gently at golden hour',
    ],
    Ocean: [
      'Slick glassy pools between wet intertidal barnacle rocks',
      'Sun-baked driftwood tangles along windswept shingle beaches',
      'Rotting ribbons of wet kelp piled high after storms',
      'Calm harbor backwaters sheltered behind stone breakwaters',
    ],
    Mountain: [
      'Wind-blocked south slopes warmed quickly by morning light',
      'Tight gravel hollows beneath flat mossy slate boulders',
      'Short alpine heather mats blooming right beside snowdrifts',
      'Warm mortar cracks inside abandoned high watchtowers',
    ],
    Desert: [
      'Cool meter-deep funnel traps dug in loose fine sand',
      'Cracked clay beds beneath dry thorny desert brush',
      'Shaded limestone undersides radiating slow evening chill',
      'Packed mud spires rising three feet above scrubland flats',
    ],
    Wetland: [
      'Hollow swaying reed stalks arched above warm marsh mirrors',
      'Mossy waterlogged hummocks humming softly at twilight',
      'Slow shaded creek edges rich with floating pollen film',
      'Peat overhangs sheltering translucent aquatic nymphs',
    ],
    Sky: [
      'Strong upward cliff thermals carrying drifting silk threads',
      'Sunlit weathervanes and bell-tower gables above town roofs',
      'High ridge shrubs battered daily by crisp damp sea-winds',
      'Floating mist seams wrapping narrow mountain pinnacles',
    ],
    Underdark: [
      'Moist limestone ceilings hung with sticky glowing silk lines',
      'Warm bat-litter mounds pulsing softly along cavern walls',
      'Narrow chalk cracks fed by constant mineral seepage',
      'Cool clay banks bordering silent blind subterranean streams',
    ],
  } as Record<Exclude<FaunaBiome, 'All'>, string[]>,
  behaviors: [
    'Synchronizes glowing lantern flashes across whole meadows within seconds',
    'Emerges in roaring rhythmic broods only every thirteenth warm summer',
    'Rolls neatly sealed pellets of soil and seed twice its own body size',
    'Sings high metallic hums that rise in pitch as air pressure drops',
    'Weaves delicate shimmering funnel webs coated in fragrant nectar drops',
    'Marches in tight living bridges spanning narrow muddy forest gullies',
    'Freezes rigid like broken lichen twigs whenever bird shadows pass overhead',
    'Farms pale velvety fungus gardens inside neatly cooled underground cells',
    'Navigates miles from home solely by skylight polarization and wind scent',
    'Drums sharp rhythmic taps against hollow wood to claim summer territory',
  ],
  adaptations: [
    'Iridescent wing-cases scatter blinding flashes to confuse darting birds',
    'Traps tiny silvery air bubbles beneath fine belly hairs to walk underwater',
    'Anti-freeze body sugars let it crawl actively across frosted snowbanks',
    'Jointed hinged legs spring clear across twenty times its own length',
    'Translucent glassy wings appear nearly invisible against bright sky glare',
    'Chemical tail-pop snaps hot acrid mist directly into probing beaks',
    'Magnet-sensitive antennae steer cleanly toward hidden iron ore veins',
    'Velvet ribbed thorax absorbs bat echoes, gliding silently through dusk',
    'Springy wax-coated feet grip smooth wet marble and vertical window glass',
    'Hollow echoing belly drum amplifies quiet mating calls across wide valleys',
  ],
  roles: [
    'Irreplaceable pollinator driving wild berry and orchard harvests',
    'Aerates heavy compacted pasture soils with thousands of clean tunnels',
    'Forms the bedrock food web feeding songbirds, bats, and trout brooks',
    'Breaks down fallen wood, leaves, and dung into rich garden compost',
    'Controls crop-eating aphids and damaging bark-borers naturally',
    'Signals pure unpolluted water wherever delicate aquatic nymphs survive',
    'Disperses heavy forest seeds cleanly across burned or cleared ridges',
    'Reveals warm hidden underground springs above bustling colony mounds',
    'Guides lost dusk travelers toward dry shelter via steady warm lanterns',
    'Prunes dead weak branches out of aging orchards before rot spreads',
  ],
  threats: [
    'Aggressive nest defense leaves dozens of fiery throbbing welts within seconds',
    'Sweeping migratory clouds strip green grain fields down to bare dirt',
    'Silent wood-boring larvae hollow structural oak beams unseen for years',
    'Draws hungry bears, anteaters, and birds straight to unguarded camp larders',
    'Tiny biting females turn wet marsh dusk travel miserable without heavy smoke',
    'Chews fine silk cloaks, wool rugs, and glued bookbindings inside dark trunks',
    'Sharp defensive spray blisters lips and eyes of curious hunting hounds',
    'Deafening evening chorus ruins quiet watch-duty listening outside walls',
    'Spreads stubborn cattle fever along warm stagnant summer drinking ponds',
    'Sticky trap webs tangle delicate lanterns and foul windward riggings',
  ],
  harvests: [
    'Glossy metallic wing-cases inlay sharply into jewelry, armor, and lacquered boxes',
    'Refined sweet honey and dark resinous wax seal royal letters and candles',
    'Crushed crimson scale pigments dye rich lasting velvet robes',
    'Unwound silky cocoons spin into featherlight weatherproof courier lining',
    'Tiny caged glowing specimens light reading maps cleanly without flame risk',
    'Dried crispy exoskeletons grind into nutty high-protein trail flour',
    'Amber hardened secretions polish fine violin wood to glassy luster',
    'Acidic defensive glands etch crisp geometric patterns into copper plates',
    'Crisp shed husks mix into soothing poultices for dry winter cracks',
    'Collected resin nests burn slow as fragrant mosquito-repelling torches',
  ],
};

function pick<T>(arr: readonly T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

export interface GeneratedNatureEntry {
  name: string;
  kind: Exclude<NatureKind, 'All'>;
  biome: Exclude<FaunaBiome, 'All'>;
  rarity: Exclude<NatureRarity, 'All'>;
  classification: string;
  habitat: string;
  behavior: string;
  adaptation: string;
  role: string;
  threat: string;
  harvest: string;
}

export const NATURE_FIELD_LABELS: Record<
  Exclude<NatureKind, 'All'>,
  {
    classification: string;
    behavior: string;
    threat: string;
  }
> = {
  Fauna: {
    classification: 'Classification',
    behavior: 'Diet & Behavior',
    threat: 'Threat / Hazard',
  },
  Flora: {
    classification: 'Growth Form',
    behavior: 'Bloom & Pollination',
    threat: 'Toxicity / Hazard',
  },
  Fungi: {
    classification: 'Fungal Form',
    behavior: 'Substrate & Spread',
    threat: 'Spores / Hazard',
  },
  Insects: {
    classification: 'Order / Caste',
    behavior: 'Diet & Lifecycle',
    threat: 'Sting / Swarm Hazard',
  },
};

export function rollNature(
  kindFilter: NatureKind = 'All',
  biomeFilter: FaunaBiome = 'All',
  rarityFilter: NatureRarity = 'All'
): GeneratedNatureEntry {
  const kinds: Exclude<NatureKind, 'All'>[] = ['Fauna', 'Flora', 'Fungi', 'Insects'];
  const kind = kindFilter === 'All' ? pick(kinds) : kindFilter;
  const biomes = Object.keys(FAUNA_GENERATOR.nameNounsByBiome) as Exclude<FaunaBiome, 'All'>[];
  const biome = biomeFilter === 'All' ? pick(biomes) : biomeFilter;
  const rarities: Exclude<NatureRarity, 'All'>[] = ['Common', 'Common', 'Uncommon', 'Uncommon', 'Rare', 'Mythic'];
  const rarity = rarityFilter === 'All' ? pick(rarities) : rarityFilter;

  if (kind === 'Flora') {
    const prefix = pick(FLORA_GENERATOR.namePrefixes);
    const desc = pick(FLORA_GENERATOR.nameDescriptors);
    const noun = pick(FLORA_GENERATOR.nameNounsByBiome[biome]);
    const name = Math.random() > 0.35 ? `${prefix}${desc} ${noun}` : `${prefix} ${noun}`;
    return {
      name,
      kind,
      biome,
      rarity,
      classification: pick(FLORA_GENERATOR.classifications),
      habitat: pick(FLORA_GENERATOR.habitatsByBiome[biome]),
      behavior: pick(FLORA_GENERATOR.behaviors),
      adaptation: pick(FLORA_GENERATOR.adaptations),
      role: pick(FLORA_GENERATOR.roles),
      threat: pick(FLORA_GENERATOR.threats),
      harvest: pick(FLORA_GENERATOR.harvests),
    };
  }

  if (kind === 'Fungi') {
    const prefix = pick(FUNGI_GENERATOR.namePrefixes);
    const desc = pick(FUNGI_GENERATOR.nameDescriptors);
    const noun = pick(FUNGI_GENERATOR.nameNounsByBiome[biome]);
    const name = Math.random() > 0.35 ? `${prefix}${desc} ${noun}` : `${prefix} ${noun}`;
    return {
      name,
      kind,
      biome,
      rarity,
      classification: pick(FUNGI_GENERATOR.classifications),
      habitat: pick(FUNGI_GENERATOR.habitatsByBiome[biome]),
      behavior: pick(FUNGI_GENERATOR.behaviors),
      adaptation: pick(FUNGI_GENERATOR.adaptations),
      role: pick(FUNGI_GENERATOR.roles),
      threat: pick(FUNGI_GENERATOR.threats),
      harvest: pick(FUNGI_GENERATOR.harvests),
    };
  }

  if (kind === 'Insects') {
    const prefix = pick(INSECT_GENERATOR.namePrefixes);
    const desc = pick(INSECT_GENERATOR.nameDescriptors);
    const noun = pick(INSECT_GENERATOR.nameNounsByBiome[biome]);
    const name = Math.random() > 0.3 ? `${prefix}${desc} ${noun}` : `${prefix} ${noun}`;
    return {
      name,
      kind,
      biome,
      rarity,
      classification: pick(INSECT_GENERATOR.classifications),
      habitat: pick(INSECT_GENERATOR.habitatsByBiome[biome]),
      behavior: pick(INSECT_GENERATOR.behaviors),
      adaptation: pick(INSECT_GENERATOR.adaptations),
      role: pick(INSECT_GENERATOR.roles),
      threat: pick(INSECT_GENERATOR.threats),
      harvest: pick(INSECT_GENERATOR.harvests),
    };
  }

  const prefix = pick(FAUNA_GENERATOR.namePrefixes);
  const desc = pick(FAUNA_GENERATOR.nameDescriptors);
  const noun = pick(FAUNA_GENERATOR.nameNounsByBiome[biome]);
  const name = Math.random() > 0.3 ? `${prefix}${desc} ${noun}` : `${prefix} ${noun}`;
  return {
    name,
    kind: 'Fauna',
    biome,
    rarity,
    classification: pick(FAUNA_GENERATOR.classifications),
    habitat: pick(FAUNA_GENERATOR.habitatsByBiome[biome]),
    behavior: pick(FAUNA_GENERATOR.diets),
    adaptation: pick(FAUNA_GENERATOR.adaptations),
    role: pick(FAUNA_GENERATOR.roles),
    threat: pick(FAUNA_GENERATOR.threats),
    harvest: pick(FAUNA_GENERATOR.harvests),
  };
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
  const n = rollNature('Fauna', biomeFilter);
  return {
    name: n.name,
    biome: n.biome,
    classification: n.classification,
    habitat: n.habitat,
    diet: n.behavior,
    adaptation: n.adaptation,
    role: n.role,
    threat: n.threat,
    harvest: n.harvest,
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
