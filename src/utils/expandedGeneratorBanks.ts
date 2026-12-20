/**
 * Deterministic expansion banks that append 500+ natural, distinct, non-repetitive
 * entries to every generator category in `generatorsData.ts`.
 *
 * Uses orthogonal semantic slots (every slot combination is grammatically seamless)
 * and a coprime stride so consecutive items vary across all slots simultaneously.
 */

type TwistCategory = 'Betrayal' | 'Mystery' | 'World' | 'Character' | 'Escalation' | 'Ending';
type SensoryEnv = 'Forest' | 'City' | 'Ocean' | 'Dungeon' | 'Tavern' | 'Desert' | 'Storm' | 'Court';
type SceneTone = 'Tension' | 'Drama' | 'Banter' | 'Mystery' | 'Action';

export interface ExpandedTwistItem {
  category: TwistCategory;
  text: string;
}

export interface ExpandedSensoryBundle {
  sight: string;
  sound: string;
  smell: string;
  taste: string;
  touch: string;
}

export interface ExpandedScenePromptItem {
  tone: SceneTone;
  situation: string;
  conflict: string;
  subtext: string;
  beat: string;
  complication: string;
}

function pickUniqueStrings(
  count: number,
  seed: number,
  slots: readonly (readonly string[])[],
  build: (parts: string[]) => string
): string[] {
  const dims = slots.map((s) => s.length);
  const total = dims.reduce((a, b) => a * b, 1);
  const out: string[] = [];
  const seen = new Set<string>();
  const target = Math.min(count, total);

  // Pick a stride coprime-ish with total to scatter across every slot
  let stride = (seed * 2654435761) % total;
  if (stride % 2 === 0) stride += 1;
  if (stride <= 0) stride = 17;
  const gcd = (a: number, b: number): number => (b === 0 ? a : gcd(b, a % b));
  while (gcd(stride, total) !== 1) {
    stride += 2;
  }

  let idx = Math.abs(seed * 7919) % total;
  let attempts = 0;
  while (out.length < target && attempts < total) {
    let rem = idx;
    const parts: string[] = [];
    for (let d = 0; d < dims.length; d += 1) {
      parts.push(slots[d][rem % dims[d]]);
      rem = Math.floor(rem / dims[d]);
    }
    const text = build(parts);
    if (!seen.has(text)) {
      seen.add(text);
      out.push(text);
    }
    idx = (idx + stride) % total;
    attempts += 1;
  }
  return out;
}

// ---------------------------------------------------------------------------
// 1. PLOT TWISTS (504 new unique twists = 84 per category)
// ---------------------------------------------------------------------------

const TWIST_SLOTS: Record<TwistCategory, readonly (readonly string[])[]> = {
  Betrayal: [
    [
      'The sworn archivist',
      'The beloved harbor master',
      'The soft-spoken healer',
      'The veteran quartermaster',
      'The trusted envoy',
      'The youngest council scribe',
      'The loyal bodyguard',
      'The retired cartographer',
      'The outspoken tavern keeper',
      'The decorated siege engineer',
    ],
    [
      'altered the seal on every dispatch',
      'kept a second ledger hidden in the floorboards',
      'bribed the bridge sentries before midnight',
      'traded the safe-house cipher to the rival guild',
      'poisoned only the council’s inkwells, not their wine',
      'left the storm gate unbolted on purpose',
      'forged the missing heir’s baptismal record',
      'rerouted the grain convoy through disputed marshland',
      'burned the real treaty and framed the herald',
      'tipped off the bounty hunters an hour early',
    ],
    [
      'to keep their own sibling off the wanted list.',
      'so the true mastermind would step into the open.',
      'because the official victory would starve the lower wards.',
      'to settle a blood debt older than the city charter.',
      'after realizing the faction leader planned to abandon them all.',
      'to protect a secret peace agreement nobody else knows exists.',
      'so the missing ship could slip out during the chaos.',
      'because a rival syndicate holds the deed to their hometown.',
      'to force both houses to reveal their hidden fleets.',
      'knowing only one person would notice the discrepancy in time.',
    ],
  ],
  Mystery: [
    [
      'The sealed cellar beneath the guildhall',
      'The sunken customs ledger',
      'The midnight ferry passenger list',
      'The burnt wax seal on the ransom note',
      'The clock tower’s missing minute hand',
      'The locked room inside the lighthouse',
      'The physician’s coded margin notes',
      'The iron strongbox dredged from the bay',
      'The unsigned warning tucked inside the hymnbook',
      'The duplicate key found in the victim’s boot',
    ],
    [
      'matches a shipment logged three decades before the war',
      'contains handwriting identical to the investigating magistrate’s',
      'is missing the exact same seven names as the parish registry',
      'proves the crime happened two tides before anyone discovered it',
      'was tampered with using ink only sold inside the palace',
      'points straight to an address that vanished from city maps',
      'reveals two separate suspects were trying to save the same witness',
      'carries salt residue from a cavern nobody admits exists',
      'was copied cleanly before the original was ever stolen',
      'contradicts every sworn alibi given by the watch captains',
    ],
    [
      'leaving the chief investigator as the only unverified suspect.',
      'and someone just paid a courier to burn the remaining proof.',
      'meaning the real victim is still quietly living under another name.',
      'turning a simple theft into a cover-up spanning two regimes.',
      'while a fresh copy quietly appears on the council table.',
      'suggesting the witness engineered their own disappearance.',
      'forcing old enemies to compare notes before dawn.',
      'just as the archive announces the records were destroyed in a fire.',
      'with one final name scratched out and replaced by the hero’s.',
      'exposing a decoy trail built specifically to stall this inquiry.',
    ],
  ],
  World: [
    [
      'The empire’s sacred calendar',
      'The ancient seawall around the capital',
      'The silver currency minted for centuries',
      'The neutral border forest',
      'The seasonal monsoon signal',
      'The celebrated founding myth',
      'The deep aquifer feeding the terraces',
      'The mountain trade pass',
      'The beacon chain along the coast',
      'The royal succession oath',
    ],
    [
      'was deliberately engineered to hide a forgotten catastrophe',
      'only survives because an outlawed guild secretly repairs it every winter',
      'runs on technology the reigning clergy officially declared cursed',
      'was built by the very people the histories portray as invaders',
      'is slowly shifting direction for the first time in four hundred years',
      'contains a dormant failsafe tied to the current eclipse cycle',
      'was designed as a cage rather than a monument or shelter',
      'depends on tribute paid quietly to a nation officially wiped out',
      'holds half the continent’s debt in an unbreakable magical contract',
      'is actually a countdown nobody alive remembers how to reset',
    ],
    [
      'and the first visible cracks appeared this morning.',
      'which explains why the oldest families are quietly liquidating land.',
      'making every border law on the continent suddenly invalid.',
      'turning last decade’s truce into a ticking trap.',
      'so the exiled scholars were telling the truth all along.',
      'and the next tide will reveal what lies beneath it.',
      'forcing rival provinces to share resources they spent wars hoarding.',
      'while the ruling court rushes to rewrite the chronicles before dusk.',
      'putting the humble village at the exact center of the crisis.',
      'threatening to flip the trade balance overnight.',
    ],
  ],
  Character: [
    [
      'The ruthless rival commander',
      'The quiet apprentice who never speaks up',
      'The charming smuggler captain',
      'The stern border warden',
      'The exiled noble everyone pities',
      'The sharp-tongued street informant',
      'The aging guild master',
      'The cheerful tavern bard',
      'The haunted relic hunter',
      'The meticulous court prosecutor',
    ],
    [
      'is actually the anonymous patron financing the heroes’ journey',
      'shares the exact same childhood mentor as the antagonist',
      'has been carrying a forged identity since the night of the siege',
      'never wanted the prize—only the chance to destroy it safely',
      'once saved the villain’s life before realizing who they would become',
      'is the only surviving witness who knows how the pact can be broken',
      'has been sending half their earnings home to the enemy’s orphanage',
      'deliberately failed the trials years ago to avoid the guild’s real oath',
      'already met the protagonist long ago under a completely different name',
      'remembers the lost night everyone else swore never happened',
    ],
    [
      'and one careless word will expose everything they built.',
      'forcing them to choose between loyalty and survival before sundown.',
      'making their sharpest rival the only person who truly understands them.',
      'just as a bounty poster with their old face arrives at the docks.',
      'turning every past argument into a painful confession.',
      'leaving them with the only key—and zero desire to use it.',
      'while the person they protected still believes they abandoned them.',
      'so the promise they made in Chapter One now cuts both ways.',
      'forcing an uneasy truce in the middle of enemy territory.',
      'right when the truth hurts the exact person they wanted to shield.',
    ],
  ],
  Escalation: [
    [
      'Just as the team escapes the vault',
      'Minutes after the truce is signed',
      'While the decoy convoy draws off the guards',
      'Right as the ritual reaches completion',
      'Halfway across the flooded causeway',
      'Before the ink dries on the confession',
      'As the lighthouse flashes the all-clear',
      'The moment the traitor drops their weapon',
      'While the city celebrates the victory',
      'Just as the key slides into the lock',
    ],
    [
      'a second faction arrives claiming legal ownership of the prize',
      'the bridge seals shut from the far bank',
      'an unexpected witness broadcasts the ledger to the whole square',
      'the supposed corpse wakes up and asks for the captain',
      'every lantern in the district shifts to the same warning color',
      'a storm front forces all three rival ships into the same cove',
      'the royal courier announces the heir already surrendered the province',
      'the safe house erupts in a coordinated false-flag fire',
      'the decoy turns out to be holding the real artifact',
      'the bounty doubles and flips toward the heroes’ own patron',
    ],
    [
      'cutting their escape window from three days to two hours.',
      'leaving no way back through the friendly border.',
      'forcing the reluctant pair to cover each other immediately.',
      'turning a quiet infiltration into a citywide chase.',
      'so nobody can tell which orders are genuine anymore.',
      'exposing their safe route on every dockside chalk board.',
      'stranding the only translator on the wrong side of the wall.',
      'giving the antagonist the exact leverage they were waiting for.',
      'forcing them to improvise with half their gear left behind.',
      'making the original mission suddenly look like the small problem.',
    ],
  ],
  Ending: [
    [
      'The final victory succeeds',
      'The long-sought relic is finally restored',
      'The tyrant steps down willingly',
      'The missing sibling returns home safely',
      'The cursed harbor finally clears',
      'The war ends with a spotless treaty',
      'The secret guild disbands publicly',
      'The culprit confesses in open court',
      'The forbidden archive opens to the city',
      'The protagonist walks away free',
    ],
    [
      'only to reveal the price is guarding the very seat they refused',
      'leaving one quiet footnote suggesting the cycle is already restarting',
      'while a single unmarked ship slips past the cordon at dawn',
      'except the compass now points toward a shore nobody has charted',
      'and the villain’s last warning proves heartbreakingly accurate',
      'while the ordinary bystander inherits the real piece of power',
      'only for the hero to realize they became the mentor of the next rebel',
      'leaving two former enemies sharing tea as the new caretakers',
      'while an envelope bearing the hero’s old alias rests on the windowsill',
      'just as the quiet apprentice picks up the lantern and smiles',
    ],
    [
      'closing the story on a bittersweet promise.',
      'proving the world remembers differently than the victors wrote.',
      'trading a grand triumph for a fragile, hard-won peace.',
      'hinting the next chapter belongs to someone nobody watched closely.',
      'leaving the gate unlocked for whoever comes after.',
      'making the quietest line of the first chapter finally click into place.',
      'replacing vengeance with an unexpected second chance.',
      'asking whether the lie that saved them should ever be corrected.',
      'marking the start of a new era built on honest wreckage.',
      'turning the final sacrifice into a living legend.',
    ],
  ],
};

export function buildExpandedPlotTwists(totalCount = 504): ExpandedTwistItem[] {
  const categories: TwistCategory[] = [
    'Betrayal',
    'Mystery',
    'World',
    'Character',
    'Escalation',
    'Ending',
  ];
  const perCat = Math.ceil(totalCount / categories.length);
  const out: ExpandedTwistItem[] = [];
  categories.forEach((category, i) => {
    const texts = pickUniqueStrings(perCat, 101 + i * 37, TWIST_SLOTS[category], (p) =>
      `${p[0]} ${p[1]} ${p[2]}`
    );
    for (const text of texts) {
      out.push({category, text});
    }
  });
  return out.slice(0, totalCount);
}

// ---------------------------------------------------------------------------
// 2. SENSORY BANK (512 new bundles = 64 per environment)
// ---------------------------------------------------------------------------

const SENSORY_PARTS: Record<SensoryEnv, Record<keyof ExpandedSensoryBundle, readonly string[]>> = {
  Forest: {
    sight: [
      'Sunbeams threading through lichen-draped hemlocks',
      'Amber sap beading down split cedar trunks',
      'Pale moths lifting from fern beds at dusk',
      'A mossy cairn half-swallowed by creeping ivy',
      'Scarlet mushrooms circling a sunken stump',
      'Silver cobwebs trembling between low alder branches',
      'Mist curling off a dark tannin-stained stream',
      'Birch bark peeling in papery ivory curls',
    ],
    sound: [
      'Pine needles hissing softly under shifting wind',
      'A woodpecker drumming steadily three ridges over',
      'Dry beech leaves skittering down a deer trail',
      'Water trickling beneath a bridge of tangled roots',
      'Crows exchanging sharp calls across the canopy',
      'A branch groaning quietly against an older oak',
      'Crickets pausing in unison when boots snap a twig',
      'Rain pattering fat and slow off broad maple leaves',
    ],
    smell: [
      'Crushed spruce needles and cool damp peat',
      'Warm pine resin mixed with wild clover',
      'Earthy mushrooms steaming after a brief shower',
      'Sweet rotting leaves and clean creek slate',
      'Sharp wild garlic rising from shaded banks',
      'Cold campfire ash drifting between wet ferns',
      'Bitter oak tannin and crisp morning frost',
      'Honeyed honeysuckle clinging to briar thickets',
    ],
    taste: [
      'Cool green air laced with pine sap',
      'Clean rainwater drifting down on a gust',
      'Faint earthy grit from wind-lifted moss',
      'Sweet clover pollen carried along the trail',
      'Crisp minty chill deep in the lungs',
      'Sharp cedar tang lingering on the lips',
      'Mineral mist rising off wet river stone',
      'Dry autumn dust speckled with bark',
    ],
    touch: [
      'Velvet moss yielding softly beneath a boot',
      'Cold dew brushing bare wrists from low ferns',
      'Rough, furrowed bark warming in patch sunlight',
      'Slick slate stepping-stones rocking slightly underfoot',
      'Bristling pine needles pricking through thin linen',
      'Sticky pitch clinging to the heel of a glove',
      'Cool pocket air trapped inside a hollow oak',
      'Damp spider silk parting silently across the brow',
    ],
  },
  City: {
    sight: [
      'Brass lanterns halos gleaming across damp flagstones',
      'Bright awnings swaying over crowded spice stalls',
      'Chimney plumes leaning east past slate gables',
      'Chalk guild symbols fading beside drainage grates',
      'Laundry lines sagging high between crooked alleys',
      'Puddle reflections splitting carriage wheels in two',
      'Paper proclamations peeling thick from square pillars',
      'Amber candlelight flickering behind leaded attic panes',
    ],
    sound: [
      'Iron wagon rims grinding over cobbled gutters',
      'Market vendors trading calls above a blacksmith’s anvil',
      'Shutters banging against brick in a sudden gust',
      'Harbor bells rolling low across crowded rooftops',
      'Fiddle notes leaking from an upstairs tavern sash',
      'A watchman’s staff tapping steadily on corner curbstone',
      'Loose slate tiles rattling gently near the chimney',
      'Coins clinking crisp inside a cloth merchant’s pouch',
    ],
    smell: [
      'Roasted chestnuts, coal smoke, and fresh lamp oil',
      'Warm baker’s yeast drifting out of cellar vents',
      'Cardamom, vinegar, and wet awning canvas',
      'River brine mixed with tarred dock rope',
      'Old parchment, sealing wax, and damp wool coats',
      'Lye soap steaming out of laundry alley drains',
      'Freshly forged iron and quenched bucket water',
      'Orange peel, cloves, and stale tavern hops',
    ],
    taste: [
      'Faint coal soot hanging on the back of the tongue',
      'Salt haze carried inward from the harbor piers',
      'Spicy pepper dust drifting from market baskets',
      'Flat metallic rain rolling off copper eaves',
      'Dry mortar chalk stirred up by sweeping brooms',
      'Sweet woodsmoke from street-corner braziers',
      'Brisk evening fog tinged with roasted barley',
      'Crisp citrus tang near the fruit carts',
    ],
    touch: [
      'Worn limestone bannisters warmed by midday palms',
      'A gusty cross-draft whipping around brick corners',
      'Grit vibrating under soles as heavy drays pass',
      'Damp wool brushing crowded shoulders in the lane',
      'Warm air rising sharply from a bakery grate',
      'Cold iron knockers slick with evening mist',
      'Rough timber railings peppered with old tack holes',
      'Dry dust settling along cuffs near mason scaffolding',
    ],
  },
  Ocean: {
    sight: [
      'Whitecaps curling sharp against slate-green swells',
      'Sun-shards glittering across a wide trough of kelp',
      'Tarred rigging casting crisp diagonals across the deck',
      'Bioluminescent plankton flaring pale along the rudder wake',
      'Gull silhouettes hanging motionless above cliff spray',
      'Lantern signals winking through shifting harbor fog',
      'Rust streaks weeping beneath barnacled anchor chains',
      'A far-off sail reduced to a single ivory triangle',
    ],
    sound: [
      'Canvas snapping taut when the jib catches wind',
      'Halyards slapping a hollow rhythm against the mast',
      'Brine slapping thick along curved oak planking',
      'Gulls crying sharp over the fish-market breakwater',
      'Chains groaning link by link out of the hawsepipe',
      'Deep timber creaking in time with every long roll',
      'Surf booming softly inside tidal limestone arches',
      'Oarlocks clicking dryly through still cove water',
    ],
    smell: [
      'Sharp kelp, cold brine, and sun-baked pine tar',
      'Damp hemp cordage hanging beside salt-cured fish',
      'Clean ozone pouring off an advancing squall line',
      'Dry canvas sails warmed after morning fog',
      'Seaweed baking gently on exposed black basalt',
      'Freshly scrubbed teak smelling faintly of vinegar',
      'Wet rust and shellfish clinging to low pilings',
      'Crisp mineral spray lifted from open swells',
    ],
    taste: [
      'Thick sea salt drying tight across the lips',
      'Cool spray stinging briefly on an inhale',
      'Faint copper tang from wind-blown rust dust',
      'Bitter fog hanging sour along the palate',
      'Clean cold gust blowing off open water',
      'Briny mist clinging near the lee rail',
      'Sharp mineral air off the breaking foam',
      'Crisp rain mingling with warm deck oil',
    ],
    touch: [
      'Coarse wet rope rasping dry against calloused palms',
      'Cold spray misting eyelids through the bow rail',
      'Deck planks pitching steadily beneath balanced knees',
      'Sun-warmed pitch softening slightly along seams',
      'Stiff wind flattening hair hard against the collar',
      'Slick algae coating steps down to the skiff',
      'Fine salt grit crusting cuffs and wrists',
      'Smooth driftwood worn pale by decades of surf',
    ],
  },
  Dungeon: {
    sight: [
      'Torch halos catching pale veins of mineral salt',
      'Iron portcullis bars pitted orange with old damp',
      'Chalk tally marks faded beside narrow slit windows',
      'Oil puddles mirroring low stone vault ribs',
      'Pale roots threading down between mortar cracks',
      'Dust curtains hanging untouched inside arched alcoves',
      'Rusty chain rings set deep into granite piers',
      'A forgotten wooden crate warping softly in a corner',
    ],
    sound: [
      'Single water drops echoing wide down dark halls',
      'Gravel crunching loud enough to draw every glance',
      'A distant iron hinge sighing in unseen drafts',
      'Boots hollowing differently over covered cistern floors',
      'Tiny mortar flakes trickling behind cracked plaster',
      'Rat claws ticking briefly inside drainage grates',
      'Low wind humming through deep ventilation shafts',
      'Torch flame fluttering crisp whenever someone shifts',
    ],
    smell: [
      'Wet limestone, iron rust, and quenched soot',
      'Old tallow smoke trapped beneath low arches',
      'Sour stagnant water pooling in cellar trenches',
      'Dry chalk dust and crumbling leather bindings',
      'Faint cellar mold clinging to unused casks',
      'Cold copper tarnish and stale damp air',
      'Burnt wick oil mixed with earth seepage',
      'Sharp sulfur haze near deep foundation drains',
    ],
    taste: [
      'Dry mineral chalk coating the back of the tongue',
      'Cold stagnant air feeling heavy to draw',
      'Bitter torch soot drifting near the ceiling',
      'Flat metallic damp off rusted iron bars',
      'Stale dust stirred up from disturbed flagstones',
      'Earthy mold lingering faint on a slow exhale',
      'Chilled limestone vapor off sweating walls',
      'Crisp ozone hint blowing through a secret crack',
    ],
    touch: [
      'Sweating stone blocks icy against bare knuckles',
      'Thick cobwebs snapping taut across the forearm',
      'Uneven worn steps dipping shallow toward the center',
      'A thin draft creeping steadily beneath a locked door',
      'Slick moss rimming a broken drainage channel',
      'Pitted cold iron clinging damp to gloved fingers',
      'Dry plaster powder crumbling loose under a palm',
      'Stale stillness hanging noticeably heavier below ground',
    ],
  },
  Tavern: {
    sight: [
      'Amber hearthlight glinting across stacked pewter mugs',
      'Carved initials crowding the dark edge of every beam',
      'Pipe smoke curling into flat ribbons beneath rafters',
      'Chalk debt slates tilted beside tarnished tap handles',
      'Candle stubs slumped in thick ivory wax collars',
      'Spilled stew rings darkening scrubbed oak tabletops',
      'A brass bell gleaming behind rows of dust-rimmed bottles',
      'Rain streaking yellow across small bull’s-eye panes',
    ],
    sound: [
      'Heavy benches scraping loud over gritty floorboards',
      'Laughter cresting suddenly beside the dice table',
      'Stew bubbling steadily in an iron hearth cauldron',
      'Lute strings tuning crisp between noisy orders',
      'Wooden tankards thudding solidly onto oak coasters',
      'Boots stomping rain mud off near the drafty doorway',
      'Quiet muttering tucked deep into the corner booth',
      'Copper coins chiming flat onto the wet bar top',
    ],
    smell: [
      'Roasted mutton, spilled ale, and charred hearth oak',
      'Spiced cider simmering beside damp wool cloaks',
      'Sweet pipe leaf drifting thick through warm air',
      'Crusty rye bread torn fresh from trencher plates',
      'Beeswax polish, old sawdust, and tart vinegar',
      'Sharp garlic butter sizzling from the back kitchen',
      'Wet dog fur steaming near the fireplace bricks',
      'Fermented barley and dried thyme bundles overhead',
    ],
    taste: [
      'Rich malty foam clinging bitter to the lip',
      'Warm woodsmoke hanging cozy on every breath',
      'Sharp clove spice rising from heated mugs',
      'Savory rosemary steam drifting past the elbow',
      'Crisp apple cider tart against roasted fat',
      'Faint char salt off crisp kettle-crust bread',
      'Sweet honey mead rounding off chilly air',
      'Mild pipe ash mingling dry near the hearth',
    ],
    touch: [
      'Sticky beer rings clinging lightly under a sleeve',
      'Radiant hearth warmth thawing stiff fingers fast',
      'Smooth hollowed seats polished by decades of elbows',
      'Cold door drafts sweeping straight across ankles',
      'Coarse sawdust crunching gently under boot heels',
      'Warm stoneware mugs radiating steady comfort',
      'Tacky wax drips cooled hard along tabletop edges',
      'Cramped shoulder warmth in a packed rainy booth',
    ],
  },
  Desert: {
    sight: [
      'Heat ripples bending the ridgeline into liquid glass',
      'Wind-carved sandstone ribs glowing rust-red at noon',
      'Long indigo shadows stretching fast across pale dunes',
      'White salt crusts ringing a sunken seasonal pan',
      'Scrub bushes clutching dry gravel beneath thin shade',
      'Dust devils twisting narrow spirals along the flats',
      'Bleached ribs of an old caravan cart half-buried',
      'Starlight snapping razor-sharp above cooling ridges',
    ],
    sound: [
      'Fine sand hissing softly across cresting dune lips',
      'Canvas tent flaps cracking sharp in dry gusts',
      'Pebbles clattering down shale slopes after heat fades',
      'Water sloshing faint inside leather saddle skins',
      'A lonely hawk whistling high above red canyons',
      'Dry brush rustling brittle against stone walls',
      'Wooden harness buckles creaking with every slow stride',
      'Deep quiet settling heavily the instant dusk drops',
    ],
    smell: [
      'Sun-baked red stone and dry crushed sagebrush',
      'Clean hot dust rising off shifting gravel tracks',
      'Leather tack oiled warm in relentless sunlight',
      'Faint sulfur and alkali near dry salt basins',
      'Sweet night-blooming cactus opening after sunset',
      'Sharp camel wool and charcoal brazier smoke',
      'Dry cedar smoke curling from a small tea fire',
      'Cool mineral air blooming abruptly during rare rain',
    ],
    taste: [
      'Fine chalky grit catching dry between teeth',
      'Warm stale water faintly sweet from hide flasks',
      'Clean hot air scorching slightly on fast inhales',
      'Sharp sage dust drifting across cracked lips',
      'Bitter mineral salt hanging after wind gusts',
      'Crisp mint tea cutting cleanly through dust',
      'Cool metallic night air plunging fast post-dusk',
      'Dry iron grit blowing low off canyon walls',
    ],
    touch: [
      'Scorching rock radiating fierce heat even in shade',
      'Loose sand sliding stubbornly inside laced boots',
      'Parched wind tugging moisture straight off eyelashes',
      'Rapid chill settling deep across stone after sundown',
      'Crisp brittle scrub scraping exposed ankles',
      'Dry cracked leather stiffening along saddle straps',
      'Fine silt clinging powdery across damp wrists',
      'Cool subterranean sand waiting an inch below crust',
    ],
  },
  Storm: {
    sight: [
      'Bruised violet thunderheads swallowing the western ridges',
      'White lightning veins splitting sky and sea alike',
      'Rain curtains marching sideways across dark fields',
      'Lanterns swinging wild circles in porch eaves',
      'Ditches foaming amber with rushing clay runoff',
      'Trees bending nearly double in rhythmic blasts',
      'Hailstones bouncing bright off slick slate roofs',
      'Pale green light pooling eerie before the wind breaks',
    ],
    sound: [
      'Thunder rolling deep through soles and floorboards',
      'Rain hammering tin gutters into one flat roar',
      'Shutters tearing loose to slap wet siding',
      'Wind shrieking sharp down brick chimney flues',
      'Distant limbs cracking loud beneath soaked canopies',
      'Hail rattling fiercely against leaded glass panes',
      'Harbor buoys clanging frantic through rising swells',
      'A brief hush holding tight right before each strike',
    ],
    smell: [
      'Electric ozone cutting bright through wet earth',
      'Crushed grass and clay churned up by runoff',
      'Wet bark and pine needles torn loose mid-gust',
      'Chimney soot blown backward into warm rooms',
      'Clean cold rain stripping away stale summer heat',
      'Sour marsh peat stirred up in flooding creeks',
      'Damp wool cloaks steaming close to kitchen stoves',
      'Sharp metal tang right after close lightning',
    ],
    taste: [
      'Electric static tingling sharp along the jaw',
      'Cold rainwater rushing clean past parted lips',
      'Earthy mud mist kicked up by pounding drops',
      'Bitter chimney draft hanging faint inside doors',
      'Brisk chilled air snapping lungs wide open',
      'Mineral slate tang drifting off drenched roofs',
      'Salty gale spray whipped miles inland',
      'Faint copper bite lingering after thunder cracks',
    ],
    touch: [
      'Driving rain stinging hard across upturned cheeks',
      'Gale gusts shoving shoulders off a straight stride',
      'Heavy soaked wool clinging cold against elbows',
      'Static raising fine hair along wrists and neck',
      'Mud sucking stubbornly around leather boot heels',
      'Window glass buzzing faintly with each thunder roll',
      'Icy droplets racing fast beneath an upturned collar',
      'Sudden calm pressure wrapping tight inside a lull',
    ],
  },
  Court: {
    sight: [
      'Beeswax tapers multiplying inside tall gilded mirrors',
      'Embroidered banners hanging motionless beneath vaulted ceilings',
      'Checkered marble gleaming sharp around hushed clusters',
      'Signet rings flashing briefly as hands turn wine stems',
      'Velvet curtains drawn thick across garden balconies',
      'Calligraphed place cards arranged with ruthless symmetry',
      'Silver chafing dishes steaming faint beside ice sculptures',
      'Guards standing stiff as carved stone inside alcoves',
    ],
    sound: [
      'Silk hems whispering brisk across polished marble',
      'Quiet laughter dropping flat whenever a title enters',
      'Crystal rims chiming bright across linen tables',
      'String quartets threading delicately beneath guarded murmurs',
      'Heels echoing crisp down empty portrait corridors',
      'Folding fans snapping closed on carefully timed pauses',
      'Silver cutlery clicking softly with practiced restraint',
      'A herald’s baton rapping twice to still the hall',
    ],
    smell: [
      'Bergamot perfume, melted beeswax, and aged oak floor',
      'Fresh hothouse lilies wilting gently in warm rooms',
      'Crisp chilled wine poured beside buttered brioche',
      'Sandalwood incense clinging faint in tapestries',
      'Clean starch linen and sharp silver polish',
      'Cedar chest oil rising off ceremonial robes',
      'Roasted duck glaze masked delicately beneath citrus',
      'Dry old parchment scent lingering near council doors',
    ],
    taste: [
      'Dry crisp vintage lingering tart after soft toasts',
      'Honeyed fig glaze melting bright between remarks',
      'Faint powdered sugar dusting chilled glass rims',
      'Sharp rosewater mist hanging sweet near balconies',
      'Warm spiced wine easing cold marble drafts',
      'Delicate saffron broth served in tiny porcelain cups',
      'Bitter dark tea contrasting polite honeyed smiles',
      'Clean citrus sorbet clearing the palate mid-debate',
    ],
    touch: [
      'Cool polished marble radiating up through thin soles',
      'Stiff brocade collars pressing gently against the throat',
      'Heavy silver goblets frosting softly against fingertips',
      'Warm crowded air beneath chandeliers versus crisp halls',
      'Smooth lacquered fan ribs snapping crisp in palms',
      'Plush velvet chair arms swallowing rested forearms',
      'Brushed silk gloves sliding slick over carved stone',
      'Subtle tremor vibrating slightly beneath a stiff smile',
    ],
  },
};

export function buildExpandedSensoryBank(perEnv = 64): Record<SensoryEnv, ExpandedSensoryBundle[]> {
  const envs: SensoryEnv[] = [
    'Forest',
    'City',
    'Ocean',
    'Dungeon',
    'Tavern',
    'Desert',
    'Storm',
    'Court',
  ];
  const result = {} as Record<SensoryEnv, ExpandedSensoryBundle[]>;
  envs.forEach((env, i) => {
    const bank = SENSORY_PARTS[env];
    const encoded = pickUniqueStrings(
      perEnv,
      307 + i * 53,
      [bank.sight, bank.sound, bank.smell, bank.taste, bank.touch],
      (p) => p.join('|||')
    );
    result[env] = encoded.map((line) => {
      const [sight, sound, smell, taste, touch] = line.split('|||');
      return {sight, sound, smell, taste, touch};
    });
  });
  return result;
}

// ---------------------------------------------------------------------------
// 3. CHARACTER SPARKS (500 new entries per sub-pool = 2,000 total)
// ---------------------------------------------------------------------------

export function buildExpandedCharacterSparks() {
  return {
    goals: pickUniqueStrings(
      500,
      401,
      [
        ['Recover', 'Smuggle', 'Safeguard', 'Decode', 'Deliver', 'Destroy', 'Buy back', 'Forge', 'Conceal', 'Reclaim'],
        [
          'a disgraced parent’s seal',
          'a fragile lighthouse lens',
          'an outlawed herbal ledger',
          'a vanished ship’s manifest',
          'a stolen border charter',
          'an unmailed royal pardon',
          'a cracked heirloom astrolabe',
          'a forbidden treaty draft',
          'the last cipher key',
          'a rival house’s debt book',
        ],
        [
          'before the winter convoy sails.',
          'without exposing the true witness.',
          'while posing as a loyal apprentice.',
          'before the harbor quarantine closes.',
          'even if their mentor forbids it.',
          'before the rival syndicate bids first.',
          'while keeping an old promise intact.',
          'without spilling innocent blood.',
          'before the census erases the town.',
          'before their cover name expires.',
        ],
      ],
      (p) => `${p[0]} ${p[1]} ${p[2]}`
    ),
    flaws: pickUniqueStrings(
      500,
      409,
      [
        ['Quietly', 'Stubbornly', 'Reflexively', 'Proudly', 'Recklessly', 'Secretly', 'Instinctively', 'Reluctantly', 'Habitually', 'Fiercely'],
        [
          'hides bad news from allies',
          'turns every critique into a duel',
          'underestimates soft-spoken rivals',
          'trades future safety for instant pride',
          'refuses favors even when cornered',
          'over-promises peace to end arguments',
          'keeps exit routes hidden from friends',
          'hoards old grudges past their usefulness',
          'volunteers for impossible risks alone',
          'edits out inconvenient truths in reports',
        ],
        [
          'whenever old debts are mentioned.',
          'the moment someone doubts their craft.',
          'rather than admit they need help.',
          'even when honesty would end the feud.',
          'until the whole crew stops trusting them.',
          'to protect a reputation they already outgrew.',
          'whenever they feel out of control.',
          'believing nobody else will carry the weight.',
          'to dodge a harder conversation at home.',
          'long after the danger has actually passed.',
        ],
      ],
      (p) => `${p[0]} ${p[1]} ${p[2]}`
    ),
    secrets: pickUniqueStrings(
      500,
      419,
      [
        [
          'They quietly wrote',
          'They still carry',
          'They secretly financed',
          'They accidentally destroyed',
          'They once forged',
          'They still answer',
          'They memorized',
          'They helped bury',
          'They traded away',
          'They witnessed',
        ],
        [
          'the anonymous pamphlet blamed on the rebels',
          'the missing dispatch from the night of the fire',
          'the real heir’s tarnished signet ring',
          'the second ledger nobody audited',
          'coded letters from someone declared dead',
          'the hidden clause inside the peace treaty',
          'the password to the coastal beacon tower',
          'the bribe that spared their home village',
          'the outlawed script carved beneath the gate',
          'the escape tunnel blueprint beneath court',
        ],
        [
          'and swore never to tell their closest ally.',
          'to keep a younger sibling out of prison.',
          'before realizing who would take the blame.',
          'and now the wrong faction holds the match.',
          'hoping the truth dies with the old regime.',
          'while sending half their pay as quiet penance.',
          'knowing a single audit would undo everything.',
          'and someone just left a hint under their door.',
          'even though the witness still watches from afar.',
          'and dread the day they must confess it aloud.',
        ],
      ],
      (p) => `${p[0]} ${p[1]} ${p[2]}`
    ),
    quirks: pickUniqueStrings(
      500,
      431,
      [
        ['Always', 'Automatically', 'Idly', 'Carefully', 'Quietly', 'ABSENTMINDEDLY'.toLowerCase(), 'Unconsciously', 'Politely', 'Methodically', 'Softly'],
        [
          'straightens crooked paintings and maps',
          'counts exits twice before sitting down',
          'taps three slow beats on wooden rims',
          'writes marginal notes in tiny block script',
          'keeps dry ginger wrapped in a spare kerchief',
          'tests chair legs before trusting their weight',
          'folds receipts into neat tiny triangles',
          'polishes brass buckles while thinking aloud',
          'hums off-key nautical tunes in quiet halls',
          'names stray harbor gulls after councilors',
        ],
        [
          'whenever a conversation turns tense.',
          'before delivering unwelcome news.',
          'when trying to remember a liar’s phrasing.',
          'while pretending not to eavesdrop nearby.',
          'after spending too many nights on watch.',
          'because an old mentor swore it kept luck warm.',
          'whenever rain drums against the windowpane.',
          'to hide trembling hands during negotiations.',
          'right before changing the subject smoothly.',
          'every time they step across a fresh threshold.',
        ],
      ],
      (p) => `${p[0].charAt(0).toUpperCase()}${p[0].slice(1)} ${p[1]} ${p[2]}`
    ),
  };
}

// ---------------------------------------------------------------------------
// 4. WORLD SPARKS (500 new entries per sub-pool = 2,500 total)
// ---------------------------------------------------------------------------

export function buildExpandedWorldSparks() {
  return {
    customs: pickUniqueStrings(
      500,
      503,
      [
        ['At every harbor departure', 'During the first frost market', 'Before any major trial', 'On the eve of treaty renewals', 'When a house changes hands', 'After a dangerous crossing', 'At midwinter lantern lighting', 'Whenever elders settle feuds', 'On naming days at dawn', 'Before opening sealed archives'],
        [
          'neighbors tie unbleached ribbons to the gatepost',
          'both sides break a single salted oatcake silently',
          'travelers leave a smooth river pebble in the bowl',
          'apprentices polish their mentor’s oldest tool',
          'families extinguish hearth fires for an exact hour',
          'witnesses dip one thumb in cold rain cisterns',
          'singers trade one forgotten verse in the square',
          'couriers ring a brass handbell twice without speaking',
          'merchants turn their scales upside down until noon',
          'hosts hang a green cedar sprig above the threshold',
        ],
        [
          'to invite honest dealing.',
          'so debts from the prior season rest quietly.',
          'as a promise that travelers will be welcomed back.',
          'to honor workers whose names went unrecorded.',
          'so old grudges cannot follow anyone indoors.',
          'claiming the weather remembers who broke the rite.',
          'ensuring no rumor outruns the official bell.',
          'to remind rulers how quickly fortunes turn.',
          'lest the harbor spirits withhold a fair tide.',
          'marking everyone present as kin until sunrise.',
        ],
      ],
      (p) => `${p[0]}, ${p[1]} ${p[2]}`
    ),
    artifacts: pickUniqueStrings(
      500,
      509,
      [
        ['A chipped bronze', 'An engraved ivory', 'A storm-darkened silver', 'A twine-wrapped cedar', 'A salt-etched copper', 'A velvet-lined iron', 'A cracked amber', 'A gilt-edged bone', 'A soot-stained brass', 'A pale porcelain'],
        ['compass', 'lantern', 'signet', 'ledger', 'astrolabe', 'hourglass', 'handbell', 'casket', 'spyglass', 'medallion'],
        [
          'whose needle drifts toward unpaid vows.',
          'that stays lukewarm through the fiercest frost.',
          'missing the exact seal of the vanished third fleet.',
          'rumored to hold a map beneath the lacquer.',
          'only legible under reflected harbor light.',
          'that hums faintly whenever lies are spoken nearby.',
          'passed discreetly between rival guild quartermasters.',
          'recovered dry from a barge sunk forty years ago.',
          'bearing initials erased from every official chronicle.',
          'that refuses to remain locked for more than three days.',
        ],
      ],
      (p) => `${p[0]} ${p[1]} ${p[2]}`
    ),
    rumors: pickUniqueStrings(
      500,
      521,
      [
        ['Dockhands whisper that', 'Archive clerks insist', 'Traveling fiddlers swear', 'Old ferrymen claim', 'Night-watch recruits joke that', 'Spice merchants murmur that', 'Shrine caretakers warn that', 'Bakers overhear that', 'Cartographers suspect', 'Disgraced nobles boast that'],
        [
          'the eastern lighthouse blinks an extra signal after fog falls',
          'two rival guild halls actually share the same cellar passage',
          'the crown’s newest tax collector wears a forged signet',
          'a sealed crate from the northern wreck arrived already empty',
          'the sunken bell beneath the quay rings before major storms',
          'every tavern ledger in the port skips the third night of autumn',
          'an outlawed printer still operates right beneath the courthouse',
          'the royal envoy secretly bought three fishing boats last week',
          'someone has been moving border cairns a pace west every year',
          'the retired judge still pays hush money to one quiet witness',
        ],
        [
          'though nobody dares put the claim in writing.',
          'and three people vanished after asking for proof.',
          'whenever the tide drops lower than the old pier.',
          'and the guild paid double to bury the rumor fast.',
          'just as the official inquiry abruptly shut down.',
          'leaving half the ward locking their doors early.',
          'yet the harbor master only smiles when asked.',
          'and fresh wax seals keep turning up in the alley.',
          'before the winter convoy even left the strait.',
          'making even the watch captains check their backs.',
        ],
      ],
      (p) => `${p[0]} ${p[1]} ${p[2]}`
    ),
    laws: pickUniqueStrings(
      500,
      523,
      [
        ['No merchant', 'No courier', 'No guild apprentice', 'No foreign vessel', 'No city watchman', 'No licensed healer', 'No property holder', 'No ferry skipper', 'No public scribe', 'No visiting envoy'],
        [
          'may carry unsealed letters after the curfew bell',
          'may ring harbor bells outside an approved watch shift',
          'may build wooden stairs steeper than the mason code',
          'may refuse emergency shelter during a gale warning',
          'may sell imported salt without a stamped copper weight',
          'may erase marginalia from archived property deeds',
          'may cross the inner bridge bearing bare iron blades',
          'may auction unclaimed cargo before thirty tides pass',
          'may charge tolls on rainwater cisterns during drought',
          'may witness their own relative’s boundary dispute',
        ],
        [
          'on pain of losing their guild stamp for a full year.',
          'under threat of double tariffs on the next season’s haul.',
          'unless signed off by two sworn parish elders.',
          'with violations settled openly on the market steps.',
          'or else forfeit the contested cargo to the harbor fund.',
          'except during declared flood or siege emergencies.',
          'making clever loopholes the city’s favorite sport.',
          'a rule honored strictly by day and bent nightly.',
          'enforced by sharp-eyed inspectors nobody likes.',
          'written after a scandal everyone remembers differently.',
        ],
      ],
      (p) => `${p[0]} ${p[1]}, ${p[2]}`
    ),
    omens: pickUniqueStrings(
      500,
      541,
      [
        ['When', 'Whenever', 'On the morning that', 'If', 'During any dusk when', 'Whenever sailors notice', 'Three nights after', 'The hour that', 'On any solstice when', 'Before the tide falls if'],
        [
          'crows gather silently along the harbor ironwork',
          'well water runs faintly cloudy with white chalk',
          'lantern oil burns unusually bright and pale blue',
          'migrating geese turn back before clearing the strait',
          'hearth embers snap purple without green wood',
          'frost forms inward along south-facing window glass',
          'street bells answer each other half a beat late',
          'moths swarm unlit shutters before sunset',
          'compasses tremble gently despite calm cloudless skies',
          'river mist pools waist-high over dry stone bridges',
        ],
        [
          'elders advise postponing any sworn oath until noon.',
          'old captains double their anchor lines without argument.',
          'markets close shutters early and hold quiet supper.',
          'rumors say an unkept promise is finally coming due.',
          'archivists check the oldest vaults for fresh damp.',
          'travelers tie red twine around their pack buckles.',
          'messengers refuse to cross the low marsh causeway.',
          'keepers leave an extra candle burning on the sill.',
          'guards double the lantern watch along the seawall.',
          'scholars quietly start copying the fragile ledgers.',
        ],
      ],
      (p) => `${p[0]} ${p[1]}, ${p[2]}`
    ),
  };
}

// ---------------------------------------------------------------------------
// 5. PLACE GENERATOR (500 new entries per sub-pool = 3,000 total)
// ---------------------------------------------------------------------------

export function buildExpandedPlaceGenerator() {
  return {
    types: pickUniqueStrings(
      500,
      601,
      [
        ['Cliffside', 'Submerged', 'Terraced', 'Wind-scoured', 'Lantern-lit', 'Mist-bound', 'Fortified', 'Canal-split', 'Salt-crusted', 'Sun-bleached'],
        ['customs', 'trading', 'monastic', 'mining', 'pilgrim', 'shipwright', 'botanical', 'border', 'archive', 'fishing'],
        ['port', 'citadel', 'hamlet', 'market town', 'watchtower', 'sanctuary', 'causeway', 'foundry', 'outpost', 'conservatory'],
      ],
      (p) => `${p[0]} ${p[1]} ${p[2]}`
    ),
    atmospheres: pickUniqueStrings(
      500,
      607,
      [
        ['Quietly tense', 'Brisk and salty', 'Warmly crowded', 'Eerily hushed', 'Gilded yet threadbare', 'Rain-slicked and hurried', 'Sleepy in daylight', 'Sharp with woodsmoke', 'Languid and sun-warmed', 'Crisp and echoing'],
        ['with a sense of', 'underneath', 'beneath', 'tinged with', 'alive with', 'weighted by', 'brightened by', 'framed by', 'thick with', 'settled into'],
        [
          'unspoken old rivalries.',
          'relentless harbor industry.',
          'polite diplomatic suspicion.',
          'faded imperial grandeur.',
          'freshly painted optimism.',
          'watchful evening stillness.',
          'clattering artisan bustle.',
          'stubborn frontier resilience.',
          'fragile postwar relief.',
          'half-forgotten sacred awe.',
        ],
      ],
      (p) => `${p[0]} ${p[1]} ${p[2]}`
    ),
    features: pickUniqueStrings(
      500,
      613,
      [
        ['A towering', 'A mossy sunken', 'A cantilever', 'A winding iron', 'A chalk-white', 'A centuries-old', 'A glass-roofed', 'A rope-and-timber', 'A twin-arched', 'A lantern-strung'],
        ['bell viaduct', 'tidal lock', 'stepped cistern', 'signal beacon', 'covered market', 'observatory dome', 'stone causeway', 'grain elevator', 'courtyard well', 'library rotunda'],
        [
          'linking the old quarter to the cliffs.',
          'visible from three leagues out at sea.',
          'that hums gently whenever storms roll in.',
          'covered in carved names of past floods.',
          'doubling as an unofficial gossip exchange.',
          'still operated by a single stubborn family.',
          'marked off-limits after the curfew bell.',
          'built directly atop older ruined vaults.',
          'painted fresh every spring festival.',
          'where all disputed treaties get posted.',
        ],
      ],
      (p) => `${p[0]} ${p[1]} ${p[2]}`
    ),
    tensions: pickUniqueStrings(
      500,
      617,
      [
        ['Local dockworkers', 'Rival guildmasters', 'Displaced farmers', 'Younger archivists', 'Ferry skippers', 'Council magistrates', 'Shrine keepers', 'Night watch captains', 'Apprentice masons', 'Foreign merchants'],
        [
          'are quietly boycotting',
          'refuse to recognize',
          'are lobbying to rewrite',
          'secretly undermine',
          'openly challenge',
          'demand an audit of',
          'fear the sudden expansion of',
          'split sharply over',
          'threaten to strike against',
          'trade favors to evade',
        ],
        [
          'the new harbor toll schedule.',
          'the crown’s emergency curfew.',
          'water rights above the upper dam.',
          'control of the only dry warehouse.',
          'the disputed northern ferry charter.',
          'who gets access to the sealed archive.',
          'the costly seawall repair levy.',
          'the sudden influx of outside investors.',
          'the fading authority of the old charter.',
          'the monopoly on winter lamp oil.',
        ],
      ],
      (p) => `${p[0]} ${p[1]} ${p[2]}`
    ),
    economies: pickUniqueStrings(
      500,
      619,
      [
        ['Smoked saltfish and', 'Cold-pressed cedar oil and', 'Glazed storm pottery and', 'Refined iron hardware and', 'Dyed linen sailcloth and', 'Copper navigation rings and', 'Aged orchard cider and', 'Fine parchment sheets and', 'Spiced glass apothecaries and', 'Quarried slate roofing and'],
        ['tarred cordage', 'river pearls', 'dried sea-kelp', 'precision clock springs', 'pressed herbs', 'smoked mountain cheeses', 'brass lantern cages', 'beeswax seal cakes', 'woven wicker hampers', 'hardwood ship ribs'],
        [
          'exported along three seasonal routes.',
          'sold exclusively through one stubborn exchange.',
          'traded eagerly at every coastal fair.',
          'heavily taxed at the eastern customs gate.',
          'prized by navigators across the archipelago.',
          'made strictly by cooperative family workshops.',
          'bartered directly for winter grain shipments.',
          'guarded closely as regional trade secrets.',
          'moving fastest right before the autumn gales.',
          'funding the upkeep of the town’s defenses.',
        ],
      ],
      (p) => `${p[0]} ${p[1]}, ${p[2]}`
    ),
    hooks: pickUniqueStrings(
      500,
      631,
      [
        ['A sealed crate washed ashore bearing', 'The town crier fell silent after reading', 'Someone repainted the gatehouse emblem with', 'Every innkeeper suddenly refuses guests carrying', 'A young apprentice just uncovered', 'The ferryman offers free passage to anyone solving', 'Three rival factions arrived separately chasing', 'A midnight fire gutted only the shelf holding', 'The magistrate posted double reward for finding', 'An old map shows a hidden door behind'],
        [
          'a charter older than the kingdom itself',
          'the missing half of the city’s founding deed',
          'a cipher pointing straight below the cistern',
          'proof that a famous hero never died',
          'names of citizens erased from tax books',
          'the lost key to the harbor floodgate',
          'warnings dated for the coming eclipse',
          'smuggled cargo marked with the royal seal',
          'an unmailed confession from the late judge',
          'the true origin of the region’s blight',
        ],
        [
          'before sunrise.',
          'just as the winter tide turns.',
          'and nobody dares speak of it aloud.',
          'while outsiders quietly buy up harbor leases.',
          'leaving the watch captain scrambling for cover.',
          'right ahead of the annual treaty feast.',
          'after three witnesses slipped out of town.',
          'putting the entire council on edge.',
          'and the harbor bells just rang early.',
          'drawing curious spies into every tavern.',
        ],
      ],
      (p) => `${p[0]} ${p[1]}, ${p[2]}`
    ),
  };
}

// ---------------------------------------------------------------------------
// 6. SCENE PROMPTS (500 new prompts = 100 per tone)
// ---------------------------------------------------------------------------

const SCENE_BANK: Record<
  SceneTone,
  {
    situations: readonly string[];
    conflicts: readonly string[];
    subtexts: readonly string[];
    beats: readonly string[];
    complications: readonly string[];
  }
> = {
  Tension: {
    situations: [
      'Two wary allies share one flickering lamp inside a locked supply room.',
      'A negotiator waits across a rain-beaded window as the deadline bell counts down.',
      'An envoy presents a spotless letter both sides know contains a forged line.',
      'A captain checks the manifest one deck below while mutiny brews above.',
      'Two rivals sit side by side pretending to play chess during a council dinner.',
    ],
    conflicts: [
      'Neither can accuse the other openly without tipping off the room.',
      'One has the evidence; the other controls the only exit door.',
      'Both need the truce to hold for exactly one more hour.',
      'A third listener stands just behind the screen taking quiet notes.',
      'Every honest sentence costs leverage neither wants to spare.',
    ],
    subtexts: [
      'The polite compliment hides a warning about yesterday’s betrayal.',
      'They are testing who blinks first, not debating the actual terms.',
      'Old affection makes the standoff twice as dangerous to both.',
      'The silent pause speaks louder than the written ultimatum.',
      'Both know this is their last chance to part as friends.',
    ],
    beats: [
      'One slowly pushes a sealed ring across the tabletop.',
      'A teacup pauses halfway to the saucer when a name slips out.',
      'Bootsteps stop abruptly right outside the latched door.',
      'The candle flame bows sharply toward an unseen draft.',
      'One calmly corrects a single word in the other’s alibi.',
    ],
    complications: [
      'The bell tower strikes fifteen minutes ahead of schedule.',
      'An oblivious newcomer barges in offering cheerful congratulations.',
      'The messenger reveals the backup convoy never left port.',
      'Wax drips straight across the crucial signature line.',
      'A loud crash erupts in the courtyard two floors down.',
    ],
  },
  Drama: {
    situations: [
      'An estranged mentor returns unannounced to collect an unfinished ledger.',
      'Two siblings pack up a childhood study after losing the estate deed.',
      'A loyal friend finally confronts the hero in the quiet behind the stage.',
      'A disgraced veteran stands outside the guild door refusing to knock.',
      'A caregiver shares tea with someone about to leave on a one-way voyage.',
    ],
    conflicts: [
      'One wants absolution; the other only wants the truth without excuses.',
      'Years of unspoken sacrifices collide inside one short conversation.',
      'Duty demands they split ways despite wanting desperately to stay.',
      'Neither knows how to apologize without surrendering their pride.',
      'A promised reunion arrived three years too late to heal easily.',
    ],
    subtexts: [
      'Talking about trivial errands masks the fear of never meeting again.',
      'Anger is simply the safest shape their grief knows how to wear.',
      'Every memory gets recalled differently depending on who stayed behind.',
      'The gift being returned means far more than its coin value.',
      'Silence fills the exact spaces where honest pride used to live.',
    ],
    beats: [
      'One sets the old heirloom gently beside the coat rack.',
      'A laugh catches halfway and turns quiet by the window.',
      'They fix a crooked button without quite meeting eyes.',
      'A handwritten note gets folded back into the pocket unread.',
      'One finally uses the other’s childhood nickname.',
    ],
    complications: [
      'The carriage driver calls out that the tide is already turning.',
      'A younger witness overhears the exact line meant to stay buried.',
      'The letter meant to explain everything arrives smudged by rain.',
      'A town bell announces news that makes leaving instantly harder.',
      'Someone hands over a key that changes who owns the place.',
    ],
  },
  Banter: {
    situations: [
      'Two exhausted scouts argue over directions while perched in a leaking barn.',
      'A slick con artist coaches a brutally honest partner before a gala.',
      'A grumpy healer stitches a grin-wearing smuggler after a sloppy escape.',
      'Two rivals compete to haggle a stubborn ferryman down by two coppers.',
      'A crew debates who actually deserves blame for losing the decoy mule.',
    ],
    conflicts: [
      'Each insists their reckless shortcut saved the day more efficiently.',
      'Professional pride turns tiny mishaps into dramatic courtroom theater.',
      'Neither wants to admit they secretly enjoyed the chaotic plan.',
      'Their banter keeps louder neighbors from noticing the real errand.',
      'Every witty jab slowly edges closer to a real compliment.',
    ],
    subtexts: [
      'Teasing keeps both calm while adrenaline slowly wears off.',
      'They trust each other far more than their bickering lets on.',
      'One is fishing for reassurance without sounding earnest.',
      'Keeping score hides genuine worry about the last close call.',
      'Shared disasters quietly built the strongest bond in the group.',
    ],
    beats: [
      'One tosses a spare biscuit mid-sentence without looking.',
      'A deadpan glare holds for three seconds before both crack.',
      'One dramatically bows right as a wooden shingle slides off.',
      'They finish the other’s complaint word for word by accident.',
      'A wager gets scribbled in chalk straight onto the wall.',
    ],
    complications: [
      'The stern captain heard every word from the loft overhead.',
      'Their target strolls by asking to hear the punchline.',
      'The stolen satchel suddenly makes an unmistakable rattling sound.',
      'Both realize they forgot the single most important item inside.',
      'A sudden downpour cuts off the easy grin instantly.',
    ],
  },
  Mystery: {
    situations: [
      'An investigator examines an untouched tea tray inside a ransacked study.',
      'Two clerks compare parish registries that disagree on one entire winter.',
      'A watchman unlocks a fog-filled boathouse containing a freshly dry oar.',
      'A courier delivers a sealed package addressed to someone missing five years.',
      'A scholar uncovers chalk arrows drawn freshly along an abandoned culvert.',
    ],
    conflicts: [
      'Every physical clue points neatly toward an impossible suspect.',
      'Someone cleaned the scene just well enough to raise louder questions.',
      'The sole witness insists on trading answers one riddle at a time.',
      'Two separate crimes suddenly appear stitched together by one hand.',
      'Reporting the find risks shutting down the investigation immediately.',
    ],
    subtexts: [
      'The missing detail matters more than everything left behind.',
      'Someone staged this specifically to guide an observant reader.',
      'The witness is protecting a third party nobody has named yet.',
      'A quiet professional mistake just exposed an old conspiracy.',
      'Fear hides neatly behind brisk, overly precise answers.',
    ],
    beats: [
      'A magnifier pauses over a mismatched speck of red sealing wax.',
      'One quietly flips the portrait face-down to check the backing.',
      'The clock stops ticking right when someone mentions midnight.',
      'Fresh footprints vanish neatly at the edge of the dry stones.',
      'A hidden date shows up backward on the blotting paper.',
    ],
    complications: [
      'The archive clerk announces a courier just burned the backup copy.',
      'Another witness arrives claiming the exact opposite alibi.',
      'A rival sleuth claims jurisdiction over the room at gunpoint.',
      'Lantern oil sputters out right as the second lock gives way.',
      'The victim’s own name shows up fresh inside the suspect ledger.',
    ],
  },
  Action: {
    situations: [
      'A chase erupts across wet slate rooftops as harbor flares burst overhead.',
      'The team defends a narrow lock bridge while cargo barges surge beneath.',
      'An ambush springs inside a lantern-lit spice market packed with carts.',
      'Two foes duel across a swaying rope walkway as gale rain lashes sideways.',
      'An escape wagon barrels downhill through twisting cobbled switchbacks.',
    ],
    conflicts: [
      'Outnumbered three to one, they must hold the bottleneck for ninety seconds.',
      'The prize is fragile enough that one reckless blow ruins everything.',
      'Friendly bystanders crowd every clear lane across the square.',
      'Every retreat path just closed except the risky vertical drop.',
      'A wounded partner slows the sprint just as horns sound closer.',
    ],
    subtexts: [
      'Each split-second call proves who genuinely puts the crew first.',
      'Training meets panic as improvised grit beats textbook drills.',
      'The villain fights neatly; the hero fights just to survive.',
      'Trust shows up when nobody looks back to verify the catch.',
      'Momentum shifts sharply the instant one side commits completely.',
    ],
    beats: [
      'An awning rips free, dumping spiced oranges across pursuing boots.',
      'A grappling hook catches at the very last inch of rusted rail.',
      'Sparks shower bright off stone as a blade deflects wide.',
      'One vault lands clean over a rolling barrel with zero pause.',
      'A thrown cloak blinds the archer just before the string snaps.',
    ],
    complications: [
      'The drawbridge bell rings and iron gears start lifting early.',
      'A heavy chain drops straight across the main alley exit.',
      'A decoy smoke bomb drifts backward into the heroes’ own eyes.',
      'The saddlebag strap snaps mid-turn, spilling crucial coins.',
      'A third faction charges straight into the middle of the skirmish.',
    ],
  },
};

export function buildExpandedScenePrompts(totalCount = 500): ExpandedScenePromptItem[] {
  const tones: SceneTone[] = ['Tension', 'Drama', 'Banter', 'Mystery', 'Action'];
  const perTone = Math.ceil(totalCount / tones.length);
  const out: ExpandedScenePromptItem[] = [];
  tones.forEach((tone, i) => {
    const b = SCENE_BANK[tone];
    const encoded = pickUniqueStrings(
      perTone,
      701 + i * 29,
      [b.situations, b.conflicts, b.subtexts, b.beats, b.complications],
      (p) => p.join('|||')
    );
    for (const line of encoded) {
      const [situation, conflict, subtext, beat, complication] = line.split('|||');
      out.push({tone, situation, conflict, subtext, beat, complication});
    }
  });
  return out.slice(0, totalCount);
}

// ---------------------------------------------------------------------------
// 7. FACTION / GUILD GENERATOR (500 new entries per sub-pool = 3,000 total)
// ---------------------------------------------------------------------------

export function buildExpandedFactionGenerator() {
  return {
    archetypes: pickUniqueStrings(
      500,
      809,
      [
        ['Secretive', 'Civic', 'Salt-stained', 'Disgraced', 'Traveling', 'Scholarly', 'Oath-bound', 'Fractured', 'Prosperous', 'Underground'],
        ['cartographers’', 'smugglers’', 'apothecaries’', 'watchmen’s', 'couriers’', 'bell-founders’', 'archivists’', 'shipwrights’', 'surveyors’', 'herbalists’'],
        ['guild controlling regional passes.', 'brotherhood operating out of tavern cellars.', 'charter answering directly to town elders.', 'cooperative trading favors instead of gold.', 'order preserving pre-war infrastructure.', 'circle funding quiet rescue operations.', 'syndicate manipulating local shipping insurance.', 'society safeguarding fragile boundary treaties.', 'network disguised as traveling lantern makers.', 'house rebuilding power through mortgages.'],
      ],
      (p) => `${p[0]} ${p[1]} ${p[2]}`
    ),
    publicGoals: pickUniqueStrings(
      500,
      811,
      [
        ['Maintain', 'Certify', 'Restore', 'Protect', 'Audit', 'Subsidize', 'Standardize', 'Defend', 'Map', 'Sponsor'],
        ['coastal beacons and sea charts', 'mountain caravan waypoints', 'fair market weights and balances', 'fragile historical manuscripts', 'public rainwater cisterns', 'low-ward clinics and herb stalls', 'seasonal pilgrim crossings', 'reliable fire-brigade crews', 'artisan apprenticeship oaths', 'neutral diplomatic mail routes'],
        ['across every chartered parish.', 'without charging entry fees to locals.', 'through the harsher winter months.', 'regardless of shifting crown politics.', 'in memory of their late founder.', 'as proof of their civic loyalty.', 'to curb predatory dockside tariffs.', 'with annual public ledgers.', 'before older routes fall into disrepair.', 'for working families along the border.'],
      ],
      (p) => `${p[0]} ${p[1]} ${p[2]}`
    ),
    secretAgendas: pickUniqueStrings(
      500,
      821,
      [
        ['Quietly buying up', 'Secretly cataloging', 'Methodically falsifying', 'Covertly smuggling', 'Steadily undermining', 'Privately decoding', 'Silently rerouting', 'Relentlessly hunting', 'Discreetly bankrolling', 'Patiently infiltrating'],
        ['every mortgage along the quay', 'forgotten heirs to the old council', 'ship logs tied to the sunken fleet', 'banned pamphlets out of the capital', 'rival guild contracts before signing', 'sealed records beneath the archive', 'customs silver toward safe houses', 'the true architect of the treaty', 'independent harbor pilots', 'clerks inside the treasury office'],
        ['to force a quiet shift in leadership.', 'before the next succession vote opens.', 'to hedge against an approaching collapse.', 'so nobody can challenge their monopoly.', 'in hopes of locating a lost vault.', 'to pay off an ancient unspoken debt.', 'while deflecting blame onto outsiders.', 'to keep a dangerous secret permanently buried.', 'until they hold undeniable leverage.', 'preparing an exit before war starts.'],
      ],
      (p) => `${p[0]} ${p[1]} ${p[2]}`
    ),
    emblems: pickUniqueStrings(
      500,
      823,
      [
        ['A tarnished silver', 'Three slanted chalk', 'A folded paper', 'A cracked amber', 'A stitched crimson', 'A hammered copper', 'An engraved bone', 'A waxed obsidian', 'A knotted hemp', 'A pale porcelain'],
        ['key', 'moth', 'compass rose', 'lantern', 'anchor link', 'laurel sprig', 'coin', 'crescent', 'feather', 'needle'],
        ['pinned discreetly beneath a cloak lapel.', 'stamped inside wet shipping crates.', 'chalked beside alley doorframes at dusk.', 'threaded cleanly through the left bootlace.', 'pressed lightly into pale green wax.', 'filed smooth along one secret edge.', 'hung upside down above quiet taverns.', 'wrapped twice with dyed indigo twine.', 'carried loose in the palm as a greeting.', 'etched faint beneath drinking tankards.'],
      ],
      (p) => `${p[0]} ${p[1]} ${p[2]}`
    ),
    rifts: pickUniqueStrings(
      500,
      827,
      [
        ['Younger recruits', 'Two coastal chapters', 'Senior treasurers', 'Field couriers', 'Traditional elders', 'New merchant patrons', 'Local ward captains', 'Archival scholars', 'Quartermasters', 'Former outlaws'],
        ['clash fiercely with', 'withhold vital funds from', 'refuse written orders from', 'secretly undercut', 'demand open reform against', 'suspect hidden treason within', 'threaten to split away from', 'publicly embarrass', 'trade leaked rumors against', 'contest the succession chosen by'],
        ['the inner council’s cautious leadership.', 'allies pushing for an open alliance.', 'factions eager to accept royal money.', 'radicals demanding immediate confrontation.', 'the charismatic rival quartermaster.', 'the founding family’s appointed heir.', 'reformers leaking old audit books.', 'outsiders brought in during the crisis.', 'chapter heads ignoring the old code.', 'hardliners clinging to defunct treaties.'],
      ],
      (p) => `${p[0]} ${p[1]} ${p[2]}`
    ),
    weaknesses: pickUniqueStrings(
      500,
      829,
      [
        ['Depends entirely on', 'Cannot survive scrutiny of', 'Would collapse without', 'Stays vulnerable through', 'Loses all reach beyond', 'Bleeds coin maintaining', 'Fears any audit exposing', 'Gets paralyzed protecting', 'Owes its charter to', 'Struggles to replace'],
        ['a single coded master ledger', 'one aging magistrate’s silence', 'a heavily taxed mountain customs house', 'its spotless public reputation', 'one fragile coastal relay tower', 'secret debts to an unscrupulous banker', 'slow year-long initiation rituals', 'an unbreakable vow of neutrality', 'one irreplaceable master cipher clerk', 'a crumbling safe-house network'],
        ['that enemies already suspect exists.', 'currently slated for forced restructuring.', 'left unguarded during winter storms.', 'making quiet blackmail devastatingly effective.', 'if even one insider decides to talk.', 'draining reserves faster than dues replenish.', 'easily exploited with well-timed bureaucracy.', 'with no clear backup plan prepared.', 'hanging by a single fragile favor.', 'leaving every outer chapter half-blind.'],
      ],
      (p) => `${p[0]} ${p[1]}, ${p[2]}`
    ),
  };
}

// ---------------------------------------------------------------------------
// 8. RELIC & SPELL GENERATOR (500 new entries per sub-pool = 3,000 total)
// ---------------------------------------------------------------------------

export function buildExpandedRelicGenerator() {
  return {
    forms: pickUniqueStrings(
      500,
      907,
      [
        ['Tarnished brass', 'Bone-handled', 'Indigo-dyed', 'Cracked porcelain', 'Silver-banded', 'Salt-worn copper', 'Amber-lensed', 'Iron-clasped', 'Carved ashwood', 'Silk-wrapped'],
        ['pocket astrolabe', 'spellbook folio', 'signet band', 'ritual handbell', 'incense censer', 'glass phial', 'folding spyglass', 'tuning fork', 'lantern shutter', 'wax seal stamp'],
        ['etched with vanished constellations.', 'bound neatly in fine copper wire.', 'lacking one crucial internal pin.', 'that never gathers dust or damp.', 'warm along the underside of the rim.', 'numbered in forgotten archive script.', 'bearing a faint hairline fracture.', 'weighted heavier than its size suggests.', 'tucked inside a tin-lined satchel.', 'smoothed pale by centuries of thumbs.'],
      ],
      (p) => `${p[0]} ${p[1]} ${p[2]}`
    ),
    effects: pickUniqueStrings(
      500,
      911,
      [
        ['Silences footsteps and creaks', 'Reveals hidden hinges and hollow walls', 'Translates faded handwritten script', 'Hardens falling rain or mist', 'Preserves fragile ink or blossoms', 'Projects a faint memory map', 'Lets two bearers trade one whisper', 'Binds spoken vows audibly', 'Pulls tiny iron objects smoothly', 'Unravels minor warded latches'],
        ['within a ten-pace circle', 'across any room just vacated', 'for exactly one held breath', 'between dusk and first bell', 'through stone walls and shutters', 'long enough to survive one skirmish', 'against weather, damp, and decay', 'without leaving visible magic residue', 'only once before the moon turns', 'at a single spoken keyword'],
        ['whenever clarity matters most.', 'acting silently without waking guards.', 'turning subtle details stark and legible.', 'granting a narrow window to slip away.', 'leaving allies baffled how it held.', 'ideal for scouting locked vaults.', 'giving travelers priceless extra seconds.', 'even inside damp underground vaults.', 'making deception instantly noticeable.', 'until the caster breaks concentration.'],
      ],
      (p) => `${p[0]} ${p[1]}, ${p[2]}`
    ),
    triggers: pickUniqueStrings(
      500,
      919,
      [
        ['Activates only when', 'Wakes softly after', 'Unlocks strictly while', 'Answers clearly upon', 'Triggers automatically if', 'Sparks cleanly during', 'Needs no incantation beyond', 'Responds exclusively after', 'Hums open by', 'Fires once per night when'],
        ['rubbing a pinch of coarse salt across the rim', 'holding one steady unhurried breath', 'catching indirect reflected moonlight', 'tapping three slow beats on dry wood', 'placing a drop of rainwater in the groove', 'turning the clasp three clicks backward', 'speaking a complete unvarnished truth', 'blowing across the hollowed edge', 'pressing thumb against the faded notch', 'whispering the owner’s forgotten nickname'],
        ['without rushing the motion.', 'while standing completely still.', 'facing toward the nearest open water.', 'when no open flame burns nearby.', 'by someone who truly doubts its power.', 'during the quiet hinge of twilight.', 'after swearing not to use it twice.', 'keeping both feet off damp ground.', 'while shielding the glow from view.', 'in absolute honest desperation.'],
      ],
      (p) => `${p[0]} ${p[1]}, ${p[2]}`
    ),
    drawbacks: pickUniqueStrings(
      500,
      929,
      [
        ['Temporarily numbs', 'Noticeably dulls', 'Subtly drains', 'Quietly scrambles', 'Briefly dampens', 'Gradually chills', 'Faintly clouds', 'Silently weakens', 'Slowly fatigues', 'Unmistakably disrupts'],
        ['the caster’s sense of taste', 'warmth in both hands', 'memory of minor morning errands', 'steady footing on slick stone', 'sharp focus after midnight', 'keen night vision', 'fine finger control', 'calm breathing under pressure', 'tolerance for bitter cold', 'sense of direction underground'],
        ['making repeat use risky.', 'exposing stealthy users if careless.', 'until they rest near warm hearth fire.', 'no matter how thick the gloves.', 'leaving subtle clues behind.', 'forcing clever timing on missions.', 'until the next turn of the tide.', 'growing stronger with each quick cast.', 'costing comfort instead of blood.', 'reminding the mage nothing comes free.'],
      ],
      (p) => `${p[0]} ${p[1]}, ${p[2]}`
    ),
    tells: pickUniqueStrings(
      500,
      937,
      [
        ['Smells sharply of', 'Vibrates gently like', 'Draws pale dust into', 'Turns noticeably', 'Casts a quiet shadow leaning', 'Beads faintly with', 'Paints brief frost lace along', 'Hums faintly beneath', 'Glows briefly', 'Bends lantern light'],
        ['crushed thyme and cold ozone', 'a submerged brass tuning fork', 'slow vertical spirals overhead', 'lukewarm even on icy ridges', 'opposite the nearest candle flame', 'clean condensation in dry heat', 'metal buckles and coin rims', 'quiet breathing in still rooms', 'amber-pale around hairline seams', 'slightly leftward along edges'],
        ['moments before triggering.', 'whenever truth bends nearby.', 'for ten quiet heartbeats afterward.', 'only to keenly observant eyes.', 'in pitch-dark cellars alike.', 'betraying concealed magic effortlessly.', 'whenever the air turns damp.', 'fading neatly once sheathed.', 'drawing curious glances in markets.', 'hinting at older power inside.'],
      ],
      (p) => `${p[0]} ${p[1]}, ${p[2]}`
    ),
    origins: pickUniqueStrings(
      500,
      941,
      [
        ['Recovered from', 'Won cleanly in', 'Smuggled discreetly out of', 'Forged secretly by', 'Left as collateral by', 'Sealed for decades inside', 'Traded quietly at', 'Salvaged dry after', 'Inherited unexpectedly from', 'Stolen originally from'],
        ['a sunken customs barge', 'a midnight harbor dice game', 'a dissolving border abbey', 'an eccentric watchmaker’s workshop', 'a traveler who vanished mid-winter', 'a bricked-up tavern chimney flue', 'an unindexed archive basement', 'the wreck of the northern convoy', 'a retired hedge-mage’s tin box', 'a rival guild’s traveling vault'],
        ['and nobody alive knows who built the first.', 'just before the harbor blockade tightened.', 'wrapped inside three layers of oilcloth.', 'accompanied by one cryptic receipt.', 'with half the instructions torn away.', 'bearing the mark of a house that fell.', 'making three factions claim it immediately.', 'long before modern charters existed.', 'and still carries a faint salt crust.', 'waiting quietly for its next owner.'],
      ],
      (p) => `${p[0]} ${p[1]}, ${p[2]}`
    ),
  };
}
