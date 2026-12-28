// Display-only illustrations, shared by regional editions. Unknown/custom
// objectives never acquire an inaccurate illustration.
const patterns = [
  /^(cle(?: de charlie)?|key|(?:wally|waldo)'s key)$/,
  /^(appareil photo(?: de felicie)?|camera|wenda's camera)$/,
  /^(jumelles(?: de (?:pouah|charlie))?|binoculars|odlaw's binoculars)$/,
  /^(parchemin(?: de blanchebarbe)?|scroll|(?:wizard )?whitebeard's scroll)$/,
  /^(os(?: de ouaf)?|bone|woof's bone)$/,
  /^(bobine de film|film reel)$/,
  /^(tasse(?: de charlie)?|mug|cup)$/,
  /^(tuba(?: de charlie)?|snorkel)$/,
  /^(bouilloire(?: de charlie)?|kettle)$/,
  /^(feuille du carnet secret|lost piece of paper|piece of paper|lost paper|sheet from the secret notebook)$/,
  /^(sac a dos|backpack|rucksack)$/,
  /^(loupe|magnifying glass)$/,
];
export function objectIconIndex(name) {
  const clean = String(name).normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[’‘]/g, "'").toLowerCase().trim();
  const index = patterns.findIndex(pattern => pattern.test(clean));
  return index < 0 ? null : index;
}
