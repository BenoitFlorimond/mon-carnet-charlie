// French edition catalog. Display strings remain in French.
export const characters = [
  "Charlie",
  "Félicie",
  "Pouah",
  "Le mage Blanchebarbe",
  "Ouaf"
];

const wonderSceneTitles = [
  "Il était une fois…",
  "La bataille de fruits",
  "Le monde des jeux",
  "Le pays des jouets",
  "Frissons nocturnes",
  "La fabrique de gâteaux",
  "La joute musicale",
  "Le marais de Pouah",
  "La ville des clowns",
  "Le jardin aux mille fleurs",
  "Les couloirs du temps",
  "Le pays des Ouaf"
];

// Reader-reported titles for the 1997 French edition only (issues #42, #45 and #56).
// Keep the other regional editions' provisional labels independent.
export const magicSceneTitleCorrections = [
  { number: 3, previous: wonderSceneTitles[2], title: "Échecs et maths" },
  { number: 11, previous: "Les corridors du temps", title: wonderSceneTitles[10] },
];
export const sceneTitles = wonderSceneTitles.map((title, index) =>
  magicSceneTitleCorrections.find(correction => correction.number === index + 1)?.title ?? title);

export const accessories = [
  "Clé de Charlie",
  "Appareil photo de Félicie",
  "Jumelles de Pouah",
  "Parchemin de Blanchebarbe",
  "Os de Ouaf"
];

export const originalExtras = [
  "Tasse de Charlie",
  "Tuba de Charlie",
  "Jumelles de Charlie",
  "Bouilloire de Charlie"
];

export const hollywoodAccessories = accessories.filter((name) =>
  !['Appareil photo de Félicie', 'Jumelles de Pouah'].includes(name),
);

export const books = {
  "magic": {
    "title": "Le Livre magique — Édition 1997",
    "short": "Le Livre magique (1997)",
    "color": "#c83843",
    "symbol": "✧",
    "scenes": sceneTitles,
    "note": "Les titres des doubles pages 3 et 11 ont été corrigés d’après les demandes concernant cette édition. Les autres restent des repères provisoires. La liste de recherches reste partielle : vérifie-la dans ton exemplaire."
  },
  "hollywood": {
    "title": "À Hollywood — Édition 1993",
    "short": "À Hollywood (1993)",
    "color": "#325a84",
    "symbol": "▣",
    "scenes": [
      "Un rêve devenu réalité",
      "Chut ! On tourne un film muet",
      "La guerre de Troie",
      "La Légion étrangère",
      "Chants et danses",
      "Ali Baba et les quarante voleurs",
      "Le Far West",
      "Les mousquetaires",
      "Dinosaures, astronautes et monstres",
      "Robin des Bois",
      "La sortie des stars",
      "Charlie : la comédie musicale"
    ],
    "note": "Édition Gründ de 1993. Repères de scènes d’après l’édition anglaise ; recherches partielles à confirmer dans ton exemplaire, notamment les accessoires et défis supplémentaires."
  },
  "original": {
    "title": "Où est Charlie ? — Édition 1987",
    "short": "L’original (1987)",
    "color": "#b47b25",
    "symbol": "◉",
    "scenes": [
      "En ville",
      "À la plage",
      "Les pistes de ski",
      "Au camping",
      "À la gare",
      "À l’aéroport",
      "Le stade",
      "Au musée",
      "En mer",
      "Le parc safari",
      "Le grand magasin",
      "La fête foraine"
    ],
    "note": "Édition Gründ de 1987. Charlie perd un objet par scène. Les quatre premiers objets sont des repères issus d’éditions anglaises ; les autres restent à préciser. Les titres et objets exacts de cette édition française sont à confirmer."
  }
};

// Scene labels describe the settings rather than claiming exact printed French titles.
const timeScenes = [
  'La préhistoire', 'Les pyramides d’Égypte', 'La Rome antique',
  'Les Vikings', 'Les croisades', 'Un samedi au Moyen Âge',
  'Les Aztèques', 'Le Japon ancien', 'Les pirates', 'Un bal à Paris',
  'La ruée vers l’or', 'Le futur'
];
const fantasticScenes = [
  'Les gourmands', 'Les moines qui se battent', 'Les tapis volants',
  'Les jeux de ballon', 'Les nains rouges', 'Les monstres',
  'Les combats dans la forêt', 'Les plongeurs', 'Les chevaliers et le drapeau magique',
  'Les géants', 'Les chasseurs souterrains', 'Le pays des Charlie'
];
const partialNote = 'Repères de scènes d’après les éditions anglaises, pas les titres imprimés exacts. Recherches de base à confirmer et compléter dans ton exemplaire.';
Object.assign(books, {
  'original-1998': { scenes: books.original.scenes, targets: 'revised-original', note: partialNote },
  'time-1988': { scenes: timeScenes, targets: 'original-time', note: partialNote },
  'time-1998': { scenes: timeScenes, targets: 'revised', note: partialNote },
  'fantastic-1989': { scenes: fantasticScenes, targets: 'original-fantastic', note: partialNote },
  'fantastic-1998': { scenes: fantasticScenes, targets: 'revised', note: partialNote },
  'hollywood-1998': { scenes: books.hollywood.scenes, targets: 'revised-hollywood', note: partialNote },
  'secret-2009': { scenes: Array.from({ length: 7 }, (_, i) => 'Recherche ' + (i + 1)), targets: 'paper', note: 'Sept recherches d’après la description de cette édition ; titres non vérifiés. Charlie, ses amis et une feuille perdue sont les principales recherches. Complète selon ton exemplaire.' },
});

// Shared classic scene descriptions, already audited in catalog-audit.md.
// ISBN-specific starter profiles: the modern classic series publisher
// describes the five recurring travellers and their belongings on core
// scenes. See docs/english-target-audit.md for ISBN evidence and limitations.
// Only source-supported recurring targets are seeded, not bonus checklists.
const englishTemplates = {
  original: { scenes: books.original.scenes, targets: 'english-core' },
  time: { scenes: timeScenes, targets: 'english-core' },
  fantastic: { scenes: fantasticScenes, targets: 'english-scroll' },
  hollywood: { scenes: books.hollywood.scenes, targets: 'english-core' },
  wonder: { scenes: wonderSceneTitles, targets: 'english-core' },
  paper: { scenes: books['secret-2009'].scenes, targets: 'english-paper' },
};
// One standard UK and one US paperback ISBN per verified classic adventure.
// The refreshed US editions contain different bonus searches; keep progress
// independently keyed by ISBN, while sharing the common starter definitions.
export const englishTargetProfiles = {
  'uk-original-2007': { lostTravelItem: true },
  'uk-time-2007': {},
  'uk-fantastic-2007': { scroll: true },
  'uk-hollywood-2007': {},
  'uk-wonder-2007': {},
  'uk-paper-2010': { paper: true },
  'us-original-2019': { lostTravelItem: true },
  'us-time-2019': {},
  'us-fantastic-2019': { scroll: true },
  'us-hollywood-2020': {},
  'us-wonder-2020': {},
  'us-paper-2020': { paper: true },
};
const englishEditions = [
  ['uk-original-2007', "Where's Wally?", 2007, '9781406305890', 'GB', 'original'],
  ['uk-time-2007', "Where's Wally Now?", 2007, '9781406305869', 'GB', 'time'],
  ['uk-fantastic-2007', "Where's Wally? The Fantastic Journey", 2007, '9781406305876', 'GB', 'fantastic'],
  ['uk-hollywood-2007', "Where's Wally? In Hollywood", 2007, '9781406305883', 'GB', 'hollywood'],
  ['uk-wonder-2007', "Where's Wally? The Wonder Book", 2007, '9781406305906', 'GB', 'wonder'],
  ['uk-paper-2010', "Where's Wally? The Incredible Paper Chase", 2010, '9781406323214', 'GB', 'paper'],
  ['us-original-2019', "Where's Waldo?", 2019, '9781536210651', 'US', 'original'],
  ['us-time-2019', "Where's Waldo Now?", 2019, '9781536210668', 'US', 'time'],
  ['us-fantastic-2019', "Where's Waldo? The Fantastic Journey", 2019, '9781536210972', 'US', 'fantastic'],
  ['us-hollywood-2020', "Where's Waldo? In Hollywood", 2020, '9781536213065', 'US', 'hollywood'],
  ['us-wonder-2020', "Where's Waldo? The Wonder Book", 2020, '9781536213089', 'US', 'wonder'],
  ['us-paper-2020', "Where's Waldo? The Incredible Paper Chase", 2020, '9781536215106', 'US', 'paper'],
];
for (const [id, , , , region, template] of englishEditions) {
  books[id] = { ...englishTemplates[template], template, region, note: partialNote,
    protagonist: region === 'US' ? 'Waldo' : 'Wally' };
}

// Bibliographic catalog entries are separate from the partial search templates.
// Locally drawn edition thumbnails are presentation only, not book covers.
const editions = [
  ['original', 'Où est Charlie ?', 1987, '9782700041101'],
  ['original-1998', 'Où est Charlie ?', 1998, '9782700041248'],
  ['time-1988', 'Charlie remonte le temps', 1988, '9782700041118'],
  ['time-1998', 'Charlie remonte le temps', 1998, '9782700041255'],
  ['fantastic-1989', 'Le Voyage fantastique', 1989, '9782700041125'],
  ['fantastic-1998', 'Le Voyage fantastique', 1998, '9782700041262'],
  ['hollywood', 'À Hollywood', 1993, '9782700041156'],
  ['hollywood-1998', 'À Hollywood', 1998, '9782700041279'],
  ['magic', 'Le Livre magique', 1997, '9782700041170'],
  ['expo-2006', 'La Grande Expo !', 2006, '9782700013863'],
  ['secret-2009', 'Le Carnet secret', 2009, '9782700027631'],
];

editions.push(...englishEditions);

// Stable album families connect regional and revised editions without changing
// their individual identifiers or saved progress.
const frenchFamilies = {
  original: 'original', 'original-1998': 'original',
  'time-1988': 'time', 'time-1998': 'time',
  'fantastic-1989': 'fantastic', 'fantastic-1998': 'fantastic',
  hollywood: 'hollywood', 'hollywood-1998': 'hollywood',
  magic: 'wonder', 'secret-2009': 'paper',
};

for (const [id, title, year, isbn, region] of editions) {
  const existing = Object.hasOwn(books, id);
  books[id] = {
    title: title + ' — Édition ' + year,
    short: title + ' (' + year + ')',
    color: '#496d75', symbol: '▤',
    scenes: ['Double page 1'],
    note: 'Ordre et nombre des recherches non vérifiés pour cette édition. Ajoute les pages et éléments d’après ton exemplaire.',
    ...books[id],
    family: books[id]?.template ?? frenchFamilies[id] ?? id,
    album: title, year, isbn, language: region ? 'en' : 'fr', manual: !existing,
    icon: id === 'expo-2006' ? null : './assets/book-icons/' + id + '.svg',
  };
}
export const legacyBookIds = ['magic', 'hollywood', 'original'];
// Retired editions remain known to storage and sync so existing finds survive,
// but are no longer selectable in the catalog or the personal library.
export const retiredBookIds = ['expo-2006'];
export const bookIds = editions.map(([id]) => id).filter(id => !retiredBookIds.includes(id));
