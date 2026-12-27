// French edition catalog. Display strings remain in French.
export const characters = [
  "Charlie",
  "Félicie",
  "Pouah",
  "Le mage Blanchebarbe",
  "Ouaf"
];

export const sceneTitles = [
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
    "note": "Les 12 scènes sont repérées par des descriptions françaises de l’édition anglaise, pas par les titres imprimés exacts. La liste de recherches reste partielle : vérifie-la dans ton exemplaire."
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

for (const [id, title, year, isbn] of editions) {
  const existing = Object.hasOwn(books, id);
  books[id] = {
    title: title + ' — Édition ' + year,
    short: title + ' (' + year + ')',
    color: '#496d75', symbol: '▤',
    scenes: ['Double page 1'],
    note: 'Ordre et nombre des recherches non vérifiés pour cette édition. Ajoute les pages et éléments d’après ton exemplaire.',
    ...books[id],
    album: title, year, isbn, language: 'fr', manual: !existing,
    icon: id === 'expo-2006' ? null : './assets/book-icons/' + id + '.svg',
  };
}
export const legacyBookIds = ['magic', 'hollywood', 'original'];
// Retired editions remain known to storage and sync so existing finds survive,
// but are no longer selectable in the catalog or the personal library.
export const retiredBookIds = ['expo-2006'];
export const bookIds = editions.map(([id]) => id).filter(id => !retiredBookIds.includes(id));
