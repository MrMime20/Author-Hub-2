import type {MarkovList, WorldEntry} from '../types.ts';
import {
  buildExpandedCharacterSparks,
  buildExpandedFactionGenerator,
  buildExpandedPlaceGenerator,
  buildExpandedPlotTwists,
  buildExpandedRelicGenerator,
  buildExpandedScenePrompts,
  buildExpandedSensoryBank,
  buildExpandedWorldSparks,
} from './expandedGeneratorBanks.ts';
import {generateId} from './storage.ts';

function mergeStringPools<T extends Record<string, string[]>>(base: T, extra: T): T {
  const out = {} as T;
  for (const key of Object.keys(base) as Array<keyof T>) {
    out[key] = [...base[key], ...(extra[key] ?? [])] as T[keyof T];
  }
  return out;
}

const _EXPANDED_TWISTS = buildExpandedPlotTwists(504);
const _EXPANDED_SENSORY = buildExpandedSensoryBank(64);
const _EXPANDED_CHAR_SPARKS = buildExpandedCharacterSparks();
const _EXPANDED_WORLD_SPARKS = buildExpandedWorldSparks();
const _EXPANDED_PLACES = buildExpandedPlaceGenerator();
const _EXPANDED_SCENES = buildExpandedScenePrompts(500);
const _EXPANDED_FACTIONS = buildExpandedFactionGenerator();
const _EXPANDED_RELICS = buildExpandedRelicGenerator();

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

      // A (20)
      'Aegnor', 'Aeliana', 'Aelrindel', 'Aerdrie', 'Aerglo', 'Aerith', 'Aetheriel', 'Alasse',
      'Aldaron', 'Amarie', 'Amdír', 'Anarion', 'Angrod', 'Anorien', 'Arannis', 'Aredhel',
      'Arwen', 'Aulendil', 'Avallone', 'Azariel',

      // B (20)
      'Baelor', 'Balan', 'Barahir', 'Beleg', 'Belegorn', 'Belegost', 'Beren', 'Bereth',
      'Biriel', 'Branwen', 'Bregolas', 'Brethil', 'Briar', 'Brilith', 'Brynja', 'Brynn',
      'Baelis', 'Belion', 'Bereniel', 'Bramwell',

      // C (20)
      'Caelia', 'Caelum', 'Cairon', 'Calanthir', 'Calen', 'Calima', 'Caranthir', 'Carynn',
      'Cassiel', 'Celebrían', 'Celebrimbor', 'Celegorm', 'Celeborn', 'Cerdan', 'Círdan', 'Ciryon',
      'Corin', 'Cyra', 'Cyrelia', 'Cyrian',

      // D (20)
      'Daeron', 'Daelis', 'Dagnir', 'Dairon', 'Damaris', 'Danika', 'Dareth', 'Delindra',
      'Denethor', 'Dior', 'Doriath', 'Dorlas', 'Drusilla', 'Duilin', 'Dulin', 'Dúnhere',
      'Dyrion', 'Daelen', 'Dalindra', 'Deryn',

      // E (20)
      'Eärendil', 'Eärwen', 'Ecthelion', 'Egalmoth', 'Elanor', 'Eldarion', 'Elenath', 'Elenwë',
      'Elrond', 'Elrohir', 'Elwing', 'Emeldir', 'Enerdhil', 'Eöl', 'Erestor', 'Erien',
      'Eryndor', 'Estel', 'Evadne', 'Evanna',

      // F (20)
      'Faelan', 'Faeriel', 'Falas', 'Falathar', 'Faelivrin', 'Faramir', 'Fëanor', 'Felagund',
      'Faelwyn', 'Fiana', 'Findis', 'Finduilas', 'Fingolfin', 'Fingon', 'Finrod', 'Finwë',
      'Fionn', 'Florien', 'Freya', 'Faelor',

      // G (20)
      'Galadriel', 'Galathil', 'Galdor', 'Galmoth', 'Galion', 'Gildor', 'Gil-galad', 'Gilraen',
      'Gilthoniel', 'Gloredhel', 'Glorfindel', 'Gwindor', 'Gaelen', 'Galael', 'Galen', 'Glimmer',
      'Glyn', 'Gwendolyn', 'Gwenith', 'Gyra',

      // H (20)
      'Haldir', 'Haleth', 'Halmir', 'Hareth', 'Heledh', 'Hendor', 'Herion', 'Hildórien',
      'Hiril', 'Huor', 'Húrin', 'Hyacinth', 'Haelis', 'Haelen', 'Halia', 'Halion',
      'Helia', 'Hespera', 'Hylas', 'Hylda',

      // I (20)
      'Idril', 'Ilmare', 'Ilúvatar', 'Imrahil', 'Indis', 'Ingwë', 'Inwë', 'Ioreth',
      'Irimë', 'Irmo', 'Isildur', 'Ithil', 'Ithilien', 'Ivrin', 'Iael', 'Ianthe',
      'Idonia', 'Illyria', 'Iona', 'Irial',

      // J (18)
      'Jael', 'Jaelis', 'Jaeron', 'Jalanth', 'Jariel', 'Jareth', 'Jelen', 'Jilith',
      'Jorath', 'Jorien', 'Joriel', 'Jovian', 'Julin', 'Juna', 'Juniper', 'Jylar',
      'Jyriel', 'Jaelen',

      // K (18)
      'Kael', 'Kaelen', 'Kaelia', 'Kaelis', 'Kaeril', 'Kaladin', 'Kalari', 'Kalin',
      'Kestrel', 'Kieran', 'Kilia', 'Kiran', 'Kiriel', 'Korin', 'Kyra', 'Kyren',
      'Kyrian', 'Kylith',

      // L (20)
      'Laerel', 'Lalaith', 'Lanthir', 'Laurelin', 'Legolas', 'Lenwë', 'Linaewen', 'Lindir',
      'Linwë', 'Lómion', 'Lórien', 'Lothíriel', 'Lúin', 'Lumina', 'Lunaria', 'Lyanna',
      'Lyra', 'Lyrael', 'Lyriel', 'Lyris',

      // M (20)
      'Mablung', 'Maedhros', 'Maeglin', 'Maglor', 'Mahtan', 'Maire', 'Malduin', 'Manwë',
      'Mardil', 'Melian', 'Meneldor', 'Míriel', 'Mithrandir', 'Morgoth', 'Morwen', 'Maelis',
      'Maeve', 'Maris', 'Meriel', 'Mireille',

      // N (20)
      'Namarie', 'Narya', 'Nellas', 'Nerdanel', 'Nessa', 'Nienna', 'Nimbrethil', 'Nimlot',
      'Nimloth', 'Nimrodel', 'Niphredil', 'Noldor', 'Nolofinwë', 'Númenor', 'Naeris', 'Naeva',
      'Nalia', 'Nariel', 'Nevin', 'Nyssa',

      // O (20)
      'Ohtar', 'Olwë', 'Orodreth', 'Oromë', 'Oropher', 'Orophin', 'Ossë', 'Othrod',
      'Oael', 'Oberon', 'Odilia', 'Olenna', 'Olwen', 'Onyx', 'Ophelia', 'Orin',
      'Orla', 'Orlith', 'Orpheus', 'Ozriel',

      // P (18)
      'Palantir', 'Pellenor', 'Pengolodh', 'Peregrin', 'Pharazôn', 'Paelen', 'Palan', 'Pariel',
      'Perian', 'Phaedra', 'Phelan', 'Philen', 'Phine', 'Pyra', 'Pyrel', 'Pyriel',
      'Pyrin', 'Pythia',

      // Q (14)
      'Quendi', 'Quenya', 'Quennar', 'Quila', 'Quilan', 'Quin', 'Quinlan', 'Quintis',
      'Quira', 'Quiriel', 'Quorin', 'Qael', 'Qaelis', 'Qiren',

      // R (20)
      'Radagast', 'Ragnor', 'Rían', 'Rúmil', 'Rael', 'Raelen', 'Raelia', 'Raen',
      'Ralan', 'Rathil', 'Raven', 'Reva', 'Rhea', 'Rhiannon', 'Rhovan', 'Rian',
      'Rilen', 'Rina', 'Riven', 'Rowan',

      // S (20)
      'Saeros', 'Salgant', 'Saruman', 'Sauron', 'Serindë', 'Silmaril', 'Sindar', 'Saelen',
      'Saelia', 'Saffron', 'Saria', 'Sariel', 'Selene', 'Seraph', 'Shael', 'Shaelis',
      'Silar', 'Silvan', 'Sora', 'Sylva',

      // T (20)
      'Tanaquil', 'Tarannon', 'Tauriel', 'Telerin', 'Telperion', 'Thranduil', 'Thurin', 'Tinúviel',
      'Turgon', 'Tael', 'Taelis', 'Tala', 'Talia', 'Talin', 'Tamsin', 'Tanis',
      'Tara', 'Tariel', 'Taryn', 'Thalia',

      // U (16)
      'Uinen', 'Ulmo', 'Umbriel', 'Undómiel', 'Urian', 'Uael', 'Ula', 'Ulani',
      'Ulf', 'Ulia', 'Ulith', 'Ulric', 'Una', 'Ura', 'Uriel', 'Urwen',

      // V (20)
      'Vairë', 'Valar', 'Vána', 'Varda', 'Vëantur', 'Vilya', 'Voronwë', 'Vael',
      'Vaelis', 'Valen', 'Valeria', 'Vanya', 'Vara', 'Varian', 'Vela', 'Velis',
      'Vesper', 'Vian', 'Vira', 'Vyr',

      // W (16)
      'Wilwarin', 'Wael', 'Waelen', 'Wala', 'Walan', 'Waryn', 'Wena', 'Wendel',
      'Willa', 'Willow', 'Wren', 'Wyl', 'Wylda', 'Wylith', 'Wyn', 'Wyria',

      // X (16)
      'Xael', 'Xaelen', 'Xaelis', 'Xalan', 'Xander', 'Xandra', 'Xanthe', 'Xara',
      'Xariel', 'Xavian', 'Xela', 'Xena', 'Xera', 'Xila', 'Xylia', 'Xyr',

      // Y (18)
      'Yavanna', 'Yael', 'Yaelen', 'Yaelis', 'Yala', 'Yalan', 'Yara', 'Yariel',
      'Yarrow', 'Yela', 'Yelen', 'Yelena', 'Yena', 'Yira', 'Ylva', 'Yorien',
      'Ysolde', 'Yvette',

      // Z (18)
      'Zael', 'Zaelen', 'Zaelis', 'Zala', 'Zalan', 'Zara', 'Zariel', 'Zaryn',
      'Zela', 'Zelda', 'Zelen', 'Zelith', 'Zena', 'Zephyr', 'Zera', 'Zila',
      'Zira', 'Zyla',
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

      // A (20)
      'Adrik', 'Agnes', 'Alberich', 'Alfhild', 'Alrik', 'Alvis', 'Amber', 'Anvari',
      'Arne', 'Artin', 'Astrid', 'Atli', 'Audhild', 'Aulfr', 'Aundir', 'Aurgrim',
      'Avra', 'Axel', 'Azaghâl', 'Azrik',

      // B (20)
      'Baern', 'Balin', 'Barendd', 'Bardryn', 'Barik', 'Barim', 'Beldak', 'Beldrin',
      'Bifur', 'Bjorn', 'Bodil', 'Bombur', 'Borin', 'Borr', 'Bram', 'Brand',
      'Breg', 'Brenna', 'Brokk', 'Bruenor',

      // C (20)
      'Caelgar', 'Cairn', 'Caldrik', 'Cardak', 'Carin', 'Celdak', 'Cerdic', 'Chard',
      'Clag', 'Cleaver', 'Coble', 'Colgrim', 'Corin', 'Crag', 'Cragg', 'Cragor',
      'Crom', 'Cromwell', 'Crun', 'Cyrik',

      // D (20)
      'Dain', 'Dainn', 'Daldor', 'Dalin', 'Dalrim', 'Darrak', 'Davalin', 'Delg',
      'Delling', 'Diesa', 'Dis', 'Dori', 'Dorn', 'Dorin', 'Dragr', 'Drek',
      'Dreng', 'Dromi', 'Dvalinn', 'Dvergr',

      // E (20)
      'Eberk', 'Egil', 'Einar', 'Eitri', 'Eldeth', 'Eldrin', 'Elfrida', 'Elnora',
      'Embla', 'Erak', 'Erek', 'Eirik', 'Eitri', 'Eskil', 'Eyvind', 'Ezdak',
      'Ezkor', 'Ezmund', 'Ezrak', 'Ezrin',

      // F (20)
      'Fafnir', 'Falki', 'Falkrunn', 'Falrek', 'Farin', 'Farkas', 'Farli', 'Fenrik',
      'Fili', 'Finnbogi', 'Finni', 'Flint', 'Floki', 'Forni', 'Frar', 'Freydis',
      'Frida', 'Frode', 'Fundin', 'Furi',

      // G (20)
      'Galar', 'Galdor', 'Gandalfr', 'Gardain', 'Garin', 'Garth', 'Gerda', 'Gimli',
      'Ginnar', 'Gisli', 'Gloin', 'Glorm', 'Gorm', 'Granite', 'Grim', 'Grimbald',
      'Grimdal', 'Groin', 'Gunnvor', 'Gurd',

      // H (20)
      'Hakon', 'Halvar', 'Harald', 'Harbek', 'Hardin', 'Harek', 'Hati', 'Haukr',
      'Hedin', 'Heidrek', 'Helgi', 'Herdis', 'Herja', 'Hjalmar', 'Hlin', 'Hogni',
      'Hrothgar', 'Hugi', 'Hulda', 'Hund',

      // I (20)
      'Iblis', 'Idunn', 'Ild', 'Ilmar', 'Imr', 'Inga', 'Inge', 'Ingemar',
      'Ingolf', 'Ingvar', 'Inkeri', 'Irik', 'Iron', 'Ironside', 'Isak', 'Ivar',
      'Ivid', 'Ivor', 'Izak', 'Izrim',

      // J (18)
      'Jarek', 'Jarl', 'Jarngrim', 'Jarnulf', 'Jorik', 'Jorunn', 'Jotun', 'Jovar',
      'Jovik', 'Jubal', 'Jukka', 'Julf', 'Jund', 'Jura', 'Jurik', 'Jutha',
      'Jvar', 'Jyrik',

      // K (18)
      'Kaelgar', 'Kaldur', 'Kalf', 'Kari', 'Karl', 'Keld', 'Kelda', 'Keldor',
      'Ketil', 'Kili', 'Kjar', 'Knud', 'Knut', 'Kori', 'Korin', 'Krag',
      'Krom', 'Kveldulfr',

      // L (20)
      'Lagertha', 'Laki', 'Landa', 'Larik', 'Laug', 'Leif', 'Lifa', 'Lifsthrasir',
      'Lina', 'Lit', 'Litr', 'Lofar', 'Loki', 'Loni', 'Lorik', 'Lothar',
      'Lova', 'Luden', 'Lunda', 'Lyng',

      // M (20)
      'Magnar', 'Magnus', 'Mard', 'Mardred', 'Maren', 'Markur', 'Marn', 'Mimir',
      'Mjolnir', 'Modi', 'Modgud', 'Moin', 'Morgran', 'Morik', 'Morn', 'Moth',
      'Mundil', 'Murn', 'Murin', 'Myr',

      // N (20)
      'Nab', 'Nain', 'Nali', 'Nar', 'Narfi', 'Narvi', 'Nidhoggr', 'Nidi',
      'Nils', 'Njord', 'Nori', 'Norim', 'Norri', 'Nort', 'Nud', 'Numi',
      'Nurn', 'Ny', 'Nyr', 'Nyrad',

      // O (20)
      'Odd', 'Oddi', 'Odin', 'Oin', 'Okri', 'Olaf', 'Olav', 'Oldar',
      'Oli', 'Olik', 'Olvir', 'Omdi', 'Onar', 'Orek', 'Orik', 'Orin',
      'Orm', 'Orri', 'Oskar', 'Ottar',

      // P (18)
      'Paldor', 'Palir', 'Pall', 'Palli', 'Parin', 'Partin', 'Peder', 'Pell',
      'Per', 'Petar', 'Petur', 'Pilk', 'Pjor', 'Plod', 'Pol', 'Pold',
      'Pori', 'Porin',

      // Q (14)
      'Qard', 'Qarik', 'Qarn', 'Qeld', 'Qen', 'Qil', 'Qir', 'Qorak',
      'Qorin', 'Qrag', 'Qrik', 'Qrom', 'Qul', 'Qvar',

      // R (20)
      'Radsvid', 'Ragnar', 'Ragnild', 'Ragnor', 'Raki', 'Randi', 'Rangrim', 'Rannveig',
      'Rarek', 'Rask', 'Raud', 'Regin', 'Rek', 'Rekk', 'Rekkr', 'Rik',
      'Rikard', 'Roar', 'Rolf', 'Runolf',

      // S (20)
      'Sabin', 'Saga', 'Salve', 'Sandor', 'Sann', 'Sarek', 'Sari', 'Sigmund',
      'Signe', 'Sigurd', 'Sindri', 'Skadi', 'Skaf', 'Skar', 'Skardi', 'Skarp',
      'Skeggi', 'Skir', 'Snorri', 'Soren',

      // T (20)
      'Tage', 'Tal', 'Talg', 'Tark', 'Tarn', 'Tarv', 'Telg', 'Telm',
      'Thalin', 'Thein', 'Thekkr', 'Thod', 'Thol', 'Thond', 'Thor', 'Thorin',
      'Thorkell', 'Thror', 'Thur', 'Tord',

      // U (16)
      'Ubbi', 'Ud', 'Udd', 'Uff', 'Ugl', 'Ulf', 'Ulfhild', 'Ulfrik',
      'Ullr', 'Ulm', 'Unn', 'Unnr', 'Ur', 'Urd', 'Uri', 'Urik',

      // V (20)
      'Vaf', 'Val', 'Vald', 'Valdi', 'Vali', 'Valk', 'Valthor', 'Varg',
      'Varin', 'Ve', 'Vegard', 'Vek', 'Veld', 'Ver', 'Vermund', 'Vestein',
      'Vidar', 'Viggo', 'Viktor', 'Vili',

      // W (16)
      'Wagn', 'Wald', 'Waldo', 'Walf', 'Walther', 'Wann', 'Ward', 'Warg',
      'Warm', 'Warn', 'Warr', 'Wart', 'Wulf', 'Wulfr', 'Wund', 'Wynn',

      // X (16)
      'Xald', 'Xandar', 'Xanor', 'Xar', 'Xard', 'Xarek', 'Xarik', 'Xarn',
      'Xeld', 'Xelg', 'Xend', 'Xil', 'Xol', 'Xor', 'Xorn', 'Xul',

      // Y (18)
      'Yald', 'Yar', 'Yard', 'Yarek', 'Yarik', 'Yarm', 'Ymir', 'Yngvar',
      'Yngvi', 'Yor', 'Yord', 'Yorek', 'Yorik', 'Yorn', 'Yrsa', 'Yul',
      'Yulf', 'Yvar',

      // Z (18)
      'Zald', 'Zar', 'Zard', 'Zarek', 'Zarik', 'Zarn', 'Zeld', 'Zelg',
      'Zend', 'Zil', 'Zol', 'Zor', 'Zord', 'Zorek', 'Zorik', 'Zorn',
      'Zul', 'Zvar',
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

      // A (20)
      'Aase', 'Agda', 'Agnes', 'Aksel', 'Alfhild', 'Algot', 'Alrik', 'Alvar',
      'Amalie', 'Anders', 'Anette', 'Anja', 'Anniken', 'Arild', 'Arne', 'Arvid',
      'Asbjorn', 'Aslaug', 'Atle', 'Audun',

      // B (20)
      'Balder', 'Bente', 'Berg', 'Bergljot', 'Berit', 'Birger', 'Birgit', 'Birk',
      'Bjarne', 'Blenda', 'Bo', 'Borg', 'Bork', 'Brage', 'Brand', 'Brede',
      'Brita', 'Brynjar', 'Brynhild', 'Byrge',

      // C (20)
      'Calle', 'Carin', 'Carina', 'Casper', 'Cecilie', 'Charlotta', 'Christen', 'Christian',
      'Christoffer', 'Claes', 'Clas', 'Clemens', 'Conrad', 'Cornelia', 'Corvin', 'Crispin',
      'Dag', 'Dagny', 'Christer', 'Cora',

      // D (20)
      'Daga', 'Dagfinn', 'Dagmar', 'Dahlia', 'Dan', 'Darek', 'Ditlev', 'Disa',
      'Ditte', 'Dorte', 'Dorthe', 'Drifa', 'Drot', 'Duva', 'Dyre', 'Dyr',
      'Dafne', 'Dal', 'Dalen', 'Danel',

      // E (20)
      'Ebba', 'Edda', 'Edgar', 'Edith', 'Edvard', 'Egil', 'Einar', 'Eira',
      'Eivor', 'Elias', 'Elin', 'Elina', 'Ellinor', 'Else', 'Embla', 'Emil',
      'Enar', 'Endre', 'Erling', 'Eskil',

      // F (20)
      'Falke', 'Fannar', 'Fanny', 'Fenja', 'Fenrir', 'Filip', 'Finn', 'Fjord',
      'Folke', 'Frej', 'Freja', 'Freydis', 'Frida', 'Frigg', 'Fritiof', 'Frode',
      'Frost', 'Frey', 'Frans', 'Furia',

      // G (20)
      'Gerd', 'Gerda', 'Gert', 'Gisle', 'Gitta', 'Gjord', 'Glacier', 'Gorm',
      'Greta', 'Grete', 'Grim', 'Gro', 'Gudrun', 'Gull', 'Gunhild', 'Gunn',
      'Gunvor', 'Gustav', 'Gyda', 'Gylfi',

      // H (20)
      'Haakon', 'Hakon', 'Haldis', 'Halfdan', 'Halle', 'Halvdan', 'Hanna', 'Hans',
      'Harald', 'Hedda', 'Hedvig', 'Hege', 'Heidi', 'Helene', 'Helga', 'Helge',
      'Helmi', 'Hjalmar', 'Holger', 'Hulda',

      // I (20)
      'Ida', 'Idunn', 'Ild', 'Ilse', 'Ingeborg', 'Ingegerd', 'Ingemar', 'Inger',
      'Ingolf', 'Ingrid', 'Ingvar', 'Irma', 'Isak', 'Isbjorn', 'Iselin', 'Isold',
      'Isolde', 'Iver', 'Ivid', 'Ivor',

      // J (18)
      'Jakob', 'Jan', 'Jarl', 'Jarle', 'Jens', 'Jeppe', 'Jesper', 'Joakim',
      'Johan', 'Johanna', 'Jon', 'Jonas', 'Joran', 'Jorgen', 'Jorid', 'Jorunn',
      'Josef', 'Julia',

      // K (18)
      'Kaare', 'Kai', 'Kajsa', 'Kaleb', 'Kalle', 'Karen', 'Karin', 'Karl',
      'Karsten', 'Kasper', 'Katrine', 'Kirsten', 'Kjell', 'Kjartan', 'Klara', 'Knut',
      'Konrad', 'Kristen',

      // L (20)
      'Lagertha', 'Lars', 'Lasse', 'Laura', 'Laurits', 'Lene', 'Lennart', 'Lina',
      'Line', 'Lise', 'Liv', 'Liva', 'Loke', 'Loki', 'Lone', 'Lotta',
      'Lovisa', 'Ludvig', 'Lykke', 'Lyng',

      // M (20)
      'Mads', 'Magda', 'Magne', 'Magnus', 'Mai', 'Maja', 'Malin', 'Malte',
      'Margit', 'Marit', 'Marte', 'Martin', 'Mats', 'Matilda', 'Meja', 'Melker',
      'Merete', 'Mette', 'Mina', 'Morten',

      // N (20)
      'Nanna', 'Niels', 'Niklas', 'Nils', 'Njord', 'Nora', 'Norna', 'Njall',
      'Nord', 'Nore', 'Nori', 'Norn', 'Nova', 'Ny', 'Nyx', 'Nilsa',
      'Ninna', 'Nisse', 'Norbert', 'Norma',

      // O (20)
      'Odd', 'Oda', 'Oden', 'Odin', 'Ola', 'Olaf', 'Olav', 'Ole',
      'Olga', 'Olof', 'Olle', 'Oline', 'Olrik', 'Orjan', 'Orm', 'Orvar',
      'Osvald', 'Ottar', 'Otto', 'Ove',

      // P (18)
      'Palle', 'Patrik', 'Peder', 'Pelle', 'Per', 'Pernille', 'Peter', 'Petra',
      'Petter', 'Pia', 'Pontus', 'Poul', 'Preben', 'Prins', 'Pyra', 'Pål',
      'Pär', 'Pelle',

      // Q (14)
      'Qald', 'Qarin', 'Qarl', 'Qeld', 'Qen', 'Qil', 'Qir', 'Qlara',
      'Qnut', 'Qora', 'Qrag', 'Qrik', 'Qul', 'Qvin',

      // R (20)
      'Ragnhild', 'Ragnor', 'Ralf', 'Randi', 'Rasmus', 'Raud', 'Rebekka', 'Reid',
      'Reidar', 'Regin', 'Rigmor', 'Rikard', 'Rikke', 'Rime', 'Roar', 'Rolf',
      'Ronja', 'Runa', 'Rune', 'Rut',

      // S (20)
      'Saga', 'Sander', 'Sanna', 'Selma', 'Sigbjorn', 'Sigfred', 'Sigmund', 'Sigrid',
      'Sigurd', 'Silje', 'Sindre', 'Siri', 'Skade', 'Skadi', 'Snorri', 'Sofie',
      'Solveig', 'Sondre', 'Stein', 'Sven',

      // T (20)
      'Tage', 'Tarjei', 'Teodor', 'Terje', 'Thea', 'Thor', 'Thora', 'Thorvald',
      'Tilde', 'Tine', 'Tjalfe', 'Tobias', 'Tom', 'Tone', 'Tor', 'Tora',
      'Torbjorn', 'Tord', 'Tore', 'Trygve',

      // U (16)
      'Ubbe', 'Uggi', 'Ulfhild', 'Ulfrik', 'Ulla', 'Ullr', 'Ulrik', 'Ulrika',
      'Una', 'Unn', 'Unni', 'Ur', 'Urd', 'Uri', 'Ursula', 'Utgard',

      // V (20)
      'Valdemar', 'Valkyr', 'Valter', 'Varg', 'Ve', 'Vegard', 'Vendela', 'Vera',
      'Vibeke', 'Vibe', 'Vida', 'Viktor', 'Vilhelm', 'Vilja', 'Vilma', 'Vinter',
      'Vivi', 'Vold', 'Vor', 'Vyr',

      // W (16)
      'Wagnar', 'Waldemar', 'Walter', 'Wera', 'Werner', 'Widar', 'Wiggo', 'Wiktor',
      'Wilhelm', 'Wilma', 'Winter', 'Wlad', 'Wold', 'Wolf', 'Wulf', 'Wynn',

      // X (16)
      'Xald', 'Xandar', 'Xander', 'Xandra', 'Xanor', 'Xar', 'Xarik', 'Xarn',
      'Xeld', 'Xena', 'Xil', 'Xol', 'Xor', 'Xorn', 'Xul', 'Xylia',

      // Y (18)
      'Ydale', 'Ygg', 'Yild', 'Ylva', 'Ymer', 'Ymir', 'Yngve', 'Yngvild',
      'Yor', 'Yord', 'Yorek', 'Yorik', 'Yorn', 'Yrsa', 'Yul', 'Yulf',
      'Yvar', 'Yvette',

      // Z (18)
      'Zald', 'Zander', 'Zandra', 'Zar', 'Zara', 'Zarek', 'Zarik', 'Zarn',
      'Zeld', 'Zelda', 'Zena', 'Zera', 'Zil', 'Zol', 'Zor', 'Zorn',
      'Zul', 'Zyla',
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

      // A (20)
      'Accius', 'Adelaide', 'Aelius', 'Aemilia', 'Aemilius', 'Aeneas', 'Agrippa', 'Agrippina',
      'Alaric', 'Alban', 'Albinus', 'Alexander', 'Alexandria', 'Alistair', 'Amadeus', 'Amalia',
      'Ambrose', 'Anastasia', 'Antonia', 'Antonius',

      // B (20)
      'Balbus', 'Baldric', 'Balthazar', 'Bartholomew', 'Basil', 'Bassianus', 'Benedict', 'Benedicta',
      'Berenice', 'Bernadette', 'Blasius', 'Bona', 'Boniface', 'Brutus', 'Byron', 'Bellatrix',
      'Belisarius', 'Beryl', 'Bianca', 'Bridget',

      // C (20)
      'Caelia', 'Caelius', 'Caesar', 'Caius', 'Caligula', 'Calista', 'Callistus', 'Calpurnia',
      'Caracalla', 'Carina', 'Carolus', 'Cassia', 'Cassius', 'Cato', 'Catullus', 'Cecilia',
      'Celsus', 'Cesar', 'Claudia', 'Clementia',

      // D (20)
      'Damian', 'Decimus', 'Decius', 'Delia', 'Delilah', 'Demetrius', 'Desiderius', 'Diana',
      'Didius', 'Diocletian', 'Dionysius', 'Domitia', 'Domitian', 'Domitilla', 'Donatus', 'Drusilla',
      'Drusus', 'Dulcinea', 'Dante', 'Daphne',

      // E (20)
      'Eleanor', 'Electra', 'Elias', 'Elise', 'Eloise', 'Emilia', 'Emilian', 'Emmeline',
      'Epictetus', 'Erasmus', 'Ernest', 'Estelle', 'Eudocia', 'Eudoxia', 'Eugenia', 'Eulalia',
      'Eusebius', 'Eustace', 'Evangeline', 'Evelina',

      // F (20)
      'Fabia', 'Fabius', 'Fabricius', 'Faustina', 'Faustus', 'Felicia', 'Felicity', 'Felix',
      'Ferdinand', 'Fidelia', 'Flavia', 'Flavian', 'Flavius', 'Florence', 'Florentina', 'Florian',
      'Fortuna', 'Francesca', 'Frederick', 'Fulvia',

      // G (20)
      'Gabinius', 'Gaius', 'Galba', 'Galerius', 'Gallienus', 'Gaspard', 'Gavius', 'Gellius',
      'Genevieve', 'Georgiana', 'Germanicus', 'Gideon', 'Giselle', 'Gordian', 'Gracchus', 'Gracian',
      'Gratia', 'Gratian', 'Gregoria', 'Guinevere',

      // H (20)
      'Hadrian', 'Hadriana', 'Hannibal', 'Hector', 'Helen', 'Heliodorus', 'Helvetia', 'Henrietta',
      'Heraclius', 'Herennia', 'Herminia', 'Hesperia', 'Hilarius', 'Honora', 'Honoria', 'Honorius',
      'Horace', 'Horatia', 'Horatius', 'Hortensia',

      // I (20)
      'Ignatius', 'Iliana', 'Imogen', 'Innocence', 'Iolanthe', 'Iphigenia', 'Irene', 'Irenaeus',
      'Isabella', 'Isadora', 'Isidore', 'Itala', 'Iulia', 'Iulius', 'Iunia', 'Iustina',
      'Ivan', 'Ivanna', 'Ivor', 'Iris',

      // J (18)
      'Jacinth', 'Jacqueline', 'Jocelyn', 'Jovian', 'Jovin', 'Julia', 'Juliana', 'Julianus',
      'Juliet', 'Julius', 'Junia', 'Junius', 'Justina', 'Justinian', 'Justus', 'Juventius',
      'Juno', 'Jove',

      // K (18)
      'Kalista', 'Karina', 'Kaspar', 'Kassandra', 'Katerina', 'Katherine', 'Keiran', 'Kestrel',
      'Kian', 'Kilian', 'King', 'Klara', 'Klaudia', 'Klaudius', 'Klement', 'Konrad',
      'Konstantin', 'Kyra',

      // L (20)
      'Laelius', 'Laetitia', 'Laurentia', 'Laurentius', 'Lavinia', 'Leander', 'Lelia', 'Leon',
      'Leonidas', 'Leonora', 'Leopold', 'Leticia', 'Licinia', 'Licinius', 'Lilian', 'Lilliana',
      'Livilla', 'Livius', 'Longinus', 'Lucia',

      // M (20)
      'Macrinus', 'Macrobius', 'Maecenas', 'Magnus', 'Manilius', 'Manlius', 'Marcel', 'Marcellina',
      'Marcellus', 'Marcia', 'Marius', 'Martial', 'Martinus', 'Maxentius', 'Maximilian', 'Maximus',
      'Melania', 'Messalina', 'Metellus', 'Minerva',

      // N (20)
      'Narcissus', 'Natalia', 'Nero', 'Nerva', 'Nestor', 'Nicephorus', 'Nicolaus', 'Nigel',
      'Nobilis', 'Noctis', 'Nona', 'Nonius', 'Nora', 'Norbert', 'Numerian', 'Numerius',
      'Nymphadora', 'Nyssa', 'Nadia', 'Nereus',

      // O (20)
      'Octavian', 'Octavius', 'Odoacer', 'Olimpia', 'Olivia', 'Olybrius', 'Olympia', 'Onesimus',
      'Ophelia', 'Oppius', 'Orestes', 'Oriana', 'Origen', 'Orpheus', 'Osiris', 'Otho',
      'Ottilia', 'Ovid', 'Ovidius', 'Ozias',

      // P (18)
      'Pallas', 'Papinian', 'Parmenio', 'Patricius', 'Paulina', 'Paulinus', 'Paulus', 'Pelagius',
      'Penelope', 'Perdita', 'Peregrine', 'Perpetua', 'Perseus', 'Pertinax', 'Petronia', 'Petronius',
      'Phaedra', 'Philippa',

      // Q (14)
      'Quadratus', 'Quartilla', 'Quartus', 'Quenby', 'Quentin', 'Quillon', 'Quincy', 'Quintia',
      'Quintilian', 'Quintilla', 'Quintillus', 'Quintus', 'Quiricus', 'Quirinus',

      // R (20)
      'Raphael', 'Raphaela', 'Regilla', 'Regina', 'Reginald', 'Regulus', 'Remus', 'Rhea',
      'Roderick', 'Romana', 'Romanus', 'Romilda', 'Romulus', 'Rosalind', 'Rosamund', 'Roxane',
      'Ruben', 'Rufina', 'Rufinus', 'Rufus',

      // S (20)
      'Sabinian', 'Sallust', 'Salome', 'Salvator', 'Saturnina', 'Saturninus', 'Scaevola', 'Scipio',
      'Secundus', 'Sejanus', 'Selena', 'Sempronia', 'Sempronius', 'Seneca', 'Septimia', 'Septimius',
      'Septimus', 'Sergius', 'Sertorius', 'Sextus',

      // T (20)
      'Tacitus', 'Tarquinius', 'Tatian', 'Tatiana', 'Terence', 'Terentia', 'Terentius', 'Tertullian',
      'Thaddeus', 'Theodora', 'Theodore', 'Theodosia', 'Theodosius', 'Theophilus', 'Theresa', 'Titus',
      'Trajan', 'Tullia', 'Tullius', 'Tullus',

      // U (16)
      'Ulpia', 'Ulpian', 'Ulpius', 'Ulric', 'Ulrica', 'Ulysses', 'Umbria', 'Umbrius',
      'Undine', 'Urania', 'Urban', 'Urbana', 'Urbanus', 'Uriel', 'Ursula', 'Ursus',

      // V (20)
      'Valens', 'Valentina', 'Valentinian', 'Valeria', 'Valerius', 'Varro', 'Varus', 'Velleius',
      'Ventidius', 'Verena', 'Vergil', 'Verginia', 'Veronica', 'Verus', 'Vespasian', 'Vesta',
      'Vibius', 'Victor', 'Victoria', 'Victorinus',

      // W (16)
      'Waldemar', 'Waldo', 'Wallace', 'Walter', 'Warren', 'Warwick', 'Waverly', 'Wendell',
      'Wesley', 'Wilfred', 'Wilhelmina', 'Willa', 'William', 'Winifred', 'Winston', 'Wyatt',

      // X (16)
      'Xanthe', 'Xanthia', 'Xanthippe', 'Xanthus', 'Xavier', 'Xaviera', 'Xena', 'Xenia',
      'Xenocrates', 'Xenophon', 'Xerxes', 'Ximena', 'Xylon', 'Xystus', 'Xander', 'Xandra',

      // Y (18)
      'Yolanda', 'Yorick', 'Yseult', 'Ysolde', 'Yvonne', 'Yara', 'Yasmin', 'Yelena',
      'Yevgeny', 'Ynes', 'Yolan', 'Yorath', 'Ysabell', 'Ysanne', 'Yuri', 'Yustina',
      'Yvan', 'Yvette',

      // Z (18)
      'Zacharias', 'Zeno', 'Zenobia', 'Zenobius', 'Zenon', 'Zephyr', 'Zephyra', 'Zephyrine',
      'Zita', 'Zoe', 'Zora', 'Zosimus', 'Zoticus', 'Zaccharia', 'Zahara', 'Zander',
      'Zara', 'Zelinda',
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

      // A (20)
      'Aadil', 'Aalia', 'Aamir', 'Amina', 'Amir', 'Anas', 'Anisa', 'Anwar',
      'Arash', 'Arif', 'Arwa', 'Asad', 'Ashraf', 'Asma', 'Aya', 'Ayman',
      'Ayoub', 'Azim', 'Aziz', 'Aziza',

      // B (20)
      'Badr', 'Bahir', 'Bahira', 'Bakr', 'Barakat', 'Basem', 'Bashir', 'Basma',
      'Bassam', 'Bayan', 'Behdad', 'Behnam', 'Behrouz', 'Bina', 'Bishr', 'Boran',
      'Boulos', 'Burhan', 'Busha', 'Bushra',

      // C (20)
      'Cadir', 'Caleb', 'Calila', 'Camil', 'Camila', 'Carim', 'Carima', 'Caspian',
      'Cem', 'Cemal', 'Ceyda', 'Ceylan', 'Chadi', 'Chahine', 'Chakir', 'Chakira',
      'Chams', 'Cihan', 'Cyrus', 'Cyra',

      // D (20)
      'Dabir', 'Dafina', 'Dahab', 'Dakarai', 'Dalil', 'Dalila', 'Damir', 'Dana',
      'Dani', 'Dania', 'Dara', 'Dariush', 'Darya', 'Dawud', 'Deena', 'Dema',
      'Dina', 'Diya', 'Djamila', 'Dunya',

      // E (20)
      'Ehsan', 'Eiman', 'Elham', 'Elias', 'Elina', 'Elnaz', 'Emad', 'Eman',
      'Emir', 'Enam', 'Enas', 'Eram', 'Erfan', 'Esam', 'Esha', 'Eskandar',
      'Esma', 'Esra', 'Ezzat', 'Ezra',

      // F (20)
      'Fadi', 'Fadia', 'Fadil', 'Fadila', 'Fahd', 'Fahim', 'Fahima', 'Faisal',
      'Faiza', 'Fakhri', 'Falah', 'Farah', 'Farhad', 'Farhan', 'Farida', 'Fariha',
      'Faris', 'Farouk', 'Fatemah', 'Fawzi',

      // G (20)
      'Gamal', 'Gamil', 'Gamila', 'Ghaith', 'Ghalib', 'Ghassan', 'Ghazal', 'Ghazala',
      'Ghazi', 'Ghita', 'Ghoncheh', 'Ghosn', 'Ghufran', 'Gibran', 'Gilan', 'Gita',
      'Golnaz', 'Golshan', 'Gowhar', 'Gül',

      // H (20)
      'Habib', 'Habiba', 'Hadi', 'Hadia', 'Hafiz', 'Hafsa', 'Haidar', 'Haifa',
      'Haitham', 'Hala', 'Halim', 'Halima', 'Hamad', 'Hamid', 'Hamza', 'Hani',
      'Hania', 'Harun', 'Hasan', 'Hashim',

      // I (20)
      'Ibrahim', 'Ihsan', 'Ikram', 'Ilham', 'Imad', 'Iman', 'Imran', 'Inam',
      'Inas', 'Inaya', 'Iqbal', 'Iraj', 'Iram', 'Irfan', 'Isa', 'Ishaq',
      'Iskandar', 'Ismail', 'Issam', 'Izzat',

      // J (18)
      'Jabbar', 'Jabir', 'Jad', 'Jalal', 'Jalila', 'Jamal', 'Jameel', 'Jameela',
      'Jamil', 'Jamila', 'Jana', 'Jannah', 'Jasim', 'Jassim', 'Jawad', 'Jawahir',
      'Jinan', 'Jude',

      // K (18)
      'Kadir', 'Kahina', 'Kalil', 'Kalila', 'Kamel', 'Kamila', 'Kamilah', 'Karam',
      'Karim', 'Karima', 'Kasim', 'Kaveh', 'Kenza', 'Khaled', 'Khalid', 'Khalida',
      'Khalil', 'Khosrow',

      // L (20)
      'Labib', 'Labiba', 'Laila', 'Laleh', 'Lama', 'Lamis', 'Lamya', 'Lara',
      'Latif', 'Latifa', 'Laith', 'Leila', 'Leith', 'Lila', 'Liyana', 'Louay',
      'Lubna', 'Lujain', 'Lulu', 'Lutfi',

      // M (20)
      'Madiha', 'Magid', 'Maha', 'Mahdi', 'Maher', 'Mahira', 'Mahmoud', 'Maimuna',
      'Majid', 'Majida', 'Makan', 'Malak', 'Malika', 'Mamoun', 'Manal', 'Manar',
      'Mansour', 'Maram', 'Marwan', 'Maryam',

      // N (20)
      'Nabil', 'Nabila', 'Nada', 'Nader', 'Nadim', 'Nadir', 'Nadira', 'Nafisa',
      'Nagi', 'Nagib', 'Nahid', 'Nahla', 'Naila', 'Naim', 'Naima', 'Najib',
      'Najwa', 'Nassim', 'Nawal', 'Nizar',

      // O (20)
      'Obaid', 'Oday', 'Omaima', 'Omair', 'Omeed', 'Omid', 'Omran', 'Onur',
      'Orabi', 'Oren', 'Orhan', 'Osama', 'Osman', 'Othman', 'Ouarda', 'Oubayd',
      'Oumaima', 'Oussama', 'Oweis', 'Ozair',

      // P (18)
      'Pari', 'Parisa', 'Parsa', 'Parviz', 'Payam', 'Paz', 'Pejman', 'Peyman',
      'Pouya', 'Puran', 'Purya', 'Peyvand', 'Parastoo', 'Pardis', 'Parham', 'Parvaneh',
      'Pasha', 'Perviz',

      // Q (14)
      'Qabil', 'Qadar', 'Qadir', 'Qais', 'Qamar', 'Qanita', 'Qassem', 'Qays',
      'Quds', 'Qudsia', 'Qusai', 'Qutayba', 'Qutb', 'Qadirah',

      // R (20)
      'Rabab', 'Rabia', 'Rabih', 'Radi', 'Radwa', 'Raed', 'Rafah', 'Rafi',
      'Rafik', 'Raghad', 'Rahim', 'Rahma', 'Rami', 'Ramina', 'Ramzi', 'Rana',
      'Rashed', 'Rasha', 'Rayan', 'Razan',

      // S (20)
      'Saad', 'Sabah', 'Sabir', 'Sabira', 'Sadiq', 'Safa', 'Saffron', 'Safiya',
      'Sahar', 'Said', 'Saida', 'Saif', 'Sajid', 'Salah', 'Saleh', 'Salim',
      'Salima', 'Samira', 'Sami', 'Shadi',

      // T (20)
      'Tabassum', 'Taha', 'Tahir', 'Tahira', 'Tahmina', 'Taj', 'Talal', 'Talib',
      'Tamim', 'Tamin', 'Tarek', 'Tarik', 'Taroub', 'Tasnim', 'Tawfiq', 'Tayaran',
      'Tayeb', 'Tayyib', 'Thamer', 'Thuraya',

      // U (16)
      'Ubaid', 'Ubayd', 'Ula', 'Ulfat', 'Umar', 'Umayr', 'Umniya', 'Unais',
      'Uqba', 'Urwa', 'Usama', 'Uthman', 'Uways', 'Uzair', 'Uzma', 'Umarah',

      // V (20)
      'Vafa', 'Vahid', 'Vahida', 'Vajih', 'Vali', 'Valia', 'Van', 'Varda',
      'Varia', 'Vartan', 'Varya', 'Vazir', 'Veda', 'Veli', 'Vida', 'Vidan',
      'Viyan', 'Viyana', 'Vojdan', 'Volkan',

      // W (16)
      'Wadi', 'Wadia', 'Wafa', 'Wafaa', 'Wafi', 'Wafiq', 'Wahid', 'Wahida',
      'Wail', 'Wajih', 'Waleed', 'Walid', 'Warda', 'Waseem', 'Wasim', 'Widad',

      // X (16)
      'Xadir', 'Xaliq', 'Xamira', 'Xander', 'Xara', 'Xari', 'Xasir', 'Xayyam',
      'Xerxes', 'Xidra', 'Xiran', 'Xiyam', 'Xosrow', 'Xulfa', 'Xurram', 'Xuzair',

      // Y (18)
      'Yadira', 'Yafeu', 'Yahya', 'Yalda', 'Yamila', 'Yamin', 'Yamina', 'Yara',
      'Yasir', 'Yasmin', 'Yasser', 'Yazan', 'Yezid', 'Youssef', 'Yumn', 'Yumna',
      'Yunus', 'Yusuf',

      // Z (18)
      'Zafar', 'Zahid', 'Zahida', 'Zahir', 'Zahra', 'Zaid', 'Zain', 'Zainab',
      'Zaki', 'Zakia', 'Zamir', 'Zamira', 'Zara', 'Zarif', 'Zaydoun', 'Zeinab',
      'Zia', 'Ziad',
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

      // A (20)
      'Acker', 'Aero', 'Aether', 'Aiden', 'Aiko', 'Airen', 'Alcor', 'Alder',
      'Alexi', 'Altair', 'Alva', 'Amaris', 'Andro', 'Apex', 'Arden', 'Ares',
      'Aria', 'Ark', 'Astra', 'Atlas',

      // B (20)
      'Bane', 'Bax', 'Bay', 'Beca', 'Beno', 'Beta', 'Blade', 'Blaze',
      'Blin', 'Blythe', 'Boda', 'Bolt', 'Bram', 'Brax', 'Brex', 'Bria',
      'Brink', 'Brix', 'Bryce', 'Byron',

      // C (20)
      'Cael', 'Cairn', 'Calix', 'Calla', 'Calyx', 'Cane', 'Capra', 'Casp',
      'Cass', 'Cato', 'Cera', 'Ceres', 'Ceto', 'Cinder', 'Ciro', 'Clay',
      'Coda', 'Cole', 'Comet', 'Cora',

      // D (20)
      'Dace', 'Dael', 'Dax', 'Daze', 'Deimos', 'Delph', 'Delta', 'Dena',
      'Dero', 'Deva', 'Devon', 'Dial', 'Dion', 'Dirk', 'Dora', 'Draco',
      'Drake', 'Drift', 'Dune', 'Dusk',

      // E (20)
      'Ebon', 'Eden', 'Edge', 'Egan', 'Elara', 'Elix', 'Elora', 'Ember',
      'Enzo', 'Eon', 'Eris', 'Eros', 'Eryn', 'Esme', 'Etta', 'Euro',
      'Eva', 'Evan', 'Evin', 'Ezra',

      // F (20)
      'Fael', 'Fain', 'Faro', 'Faye', 'Fenn', 'Fero', 'Fey', 'Fian',
      'Fina', 'Finn', 'Fion', 'Flare', 'Flint', 'Flux', 'Ford', 'Forn',
      'Fox', 'Frey', 'Fury', 'Fyre',

      // G (20)
      'Gabe', 'Gael', 'Gage', 'Gala', 'Gale', 'Gant', 'Garr', 'Gate',
      'Gaze', 'Gema', 'Geno', 'Geo', 'Gideon', 'Gila', 'Galeo', 'Glitch',
      'Gray', 'Grit', 'Gwen', 'Gyro',

      // H (20)
      'Hale', 'Halo', 'Hana', 'Hark', 'Haru', 'Haven', 'Hawk', 'Haze',
      'Helio', 'Hera', 'Hero', 'Hex', 'Hilo', 'Holt', 'Hone', 'Hori',
      'Hume', 'Hush', 'Hux', 'Hype',

      // I (20)
      'Iago', 'Iara', 'Icarus', 'Ida', 'Ilan', 'Ilia', 'Ilo', 'Iman',
      'Indi', 'Ines', 'Inna', 'Io', 'Iona', 'Ione', 'Ira', 'Iris',
      'Iron', 'Isis', 'Isla', 'Ivo',

      // J (18)
      'Jace', 'Jade', 'Jael', 'Jago', 'Jaina', 'Jalo', 'Jana', 'Jaro',
      'Jasp', 'Jaxx', 'Jaya', 'Jett', 'Jinx', 'Jora', 'Jove', 'Jude',
      'Jules', 'Juno',

      // K (18)
      'Kade', 'Kai', 'Kain', 'Kala', 'Kale', 'Kali', 'Kano', 'Kara',
      'Kari', 'Karo', 'Kass', 'Kato', 'Kaya', 'Kaze', 'Keel', 'Keir',
      'Kelo', 'Kestrel',

      // L (20)
      'Lace', 'Lado', 'Lael', 'Lago', 'Lana', 'Lark', 'Lash', 'Leda',
      'Leif', 'Lena', 'Leno', 'Leon', 'Lera', 'Levi', 'Lex', 'Lia',
      'Lina', 'Link', 'Lior', 'Loki',

      // M (20)
      'Mace', 'Mada', 'Mael', 'Magi', 'Maja', 'Mako', 'Mala', 'Malo',
      'Mara', 'Maren', 'Maro', 'Mars', 'Mase', 'Mave', 'Max', 'Maya',
      'Meko', 'Mela', 'Mera', 'Mina',

      // N (20)
      'Nabu', 'Nadia', 'Nadir', 'Nael', 'Naia', 'Nalo', 'Nami', 'Nana',
      'Nara', 'Nari', 'Nasa', 'Nash', 'Nava', 'Naya', 'Neel', 'Neff',
      'Neko', 'Nemo', 'Neon', 'Nero',

      // O (20)
      'Odin', 'Olen', 'Olin', 'Olio', 'Olis', 'Oma', 'Omar', 'Omen',
      'Ona', 'Onix', 'Onyx', 'Opal', 'Ora', 'Oran', 'Orbi', 'Oren',
      'Oria', 'Orion', 'Orlo', 'Otis',

      // P (18)
      'Pace', 'Paco', 'Pael', 'Pala', 'Palo', 'Pana', 'Para', 'Pari',
      'Park', 'Pash', 'Pate', 'Pavo', 'Pax', 'Paz', 'Pele', 'Penn',
      'Peri', 'Pike',

      // Q (14)
      'Qad', 'Qael', 'Qain', 'Qala', 'Qari', 'Qaro', 'Qass', 'Qela',
      'Qila', 'Qira', 'Qori', 'Quad', 'Quark', 'Quas',

      // R (20)
      'Race', 'Rada', 'Rael', 'Raen', 'Rafa', 'Rage', 'Raia', 'Rain',
      'Raja', 'Raka', 'Rala', 'Rami', 'Rana', 'Rand', 'Rani', 'Rano',
      'Rasa', 'Rave', 'Raya', 'Raze',

      // S (20)
      'Sabe', 'Sada', 'Sael', 'Safa', 'Saff', 'Sage', 'Saia', 'Sain',
      'Saka', 'Sala', 'Salo', 'Sana', 'Sane', 'Sano', 'Sara', 'Sari',
      'Saro', 'Sash', 'Sava', 'Saye',

      // T (20)
      'Tace', 'Tada', 'Tael', 'Tafa', 'Tage', 'Taia', 'Tain', 'Taja',
      'Taka', 'Tala', 'Talo', 'Tana', 'Tane', 'Tano', 'Tara', 'Tari',
      'Taro', 'Tash', 'Tava', 'Taye',

      // U (16)
      'Uda', 'Uel', 'Ula', 'Uli', 'Ulo', 'Uma', 'Umi', 'Una',
      'Uni', 'Uno', 'Ura', 'Uri', 'Uro', 'Ursa', 'Ush', 'Uto',

      // V (20)
      'Vace', 'Vada', 'Vael', 'Vafa', 'Vage', 'Vaia', 'Vain', 'Vaja',
      'Vaka', 'Vala', 'Valo', 'Vana', 'Vane', 'Vano', 'Vara', 'Vari',
      'Varo', 'Vash', 'Vava', 'Vaye',

      // W (16)
      'Wade', 'Wael', 'Wain', 'Wake', 'Wale', 'Wane', 'Ward', 'Ware',
      'Warp', 'Wasp', 'Wave', 'Waze', 'West', 'Wisp', 'Wren', 'Wyrm',

      // X (16)
      'Xada', 'Xael', 'Xain', 'Xala', 'Xalo', 'Xana', 'Xane', 'Xano',
      'Xara', 'Xari', 'Xaro', 'Xava', 'Xena', 'Xeno', 'Xion', 'Xyla',

      // Y (18)
      'Yada', 'Yael', 'Yain', 'Yala', 'Yalo', 'Yana', 'Yane', 'Yano',
      'Yara', 'Yari', 'Yaro', 'Yash', 'Yava', 'Yaye', 'Yeti', 'Yoda',
      'Yori', 'Yuki',

      // Z (18)
      'Zace', 'Zada', 'Zael', 'Zafa', 'Zage', 'Zaia', 'Zain', 'Zaja',
      'Zaka', 'Zala', 'Zalo', 'Zana', 'Zane', 'Zano', 'Zari', 'Zaro',
      'Zash', 'Zava',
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

      // A (20)
      'Aethelgard', 'Albion', 'Aloria', 'Amaranth', 'Amberfall', 'Anoria', 'Arboria', 'Arcadia',
      'Ardmore', 'Arkenland', 'Ashford', 'Astoria', 'Avalon', 'Avendell', 'Avernus', 'Azuria',
      'Alabaster', 'Alderford', 'Angmar', 'Aurelia Prime',

      // B (20)
      'Baelor', 'Barrowdale', 'Baston', 'Beleria', 'Beleriand', 'Bellmont', 'Berenia', 'Blackmoor',
      'Blackwater', 'Bladespire', 'Blightreach', 'Bloodstone', 'Bluehaven', 'Bramblewick', 'Bree', 'Brightwater',
      'Brimstone', 'Broadreach', 'Bronzehill', 'Byzantia',

      // C (20)
      'Caerleon', 'Caladorn', 'Camelot', 'Candor', 'Canyonside', 'Carcassonne', 'Carthia', 'Castelia',
      'Cedarvale', 'Celestia', 'Cerulean', 'Chalice', 'Cinderwick', 'Citadel', 'Clairmont', 'Cloudreach',
      'Cobaltia', 'Coldharbour', 'Corinthia', 'Crownhold',

      // D (20)
      'Dalesford', 'Darkhollow', 'Darkwood', 'Dawnspire', 'Deepholm', 'Deepwater', 'Delphia', 'Deseret',
      'Diamondia', 'Dorne', 'Dragonspire', 'Dreadmoor', 'Dunbarrow', 'Dunegrad', 'Duskendale', 'Duskfall',
      'Duskwood', 'Dwarvenhome', 'Dynevor', 'Drakoria',

      // E (20)
      'Eaglecrest', 'Eastmarch', 'Ebonia', 'Ebonkeep', 'Echoes', 'Edoras', 'El Dorado', 'Elderwood',
      'Elmbridge', 'Emberfall', 'Emberhold', 'Emeraldia', 'Eredor', 'Eriador', 'Essos', 'Everdell',
      'Everfall', 'Evergreen', 'Evermore', 'Exeter',

      // F (20)
      'Fairhaven', 'Falconreach', 'Fallenhold', 'Faraway', 'Farmlands', 'Farsight', 'Faywild', 'Fenrir',
      'Fernhollow', 'Fieldstone', 'Firebrand', 'Flintlock', 'Fontaine', 'Frostbite', 'Frostfall', 'Frostheim',
      'Frostwind', 'Fyrn', 'Faerun', 'Fellbrook',

      // G (20)
      'Galen', 'Gallia', 'Gallowglass', 'Garnetia', 'Gateshead', 'Gildedale', 'Glassmere', 'Glenfinnan',
      'Glenmore', 'Gloomwood', 'Goldenhill', 'Gondor', 'Granitehold', 'Grayhaven', 'Greymoor', 'Grimhold',
      'Grovewick', 'Gryphon', 'Guildford', 'Gulliver',

      // H (20)
      'Halcyon', 'Hallowford', 'Hammerfall', 'Harborlight', 'Harrow', 'Hartford', 'Havenbrook', 'Hawthorne',
      'Heartland', 'Hearthstone', 'Heavenward', 'Helios', 'Helmdeep', 'Highbury', 'Highclere', 'Highland',
      'Highwater', 'Hollowcrest', 'Frosthold', 'Hyrule',

      // I (20)
      'Icecrown', 'Icemark', 'Icereach', 'Illyria', 'Imperia', 'Ironclad', 'Ironforge', 'Ironia',
      'Ironside', 'Isengard', 'Isleward', 'Ivoryhold', 'Ivorytower', 'Ixalan', 'Inverness', 'Ithilien',
      'Irongate', 'Ironvale', 'Iberia', 'Illuria',

      // J (18)
      'Jadefall', 'Jadespire', 'Jaggedpeak', 'Jasperia', 'Jericho', 'Jetstream', 'Jorvik', 'Jotunheim',
      'Joyland', 'Jubilee', 'Juliet', 'Juniper', 'Justicia', 'Jutland', 'Jarn', 'Jorath',
      'Jovian', 'Jund',

      // K (18)
      'Kaelen', 'Kaladesh', 'Kaldheim', 'Karameikos', 'Kensington', 'Khazad', 'Kingsbridge', 'Kingsfall',
      'Kingsland', 'Kingsport', 'Kinslayer', 'Kirkwall', 'Kithira', 'Kolvir', 'Korinth', 'Krakow',
      'Krypton', 'Kyoto',

      // L (20)
      'Labyrinth', 'Lakewood', 'Lancre', 'Landfall', 'Lannisport', 'Lothlorien', 'Lowerward', 'Lowland',
      'Lumina', 'Luminaria', 'Lunarfall', 'Lustria', 'Lyonesse', 'Lyria', 'Labyrinthos', 'Lantern',
      'Larkwood', 'Laurel', 'Levant', 'Limbo',

      // M (20)
      'Macedonia', 'Malakor', 'Malibu', 'Manorhouse', 'Marigold', 'Marin', 'Marrow', 'Mars',
      'Meadowbrook', 'Meadowvale', 'Melodia', 'Mercia', 'Meridian', 'Midden', 'Midgard', 'Midsummer',
      'Milkyway', 'Minas', 'Mirage', 'Mordor',

      // N (20)
      'Narnia', 'Netheril', 'Neverland', 'Neverwinter', 'Newhaven', 'Nightfall', 'Nighthold', 'Nightshade',
      'Nightvale', 'Nimrod', 'Nineveh', 'Nivaria', 'Nocturne', 'Nordland', 'Northgate', 'Northmarch',
      'Northreach', 'Northumbria', 'Novigrad', 'Numenor',

      // O (20)
      'Oakenshield', 'Oakridge', 'Oasis', 'Obsidia', 'Oceanus', 'Oakhaven', 'Oldenburg', 'Oldtown',
      'Olympia', 'Onyxia', 'Opalia', 'Ophir', 'Orcadia', 'Orlais', 'Osgiliath', 'Ostland',
      'Outland', 'Overlook', 'Oxbridge', 'Oz',

      // P (18)
      'Paladin', 'Pandora', 'Pangea', 'Panopticon', 'Pantheon', 'Paradis', 'Paragon', 'Pendragon',
      'Pendleton', 'Peninsula', 'Pentos', 'Perdition', 'Peregrine', 'Persia', 'Petra', 'Phantasia',
      'Pharos', 'Prydain',

      // Q (14)
      'Qarth', 'Qasr', 'Qat', 'Quagmire', 'Qualia', 'Quarantine', 'Quarry', 'Quartz',
      'Queendom', 'Quelthalas', 'Quest', 'Quicksilver', 'Quill', 'Quirinal',

      // R (20)
      'Radiant', 'Ragdoll', 'Ragnorak', 'Rainier', 'Ramadan', 'Rapture', 'Ravendell', 'Ravenhold',
      'Ravenloft', 'Ravenna', 'Redcliff', 'Redfall', 'Redkeep', 'Redmarch', 'Redwater', 'Regalia',
      'Reikland', 'Remnant', 'Rivendell', 'Rohan',

      // S (20)
      'Saigon', 'Salford', 'Salisbury', 'Saltmarsh', 'Samarkand', 'Sanctuary', 'Sandpoint', 'Sapphire',
      'Saracen', 'Sardis', 'Sarnath', 'Savannah', 'Scandia', 'Scarlet', 'Scholomance', 'Searing',
      'Seawatch', 'Shadowdale', 'Shadowfen', 'Shire',

      // T (20)
      'Tadmor', 'Talador', 'Talisman', 'Tamerlane', 'Tanglewood', 'Tar Valon', 'Taris', 'Tartarus',
      'Tatooine', 'Tavern', 'Teal', 'Temeria', 'Templeton', 'Tenebris', 'Terra', 'Terrasen',
      'Thalassa', 'Thebes', 'Themyscira', 'Thule',

      // U (16)
      'Ubar', 'Ulduar', 'Ulm', 'Ulthuan', 'Umbria', 'Umbral', 'Underdark', 'Undercity',
      'Underhill', 'Union', 'Utopia', 'Utrecht', 'Uxbridge', 'Uruk', 'Uzbek', 'Uthgardt',

      // V (20)
      'Valen', 'Valhalla', 'Valkyrie', 'Vallaki', 'Valyria', 'Vanguard', 'Varisia', 'Vatican',
      'Veil', 'Veldt', 'Venetia', 'Verdant', 'Veridia', 'Veritas', 'Verona', 'Vesper',
      'Vicksburg', 'Victaria', 'Vigil', 'Vindicta',

      // W (16)
      'Wailing', 'Walden', 'Wales', 'Wallachia', 'Wano', 'Warden', 'Warmaster', 'Warren',
      'Waterdeep', 'Waverly', 'Wayfarer', 'Weald', 'Westfall', 'Westmarch', 'Westeros', 'Whiterun',

      // X (16)
      'Xanadu', 'Xandar', 'Xanthia', 'Xanthippe', 'Xanthus', 'Xebec', 'Xenon', 'Xenos',
      'Xerxes', 'Xian', 'Xibalba', 'Xylia', 'Xylar', 'Xylophone', 'Xyr', 'Xyst',

      // Y (18)
      'Yggdrasil', 'Yin', 'Yod', 'York', 'Yosemite', 'Ys', 'Ysgard', 'Yucatan',
      'Yukon', 'Yule', 'Yuma', 'Yung', 'Yurik', 'Yven', 'Yverdon', 'Yvette',
      'Yzar', 'Yzo',

      // Z (18)
      'Zamora', 'Zanarkand', 'Zanzibar', 'Zara', 'Zarathustra', 'Zed', 'Zeeland', 'Zenith',
      'Zephyr', 'Zeroth', 'Zeta', 'Zion', 'Zocalo', 'Zodiac', 'Zohar', 'Zombieland',
      'Zul', 'Zurich',
    ],
  },
  {
    id: 'preset-cities',
    name: 'Cities & Harbors',
    category: 'Place',
    entries: [
      // Original Entries
      'Saltport', 'Brinehaven', 'Redford', 'Ashwick', 'Millbrook', 'Crestfall', 'Stonebridge', 'Galeport',
      'Dunwich', 'Brambleton', 'Coldwater', 'Fairhaven', 'Copperhill', 'Harrow', 'Linden', 'Marlow',
      'Northgate', 'Oarlock', 'Pinehurst', 'Quarry', 'Rookery', 'Shellbay', 'Thistle', 'Umber',
      'Vaelport', 'Westwick', 'Yarrow', 'Alderford', 'Bellmere', 'Cairn', 'Deepwell', 'Eastmarch',

      // A (20)
      'Anchorfall', 'Amberwick', 'Arborport', 'Ashenbay', 'Albatros', 'Aldergate', 'Appleton', 'Ardenmere',
      'Ashford', 'Auldport', 'Avonwick', 'Axeford', 'Aerie', 'Aldershore', 'Ambleton', 'Anvilbay',
      'Archway', 'Arrowhead', 'Aspenhold', 'Avenport',

      // B (20)
      'Baywatch', 'Beaconhill', 'Belltower', 'Birchwood', 'Blackwater', 'Bleakport', 'Bluebell', 'Boarford',
      'Bouldermere', 'Bracken', 'Bradford', 'Breakwater', 'Briarcliff', 'Bridleport', 'Brighton', 'Brimstone',
      'Broadwater', 'Brookside', 'Buckland', 'Burrowton',

      // C (20)
      'Calmbay', 'Candlewick', 'Capestone', 'Carverport', 'Castleford', 'Cedarbay', 'Chalkcliff', 'Channelport',
      'Charcoal', 'Clamhaven', 'Clearwater', 'Cliffside', 'Cloverton', 'Coalport', 'Cobblestone', 'Codhaven',
      'Copperbay', 'Coralreach', 'Cormorant', 'Covehaven',

      // D (20)
      'Daggerport', 'Dandelion', 'Darkwater', 'Dawnbreak', 'Deadwood', 'Deepharbor', 'Deerfield', 'Dewdrop',
      'Docksedge', 'Dogwood', 'Doverwick', 'Downshore', 'Dragonbay', 'Driftwood', 'Drydock', 'Duckhaven',
      'Duskport', 'Dustyford', 'Dwarfhold', 'Dykewick',

      // E (20)
      'Eagleport', 'Eastbay', 'Ebbtide', 'Edgewater', 'Eelhaven', 'Elderwick', 'Elmwood', 'Emberport',
      'Endshore', 'Ernebay', 'Estuary', 'Evergreen', 'Exeter', 'Eyrieport', 'Eastcliff', 'Echoingbay',
      'Elderford', 'Elmhaven', 'Emberwick', 'Evershore',

      // F (20)
      'Falconbay', 'Fallenrock', 'Fallowfield', 'Farport', 'Fathomdeep', 'Featherbay', 'Fenwick', 'Fernwood',
      'Ferryport', 'Fieldstone', 'Finchhaven', 'Firelight', 'Fishermans', 'Flaxen', 'Flintlock', 'Floodgate',
      'Foamcrest', 'Foghaven', 'Forkbridge', 'Frostport',

      // G (20)
      'Gableton', 'Galehaven', 'Gallowsbay', 'Gannetrock', 'Garnetport', 'Gatehouse', 'Gillsport', 'Gladewick',
      'Glassbay', 'Glenhaven', 'Glimmer', 'Goldcoast', 'Goosebay', 'Gorsehill', 'Grainport', 'Granitebay',
      'Gravelton', 'Grayhaven', 'Greenport', 'Gullcrest',

      // H (20)
      'Hackberry', 'Hailstone', 'Halfmoon', 'Halibutbay', 'Hammersmith', 'Harborview', 'Harebell', 'Harpoonbay',
      'Hartford', 'Harveston', 'Havenbrook', 'Hawkcliff', 'Hawthorn', 'Haymarket', 'Hazelford', 'Headland',
      'Heartwood', 'Heathwick', 'Hedgeport', 'Herringbay',

      // I (18)
      'Iceport', 'Idlewild', 'Inkwell', 'Inletbay', 'Ironbridge', 'Ironport', 'Ironwood', 'Islandview',
      'Isleport', 'Ivorybay', 'Ivybridge', 'Icelock', 'Idlebridge', 'Inshore', 'Ironcliff', 'Ironhaven',
      'Islewick', 'Ivydock',

      // J (18)
      'Jackdaw', 'Jadeport', 'Jaggedbay', 'Jasperwick', 'Jettyport', 'Jollybay', 'Juniper', 'Justford',
      'Jutland', 'Jadecliff', 'Jasperbay', 'Jettyhead', 'Jibport', 'Jollyport', 'Juniperbay', 'Jaggedrock',
      'Jettywick', 'Joyhaven',

      // K (18)
      'Keelhaul', 'Keelport', 'Kelphaven', 'Kelpwick', 'Kestrelbay', 'Kettleford', 'Keyport', 'Kilnhaven',
      'Kingsport', 'Kittiwake', 'Knollwick', 'Knotport', 'Krakensbay', 'Keelbay', 'Kelpford', 'Kestrel',
      'Kilnport', 'Kingfisher',

      // L (20)
      'Labyrinth', 'Lacewick', 'Lakefront', 'Lakeshore', 'Lambton', 'Lanternbay', 'Larkspur', 'Latchford',
      'Laurelbay', 'Leadport', 'Leafwick', 'Leeward', 'Lighthouse', 'Limestone', 'Lindenbay', 'Linnetport',
      'Lionheart', 'Lizardbay', 'Lockhaven', 'Longshore',

      // M (20)
      'Mackerel', 'Madderwick', 'Maidenport', 'Mainmast', 'Mallardbay', 'Malthouse', 'Mangleport', 'Maplewood',
      'Marblebay', 'Marina', 'Marketport', 'Marshwick', 'Masthead', 'Meadows', 'Mellonport', 'Merchantbay',
      'Merewick', 'Middleport', 'Milkwood', 'Mirthport',

      // N (20)
      'Narrows', 'Nautilus', 'Needlebay', 'Nettleton', 'Newhaven', 'Newport', 'Nightbay', 'Northbay',
      'Northport', 'Northshore', 'Northwick', 'Nutbourne', 'Nettlebay', 'Newbridge', 'Newgate', 'Nightport',
      'Nipperbay', 'Nobleport', 'Northcliff', 'Northfield',

      // O (20)
      'Oakbridge', 'Oakhaven', 'Oakley', 'Oakport', 'Oarhaven', 'Oatmeal', 'Oceanview', 'Ochrecliff',
      'Oldbridge', 'Oldharbor', 'Oldport', 'Olivebay', 'Onyxbay', 'Opalport', 'Orchardbay', 'Ospreybay',
      'Otterbay', 'Outport', 'Overlook', 'Oysterbay',

      // P (20)
      'Paddleford', 'Palisade', 'Pebblebay', 'Pelicanbay', 'Pendleton', 'Pennyport', 'Peppercorn', 'Perchbay',
      'Pewterport', 'Pierside', 'Pigeonbay', 'Pikeford', 'Pilgrim', 'Pillarbay', 'Pinchport', 'Pinebay',
      'Pinehaven', 'Pitchport', 'Plankport', 'Pleasanton',

      // Q (16)
      'Quagmire', 'Quailbay', 'Quarrybay', 'Quarryport', 'Quayhead', 'Quayport', 'Quayside', 'Queenbay',
      'Queensport', 'Quellport', 'Quickford', 'Quickwater', 'Quillbay', 'Quillport', 'Quincebay', 'Quiverbay',

      // R (20)
      'Rabbitton', 'Raggedbay', 'Rainhaven', 'Ramshorn', 'Ravencliff', 'Ravenport', 'Rawhide', 'Redbay',
      'Redcliff', 'Redhaven', 'Redport', 'Redwood', 'Reedbank', 'Reefhaven', 'Restport', 'Ribbonbay',
      'Ridgeport', 'Riggingbay', 'Rimrock', 'Ringport',

      // S (20)
      'Sablebay', 'Saddleford', 'Safeport', 'Saffronbay', 'Sailcloth', 'Sailhaven', 'Sailport', 'Saintport',
      'Salmonbay', 'Saltash', 'Saltbay', 'Salthaven', 'Saltmarsh', 'Sandbar', 'Sandbridge', 'Sandcliff',
      'Sandford', 'Sandhaven', 'Sandport', 'Sandstone',

      // T (20)
      'Tallowport', 'Tanglewood', 'Tarnport', 'Tarrytown', 'Tatterbay', 'Tealhaven', 'Ternhaven', 'Thatchwick',
      'Thistlebay', 'Thornbay', 'Thorncliff', 'Thornhaven', 'Thornwick', 'Thriftport', 'Thundrbay', 'Tidewater',
      'Timberbay', 'Timberport', 'Tinport', 'Tollgate',

      // U (18)
      'Ulsterbay', 'Umberbay', 'Umberport', 'Undercliff', 'Underport', 'Unionport', 'Upcliff', 'Upland',
      'Upperbay', 'Upperford', 'Upperport', 'Upright', 'Upton', 'Urchinbay', 'Urchinport', 'Usherport',
      'Utopia', 'Utterbay',

      // V (18)
      'Valeport', 'Valleyford', 'Valport', 'Vanguard', 'Vaneport', 'Veilhaven', 'Velvetbay', 'Ventport',
      'Vergeport', 'Vesperbay', 'Vesperport', 'Vicarage', 'Vigilbay', 'Vinehaven', 'Vintnerbay', 'Viperbay',
      'Visorport', 'Voyageport',

      // W (20)
      'Wadesford', 'Wagoner', 'Wakefield', 'Wallport', 'Walnutbay', 'Wardenbay', 'Wardenport', 'Wareport',
      'Warmhaven', 'Warrenbay', 'Waspbay', 'Watchport', 'Watchtower', 'Waterford', 'Watergate', 'Waterport',
      'Wavecrest', 'Wavehaven', 'Waxport', 'Wayfarer',

      // X (16)
      'Xanadu', 'Xanthebay', 'Xebecport', 'Xeniabay', 'Xeniaport', 'Xericbay', 'Xeroport', 'Xiphosbay',
      'Xylobay', 'Xyloport', 'Xanthport', 'Xebecbay', 'Xericport', 'Xiphosport', 'Xylohaven', 'Xanthhaven',

      // Y (18)
      'Yachthaven', 'Yachtport', 'Yardarm', 'Yarrowbay', 'Yarrowport', 'Yawlport', 'Yearnbay', 'Yellowbay',
      'Yellowford', 'Yewbridge', 'Yewhaven', 'Yewport', 'Yewwick', 'Yieldport', 'Yokeport', 'Yorkhaven',
      'Yorkport', 'Youngbay',

      // Z (18)
      'Zealport', 'Zenithbay', 'Zenithport', 'Zephyrbay', 'Zephyrport', 'Zeroport', 'Zestport', 'Zincbay',
      'Zincport', 'Zinnia', 'Zionport', 'Zirconbay', 'Zirconport', 'Zoneport', 'Zoriport', 'Zulubay',
      'Zygotebay', 'Zymeburg',
    ],
  },
  {
    id: 'preset-taverns',
    name: 'Taverns & Landmarks',
    category: 'Place',
    entries: [
      // Original Entries
      'Lantern', 'Anchor', 'Thistle', 'Compass', 'Hearth', 'Bramble', 'Sparrow', 'Badger',
      'Barrow', 'Chalise', 'Whisper', 'Hollow', 'Saddle', 'Kettle', 'Spindle', 'Feather',
      'Pebble', 'Goblet', 'Tinder', 'Warden', 'Cradle', 'Beacon', 'Pillar', 'Gable',
      'Clover', 'Quill', 'Fallow', 'Marrow', 'Nettle', 'Belfry', 'Cobble', 'Plume',

      // A (20)
      'Acorn', 'Alder', 'Altar', 'Amber', 'Anvil', 'Arbor', 'Archway', 'Arrow',
      'Ashen', 'Aspen', 'Auger', 'Awning', 'Axle', 'Aerie', 'Alley', 'Almond',
      'Apron', 'Ashlar', 'Aster', 'Atrium',

      // B (20)
      'Bangle', 'Banner', 'Barrel', 'Basin', 'Batten', 'Beaker', 'Bellow', 'Beryl',
      'Birch', 'Biscuit', 'Bitter', 'Blazer', 'Blight', 'Blossom', 'Bobbin', 'Boiler',
      'Bonnet', 'Bramble', 'Bridle', 'Buckle',

      // C (20)
      'Cairn', 'Candle', 'Canopy', 'Capstan', 'Carafe', 'Caravan', 'Caster', 'Cauldron',
      'Cellar', 'Censer', 'Chalice', 'Chisel', 'Cinder', 'Cistern', 'Clapper', 'Clasp',
      'Cloister', 'Cockle', 'Coffer', 'Copper',

      // D (20)
      'Dagger', 'Dahlia', 'Damson', 'Dapple', 'Darnel', 'Decanter', 'Derrick', 'Dibble',
      'Dingle', 'Dipper', 'Distaff', 'Ditch', 'Dormer', 'Dovetail', 'Dragon', 'Dresser',
      'Drifter', 'Drover', 'Drummer', 'Duster',

      // E (20)
      'Earwig', 'Easel', 'Eaves', 'Elder', 'Elmwood', 'Ember', 'Engine', 'Ensign',
      'Ermine', 'Ewer', 'Eyelet', 'Eyelid', 'Egret', 'Eider', 'Elbow', 'Elixir',
      'Emblem', 'Enamel', 'Epiphany', 'Estuary',

      // F (20)
      'Fable', 'Falcon', 'Farrow', 'Fathom', 'Fawcett', 'Fender', 'Fennel', 'Ferret',
      'Ferry', 'Fetter', 'Fiddle', 'Figment', 'Filbert', 'Finch', 'Firkin', 'Flagon',
      'Flannel', 'Flint', 'Folly', 'Fountain',

      // G (20)
      'Gadfly', 'Galley', 'Gander', 'Gannet', 'Garnet', 'Garret', 'Garter', 'Gasket',
      'Gavel', 'Gecko', 'Gherkin', 'Gibbet', 'Gilder', 'Gimble', 'Ginger', 'Girdle',
      'Glacier', 'Gleaner', 'Glimmer', 'Gorgon',

      // H (20)
      'Hackle', 'Haggis', 'Halberd', 'Halter', 'Hammer', 'Hamper', 'Hanger', 'Hansom',
      'Harbor', 'Harlot', 'Harness', 'Harrow', 'Haslet', 'Hatchet', 'Hauberk', 'Havelock',
      'Hawker', 'Hawthorn', 'Heater', 'Heifer',

      // I (18)
      'Ibex', 'Icicle', 'Icon', 'Idler', 'Iguana', 'Image', 'Impale', 'Incense',
      'Ingot', 'Inkpot', 'Inlet', 'Insole', 'Irony', 'Island', 'Islet', 'Ivory',
      'Ivy', 'Iodine',

      // J (18)
      'Jackal', 'Jacket', 'Jackdaw', 'Jasper', 'Javelin', 'Jerkin', 'Jester', 'Jetty',
      'Jigsaw', 'Jingle', 'Jockey', 'Joiner', 'Jolt', 'Jubilee', 'Juggler', 'Juniper',
      'Jumper', 'Jutty',

      // K (18)
      'Keel', 'Keeper', 'Kelpie', 'Kennel', 'Kernel', 'Kestrel', 'Kettler', 'Keyhole',
      'Kilderkin', 'Kindle', 'Kinglet', 'Kipper', 'Kirtle', 'Kitchen', 'Kitten', 'Knapsack',
      'Knave', 'Knocker',

      // L (20)
      'Ladder', 'Ladle', 'Lagger', 'Laird', 'Lancet', 'Lander', 'Larder', 'Lariat',
      'Lark', 'Lassoo', 'Latcher', 'Lather', 'Laurel', 'Laver', 'Ledger', 'Ledge',
      'Lichen', 'Ligger', 'Limpet', 'Linden',

      // M (20)
      'Madder', 'Maggot', 'Magpie', 'Mallet', 'Malt', 'Mangle', 'Mantel', 'Marble',
      'Marlin', 'Marten', 'Mason', 'Mastiff', 'Mattock', 'Mead', 'Medlar', 'Mender',
      'Mews', 'Midden', 'Miller', 'Minnow',

      // N (20)
      'Nacker', 'Nadir', 'Nag', 'Napper', 'Navel', 'Nebula', 'Needle', 'Newt',
      'Nibble', 'Niche', 'Nickel', 'Nipper', 'Nitre', 'Nobbin', 'Noddle', 'Noggin',
      'Nook', 'Noose', 'Notch', 'Nutmeg',

      // O (20)
      'Oarlock', 'Oatmeal', 'Obelisk', 'Ocelot', 'Ochre', 'Octave', 'Offal', 'Ointment',
      'Oleander', 'Olive', 'Omen', 'Onyx', 'Opal', 'Oracle', 'Orchard', 'Oriole',
      'Osprey', 'Ostrich', 'Otter', 'Oyster',

      // P (20)
      'Paddle', 'Padlock', 'Palanquin', 'Palette', 'Palfrey', 'Pallet', 'Pander', 'Pannier',
      'Pantry', 'Parapet', 'Parcel', 'Parlor', 'Parsley', 'Parson', 'Partridge', 'Pasty',
      'Patten', 'Paver', 'Peddler', 'Pegleg',

      // Q (16)
      'Quagmire', 'Quail', 'Quaker', 'Quarry', 'Quarter', 'Quartz', 'Quaver', 'Quay',
      'Quern', 'Quetzal', 'Quibble', 'Quince', 'Quire', 'Quiver', 'Quokka', 'Quoit',

      // R (20)
      'Racket', 'Rafter', 'Ragamuffin', 'Raisins', 'Rambler', 'Ramrod', 'Ransack', 'Rapier',
      'Rasher', 'Ratchet', 'Rattle', 'Raven', 'Rector', 'Redcap', 'Reefer', 'Relic',
      'Retort', 'Riddle', 'Rigger', 'Ringle',

      // S (20)
      'Sabre', 'Sachet', 'Sackbut', 'Saddler', 'Saffron', 'Sailor', 'Salver', 'Sampler',
      'Sandal', 'Sardine', 'Satchel', 'Saucer', 'Sawyer', 'Scabbard', 'Scaffold', 'Scallop',
      'Scapegoat', 'Scepter', 'Scissor', 'Sconce',

      // T (20)
      'Tabard', 'Tabor', 'Tackle', 'Tadpole', 'Tallow', 'Talon', 'Tamarind', 'Tambour',
      'Tankard', 'Tanner', 'Tapestry', 'Tapper', 'Tarnish', 'Tassel', 'Tatter', 'Tavern',
      'Teapot', 'Teasel', 'Tether', 'Thimble',

      // U (18)
      'Udder', 'Ullage', 'Umber', 'Umbra', 'Umbrella', 'Umpire', 'Unicorn', 'Urchin',
      'Usher', 'Usurer', 'Utensil', 'Utopia', 'Upland', 'Upright', 'Urn', 'Usury',
      'Ulcer', 'Umbel',

      // V (18)
      'Vagabond', 'Valance', 'Valet', 'Vampire', 'Vane', 'Vanguard', 'Vellum', 'Velvet',
      'Vender', 'Venison', 'Venture', 'Veranda', 'Verdict', 'Vermin', 'Vesper', 'Vessel',
      'Vestige', 'Vial',

      // W (20)
      'Wabler', 'Waddle', 'Waffle', 'Wagtail', 'Wainscot', 'Waiter', 'Wallet', 'Wallop',
      'Walnut', 'Wampum', 'Wanderer', 'Warbler', 'Wardrobe', 'Warlock', 'Warren', 'Washer',
      'Wasp', 'Wattle', 'Weasel', 'Weir',

      // X (16)
      'Xanthic', 'Xebec', 'Xenia', 'Xerus', 'Xylem', 'Xylophone', 'Xystus', 'Xanthate',
      'Xenon', 'Xeric', 'Xiphoid', 'Xylograph', 'Xylitol', 'Xanthoma', 'Xanthene', 'Xanthium',

      // Y (18)
      'Yacht', 'Yammer', 'Yardarm', 'Yarrow', 'Yawner', 'Yearling', 'Yeoman', 'Yew',
      'Yoke', 'Yonder', 'Yule', 'Yurt', 'Yabber', 'Yaffle', 'Yankee', 'Yarn',
      'Yawl', 'Yellow',

      // Z (18)
      'Zander', 'Zealot', 'Zebra', 'Zenith', 'Zephyr', 'Zither', 'Zodiac', 'Zoster',
      'Zircon', 'Zinnia', 'Zori', 'Zouave', 'Zwieback', 'Zymurgy', 'Zebra', 'Zest',
      'Zinc', 'Zone',
    ],
  },
  {
    id: 'preset-isles',
    name: 'Isles & Coasts',
    category: 'Place',
    entries: [
      // Original Entries
      'Skellig', 'Calmera', 'Osprey', 'Pelagos', 'Verveil', 'Coralline', 'Tidewatch', 'Driftwood',
      'Brineisle', 'Skerry', 'Marrowbay', 'Albatross', 'Gullhaven', 'Shingle', 'Stormcay', 'Kestrel',
      'Saltwind', 'Reefhold', 'Nautilus', 'Seaford', 'Breezholm', 'Breakwater', 'Shoal', 'Barnacle',
      'Rimecliff', 'Tidepool', 'Cove', 'Harborlight', 'Lagoons', 'Mariner', 'Sirenrock', 'Spindrift',

      // A (20)
      'Abalone', 'Abyssal', 'Aegir', 'Aeolian', 'Agateisle', 'Albacore', 'Alcove', 'Amberkey',
      'Amphora', 'Anemone', 'Archipel', 'Arcadia', 'Argo', 'Armada', 'Atoll', 'Auklet',
      'Aurelia', 'Avalon', 'Azores', 'Ashore',

      // B (20)
      'Baited', 'Ballast', 'Bankside', 'Baracle', 'Barque', 'Basalt', 'Bathys', 'Bayard',
      'Beaconkey', 'Beachy', 'Beluga', 'Benthic', 'Bermuda', 'Bilge', 'Binnacle', 'Bivalve',
      'Bluffisle', 'Boathouse', 'Bonito', 'Bora',

      // C (20)
      'Cabotage', 'Caldera', 'Calico', 'Calypso', 'Canary', 'Capelet', 'Caravel', 'Carib',
      'Cascadia', 'Catamaran', 'Cayman', 'Celadon', 'Cetacea', 'Charybdis', 'Chiton', 'Clipper',
      'Coaster', 'Conch', 'Coralia', 'Corsair',

      // D (20)
      'Davit', 'Deepwater', 'Delta', 'Dhow', 'Diadem', 'Doldrum', 'Dolphin', 'Dory',
      'Downwind', 'Dredge', 'Driftisle', 'Dune', 'Dungeness', 'Dyke', 'Diving', 'Drakkar',
      'Dewshore', 'Duskcay', 'Dreadnought', 'Duneisle',

      // E (20)
      'Ebbisle', 'Echolocation', 'Eelgrass', 'Eiderdown', 'Elba', 'Emeraldkey', 'Ensign', 'Erebus',
      'Estuarine', 'Euphrates', 'Euxine', 'Everglade', 'Exocet', 'Eyot', 'Eagre', 'Eastkey',
      'Ebbrock', 'Eelrock', 'Emberisle', 'Eolian',

      // F (20)
      'Farallon', 'Fathom', 'Felucca', 'Fenland', 'Fjord', 'Flotsam', 'Fluke', 'Foamisle',
      'Fogbank', 'Foreshore', 'Formosa', 'Frigate', 'Fucus', 'Furlong', 'Fumarole', 'Firth',
      'Flounder', 'Flyingfish', 'Follykey', 'Frostisle',

      // G (20)
      'Galapagos', 'Galleon', 'Gannet', 'Garfish', 'Gascony', 'Geyser', 'Gibraltar', 'Gillnet',
      'Glaucus', 'Gorgonia', 'Grampus', 'Greenkey', 'Grotto', 'Guano', 'Gulfstream', 'Gullisle',
      'Gunwale', 'Gyre', 'Glassreef', 'Goldcay',

      // H (20)
      'Hadal', 'Halcyon', 'Haliotis', 'Halyard', 'Hatteras', 'Havoc', 'Hawser', 'Headwind',
      'Hebrides', 'Helios', 'Helm', 'Herring', 'Highwater', 'Hippocamp', 'Holm', 'Horizon',
      'Hull', 'Hydra', 'Hydrofoil', 'Hesperia',

      // I (18)
      'Iberia', 'Iceberg', 'Icefloe', 'Ichthy', 'Igneous', 'Illyria', 'Imbros', 'Inish',
      'Inlet', 'Intertidal', 'Ionian', 'Iridium', 'Isla', 'Islet', 'Ithaca', 'Ivorykey',
      'Icecay', 'Inshore',

      // J (18)
      'Jadeisle', 'Jagged', 'Jamaica', 'Java', 'Jibboom', 'Jibe', 'Jetsam', 'Jollyboat',
      'Jotun', 'Juan', 'Junk', 'Jut', 'Jadekey', 'Jettyisle', 'Jubilee', 'Jumper',
      'Jutland', 'Jewelfish',

      // K (18)
      'Kattegat', 'Kayak', 'Keelback', 'Kelpbed', 'Kerguelen', 'Kermadec', 'Ketch', 'Keystone',
      'Kingcrab', 'Kip', 'Kiribati', 'Kite', 'Kraken', 'Kuroshio', 'Kyklades', 'Kelpisle',
      'Kestrelkey', 'Knollisle',

      // L (20)
      'Labrador', 'Lacuna', 'Lagoon', 'Lammergeier', 'Lamprey', 'Lancaster', 'Landfall', 'Lanternkey',
      'Lascars', 'Lashings', 'Latitude', 'Leeboard', 'Leeway', 'Lemuria', 'Levant', 'Leviathan',
      'Limulus', 'Littoral', 'Lofoten', 'Lugger',

      // M (20)
      'Maelstrom', 'Magellan', 'Malacca', 'Maltese', 'Manatee', 'Mangrove', 'Manta', 'Mariculture',
      'Mariana', 'Marinerkey', 'Marlin', 'Mascarene', 'Masthead', 'Mauritius', 'Medusa', 'Melanesia',
      'Meridian', 'Mermaid', 'Micronesia', 'Mindanao',

      // N (20)
      'Nacre', 'Naiad', 'Narwhal', 'Nassau', 'Navigable', 'Naze', 'Neap', 'Nereid',
      'Neritic', 'Nevis', 'Nias', 'Nicobar', 'Nile', 'Nori', 'Norse', 'Northkey',
      'Nox', 'Nudibranch', 'Nuku', 'Nymph',

      // O (20)
      'Oahu', 'Oakisle', 'Oarfish', 'Oceanus', 'Octopus', 'Odyss', 'Offshore', 'Okinawa',
      'Olivine', 'Oman', 'Onyxkey', 'Oolite', 'Opalisle', 'Orca', 'Orinoco', 'Orkney',
      'Osier', 'Ostracod', 'Outrigger', 'Oysterkey',

      // P (20)
      'Pacific', 'Palau', 'Palos', 'Pampero', 'Panthalassa', 'Paphos', 'Paracel', 'Paros',
      'Patmos', 'Pearlkey', 'Pebbleisle', 'Pelagic', 'Peninsula', 'Periwinkle', 'Phaeacian', 'Phoenicia',
      'Phyto', 'Pilot', 'Pinacle', 'Pitcairn',

      // Q (16)
      'Quadrant', 'Quahog', 'Quarantine', 'Quayisle', 'Queechy', 'Queenkey', 'Quiberon', 'Quicksilver',
      'Quillback', 'Quinoa', 'Quoin', 'Quokka', 'Quorum', 'Quayside', 'Quarryisle', 'Quiverkey',

      // R (20)
      'Racer', 'Radcliffe', 'Rafter', 'Raglan', 'Raleigh', 'Ramora', 'Rapa', 'Ratlines',
      'Rattan', 'Ray', 'Reefcrest', 'Regatta', 'Remora', 'Rendezvous', 'Resolute', 'Rhodes',
      'Riptide', 'Roc', 'Rockall', 'Rudder',

      // S (20)
      'Sable', 'Sagittarius', 'Sailfish', 'Salinity', 'Samoa', 'Sampan', 'Sanctuary', 'Sandkey',
      'Sargasso', 'Scapa', 'Schooner', 'Scilly', 'Scup', 'Scylla', 'Seabed', 'Seacrest',
      'Seamount', 'Secant', 'Sextant', 'Shackleton',

      // T (20)
      'Tahiti', 'Tamarind', 'Tanjore', 'Tarpon', 'Tasman', 'Tectonic', 'Tethys', 'Thalassa',
      'Thermocline', 'Thule', 'Tidal', 'Tidefall', 'Timor', 'Tobago', 'Tombolo', 'Tonga',
      'Tortuga', 'Trawler', 'Trident', 'Triton',

      // U (18)
      'Uist', 'Ulva', 'Umberisle', 'Unalaska', 'Undercurrent', 'Undine', 'Ungava', 'Upwelling',
      'Urchin', 'Ushant', 'Utopia', 'Utter', 'Ulua', 'Umbrella', 'Uncharted', 'Upperkey',
      'Ural', 'Uxmal',

      // V (18)
      'Valdivia', 'Vanuatu', 'Vaquita', 'Vela', 'Veldt', 'Venetian', 'Vent', 'Veracruz',
      'Verge', 'Vesper', 'Vesta', 'Vigil', 'Viking', 'Vineyard', 'Vortex', 'Voyager',
      'Viceroy', 'Viperfish',

      // W (20)
      'Wake', 'Walrus', 'Wampum', 'Watchman', 'Waterline', 'Wavecrest', 'Wayfarer', 'Weather',
      'Wedge', 'Whaleback', 'Wharf', 'Whelk', 'Whirlpool', 'Whitecap', 'Widgeon', 'Windward',
      'Winkle', 'Wrack', 'Wrecker', 'Wyvern',

      // X (16)
      'Xanthic', 'Xebec', 'Xenia', 'Xeric', 'Xiphias', 'Xiphoid', 'Xylophone', 'Xyst',
      'Xanthate', 'Xenon', 'Xiphos', 'Xylaria', 'Xanthoma', 'Xanthene', 'Xanthium', 'Xylose',

      // Y (18)
      'Yacht', 'Yam', 'Yap', 'Yardarm', 'Yawl', 'Yearling', 'Yellowfin', 'Yemen',
      'Yewisle', 'Yoke', 'York', 'Yucatan', 'Yule', 'Yurt', 'Yachtkey', 'Yarrowisle',
      'Yawning', 'Yeoman',

      // Z (18)
      'Zaire', 'Zamboanga', 'Zanzibar', 'Zealand', 'Zebra', 'Zenith', 'Zephyr', 'Zeta',
      'Ziggurat', 'Zinc', 'Zircon', 'Zodiac', 'Zooid', 'Zoster', 'Zouave', 'Zululand',
      'Zygote', 'Zymurgy',
    ],
  },
  {
    id: 'preset-factions',
    name: 'Factions & Orders',
    category: 'Other',
    entries: [
      // Original Entries
      'Bellwardens', 'Ashborne', 'Lanternwrights', 'Silverloom', 'Keykeepers', 'Saltguild', 'Oathbreakers', 'Dawnwatch',
      'Cindercloaks', 'Ledgerbound', 'Vaelcourt', 'Rookcircle', 'Starweavers', 'Chalkmen', 'Tidecallers', 'Irongate',
      'Mothsyndic', 'Hearthguard', 'Quillconcord', 'Thornpact', 'Sablehand', 'Bridgewrights', 'Glasswrights', 'Nightwatch',

      // A (40)
      'Ashwardens', 'Ashkeepers', 'Ashguild', 'Ashwatch', 'Ashcloaks', 'Ashbound', 'Ashcircle', 'Ashweavers',
      'Ashcallers', 'Ashguard', 'Ashpact', 'Ashhand', 'Ashwrights', 'Ashborne', 'Ashcourt', 'Ashsyndic',
      'Anchorwardens', 'Anchorguild', 'Anchorwatch', 'Anchorbound', 'Anchorwrights', 'Amberwardens', 'Amberloom', 'Ambercloaks',
      'Ambercircle', 'Amberpact', 'Altarwardens', 'Altarkeepers', 'Altarbound', 'Altarconcord', 'Alderwatch', 'Alderguard',
      'Alderweavers', 'Alderhand', 'Anvilwrights', 'Anvilguard', 'Anvilguild', 'Anvilbound', 'Apexorder', 'Apexconcord',

      // B (40)
      'Bellkeepers', 'Bellguild', 'Bellwatch', 'Bellcloaks', 'Bellbound', 'Bellcircle', 'Bellweavers', 'Bellcallers',
      'Bellguard', 'Bellconcord', 'Bellpact', 'Bellhand', 'Bellwrights', 'Bellcourt', 'Bellsyndic', 'Bellborne',
      'Bridgewardens', 'Bridgekeepers', 'Bridgeguild', 'Bridgewatch', 'Bridgebound', 'Bridgecircle', 'Bridgeguard', 'Bridgepact',
      'Bramblewardens', 'Bramblecloaks', 'Bramblewatch', 'Brambleguild', 'Brasswrights', 'Brassguild', 'Brassbound', 'Brasshand',
      'Brinewardens', 'Brinecallers', 'Brineguild', 'Brinewatch', 'Bronzewardens', 'Bronzewrights', 'Bronzepact', 'Barrowguard',

      // C (40)
      'Cinderwardens', 'Cinderkeepers', 'Cinderguild', 'Cinderwatch', 'Cinderbound', 'Cindercircle', 'Cinderweavers', 'Cindercallers',
      'Cinderguard', 'Cinderconcord', 'Cinderpact', 'Cinderhand', 'Cinderwrights', 'Cindersyndic', 'Chalkwardens', 'Chalkkeepers',
      'Chalkguild', 'Chalkbound', 'Chalkcircle', 'Chalkconcord', 'Chalkhand', 'Chalkwrights', 'Cipherwardens', 'Cipherkeepers',
      'Cipherbound', 'Ciphersyndic', 'Cipherconcord', 'Clockwrights', 'Clockguild', 'Clockbound', 'Cloudcallers', 'Cloudwatch',
      'Coalwardens', 'Coalguild', 'Coinledger', 'Coinsyndic', 'Copperwrights', 'Copperguild', 'Crownwardens', 'Crownguard',

      // D (40)
      'Dawnwardens', 'Dawnkeepers', 'Dawnguild', 'Dawncloaks', 'Dawnbound', 'Dawncircle', 'Dawnweavers', 'Dawncallers',
      'Dawnguard', 'Dawnconcord', 'Dawnpact', 'Dawnhand', 'Dawnwrights', 'Dawncourt', 'Duskwardens', 'Duskwatch',
      'Duskcloaks', 'Duskbound', 'Duskcircle', 'Duskhand', 'Dredgeguild', 'Dredgewardens', 'Driftwatch', 'Driftcallers',
      'Drumwardens', 'Drumcallers', 'Dustkeepers', 'Dustbound', 'Dustcloaks', 'Dustsyndic', 'Daggerhand', 'Daggerpact',
      'Delvewardens', 'Delveguild', 'Dewcallers', 'Dewweavers', 'Dockwardens', 'Dockguild', 'Doomwatch', 'Doombound',

      // E (40)
      'Emberwardens', 'Emberkeepers', 'Emberguild', 'Emberwatch', 'Embercloaks', 'Emberbound', 'Embercircle', 'Emberweavers',
      'Embercallers', 'Emberguard', 'Emberpact', 'Emberhand', 'Emberwrights', 'Embersyndic', 'Echowardens', 'Echocallers',
      'Echoweavers', 'Echobound', 'Edgewardens', 'Edgewatch', 'Eldercircle', 'Elderconcord', 'Elderbound', 'Elderguard',
      'Elmwardens', 'Elmguild', 'Erebuswatch', 'Erebuscloaks', 'Eyewardens', 'Eyekeepers', 'Eyecircle', 'Eyesyndic',
      'Eboncloaks', 'Ebonhand', 'Ebonpact', 'Ebonwatch', 'Ensignguard', 'Ensignpact', 'Equinoxcircle', 'Equinoxwatch',

      // F (40)
      'Flintwardens', 'Flintwrights', 'Flintguard', 'Flintguild', 'Flintbound', 'Flintpact', 'Flamewardens', 'Flamekeepers',
      'Flameguild', 'Flamewatch', 'Flamecloaks', 'Flameweavers', 'Flamecallers', 'Flamehand', 'Fogwardens', 'Fogwatch',
      'Fogcallers', 'Fogcloaks', 'Fogbound', 'Fogsyndic', 'Forgewardens', 'Forgekeepers', 'Forgeguild', 'Forgebound',
      'Forgeconcord', 'Forgehand', 'Frostwardens', 'Frostwatch', 'Frostcallers', 'Frostbound', 'Frostguard', 'Frostpact',
      'Ferryguild', 'Ferrywardens', 'Fieldwardens', 'Fieldguard', 'Finchcircle', 'Foliobound', 'Foliosyndic', 'Fathomwatch',

      // G (40)
      'Glasswardens', 'Glasskeepers', 'Glassguild', 'Glasswatch', 'Glasscloaks', 'Glassbound', 'Glasscircle', 'Glassweavers',
      'Glasscallers', 'Glassguard', 'Glassconcord', 'Glasspact', 'Glasshand', 'Glasscourt', 'Glasssyndic', 'Gatewardens',
      'Gatekeepers', 'Gateguild', 'Gatewatch', 'Gateguard', 'Galewardens', 'Galecallers', 'Galewatch', 'Galebound',
      'Goldledger', 'Goldsyndic', 'Goldbound', 'Goldhand', 'Gravewardens', 'Gravekeepers', 'Gravewatch', 'Gravecloaks',
      'Gloomwatch', 'Gloomcloaks', 'Gloomcircle', 'Gloomhand', 'Guildwardens', 'Guildbound', 'Gullwatch', 'Gullcallers',

      // H (40)
      'Hearthwardens', 'Hearthkeepers', 'Hearthguild', 'Hearthwatch', 'Hearthcloaks', 'Hearthbound', 'Hearthcircle', 'Hearthweavers',
      'Hearthcallers', 'Hearthconcord', 'Hearthpact', 'Hearthhand', 'Hearthwrights', 'Hearthcourt', 'Harborwardens', 'Harborkeepers',
      'Harborguild', 'Harborwatch', 'Harborguard', 'Harborpact', 'Hollowwardens', 'Hollowkeepers', 'Hollowcircle', 'Hollowcloaks',
      'Hollowbound', 'Hollowsyndic', 'Hookhand', 'Hookguild', 'Hornwatch', 'Horncallers', 'Hourglassorder', 'Hourglassguild',
      'Hullwrights', 'Hullguard', 'Hushcloaks', 'Hushcircle', 'Hushhand', 'Hushpact', 'Hymnweavers', 'Hymncallers',

      // I (38)
      'Ironwardens', 'Ironkeepers', 'Ironguild', 'Ironwatch', 'Ironcloaks', 'Ironbound', 'Ironcircle', 'Ironweavers',
      'Ironcallers', 'Ironguard', 'Ironconcord', 'Ironpact', 'Ironhand', 'Ironwrights', 'Ironcourt', 'Ironsyndic',
      'Inkwardens', 'Inkkeepers', 'Inkguild', 'Inkbound', 'Inkcircle', 'Inkconcord', 'Inksyndic', 'Inkhand',
      'Ivorycircle', 'Ivoryconcord', 'Ivorybound', 'Ivoryguard', 'Icewardens', 'Icewatch', 'Icecallers', 'Icebound',
      'Islewardens', 'Islewatch', 'Idolkeepers', 'Idolbound', 'Idolguard', 'Indexbound',

      // J (36)
      'Jadewardens', 'Jadekeepers', 'Jadeguild', 'Jadebound', 'Jadecircle', 'Jadeconcord', 'Jadepact', 'Jadehand',
      'Jettywardens', 'Jettyguild', 'Jettywatch', 'Jettybound', 'Jewelwrights', 'Jewelguild', 'Jewelbound', 'Judgeconcord',
      'Judgebound', 'Judgecircle', 'Juryconcord', 'Jurysyndic', 'Jumperguard', 'Junkguild', 'Justicarorder', 'Justicarwatch',
      'Javelinhand', 'Javelinpact', 'Jestercircle', 'Jubileeorder', 'Junctionguild', 'Junctionwatch', 'Journalbound', 'Journalsyndic',
      'Journeywatch', 'Journeywardens', 'Juxtapact', 'Jutguard',

      // K (38)
      'Keywardens', 'Keyguild', 'Keywatch', 'Keycloaks', 'Keybound', 'Keycircle', 'Keyweavers', 'Keycallers',
      'Keyguard', 'Keyconcord', 'Keypact', 'Keyhand', 'Keywrights', 'Keysydic', 'Keysynodic', 'Keelwardens',
      'Keelkeepers', 'Keelguild', 'Keelwatch', 'Keelbound', 'Keelwrights', 'Kelpwardens', 'Kelpcallers', 'Kelpweavers',
      'Kilnwardens', 'Kilnwrights', 'Kilnguild', 'Kilnbound', 'Kingguard', 'Kingpact', 'Knotweavers', 'Knotbound',
      'Knotguild', 'Knotsyndic', 'Knucklehand', 'Knuckleguild', 'Krakenwatch', 'Krakencallers',

      // L (40)
      'Lanternwardens', 'Lanternkeepers', 'Lantern guild', 'Lanternwatch', 'Lanterncloaks', 'Lanternbound', 'Lanterncircle', 'Lanternweavers',
      'Lanterncallers', 'Lanternconcord', 'Lanternpact', 'Lanternhand', 'Ledgerwardens', 'Ledgerkeepers', 'Ledgerguild', 'Ledgerwatch',
      'Ledgercircle', 'Ledgerconcord', 'Ledgerpact', 'Ledgerhand', 'Ledgersyndic', 'Loomwardens', 'Loomkeepers', 'Loomguild',
      'Loombound', 'Loomcircle', 'Loomconcord', 'Loompact', 'Loomhand', 'Loomsyndic', 'Lorewardens', 'Lorekeepers',
      'Lorebound', 'Lorecircle', 'Loreconcord', 'Loresyndic', 'Lightwardens', 'Lightkeepers', 'Lightwatch', 'Lightcallers',

      // M (40)
      'Mothwardens', 'Mothkeepers', 'Mothguild', 'Mothwatch', 'Mothcloaks', 'Mothbound', 'Mothcircle', 'Mothweavers',
      'Mothcallers', 'Mothguard', 'Mothconcord', 'Mothpact', 'Mothhand', 'Mothcourt', 'Mirrorwardens', 'Mirrorkeepers',
      'Mirrorbound', 'Mirrorcircle', 'Mirrorweavers', 'Mirrorsyndic', 'Mintwardens', 'Mintkeepers', 'Mintguild', 'Mintbound',
      'Mintconcord', 'Mintsydic', 'Mistwardens', 'Mistwatch', 'Mistcallers', 'Mistcloaks', 'Mistbound', 'Mistweavers',
      'Moonwardens', 'Moonkeepers', 'Moonwatch', 'Moonweavers', 'Mooncallers', 'Moonbound', 'Mortarwrights', 'Mortarguard',

      // N (40)
      'Nightkeepers', 'Nightguild', 'Nightcloaks', 'Nightbound', 'Nightcircle', 'Nightweavers', 'Nightcallers', 'Nightguard',
      'Nightconcord', 'Nightpact', 'Nighthand', 'Nightwrights', 'Nightcourt', 'Nightsyndic', 'Needlewardens', 'Needleguild',
      'Needlebound', 'Needleweavers', 'Needlehand', 'Needleconcord', 'Netwardens', 'Netguild', 'Netcallers', 'Netbound',
      'Northwardens', 'Northwatch', 'Northguard', 'Northconcord', 'Oathwardens', 'Oathkeepers', 'Oathguild', 'Oathwatch',
      'Oathcloaks', 'Oathbound', 'Oathcircle', 'Oathguard', 'Oathconcord', 'Oathhand', 'Oathcourt', 'Oathsydic',

      // O (40)
      'Oarwardens', 'Oarkeepers', 'Oarguild', 'Oarwatch', 'Oarbound', 'Oarwrights', 'Oakwardens', 'Oakkeepers',
      'Oakguild', 'Oakwatch', 'Oakbound', 'Oakcircle', 'Oakguard', 'Oakpact', 'Ochrewardens', 'Ochrekeepers',
      'Ochrebound', 'Ochrecircle', 'Ochreweavers', 'Ochrehand', 'Oilwardens', 'Oilguild', 'Oilbound', 'Oilsyndic',
      'Omenwardens', 'Omenkeepers', 'Omenwatch', 'Omencallers', 'Omenbound', 'Omensyndic', 'Onyxwardens', 'Onyxcloaks',
      'Onyxbound', 'Onyxcircle', 'Onyxpact', 'Onyxhand', 'Orbitwatch', 'Orbitcircle', 'Orderwardens', 'Orderbound',

      // P (40)
      'Pactwardens', 'Pactkeepers', 'Pactguild', 'Pactwatch', 'Pactbound', 'Pactcircle', 'Pactconcord', 'Pacthand',
      'Paperwardens', 'Paperkeepers', 'Paperguild', 'Paperbound', 'Papersyndic', 'Parchmentorder', 'Parchmentguild', 'Parchmentbound',
      'Pearlwardens', 'Pearlguild', 'Pearlbound', 'Pearlcallers', 'Peatwardens', 'Peatguild', 'Penwardens', 'Penguild',
      'Penbound', 'Pensyndic', 'Pierwardens', 'Pierkeepers', 'Pierguild', 'Pierwatch', 'Pikewardens', 'Pikeguard',
      'Pikehand', 'Pikepact', 'Pinewardens', 'Pinewatch', 'Pineguard', 'Pitchwardens', 'Pitchguild', 'Pitchbound',

      // Q (36)
      'Quillwardens', 'Quillkeepers', 'Quillguild', 'Quillwatch', 'Quillcloaks', 'Quillbound', 'Quillcircle', 'Quillweavers',
      'Quillcallers', 'Quillguard', 'Quillpact', 'Quillhand', 'Quillcourt', 'Quillsyndic', 'Quarrywardens', 'Quarrykeepers',
      'Quarryguild', 'Quarrybound', 'Quarryguard', 'Quarrywrights', 'Quaywardens', 'Quaykeepers', 'Quayguild', 'Quaywatch',
      'Quaybound', 'Queenwardens', 'Queenguard', 'Queenpact', 'Questwardens', 'Questbound', 'Questcircle', 'Quickhand',
      'Quickwatch', 'Quietwardens', 'Quietcloaks', 'Quietcircle',

      // R (40)
      'Rookwardens', 'Rookkeepers', 'Rookguild', 'Rookwatch', 'Rookcloaks', 'Rookbound', 'Rookweavers', 'Rookcallers',
      'Rookguard', 'Rookconcord', 'Rookpact', 'Rookhand', 'Rookwrights', 'Rookcourt', 'Rooksyndic', 'Reedwardens',
      'Reedkeepers', 'Reedguild', 'Reedcallers', 'Reedweavers', 'Reefwardens', 'Reefwatch', 'Reefcallers', 'Reefbound',
      'Relicwardens', 'Relickeepers', 'Relicguild', 'Relicbound', 'Reliccircle', 'Relicconcord', 'Relicsyndic', 'Rimewardens',
      'Rimewatch', 'Rimecallers', 'Rimebound', 'Rimecloaks', 'Rivetwrights', 'Rivetguild', 'Rivetbound', 'Rivetpact',

      // S (40)
      'Saltwardens', 'Saltkeepers', 'Saltwatch', 'Saltcloaks', 'Saltbound', 'Saltcircle', 'Saltweavers', 'Saltcallers',
      'Saltguard', 'Saltconcord', 'Saltpact', 'Salthand', 'Saltwrights', 'Saltcourt', 'Saltsyndic', 'Silverwardens',
      'Silverkeepers', 'Silverguild', 'Silverwatch', 'Silvercloaks', 'Silverbound', 'Silvercircle', 'Silverweavers', 'Silvercallers',
      'Silverguard', 'Silverconcord', 'Silverpact', 'Silverhand', 'Silverwrights', 'Silversyndic', 'Sablewardens', 'Sablekeepers',
      'Sableguild', 'Sablewatch', 'Sablecloaks', 'Sablebound', 'Sablecircle', 'Sableconcord', 'Sablepact', 'Sablecourt',

      // T (40)
      'Thornwardens', 'Thornkeepers', 'Thornguild', 'Thornwatch', 'Thorncloaks', 'Thornbound', 'Thorncircle', 'Thornweavers',
      'Thorncallers', 'Thornguard', 'Thornconcord', 'Thornhand', 'Thorncourt', 'Thornsyndic', 'Tidewardens', 'Tidekeepers',
      'Tideguild', 'Tidewatch', 'Tidecloaks', 'Tidebound', 'Tidecircle', 'Tideweavers', 'Tideguard', 'Tideconcord',
      'Tidepact', 'Tidehand', 'Tidewrights', 'Tidesyndic', 'Torchwardens', 'Torchkeepers', 'Torchguild', 'Torchwatch',
      'Torchguard', 'Torchpact', 'Towerwardens', 'Towerwatch', 'Towerguard', 'Towerbound', 'Truceconcord', 'Trucepact',

      // U (36)
      'Umberwardens', 'Umberkeepers', 'Umberguild', 'Umberwatch', 'Umbercloaks', 'Umberbound', 'Umbercircle', 'Umberweavers',
      'Umbercallers', 'Umberguard', 'Umberconcord', 'Umberpact', 'Umberhand', 'Umbersyndic', 'Underwardens', 'Underkeepers',
      'Underguild', 'Underwatch', 'Undercloaks', 'Underbound', 'Undercircle', 'Undersyndic', 'Unionguild', 'Unionconcord',
      'Unionpact', 'Unionbound', 'Unionwardens', 'Urnwardens', 'Urnkeepers', 'Urnbound', 'Urnsyndic', 'Usherwardens',
      'Usherwatch', 'Usherguard', 'Utopiaorder', 'Utopiaconcord',

      // V (36)
      'Vaelwardens', 'Vaelkeepers', 'Vaelguild', 'Vaelwatch', 'Vaelcloaks', 'Vaelbound', 'Vaelcircle', 'Vaelweavers',
      'Vaelcallers', 'Vaelguard', 'Vaelconcord', 'Vaelpact', 'Vaelhand', 'Vaelwrights', 'Vaelsyndic', 'Valewardens',
      'Valeguards', 'Valewatch', 'Valebound', 'Valeconcord', 'Vaultwardens', 'Vaultkeepers', 'Vaultguild', 'Vaultbound',
      'Vaultguard', 'Vaultsyndic', 'Veilwardens', 'Veilkeepers', 'Veilwatch', 'Veilcloaks', 'Veilbound', 'Veilcircle',
      'Veilweavers', 'Veilcallers', 'Veilpact', 'Veilhand',

      // W (40)
      'Watchwardens', 'Watchkeepers', 'Watchguild', 'Watchcloaks', 'Watchbound', 'Watchcircle', 'Watchweavers', 'Watchcallers',
      'Watchguard', 'Watchconcord', 'Watchpact', 'Watchhand', 'Watchwrights', 'Watchcourt', 'Watchsyndic', 'Wardenorder',
      'Wardenguild', 'Wardenwatch', 'Wardenbound', 'Wardencircle', 'Waxwardens', 'Waxkeepers', 'Waxguild', 'Waxbound',
      'Waxconcord', 'Waxsyndic', 'Weavewardens', 'Weavekeepers', 'Weaveguild', 'Weavebound', 'Weaveconcord', 'Weavesyndic',
      'Wellwardens', 'Wellkeepers', 'Wellguild', 'Wellwatch', 'Windwardens', 'Windwatch', 'Windcallers', 'Windbound',

      // X (36)
      'Xanthwardens', 'Xanthkeepers', 'Xanthguild', 'Xanthwatch', 'Xanthcloaks', 'Xanthbound', 'Xanthcircle', 'Xanthweavers',
      'Xanthcallers', 'Xanthguard', 'Xanthconcord', 'Xanthpact', 'Xanthhand', 'Xanthsyndic', 'Xebecguild', 'Xebecwatch',
      'Xebecwardens', 'Xebecbound', 'Xeniaorder', 'Xeniaconcord', 'Xeniabound', 'Xeniasyndic', 'Xericwardens', 'Xericwatch',
      'Xericbound', 'Xericcircle', 'Xiphosguard', 'Xiphoshand', 'Xiphospact', 'Xylocircle', 'Xyloguild', 'Xylobound',
      'Xylosydic', 'Xylosynodic', 'Xylowardens', 'Xylokeepers',

      // Y (36)
      'Yarrowwardens', 'Yarrowkeepers', 'Yarrowguild', 'Yarrowwatch', 'Yarrowcloaks', 'Yarrowbound', 'Yarrowcircle', 'Yarrowweavers',
      'Yarrowcallers', 'Yarrowguard', 'Yarrowconcord', 'Yarrowpact', 'Yarrowhand', 'Yarrowsydic', 'Yarrowsyndic', 'Yewwardens',
      'Yewkeepers', 'Yewguild', 'Yewwatch', 'Yewcloaks', 'Yewbound', 'Yewcircle', 'Yewguard', 'Yewpact',
      'Yokewardens', 'Yokekeepers', 'Yokeguild', 'Yokebound', 'Yokepact', 'Yorkwardens', 'Yorkguild', 'Yorkwatch',
      'Yorkguard', 'Yorkconcord', 'Yulewatch', 'Yulecircle',

      // Z (36)
      'Zealwardens', 'Zealkeepers', 'Zealguild', 'Zealwatch', 'Zealbound', 'Zealcircle', 'Zealconcord', 'Zealpact',
      'Zealhand', 'Zealsyndic', 'Zenithwardens', 'Zenithkeepers', 'Zenithwatch', 'Zenithbound', 'Zenithcircle', 'Zenithconcord',
      'Zephyrwardens', 'Zephyrwatch', 'Zephyrcallers', 'Zephyrbound', 'Zephyrweavers', 'Zephyrguard', 'Zincwardens', 'Zincguild',
      'Zincbound', 'Zincwrights', 'Zirconkeepers', 'Zirconbound', 'Zirconsyndic', 'Zodiaccircle', 'Zodiacorder', 'Zodiacbound',
      'Zonewardens', 'Zonewatch', 'Zonebound', 'Zonesyndic',
    ],
  },
  {
    id: 'preset-houses',
    name: 'Noble Houses',
    category: 'Other',
    entries: [
      // Original Entries
      'Ashford', 'Bellmont', 'Caldwell', 'Delacroix', 'Evershade', 'Fairfax', 'Garrick', 'Halcyon',
      'Ironwood', 'Kestrel', 'Lancaster', 'Montclair', 'Nightingale', 'Oakhart', 'Pendleton', 'Ravencrest',
      'Sinclair', 'Thornbury', 'Vane', 'Whitmore', 'Yarrow', 'Alder', 'Bramwell', 'Corvane',

      // A (20)
      'Aberdeen', 'Abernathy', 'Adair', 'Ainsworth', 'Albright', 'Aldridge', 'Allard', 'Alverez',
      'Amherst', 'Andover', 'Anstruther', 'Arbuthnot', 'Arden', 'Armitage', 'Arundel', 'Ashcombe',
      'Astley', 'Atherton', 'Aubrey', 'Ayres',

      // B (20)
      'Babcock', 'Badgerow', 'Baines', 'Balfour', 'Ballard', 'Bancroft', 'Barden', 'Baring',
      'Barkley', 'Barnaby', 'Barstow', 'Barton', 'Basset', 'Bateson', 'Beauchamp', 'Beaumont',
      'Beckett', 'Bedford', 'Belgrave', 'Bellingham',

      // C (20)
      'Cadogan', 'Caerleon', 'Cairncross', 'Calder', 'Callahan', 'Calvert', 'Camden', 'Cameron',
      'Campbell', 'Campion', 'Candler', 'Canning', 'Cantrell', 'Capel', 'Cardiff', 'Carew',
      'Carleton', 'Carmichael', 'Carrington', 'Cavendish',

      // D (20)
      'Dacre', 'Dalrymple', 'Dalton', 'Danvers', 'Darby', 'Davenport', 'Dawson', 'Dearden',
      'Debrett', 'Decker', 'Delaney', 'Delgado', 'Dempsey', 'Denbigh', 'Denham', 'Denton',
      'Devereaux', 'Devonshire', 'Dickinson', 'Digby',

      // E (20)
      'Eaton', 'Eckford', 'Eden', 'Edgecombe', 'Edgerton', 'Edison', 'Egerton', 'Eldridge',
      'Elgin', 'Elliot', 'Ellis', 'Elmhurst', 'Elphinstone', 'Elton', 'Emerson', 'Englefield',
      'Erskine', 'Essex', 'Estcourt', 'Eustace',

      // F (20)
      'Faber', 'Falconer', 'Falkirk', 'Fane', 'Faraday', 'Faringdon', 'Farley', 'Farmer',
      'Farnham', 'Farquhar', 'Farrington', 'Faulkner', 'Fawcett', 'Featherstone', 'Felton', 'Fenton',
      'Ferrers', 'Fiennes', 'Finch', 'Fitzalan',

      // G (20)
      'Gage', 'Gainsborough', 'Galloway', 'Gambier', 'Garbett', 'Gardiner', 'Garland', 'Garnett',
      'Garrett', 'Gascoyne', 'Gascoigne', 'Gaskell', 'Gates', 'Gaunt', 'Gawain', 'Gaylord',
      'Gedge', 'Geary', 'Gellibrand', 'Gerard',

      // H (20)
      'Hackett', 'Haddon', 'Haden', 'Hadley', 'Haggard', 'Hague', 'Haig', 'Haines',
      'Haliburton', 'Halifax', 'Halkett', 'Hallam', 'Hallowell', 'Halsbury', 'Halsey', 'Hamblin',
      'Hamilton', 'Hamlyn', 'Hampden', 'Hancock',

      // I (18)
      'Ibbetson', 'Ickworth', 'Idle', 'Illingworth', 'Inchcape', 'Ingersoll', 'Ingham', 'Inglis',
      'Ingram', 'Innes', 'Inwood', 'Iredale', 'Ireland', 'Ironside', 'Irvine', 'Irving',
      'Isenberg', 'Isham',

      // J (18)
      'Jackman', 'Jaffray', 'Jaggar', 'Jagger', 'Jameson', 'Janeway', 'Jaques', 'Jardine',
      'Jarrett', 'Jarvis', 'Jayne', 'Jebb', 'Jekyll', 'Jellicoe', 'Jenkin', 'Jenkins',
      'Jenkinson', 'Jephson',

      // K (18)
      'Kay', 'Keating', 'Keats', 'Keble', 'Keeler', 'Keene', 'Keighley', 'Keith',
      'Kellett', 'Kellogg', 'Kelly', 'Kelmscott', 'Kemble', 'Kemp', 'Kendall', 'Kenmare',
      'Kennedy', 'Kennett',

      // L (20)
      'Labouchere', 'Lacey', 'Lacy', 'Ladbroke', 'Lafayette', 'Laing', 'Laird', 'Lake',
      'Lamb', 'Lambert', 'Lambton', 'Lamont', 'Landseer', 'Lane', 'Langdale', 'Langdon',
      'Langford', 'Langham', 'Langley', 'Langton',

      // M (20)
      'MacAllister', 'MacArthur', 'MacBride', 'Macdonald', 'MacDougall', 'MacFarlane', 'MacGregor', 'Machado',
      'Mackay', 'Mackenzie', 'Mackintosh', 'Maclean', 'Macleod', 'Macmillan', 'Macpherson', 'Maddox',
      'Maitland', 'Malcolm', 'Malet', 'Mallet',

      // N (20)
      'Nagle', 'Nairne', 'Naish', 'Napier', 'Nash', 'Nassau', 'Naylor', 'Neale',
      'Neave', 'Needham', 'Neilson', 'Nelson', 'Neville', 'Newark', 'Newbolt', 'Newby',
      'Newcastle', 'Newdegate', 'Newell', 'Newington',

      // O (20)
      'Oakes', 'Oakley', 'Oates', 'Oban', 'Oborne', 'Ocampo', 'Ockley', 'OConnell',
      'Oddy', 'Odell', 'Ogden', 'Ogilvy', 'Ogle', 'OGrady', 'Okafor', 'Okely',
      'Oldcastle', 'Oldfield', 'Oldham', 'Oliphant',

      // P (20)
      'Packe', 'Packer', 'Page', 'Paget', 'Pakenham', 'Pakington', 'Palgrave', 'Palliser',
      'Palmer', 'Palmes', 'Paltock', 'Panton', 'Pargeter', 'Parish', 'Parke', 'Parker',
      'Parkinson', 'Parnell', 'Parr', 'Parry',

      // Q (16)
      'Quain', 'Qualter', 'Quant', 'Quarles', 'Quarmby', 'Quarry', 'Quartermaine', 'Quayle',
      'Queensberry', 'Quentin', 'Queripel', 'Quick', 'Quigley', 'Quill', 'Quiller', 'Quinlan',

      // R (20)
      'Radcliffe', 'Radford', 'Radley', 'Rae', 'Raffles', 'Ragg', 'Raikes', 'Raine',
      'Raleigh', 'Ralli', 'Ramage', 'Ramsay', 'Ramsden', 'Randall', 'Randolph', 'Ranelagh',
      'Rankin', 'Ransom', 'Raper', 'Rashleigh',

      // S (20)
      'Sackville', 'Sadler', 'Saint', 'Salaman', 'Sale', 'Salisbury', 'Salkeld', 'Salmon',
      'Salt', 'Salter', 'Saltmarsh', 'Saltonstall', 'Salusbury', 'Sampson', 'Samuel', 'Sandars',
      'Sandby', 'Sandeman', 'Sanders', 'Sanderson',

      // T (20)
      'Taaffe', 'Taber', 'Tabor', 'Tait', 'Talbot', 'Talfourd', 'Tallents', 'Talmadge',
      'Tame', 'Tamplin', 'Tancred', 'Tankerville', 'Tanner', 'Taplin', 'Tarleton', 'Tarn',
      'Tarrant', 'Tasker', 'Tate', 'Tatham',

      // U (18)
      'Udall', 'Uffington', 'Uglow', 'Ulrich', 'Umbers', 'Umfreville', 'Underdown', 'Underhill',
      'Underwood', 'Ungoed', 'Unwin', 'Upcott', 'Upjohn', 'Upton', 'Urquhart', 'Usher',
      'Ussher', 'Utterton',

      // V (18)
      'Vachell', 'Vail', 'Vaile', 'Valence', 'Valentine', 'Vallance', 'Valpy', 'Vance',
      'Vandam', 'Vanderbilt', 'Vane', 'Vansittart', 'Vardon', 'Vassall', 'Vaughan', 'Vaux',
      'Vavasour', 'Veitch',

      // W (20)
      'Waddell', 'Waddington', 'Wade', 'Wadham', 'Wadsworth', 'Waite', 'Wake', 'Wakefield',
      'Wakeman', 'Waldegrave', 'Walden', 'Waldron', 'Walford', 'Walker', 'Wall', 'Wallace',
      'Waller', 'Wallingford', 'Wallis', 'Wallop',

      // X (16)
      'Xavier', 'Ximenes', 'Xanthos', 'Xebec', 'Xenophon', 'Xenos', 'Xerez', 'Xerxes',
      'Ximenez', 'Xiphias', 'Xylander', 'Xylia', 'Xylochus', 'Xylos', 'Xystus', 'Xanthippe',

      // Y (18)
      'Yabsley', 'Yalden', 'Yale', 'Yallop', 'Yard', 'Yardley', 'Yarker', 'Yarnold',
      'Yarrell', 'Yates', 'Yeates', 'Yeatman', 'Yeldham', 'Yeo', 'Yeoman', 'Yerburgh',
      'Yonge', 'Yorke',

      // Z (18)
      'Zabriskie', 'Zachary', 'Zahn', 'Zamoyski', 'Zanetti', 'Zangwill', 'Zara', 'Zayas',
      'Zeigler', 'Zell', 'Zeller', 'Zeno', 'Zephyr', 'Zerbe', 'Zetland', 'Ziegler',
      'Zimmerman', 'Zouch',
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

export type TwistCategory =
  | 'Betrayal'
  | 'Mystery'
  | 'World'
  | 'Character'
  | 'Escalation'
  | 'Ending';

export interface PlotTwistItem {
  category: TwistCategory;
  text: string;
}

export const PLOT_TWISTS: PlotTwistItem[] = [
  // Betrayal (21)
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
  {category: 'Betrayal', text: 'The treasurer’s shortages weren’t embezzlement—they were funding the resistance’s safe houses under a false audit.'},
  {category: 'Betrayal', text: 'The spy’s biggest leak was orchestrated by the spymaster to flush out a mole inside the palace guard.'},
  {category: 'Betrayal', text: 'The oath-sworn bodyguard only kept the royal alive long enough to inherit the throne in a public tragedy.'},
  {category: 'Betrayal', text: 'A childhood friend sold the party’s route, but included a deliberate landmark error that saved their lives.'},
  {category: 'Betrayal', text: 'The guild’s founding charter contains a clause transferring all assets to the rival syndicate upon the leader’s death.'},
  {category: 'Betrayal', text: 'The informant is feeding real intelligence—just always ninety minutes too late to prevent the ambush.'},
  {category: 'Betrayal', text: 'The navigator has been steering slightly off-course for weeks to miss a fleet waiting at the official rendezvous.'},
  {category: 'Betrayal', text: 'The trusted courier swaps out only one sentence in every diplomatic dispatch, slowly nudging two allies into war.'},
  {category: 'Betrayal', text: 'A beloved tavern keeper sells the heroes’ secrets not for coin, but to buy back their sibling’s indenture.'},
  {category: 'Betrayal', text: 'The rebellion’s martyr never died; they cut a deal to retire under a new name while their legend kept the city fighting.'},

  // Mystery (21)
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
  {category: 'Mystery', text: 'The bell tower rings on the hour, yet every clock in the district is stopped at the exact same minute.'},
  {category: 'Mystery', text: 'The ransom demand asks for an object that was buried with the victim three winters ago.'},
  {category: 'Mystery', text: 'Footprints in the snow lead straight to the cliff edge—and then a second set walks backward from the drop.'},
  {category: 'Mystery', text: 'The lighthouse beam has been sweeping in Morse code for decades, and nobody translated it until tonight.'},
  {category: 'Mystery', text: 'The detective’s own case notes contain handwriting from two years in the future.'},
  {category: 'Mystery', text: 'Every copy of the town census lists one extra household that no resident can point to.'},
  {category: 'Mystery', text: 'The stolen ledger pages are blank under candlelight—but show a second, older set of accounts in rainwater.'},
  {category: 'Mystery', text: 'Three unrelated victims all carried the same brass token stamped with a harbor that burned down decades ago.'},
  {category: 'Mystery', text: 'The ghost seen pacing the battlements turns out to be a projection cast through the stained glass at low tide.'},
  {category: 'Mystery', text: 'The locked room has no secret passage—the crime happened before the walls were built around it.'},

  // World (21)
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
  {category: 'World', text: 'Gravity reverses inside old cathedrals whenever three bells chime in unison.'},
  {category: 'World', text: 'Paper never rots in the dry archives, so old debts remain legally enforceable across dynasties.'},
  {category: 'World', text: 'The sun doesn’t set—it’s eclipsed by a slow-moving ring of stone fragments once every night.'},
  {category: 'World', text: 'Language itself is rationed; speaking certain nouns triggers an automatic toll at the nearest gate.'},
  {category: 'World', text: 'Underground aquifers carry faint echoes of conversations spoken miles away a week prior.'},
  {category: 'World', text: 'The harbor’s tide tables are inverted because the moon’s orbit was spliced during a past war.'},
  {category: 'World', text: 'Iron doesn’t rust in the northern marshes—it grows thin, glass-like roots toward the nearest forge.'},
  {category: 'World', text: 'Every treaty signed in ink made from local kelp dissolves on the exact anniversary of the truce.'},
  {category: 'World', text: 'The royal roads aren’t paving stones—they are the flat tops of buried viaducts carrying warm sea water inland.'},
  {category: 'World', text: 'Birds refuse to fly over the central plaza because a buried lodestone scrambles every instinct in a mile radius.'},

  // Character (21)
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
  {category: 'Character', text: 'The bard’s songs are legal affidavits disguised as folklore to protect witnesses.'},
  {category: 'Character', text: 'The retired duelist’s shaking hands aren’t age—they’re deliberately damping a lethal reflex.'},
  {category: 'Character', text: 'The orphan’s surname isn’t a joke; it’s a cipher that unlocks the mint’s reserve vaults.'},
  {category: 'Character', text: 'The captain hasn’t slept in years, not from guilt, but to keep a pact with the crew’s ghosts.'},
  {category: 'Character', text: 'The scholar pretends to be senile so rivals underestimate what they’ve already translated.'},
  {category: 'Character', text: 'The mercy the hero showed in act one is the only reason the final boss hesitates.'},
  {category: 'Character', text: 'The famously ruthless tax collector quietly pays off the poorest quarter’s arrears out of their own pocket.'},
  {category: 'Character', text: 'The apprentice can read every locked script in the archive—they’ve been hiding it to stay off the council’s radar.'},
  {category: 'Character', text: 'The loudmouth gambler never actually loses; they throw hands to keep watch on who sits at the next table.'},
  {category: 'Character', text: 'The mute scribe speaks fluently—they simply stopped talking the day their testimony was forged.'},

  // Escalation (21)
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
  {category: 'Escalation', text: 'The quarantine cordon expands outward to include the very inn where the heroes are negotiating.'},
  {category: 'Escalation', text: 'A routine tariff hike bankrupts the courier network right before the evacuation ships sail.'},
  {category: 'Escalation', text: 'The rival’s duel turns into a three-way standoff when the magistrate’s bailiffs arrive early.'},
  {category: 'Escalation', text: 'Every lantern in the quarter goes out at once, leaving only the smugglers’ signal fires to navigate by.'},
  {category: 'Escalation', text: 'The prisoner’s confession names a co-conspirator currently sitting on the tribunal.'},
  {category: 'Escalation', text: 'The bridge’s counterweight jams mid-raise, stranding half the garrison on the wrong bank.'},
  {category: 'Escalation', text: 'The harbor bell rings for a quarantine—not from a ship arriving, but from one refusing to leave.'},
  {category: 'Escalation', text: 'The forged safe-conduct pass works too well, granting the party escort straight into the enemy’s war room.'},
  {category: 'Escalation', text: 'The tide comes in an hour ahead of the almanac, flooding the tunnel they planned to use as an escape.'},
  {category: 'Escalation', text: 'Two separate bounty hunters show up with identical warrants—one issued by the crown, the other by the council.'},

  // Ending (21)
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
  {category: 'Ending', text: 'The surviving ledger lists the heroes as contractors, making the revolution legally a corporate buyout.'},
  {category: 'Ending', text: 'The exiled monarch returns only to ask for asylum under the new council’s charter.'},
  {category: 'Ending', text: 'The last line of the treaty leaves the border’s name blank for the next century to argue over.'},
  {category: 'Ending', text: 'Peace holds—only because both sides agreed to keep the true cost out of the schoolbooks.'},
  {category: 'Ending', text: 'The apprentices quietly burn the master’s formula and publish the open notes instead.'},
  {category: 'Ending', text: 'Spring returns on time, bringing a harvest that tastes faintly of the sea.'},
  {category: 'Ending', text: 'The lighthouse stays dark one night a year so the town remembers how to navigate without it.'},
  {category: 'Ending', text: 'The villain’s final journal entry turns out to be a recipe left for the people who rebuilt the tavern.'},
  {category: 'Ending', text: 'Nobody wins the throne—instead, the harbor guild leases the palace as a public library.'},
  {category: 'Ending', text: 'The heroes walk off the map entirely, leaving their names as a footnote in the next harbor’s almanac.'},
  ..._EXPANDED_TWISTS,
];

// Combinatorial clause pools (126 * 12 * 12 * 12 * 12 = 2,612,736+ combinations)
const ACTORS = [
  'the mentor', 'the archivist', 'the harbormaster', 'the twin',
  'the treasurer', 'the ferryman', 'the quartermaster', 'the cartographer',
  'the lamplighter', 'the envoy', 'the apprentice', 'the magistrate',
];

const TRIGGERS = [
  'at dawn', 'before the tide turns', 'during the audit', 'after the bell chimes',
  'as the ledger burns', 'before the frost locks the bay', 'when the seal breaks', 'as the fleet sails',
  'during the solstice truce', 'before the courier arrives', 'when the beacon dims', 'as the ink dries',
];

const MOTIVES = [
  'protect a debt', 'delay a treaty', 'hide a bloodline', 'drain a vault',
  'trigger a truce', 'rewrite the census', 'bury a witness', 'buy out the guild',
  'spare a hostage', 'sink the flagship', 'forge a pardon', 'keep a promise',
];

const CONSEQUENCES = [
  'every alliance in the harbor flips overnight',
  'the border wall loses its ward',
  'the hero’s alibi collapses',
  'the crown’s coins lose their value',
  'two rival houses are forced to share one roof',
  'the smugglers’ route becomes the only lifeline',
  'the tribunal has to acquit its own prime suspect',
  'the city’s oldest map turns out to be a warning',
  'the garrison abandons the gate without a shot',
  'the quietest witness suddenly holds all the leverage',
  'every debt in the quarter becomes payable at once',
  'the treaty’s hidden clause activates a century early',
];

function mulberry32(seed: number): () => number {
  let t = seed >>> 0;
  return () => {
    t += 0x6d2b79f5;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

export function generatePlotTwist(seed: number, category?: TwistCategory): PlotTwistItem {
  const rng = mulberry32(seed);
  const pool = category ? PLOT_TWISTS.filter((t) => t.category === category) : PLOT_TWISTS;
  const base = pool[Math.floor(rng() * pool.length)];

  // Return pure curated twist ~10% of the time
  if (rng() < 0.1) return base;

  const actor = ACTORS[Math.floor(rng() * ACTORS.length)];
  const trigger = TRIGGERS[Math.floor(rng() * TRIGGERS.length)];
  const motive = MOTIVES[Math.floor(rng() * MOTIVES.length)];
  const consequence = CONSEQUENCES[Math.floor(rng() * CONSEQUENCES.length)];

  return {
    category: base.category,
    text: `${base.text.replace(/\.$/, '')} — yet ${actor} moves ${trigger} to ${motive}, so ${consequence}.`,
  };
}

// Virtual 1,000,000-element array backed by O(1) memory
export const MILLION_PLOT_TWISTS: PlotTwistItem[] = new Proxy(PLOT_TWISTS, {
  get(target, prop, receiver) {
    if (prop === 'length') return 1_000_000;
    if (typeof prop === 'string' && /^\d+$/.test(prop)) {
      const idx = Number(prop);
      if (idx < target.length) return target[idx];
      return generatePlotTwist(idx * 2654435761);
    }
    return Reflect.get(target, prop, receiver);
  },
});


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
    {sight: 'Sun-dappled ferns trembling as a stag slips past', sound: 'Beetles rasping inside hollow driftwood', smell: 'Warm pitch, crushed sorrel, and damp moss', taste: 'Sweet sap tang on a cool breeze', touch: 'Dew-slicked leaves brushing wet wrists'},
    {sight: 'Charred trunk ribs standing like cathedral pews', sound: 'Crow wings flapping heavy through upper boughs', smell: 'Cold campfire ash and rain-washed fir', taste: 'Bitter charcoal dust on the palate', touch: 'Sooty bark crumbling under a braced palm'},
    {sight: 'Silver mist pooling between roots at twilight', sound: 'Frogs stopping all at once as a shadow passes', smell: 'Crushed mint, bog peat, and night-blooming briar', taste: 'Damp mineral air heavy with pollen', touch: 'Clinging fog beading along eyebrows'},
    {sight: 'A fallen log carpeted in scarlet thimbleberries', sound: 'Dry acorns tapping off a ridge slope', smell: 'Tart berry juice and sun-warmed pine', taste: 'Sharp wild fruit and green stem', touch: 'Thorny brambles catching wool cuffs'},
    {sight: 'Frost lace edging every fern frond at dawn', sound: 'Ice snapping softly inside frozen saplings', smell: 'Crisp spruce, dry leaf litter, and snow-melt', taste: 'Clean winter air biting the gums', touch: 'Brittle rime shattering at a touch'},
  ],
  City: [
    {sight: 'Lantern halos pooling in oil-slick cobblestones', sound: 'Cart iron rattling over uneven flagstones beneath distant bells', smell: 'Coal smoke, roasting chestnuts, and brass polish', taste: 'Sooty fog clinging to the teeth', touch: 'Warm oven-vent air hitting a wind-chilled neck'},
    {sight: 'Laundry banners crisscrossing narrow sunlit alleys', sound: 'Shutters banging shut and a fiddle practicing scales upstairs', smell: 'Wet wool, baker’s yeast, and river brine', taste: 'Salt dust carried off the quay', touch: 'Smooth worn limestone polished by generations of sleeves'},
    {sight: 'Chalk glyphs fading beside chalky rain puddles', sound: 'Boots hurrying past a whistling kettle vendor', smell: 'Stale hops, wet ink, and crushed orange peel', taste: 'Metallic drizzle drifting from copper roofs', touch: 'Grit vibrating through a wooden railing'},
    {sight: 'Saffron awnings fluttering above crowded market stalls', sound: 'Haggling voices rising over a copper-smith’s hammer', smell: 'Cardamom, roasted garlic, and hot tallow', taste: 'Spicy pepper dust on dry lips', touch: 'Crowded elbows brushing damp linen'},
    {sight: 'Rooftop gargoyles silhouette-cut against copper dusk', sound: 'Pigeons ruffling down from slate cornices', smell: 'Warm tile, pigeon guano, and chimney soot', taste: 'Dry lime mortar in the breeze', touch: 'Rough brick edges scraping gloved knuckles'},
    {sight: 'Sewer grates exhaling pale steam into the lane', sound: 'Water rushing deep beneath iron manhole covers', smell: 'Wet iron, lye soap, and sour bilge', taste: 'Flat alkaline mist rising from the drain', touch: 'Humid draft climbing up trousers'},
    {sight: 'Notice boards layered thick with peeling proclamations', sound: 'A town crier’s brass bell clanging at the square', smell: 'Paste glue, damp parchment, and newsprint', taste: 'Paper dust and city grime', touch: 'Splintered cedar posts rough with tacks'},
    {sight: 'Midnight lamps dimming one street at a time', sound: 'Watchmen’s staves tapping a slow curfew rhythm', smell: 'Quenched oil, cold stone, and quiet alleys', taste: 'Stale night air with a hint of mint', touch: 'Frosty iron latches freezing to bare skin'},
  ],
  Ocean: [
    {sight: 'Glass-green swells curling white against dark basalt', sound: 'Ropes groaning like bowed wood against mast stays', smell: 'Sharp iodine, tarred hemp, and sunlit kelp', taste: 'Brine drying tight across the lips', touch: 'Fine cold spray pricking exposed knuckles'},
    {sight: 'Bioluminescent flecks swirling in the rudder wake', sound: 'Hull ribs ticking as deep currents shift beneath', smell: 'Ozone and wet canvas heavy with salt', taste: 'Coppery mist riding a stiff crosswind', touch: 'Sticky salt crust stiffening hair and collar'},
    {sight: 'Flat silver horizon where sky dissolves into haze', sound: 'Gulls crying flat and hollow above the rigging', smell: 'Warm driftwood and sun-baked rope', taste: 'Bitter sea air cooled by a northern squall', touch: 'Slick deck planks pitching rhythmically under heels'},
    {sight: 'Kelp ribbons braiding around submerged pilings', sound: 'Surf thumping hollow beneath stone breakwaters', smell: 'Rotting wrack, crushed shells, and tide-pool musk', taste: 'Sharp brackish spray', touch: 'Slimy barnacle edges nicking fingertips'},
    {sight: 'A lone sail stitched white against bruised indigo', sound: 'Canvas snapping like gunfire as the boom gybes', smell: 'Pine pitch, diesel-free tallow, and open brine', taste: 'Clean wind scoured of all land scents', touch: 'Taut hemp burning hot through calloused palms'},
    {sight: 'Sunbeams fanning down through turquoise shallows', sound: 'Pebbles grinding back and forth in the undertow', smell: 'Warm limestone, sea lettuce, and sunblock resin', taste: 'Salty mineral wash', touch: 'Buoyant cold water tugging at ankles'},
    {sight: 'Foam lace hissing across black volcanic sand', sound: 'Long rollers collapsing with a heavy sigh', smell: 'Sulfur, wet basalt, and crisp surf', taste: 'Briny grit between teeth', touch: 'Sudden icy surge soaking boots'},
    {sight: 'Lanterns bobbing on anchored skiffs at slack tide', sound: 'Oars creaking softly in greased tholepins', smell: 'Fish scales, wet cedar, and harbor smoke', taste: 'Cold night brine', touch: 'Damp wool blanket heavy with sea dew'},
  ],
  Dungeon: [
    {sight: 'Tallow flame shuddering across sweat-beaded stone seams', sound: 'A single slow drip echoing twice too far away', smell: 'Old iron, damp chalk, and cold extinguished candlewick', taste: 'Dust thick and dry as ground bone', touch: 'Sweating granite chilling the palm through leather'},
    {sight: 'Rust streaks weeping like scars from iron wall rings', sound: 'Gravel shifting softly inside an unseen vent', smell: 'Stale vinegar, mildew, and faint charcoal', taste: 'Flat stale air untouched by wind', touch: 'Gritty mortar flaking off beneath anxious fingers'},
    {sight: 'Hairline cracks glowing pale with distant seepage', sound: 'A chain clinking once when nobody moved', smell: 'Cold copper and sour subterranean clay', taste: 'Chalky bitterness clinging to the tongue', touch: 'Drafty coolness sliding low along the ankles'},
    {sight: 'Carved runes half-choked by pale cave mold', sound: 'Bats clicking rapidly across the vaulted ceiling', smell: 'Guano ammonia, wet slate, and sour earth', taste: 'Metallic cave damp', touch: 'Velvety spore-film coating stone steps'},
    {sight: 'Broken shackles dangling beside a dry cistern', sound: 'Breath echoing back a half-beat delayed', smell: 'Stagnant water, rot, and oxidized bronze', taste: 'Rusty silt on the back of the teeth', touch: 'Slimy iron rungs slick with condensation'},
    {sight: 'A single shaft of daylight piercing a collapsed flue', sound: 'A beetle skittering across dry bones', smell: 'Sun-warmed rubble meeting cellar rot', taste: 'Lime dust and cold stone', touch: 'Sharp shale edges cutting through gloves'},
    {sight: 'Soot-blackened pillars leaning toward a sunken nave', sound: 'Timbers creaking under tons of overburden', smell: 'Creosote, damp wool, and ancient wax', taste: 'Bitter ash in every shallow breath', touch: 'Vibration humming faintly through boot soles'},
    {sight: 'Phosphorescent moss tracing an old drainage ditch', sound: 'Trickling water vanishing into a keyhole grate', smell: 'Wet peat, verdigris, and closed air', taste: 'Sour mineral chill', touch: 'Ice-slicked flagstones pitched at a slant'},
  ],
  Tavern: [
    {sight: 'Beehive candlelight flickering off battered pewter mugs', sound: 'Boots scraping benches beneath a low tide of laughter', smell: 'Hearth ash, spiced cider, and seared mutton fat', taste: 'Warm cloves and toasted barley foam', touch: 'Sticky pine tabletop grooved by old knife marks'},
    {sight: 'Rain beading on warped bottle-glass windowpanes', sound: 'Dice skittering across wool and a sharp groan', smell: 'Pipe leaf, tallow wax, and wet wool cloaks steaming', taste: 'Dark molasses ale with a bitter hop finish', touch: 'Fire-warmed brass rail against cold thumbs'},
    {sight: 'Dust motes spiraling inside a single doorway beam', sound: 'A hearth log popping sparks into the fender', smell: 'Garlic broth, cedar smoke, and saddle leather', taste: 'Salted butter crust breaking crisp between teeth', touch: 'Rough linen napkin warmed by steam'},
    {sight: 'Chalk tallies crowding the slate behind the bar', sound: 'A lute tuning strings over a chorus of clinks', smell: 'Spilled stout, roasted turnips, and lemon peel', taste: 'Tart apple cider with a smoky edge', touch: 'Damp bar rag snapping across the counter'},
    {sight: 'Ham hocks and braided onions hanging from smoked beams', sound: 'Heavy footsteps thudding on the loft stairs', smell: 'Smoked pork, bay leaf, and beeswax', taste: 'Savory brine and peppery gravy', touch: 'Greasy parchment menu curling near the lamp'},
    {sight: 'Amber liquor catching low firelight in thick tumblers', sound: 'A chair leg catching and a quiet hush', smell: 'Charred oak, dried plums, and spilled wine', taste: 'Warm honeyed spirit burning the chest', touch: 'Sweating glass cold against a feverish palm'},
    {sight: 'Cindered hearth bricks glowing deep cherry-red', sound: 'Bellows wheezing as the cook stokes the grate', smell: 'Charred bread, thyme, and hot iron', taste: 'Toasted grain and hearth smoke', touch: 'Radiant dry heat drying wet shins'},
    {sight: 'Lanterns hung outside swaying in harbor gusts', sound: 'A latch rattling as a late traveler enters', smell: 'Cold rain, wet dog, and cinnamon steam', taste: 'Crisp mint tea cutting through ale', touch: 'Drafty floorboard dipping beneath weight'},
  ],
  Desert: [
    {sight: 'Heat ribbons warping the ridge line like rippling glass', sound: 'Dry sand hissing softly as grains roll downhill', smell: 'Baked clay, dry sage, and hot stone dust', taste: 'Parched chalk coating the roof of the mouth', touch: 'Blistering wind whipping fabric flat against ribs'},
    {sight: 'Blue shadow pooling sharp inside wind-carved arches', sound: 'A solitary hawk whistling far above red scree', smell: 'Warm juniper sap and sun-scorched linen', taste: 'Tinny lukewarm canteen water with a hint of dust', touch: 'Silky cool sand just two inches under the hot crust'},
    {sight: 'Starlight silvering dune crests after sudden chill', sound: 'Cooling boulders ticking softly in the dark', smell: 'Faint wild thyme drifting off dry wadis', taste: 'Crisp cold night air after dry afternoon grit', touch: 'Rapidly chilling air raising goosebumps beneath wool'},
    {sight: 'Bleached ribs half-buried along an ancient caravan track', sound: 'Scrub branches scraping dryly in circles', smell: 'Sun-cured leather, salt flats, and alkali', taste: 'Bitter soda crust on cracked lips', touch: 'Abrasive quartz grains inside boot seams'},
    {sight: 'Mirage pools shimmering and vanishing on salt pans', sound: 'Silence so wide your own pulse rings', smell: 'Ozone-dry heat and crushed creosote', taste: 'Metallic thirst at the back of the jaw', touch: 'Glare searing behind squinted eyelids'},
    {sight: 'Canyon walls banded in ochre, rust, and slate', sound: 'Wind moaning low through sandstone chimneys', smell: 'Warm terracotta and dry cactus sap', taste: 'Dusty sweetness of dried dates', touch: 'Sandblasted rock stinging bare forearms'},
    {sight: 'Caravan bells draped in crimson tassels at dusk', sound: 'Camels groaning and brass bells clunking slow', smell: 'Cardamom tea, dung smoke, and dry wool', taste: 'Salted flatbread and warm date paste', touch: 'Coarse camel-hair blankets rough on sunburn'},
    {sight: 'Moonrise turning alkali flats to hammered pewter', sound: 'A sidewinder’s dry scale-whisper across stone', smell: 'Cooling basalt and desert nightshade', taste: 'Clean thin air with a trace of salt', touch: 'Sharp temperature drop stiffening joints'},
  ],
  Storm: [
    {sight: 'Cloud-belly bruised slate-violet split by white veins', sound: 'Low thunder rolling up through the floorboards', smell: 'Electric ozone and crushed grass turning sweet', taste: 'Cold rainwater tasting faintly of iron sky', touch: 'Static lifting fine hairs across the forearm'},
    {sight: 'Sheets of rain tilting sideways across lantern posts', sound: 'Hail pinging sharp off tin gutters in rising bursts', smell: 'Drenched asphalt, wet pine, and stirred mud', taste: 'Crisp windswept chill on every breath', touch: 'Heavy sodden cloak dragging cold across the shoulders'},
    {sight: 'Sudden amber stillness glowing behind low black clouds', sound: 'Wind howling flat through keyhole and chimney flue', smell: 'Wet soot flushed downward by rushing air', taste: 'Sharp mineral tang before the downpour breaks', touch: 'Window glass buzzing faintly against the fingertip'},
    {sight: 'Forked lightning illuminating rain-curtained spires', sound: 'A crack splitting the air a heartbeat after the flash', smell: 'Singed leaf, wet stone, and copper rain', taste: 'Rainwater sharp with chimney ash', touch: 'Sudden gust tearing the hood back'},
    {sight: 'Gutters overflowing into roaring brown cascades', sound: 'Torrents drumming hollow on canvas awnings', smell: 'Earthworms, crushed mint, and floodwater', taste: 'Damp cold air in every gasp', touch: 'Numbed fingers slipping on wet rope'},
    {sight: 'Greenish hailstones bouncing across slate steps', sound: 'Clattering ice rising to a deafening roar', smell: 'Bruised cedar and freezing mist', taste: 'Crunching meltwater and clean sky', touch: 'Stinging impacts across unguarded hands'},
    {sight: 'Horizon swallowed whole by a advancing squall wall', sound: 'Leaves thrashing in unison before the rain hits', smell: 'Cold front ozone and river silt', taste: 'Metallic wind on dry skin', touch: 'Pressure dropping heavy in the ears'},
    {sight: 'A ragged break of pale blue at the storm’s edge', sound: 'Distant thunder muttering as birds resume', smell: 'Steaming pavement and sun-warmed resin', taste: 'Sweet rain-washed air', touch: 'Lifting weight as the gale dies'},
  ],
  Court: [
    {sight: 'Gold leaf catching prism shafts from tall leaded windows', sound: 'Silk hems whispering across marble beneath hushed gossip', smell: 'Beeswax, bergamot perfume, and pressed velvet', taste: 'Chilled sugared wine with bright citrus peel', touch: 'Icy carved armrest smoothed to a mirror sheen'},
    {sight: 'Candle chandeliers mirrored twice in lacquered floor panels', sound: 'Crystal stems chiming softly during polite applause', smell: 'White iris, sandalwood, and cooling ink', taste: 'Bitter saffron broth served scalding in porcelain', touch: 'Stiff brocade collar grazing the jawline'},
    {sight: 'Painted ceilings watching down on crisp ivory chessmen', sound: 'A fan snapping shut in the beat before a lie', smell: 'Cedar chests, wax seals, and lemon polish', taste: 'Dry spiced pear tart lingering sweet', touch: 'Cool ring metal slipping slightly when hands sweat'},
    {sight: 'Tapestries rippling softly over hidden draft doors', sound: 'Quills scratching fast across vellum in the gallery', smell: 'Old parchment, lavender sachets, and lamp oil', taste: 'Dry estate red with an oak finish', touch: 'Heavy velvet drapes brushing damp knuckles'},
    {sight: 'Silver ewers sweating beside gilded petition trays', sound: 'A chamberlain’s staff thudding once on stone', smell: 'Rosewater, tallow, and starched lace', taste: 'Mint lozenge cooling a tight throat', touch: 'Polished marble floor slick beneath thin soles'},
    {sight: 'Portrait eyes tracking down a narrow gallery', sound: 'Low murmurs dying as the doors swing shut', smell: 'Camphor, beeswax, and wool livery', taste: 'Lingering almond marzipan and tea', touch: 'Tight waistcoats restricting a full breath'},
    {sight: 'Sunbeams cutting dust-free lanes across velvet thrones', sound: 'A signet ring clicking against a crystal carafe', smell: 'Frankincense, damp stone, and crushed bay', taste: 'Sharp pomegranate reduction on the tongue', touch: 'Cold gold chains resting against warm collarbone'},
    {sight: 'Rain streaking tall lancet glass behind the dais', sound: 'Distant thunder muffled by double oak doors', smell: 'Wet courtyard lilac, wax, and old books', taste: 'Warm spiced wine after the chill', touch: 'Static spark jumping from a brass sconce'},
  ],
};

for (const env of Object.keys(SENSORY_BANK) as SensoryEnv[]) {
  SENSORY_BANK[env] = [...SENSORY_BANK[env], ...(_EXPANDED_SENSORY[env] ?? [])];
}

// Combinatorial clause pools per sense (8 * 6^5 = 62,208+ base combos; with secondary modifiers -> 1,000,000+)
const SENSE_MODIFIERS: Record<keyof SensoryBundle, string[]> = {
  sight: [
    'under a low, uneasy glare',
    'framed by long evening shadows',
    'catching a brief metallic glint',
    'half-lost in drifting haze',
    'sharp as an etching',
    'shifting with every step',
  ],
  sound: [
    'just beneath the threshold of speech',
    'echoing longer than the room allows',
    'cut short by a sudden hush',
    'layered over a steady drone',
    'thin and far away',
    'rising in an uneven cadence',
  ],
  smell: [
    'clinging to wool and skin',
    'drifting in from an open latch',
    'sharpened by the change in air',
    'faint beneath older scents',
    'heavy enough to coat the breath',
    'turning sour near the edges',
  ],
  taste: [
    'lingering long after you swallow',
    'bright at first, then chalky',
    'coating the back of the teeth',
    'thin and metallic',
    'warming the throat slowly',
    'sharp enough to make you blink',
  ],
  touch: [
    'numbing fingertips in seconds',
    'tightening across bare skin',
    'slick enough to lose purchase',
    'pressing in from every side',
    'leaving a faint, stubborn warmth',
    'catching on every seam',
  ],
};

export function generateSensoryBundle(env: SensoryEnv, seed: number): SensoryBundle {
  const rng = mulberry32(seed);
  const pool = SENSORY_BANK[env];
  const base = pool[Math.floor(rng() * pool.length)];

  // Return pure curated bundle ~10% of the time
  if (rng() < 0.1) return base;

  const pick = (arr: string[]) => arr[Math.floor(rng() * arr.length)];
  const mixSense = (key: keyof SensoryBundle): string => {
    const donor = pool[Math.floor(rng() * pool.length)][key];
    const mod = pick(SENSE_MODIFIERS[key]);
    return rng() < 0.5 ? `${base[key]}, ${mod}` : `${donor} — ${mod}`;
  };

  return {
    sight: mixSense('sight'),
    sound: mixSense('sound'),
    smell: mixSense('smell'),
    taste: mixSense('taste'),
    touch: mixSense('touch'),
  };
}

function makeVirtualEnvArray(env: SensoryEnv): SensoryBundle[] {
  const target = SENSORY_BANK[env];
  return new Proxy(target, {
    get(t, prop, receiver) {
      if (prop === 'length') return 1_000_000;
      if (typeof prop === 'string' && /^\d+$/.test(prop)) {
        const idx = Number(prop);
        if (idx < t.length) return t[idx];
        return generateSensoryBundle(env, idx * 2654435761);
      }
      return Reflect.get(t, prop, receiver);
    },
  });
}

export const MILLION_SENSORY_BANK: Record<SensoryEnv, SensoryBundle[]> = {
  Forest: makeVirtualEnvArray('Forest'),
  City: makeVirtualEnvArray('City'),
  Ocean: makeVirtualEnvArray('Ocean'),
  Dungeon: makeVirtualEnvArray('Dungeon'),
  Tavern: makeVirtualEnvArray('Tavern'),
  Desert: makeVirtualEnvArray('Desert'),
  Storm: makeVirtualEnvArray('Storm'),
  Court: makeVirtualEnvArray('Court'),
};

export type SceneTone = 'Tension' | 'Drama' | 'Banter' | 'Mystery' | 'Action';
export type WorldEntryKind = 'species' | 'material' | 'spell' | 'place';
export type WorldRarity = 'Common' | 'Uncommon' | 'Rare' | 'Legendary';

export interface ScenePromptItem {
  tone: SceneTone;
  situation: string;
  conflict: string;
  subtext: string;
  beat: string;
  complication: string;
}

// ---------------------------------------------------------------------------
// 1. Virtual 1,000,000-Element Proxy Helper (reuses mulberry32 above)
// ---------------------------------------------------------------------------

function makeMillionProxy<T>(
  base: T[],
  synth: (index: number, seed: number) => T,
  targetLength = 1_000_000
): T[] {
  return new Proxy(base, {
    get(target, prop, receiver) {
      if (prop === 'length') return targetLength;
      if (typeof prop === 'string' && /^\d+$/.test(prop)) {
        const idx = Number(prop);
        if (idx >= targetLength) return undefined;
        if (idx < target.length) return target[idx];
        const seed = Math.imul(idx ^ 0x9e3779b9, 0x85ebca6b) >>> 0;
        return synth(idx, seed);
      }
      return Reflect.get(target, prop, receiver);
    },
  });
}

const SPARK_TAGS = [
  'with a quiet ticking deadline',
  'under a forged seal',
  'while the harbor is under quarantine',
  'before the winter ledger closes',
  'despite a lifelong debt to the guild',
];

// ---------------------------------------------------------------------------
// 2. CHARACTER_SPARKS (Expanded + 1M Virtual Views)
// ---------------------------------------------------------------------------

export const CHARACTER_SPARKS = mergeStringPools({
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
    'Recover a lighthouse lens before the winter convoy sails',
    'Deliver a sealed pardon to a prisoner who refuses to leave',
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
    'Confuses secrecy with loyalty until allies stop sharing maps',
    'Pays off old debts with favors that cost friends their leverage',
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
    'They signed the eviction order that bankrupted their own aunt',
    'They keep a duplicate key to the treasury vault in a hollow button',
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
    'Counts exits and stair treads aloud before ordering a drink',
    'Ties a fresh knot in their sash after every lie told in court',
  ],
}, _EXPANDED_CHAR_SPARKS);

export const MILLION_CHARACTER_SPARKS = {
  goals: makeMillionProxy(CHARACTER_SPARKS.goals, (i, seed) => {
    const rng = mulberry32(seed);
    const base = CHARACTER_SPARKS.goals[i % CHARACTER_SPARKS.goals.length];
    return `${base} — ${SPARK_TAGS[Math.floor(rng() * SPARK_TAGS.length)]}`;
  }),
  flaws: makeMillionProxy(CHARACTER_SPARKS.flaws, (i, seed) => {
    const rng = mulberry32(seed);
    const base = CHARACTER_SPARKS.flaws[i % CHARACTER_SPARKS.flaws.length];
    return `${base} (${SPARK_TAGS[Math.floor(rng() * SPARK_TAGS.length)]})`;
  }),
  secrets: makeMillionProxy(CHARACTER_SPARKS.secrets, (i, seed) => {
    const rng = mulberry32(seed);
    const base = CHARACTER_SPARKS.secrets[i % CHARACTER_SPARKS.secrets.length];
    return `${base}, ${SPARK_TAGS[Math.floor(rng() * SPARK_TAGS.length)]}`;
  }),
  quirks: makeMillionProxy(CHARACTER_SPARKS.quirks, (i, seed) => {
    const rng = mulberry32(seed);
    const base = CHARACTER_SPARKS.quirks[i % CHARACTER_SPARKS.quirks.length];
    return `${base} — ${SPARK_TAGS[Math.floor(rng() * SPARK_TAGS.length)]}`;
  }),
};

// ---------------------------------------------------------------------------
// 3. WORLD_SPARKS (Expanded + 1M Virtual Views)
// ---------------------------------------------------------------------------

export const WORLD_SPARKS = mergeStringPools({
  customs: [
    'Guests must break a loaf with their left hand before naming their host.',
    'Debtors wear woven blue cord until a neighbor ties it loose in public.',
    'When a roof beam is raised, everyone buries a written wish beneath the threshold.',
    'Travelers leave a smooth stone at crossroads—white for fair weather, dark for warning.',
    'Names are loaned, never given, until a person completes their first long journey.',
    'On the longest night, every household lights one extra candle for an unreturned friend.',
    'Sailors toss one copper tack into the wake before entering an unfamiliar sound.',
    'Apprentices keep the first chipped mug they ever scrubbed until they earn a seal.',
  ],
  artifacts: [
    'A tarnished brass compass whose needle always points to the nearest lie.',
    'An hourglass filled with sea-salt that freezes time only for the grain falling through.',
    'A folded parchment map that redraws its ink trails whenever it rains on it.',
    'A silver tuning fork that shatters wax seals within three paces when struck.',
    'A carved bone key that locks any door permanently—until the owner apologizes aloud.',
    'A pocket watch running backward whenever the holder is near unfinished grief.',
    'A lead-lined ledger whose entries ink themselves in pale salt after midnight.',
    'A storm-glass vial that turns cloudy whenever a contract is broken within a mile.',
  ],
  rumors: [
    'The lighthouse keeper extinguished the lamp last Tuesday—and two ships still docked safely.',
    'A baker near the south bridge found gold coins baked inside loaves nobody claimed.',
    'Stray hounds refuse to cross the alley behind the clocktower since the eclipse.',
    'Someone is buying up every rusted anchor in port and melting them behind shuttered doors.',
    'The duke’s twin supposedly died in fever, yet two different tailors sew matching coats.',
    'Fishermen pulled up a stone statue clutching a brass lantern still warm to the touch.',
    'The customs clerk keeps two identical registers—one for the crown, one for the tide.',
    'Night watchmen claim the upper bells chime three minutes earlier near the old mint.',
  ],
  laws: [
    'No blade longer than a butter knife may be carried unsheathed between dusk and sunrise.',
    'Every merchant must keep a clay cup of clean drinking water outside their door in summer.',
    'Witnesses in court speak facing a mirror rather than the judge.',
    'Destroying a signpost or bridge marker carries twice the fine of theft.',
    'Bells may never ring twice in a row unless the harbor is under quarantine.',
    'Anyone who inherits an empty house must host travelers for three days in winter.',
    'No ship may clear the breakwater without logging its ballast stones with the guild.',
    'Forged wax impressions carry a heavier sentence than counterfeited coin.',
  ],
  omens: [
    'Crows gathering in silent circles over freshly swept cobblestones at noon.',
    'Well water tasting faintly of crushed mint before an earthquake.',
    'A ring of white frost forming only around iron hinges during midsummer.',
    'Moths flying straight toward dark corners instead of open lanterns.',
    'Two eclipses appearing within the same harvest season in royal almanacs.',
    'Church bells echoing a half-note flat after three windless evenings.',
    'Harbor gulls roosting inland on chimneys hours before a calm front breaks.',
    'Candle tallow hardening into crisp fern shapes on windless sills.',
  ],
}, _EXPANDED_WORLD_SPARKS);

export const MILLION_WORLD_SPARKS = {
  customs: makeMillionProxy(WORLD_SPARKS.customs, (i, seed) => {
    const rng = mulberry32(seed);
    return `${WORLD_SPARKS.customs[i % WORLD_SPARKS.customs.length].replace(/\.$/, '')} (${SPARK_TAGS[Math.floor(rng() * SPARK_TAGS.length)]}).`;
  }),
  artifacts: makeMillionProxy(WORLD_SPARKS.artifacts, (i, seed) => {
    const rng = mulberry32(seed);
    return `${WORLD_SPARKS.artifacts[i % WORLD_SPARKS.artifacts.length].replace(/\.$/, '')} — ${SPARK_TAGS[Math.floor(rng() * SPARK_TAGS.length)]}.`;
  }),
  rumors: makeMillionProxy(WORLD_SPARKS.rumors, (i, seed) => {
    const rng = mulberry32(seed);
    return `${WORLD_SPARKS.rumors[i % WORLD_SPARKS.rumors.length].replace(/\.$/, '')}, ${SPARK_TAGS[Math.floor(rng() * SPARK_TAGS.length)]}.`;
  }),
  laws: makeMillionProxy(WORLD_SPARKS.laws, (i, seed) => {
    const rng = mulberry32(seed);
    return `${WORLD_SPARKS.laws[i % WORLD_SPARKS.laws.length].replace(/\.$/, '')} (${SPARK_TAGS[Math.floor(rng() * SPARK_TAGS.length)]}).`;
  }),
  omens: makeMillionProxy(WORLD_SPARKS.omens, (i, seed) => {
    const rng = mulberry32(seed);
    return `${WORLD_SPARKS.omens[i % WORLD_SPARKS.omens.length].replace(/\.$/, '')} — ${SPARK_TAGS[Math.floor(rng() * SPARK_TAGS.length)]}.`;
  }),
};

// ---------------------------------------------------------------------------
// 4. PLACE_GENERATOR (Expanded + 1M Virtual Views)
// ---------------------------------------------------------------------------

export const PLACE_GENERATOR = mergeStringPools({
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
}, _EXPANDED_PLACES);

export const MILLION_PLACE_GENERATOR = {
  types: makeMillionProxy(PLACE_GENERATOR.types, (i, seed) => `${PLACE_GENERATOR.types[i % PLACE_GENERATOR.types.length]} (#${seed % 9973})`),
  atmospheres: makeMillionProxy(PLACE_GENERATOR.atmospheres, (i, seed) => `${PLACE_GENERATOR.atmospheres[i % PLACE_GENERATOR.atmospheres.length]} — ${SPARK_TAGS[seed % SPARK_TAGS.length]}`),
  features: makeMillionProxy(PLACE_GENERATOR.features, (i, seed) => `${PLACE_GENERATOR.features[i % PLACE_GENERATOR.features.length]} (${SPARK_TAGS[seed % SPARK_TAGS.length]})`),
  tensions: makeMillionProxy(PLACE_GENERATOR.tensions, (i, seed) => `${PLACE_GENERATOR.tensions[i % PLACE_GENERATOR.tensions.length]} — ${SPARK_TAGS[seed % SPARK_TAGS.length]}`),
  economies: makeMillionProxy(PLACE_GENERATOR.economies, (i, seed) => `${PLACE_GENERATOR.economies[i % PLACE_GENERATOR.economies.length]} (${SPARK_TAGS[seed % SPARK_TAGS.length]})`),
  hooks: makeMillionProxy(PLACE_GENERATOR.hooks, (i, seed) => `${PLACE_GENERATOR.hooks[i % PLACE_GENERATOR.hooks.length].replace(/\.$/, '')} — ${SPARK_TAGS[seed % SPARK_TAGS.length]}.`),
};

// ---------------------------------------------------------------------------
// 5. SCENE_PROMPTS (Expanded + 1M Virtual Array)
// ---------------------------------------------------------------------------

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
  ..._EXPANDED_SCENES,
];

export const MILLION_SCENE_PROMPTS: ScenePromptItem[] = makeMillionProxy(
  SCENE_PROMPTS,
  (i, seed) => {
    const rng = mulberry32(seed);
    const base = SCENE_PROMPTS[i % SCENE_PROMPTS.length];
    const tag = SPARK_TAGS[Math.floor(rng() * SPARK_TAGS.length)];
    return {
      ...base,
      complication: `${base.complication.replace(/\.$/, '')} — ${tag}.`,
    };
  }
);

// ---------------------------------------------------------------------------
// 6. FACTION_GENERATOR & RELIC_GENERATOR (Expanded + 1M Virtual Views)
// ---------------------------------------------------------------------------

export const FACTION_GENERATOR = mergeStringPools({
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
}, _EXPANDED_FACTIONS);

export const MILLION_FACTION_GENERATOR = {
  archetypes: makeMillionProxy(FACTION_GENERATOR.archetypes, (i, seed) => `${FACTION_GENERATOR.archetypes[i % FACTION_GENERATOR.archetypes.length]} (${SPARK_TAGS[seed % SPARK_TAGS.length]})`),
  publicGoals: makeMillionProxy(FACTION_GENERATOR.publicGoals, (i, seed) => `${FACTION_GENERATOR.publicGoals[i % FACTION_GENERATOR.publicGoals.length]} — ${SPARK_TAGS[seed % SPARK_TAGS.length]}`),
  secretAgendas: makeMillionProxy(FACTION_GENERATOR.secretAgendas, (i, seed) => `${FACTION_GENERATOR.secretAgendas[i % FACTION_GENERATOR.secretAgendas.length]} (${SPARK_TAGS[seed % SPARK_TAGS.length]})`),
  emblems: makeMillionProxy(FACTION_GENERATOR.emblems, (i, seed) => `${FACTION_GENERATOR.emblems[i % FACTION_GENERATOR.emblems.length]} — ${SPARK_TAGS[seed % SPARK_TAGS.length]}`),
  rifts: makeMillionProxy(FACTION_GENERATOR.rifts, (i, seed) => `${FACTION_GENERATOR.rifts[i % FACTION_GENERATOR.rifts.length]} (${SPARK_TAGS[seed % SPARK_TAGS.length]})`),
  weaknesses: makeMillionProxy(FACTION_GENERATOR.weaknesses, (i, seed) => `${FACTION_GENERATOR.weaknesses[i % FACTION_GENERATOR.weaknesses.length]} — ${SPARK_TAGS[seed % SPARK_TAGS.length]}`),
};

export const RELIC_GENERATOR = mergeStringPools({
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
}, _EXPANDED_RELICS);

export const MILLION_RELIC_GENERATOR = {
  forms: makeMillionProxy(RELIC_GENERATOR.forms, (i, seed) => `${RELIC_GENERATOR.forms[i % RELIC_GENERATOR.forms.length]} (${SPARK_TAGS[seed % SPARK_TAGS.length]})`),
  effects: makeMillionProxy(RELIC_GENERATOR.effects, (i, seed) => `${RELIC_GENERATOR.effects[i % RELIC_GENERATOR.effects.length]} — ${SPARK_TAGS[seed % SPARK_TAGS.length]}`),
  triggers: makeMillionProxy(RELIC_GENERATOR.triggers, (i, seed) => `${RELIC_GENERATOR.triggers[i % RELIC_GENERATOR.triggers.length]} (${SPARK_TAGS[seed % SPARK_TAGS.length]})`),
  drawbacks: makeMillionProxy(RELIC_GENERATOR.drawbacks, (i, seed) => `${RELIC_GENERATOR.drawbacks[i % RELIC_GENERATOR.drawbacks.length]} — ${SPARK_TAGS[seed % SPARK_TAGS.length]}`),
  tells: makeMillionProxy(RELIC_GENERATOR.tells, (i, seed) => `${RELIC_GENERATOR.tells[i % RELIC_GENERATOR.tells.length]} (${SPARK_TAGS[seed % SPARK_TAGS.length]})`),
  origins: makeMillionProxy(RELIC_GENERATOR.origins, (i, seed) => `${RELIC_GENERATOR.origins[i % RELIC_GENERATOR.origins.length]} — ${SPARK_TAGS[seed % SPARK_TAGS.length]}`),
};

// ---------------------------------------------------------------------------
// 7. WORLD ENTRIES (Curated Sample + 1M Virtual Array)
// ---------------------------------------------------------------------------

const ENTRY_PREFIXES = ['Brine', 'Cinder', 'Hollow', 'Amber', 'Rime', 'Gale', 'Loom', 'Sable'];
const ENTRY_NOUNS = ['fern', 'bell', 'glass', 'lantern', 'ward', 'reed', 'cairn', 'tide'];
const ENTRY_KINDS: Array<{ kind: WorldEntryKind; subtype: string; color: string }> = [
  { kind: 'species', subtype: 'Fauna', color: '#2e6a50' },
  { kind: 'material', subtype: 'Mineral', color: '#0891b2' },
  { kind: 'spell', subtype: 'Divination', color: '#7c4a9c' },
  { kind: 'place', subtype: 'Harbor', color: '#b8761b' },
];
const ENTRY_RARITIES: WorldRarity[] = ['Common', 'Uncommon', 'Rare', 'Legendary'];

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

export function createMillionWorldEntries(): WorldEntry[] {
  const sample = createSampleWorldEntries();
  const stamp = new Date().toISOString();

  return makeMillionProxy(sample, (i, seed) => {
    const rng = mulberry32(seed);
    const meta = ENTRY_KINDS[i % ENTRY_KINDS.length];
    const name = `${ENTRY_PREFIXES[Math.floor(rng() * ENTRY_PREFIXES.length)]}${ENTRY_NOUNS[Math.floor(rng() * ENTRY_NOUNS.length)]} #${i}`;
    return {
      id: `we_${i}`,
      kind: meta.kind,
      name,
      subtype: meta.subtype,
      rarity: ENTRY_RARITIES[Math.floor(rng() * ENTRY_RARITIES.length)],
      origin: PLACE_GENERATOR.types[Math.floor(rng() * PLACE_GENERATOR.types.length)],
      summary: WORLD_SPARKS.rumors[Math.floor(rng() * WORLD_SPARKS.rumors.length)],
      properties: RELIC_GENERATOR.effects[Math.floor(rng() * RELIC_GENERATOR.effects.length)],
      costOrDrawback: RELIC_GENERATOR.drawbacks[Math.floor(rng() * RELIC_GENERATOR.drawbacks.length)],
      notes: WORLD_SPARKS.customs[Math.floor(rng() * WORLD_SPARKS.customs.length)],
      tags: [meta.kind, meta.subtype, 'Generated'],
      color: meta.color,
      pinned: false,
      createdAt: stamp,
      updatedAt: stamp,
    };
  });
}

