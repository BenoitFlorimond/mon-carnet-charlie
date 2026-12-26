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
  "Bouilloire de Charlie",
  "Sac de couchage de Charlie",
  "Pelle de Charlie"
];

export const hollywoodAccessories = accessories.filter((name) =>
  !['Appareil photo de Félicie', 'Jumelles de Pouah'].includes(name),
);

export const books = {
  "magic": {
    "title": "Le Livre magique",
    "short": "Le Livre magique",
    "color": "#c83843",
    "symbol": "✧",
    "scenes": sceneTitles,
    "note": "Les 12 scènes suivent l’ordre de l’édition anglaise. Certains titres sont traduits. Ajoute les défis propres à ton édition."
  },
  "hollywood": {
    "title": "Charlie à Hollywood — Édition 1993",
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
    "note": "Édition française Gründ, 1993 (ISBN 9782700041156). Quatre objets attestés : clé, os, parchemin et bobine de film. Les titres sont traduits de l’anglais. Les défis supplémentaires sont à compléter."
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
    "note": "Édition française Gründ, 1987 (ISBN 9782700041101). Charlie et son équipement perdu uniquement. Les titres sont traduits de l’anglais ; six objets restent à préciser selon ton exemplaire."
  }
};

// Bibliographic catalog entries are separate from the verified search templates.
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
  ['expo-2006', 'La Grande Expo', 2006, '9782700013863'],
  ['secret-2009', 'Le Carnet secret', 2009, '9782700027631'],
];

for (const [id, title, year, isbn] of editions) {
  const existing = Object.hasOwn(books, id);
  books[id] = {
    title: title + ' — Édition ' + year,
    short: title + ' (' + year + ')',
    color: '#496d75', symbol: '▤',
    scenes: ['Double page 1'],
    note: 'Liste des recherches non vérifiée pour cette édition. Tu peux ajouter tes doubles pages et tes éléments à partir de ton livre.',
    ...books[id],
    album: title, year, isbn, manual: !existing,
  };
}
export const legacyBookIds = ['magic', 'hollywood', 'original'];
export const bookIds = editions.map(([id]) => id);
