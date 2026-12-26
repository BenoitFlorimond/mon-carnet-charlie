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

export const bookIds = Object.keys(books);
