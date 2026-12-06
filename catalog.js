// `aliases` are exact alternative names for that one record only: a search finds
// the record when the whole query equals an alias (case and accents ignored).
// A whole-ingredient alias never stands for its flour or other derivative, and
// names that can mean several ingredients (e.g. "gram flour") are left out.
const catalog = [
  {
    "id": "peanuts",
    "en": "Peanuts",
    "it": "Arachidi",
    "category": "",
    "image": "assets/peanuts.png"
  },
  {
    "id": "sesame",
    "en": "Sesame",
    "it": "Sesamo",
    "category": "",
    "image": "assets/sesame.png"
  },
  {
    "id": "milk",
    "en": "Milk",
    "it": "Latte",
    "category": "",
    "image": "assets/milk.png"
  },
  {
    "id": "eggs",
    "en": "Eggs",
    "it": "Uova",
    "category": "",
    "image": "assets/eggs.png"
  },
  {
    "id": "wheat",
    "en": "Wheat",
    "it": "Grano",
    "category": "",
    "image": "assets/wheat.png"
  },
  {
    "id": "soy",
    "en": "Soy",
    "it": "Soia",
    "category": "",
    "image": "assets/soy.png"
  },
  {
    "id": "tree-nuts",
    "en": "Tree nuts",
    "it": "Frutta a guscio",
    "category": "",
    "image": "assets/tree-nuts.png"
  },
  {
    "id": "fish",
    "en": "Fish",
    "it": "Pesce",
    "category": "",
    "image": "assets/fish.png"
  },
  {
    "id": "crustaceans",
    "en": "Crustaceans",
    "it": "Crostacei",
    "category": "",
    "image": "assets/crustaceans.png"
  },
  {
    "id": "molluscs",
    "en": "Molluscs",
    "it": "Molluschi",
    "category": "",
    "image": "assets/molluscs.png"
  },
  {
    "id": "celery",
    "en": "Celery",
    "it": "Sedano",
    "category": "",
    "image": "assets/celery.png"
  },
  {
    "id": "mustard",
    "en": "Mustard",
    "it": "Senape",
    "category": "",
    "image": "assets/mustard.png"
  },
  {
    "id": "lupin",
    "en": "Lupin",
    "it": "Lupini",
    "category": "",
    "image": "assets/lupin.png"
  },
  {
    "id": "sulphites",
    "en": "Sulphites",
    "it": "Solfiti",
    "category": "",
    "image": "assets/sulphites.png"
  },
  {
    "id": "chickpeas",
    "en": "Chickpeas",
    "it": "Ceci",
    "aliases": ["garbanzo", "garbanzos", "garbanzo bean", "garbanzo beans", "cece"],
    "category": "",
    "image": "assets/chickpeas.png"
  },
  {
    "id": "chickpea-flour",
    "en": "Chickpea flour",
    "it": "Farina di ceci",
    "aliases": ["besan", "garbanzo flour", "garbanzo bean flour"],
    "category": "",
    "image": "assets/chickpea-flour.png"
  },
  {
    "id": "peas",
    "en": "Peas",
    "it": "Piselli",
    "category": "",
    "image": "assets/peas.png"
  },
  {
    "id": "lentils",
    "en": "Lentils",
    "it": "Lenticchie",
    "category": "",
    "image": "assets/lentils.png"
  },
  {
    "id": "fava-beans",
    "en": "Fava beans",
    "it": "Fave",
    "category": "",
    "image": "assets/fava-beans.png"
  },
  {
    "id": "kidney-beans",
    "en": "Kidney beans",
    "it": "Fagioli rossi",
    "category": "",
    "image": "assets/kidney-beans.png"
  },
  {
    "id": "black-beans",
    "en": "Black beans",
    "it": "Fagioli neri",
    "category": "",
    "image": "assets/black-beans.png"
  },
  {
    "id": "cannellini-beans",
    "en": "Cannellini beans",
    "it": "Fagioli cannellini",
    "category": "",
    "image": "assets/cannellini-beans.png"
  },
  {
    "id": "almond",
    "en": "Almonds",
    "it": "Mandorle",
    "category": "tree-nuts",
    "image": "assets/almond.png"
  },
  {
    "id": "hazelnut",
    "en": "Hazelnuts",
    "it": "Nocciole",
    "category": "tree-nuts",
    "image": "assets/hazelnut.png"
  },
  {
    "id": "walnut",
    "en": "Walnuts",
    "it": "Noci",
    "category": "tree-nuts",
    "image": "assets/walnut.png"
  },
  {
    "id": "cashew",
    "en": "Cashews",
    "it": "Anacardi",
    "category": "tree-nuts",
    "image": "assets/cashew.png"
  },
  {
    "id": "pistachio",
    "en": "Pistachios",
    "it": "Pistacchi",
    "category": "tree-nuts",
    "image": "assets/pistachio.png"
  },
  {
    "id": "pecan",
    "en": "Pecans",
    "it": "Noci pecan",
    "category": "tree-nuts",
    "image": "assets/pecan.png"
  },
  {
    "id": "brazil-nut",
    "en": "Brazil nuts",
    "it": "Noci del Brasile",
    "category": "tree-nuts",
    "image": "assets/brazil-nut.png"
  },
  {
    "id": "macadamia",
    "en": "Macadamia nuts",
    "it": "Noci di macadamia",
    "category": "tree-nuts",
    "image": "assets/macadamia.png"
  },
  {
    "id": "shrimp",
    "en": "Shrimp / prawns",
    "it": "Gamberi",
    "category": "crustaceans",
    "image": "assets/shrimp.png"
  },
  {
    "id": "crab",
    "en": "Crab",
    "it": "Granchio",
    "category": "crustaceans",
    "image": "assets/crab.png"
  },
  {
    "id": "lobster",
    "en": "Lobster",
    "it": "Astice",
    "category": "crustaceans",
    "image": "assets/lobster.png"
  },
  {
    "id": "crayfish",
    "en": "Crayfish",
    "it": "Gamberi di fiume",
    "category": "crustaceans",
    "image": "assets/crayfish.png"
  },
  {
    "id": "mussels",
    "en": "Mussels",
    "it": "Cozze",
    "category": "molluscs",
    "image": "assets/mussels.png"
  },
  {
    "id": "clams",
    "en": "Clams",
    "it": "Vongole",
    "category": "molluscs",
    "image": "assets/clams.png"
  },
  {
    "id": "oysters",
    "en": "Oysters",
    "it": "Ostriche",
    "category": "molluscs",
    "image": "assets/oysters.png"
  },
  {
    "id": "squid",
    "en": "Squid",
    "it": "Calamari",
    "category": "molluscs",
    "image": "assets/squid.png"
  },
  {
    "id": "borlotti-beans",
    "en": "Borlotti beans",
    "it": "Fagioli borlotti",
    "category": "",
    "image": "assets/borlotti-beans.png"
  },
  {
    "id": "pinto-beans",
    "en": "Pinto beans",
    "it": "Fagioli pinto",
    "category": "",
    "image": "assets/pinto-beans.png"
  },
  {
    "id": "navy-beans",
    "en": "Navy beans",
    "it": "Fagioli bianchi piccoli",
    "category": "",
    "image": "assets/navy-beans.png"
  },
  {
    "id": "green-beans",
    "en": "Green beans",
    "it": "Fagiolini",
    "category": "",
    "image": "assets/green-beans.png"
  },
  {
    "id": "mung-beans",
    "en": "Mung beans",
    "it": "Fagioli mung",
    "category": "",
    "image": "assets/mung-beans.png"
  },
  {
    "id": "adzuki-beans",
    "en": "Adzuki beans",
    "it": "Fagioli azuki",
    "category": "",
    "image": "assets/adzuki-beans.png"
  },
  {
    "id": "black-eyed-peas",
    "en": "Black-eyed peas",
    "it": "Fagioli dall’occhio",
    "category": "",
    "image": "assets/black-eyed-peas.png"
  },
  {
    "id": "lima-beans",
    "en": "Lima beans",
    "it": "Fagioli di Lima",
    "category": "",
    "image": "assets/lima-beans.png"
  },
  {
    "id": "split-peas",
    "en": "Split peas",
    "it": "Piselli spezzati",
    "category": "",
    "image": "assets/split-peas.png"
  },
  {
    "id": "pea-protein",
    "en": "Pea protein",
    "it": "Proteine di pisello",
    "category": "",
    "image": "assets/pea-protein.png"
  },
  {
    "id": "pea-flour",
    "en": "Pea flour",
    "it": "Farina di piselli",
    "category": "",
    "image": "assets/pea-flour.png"
  },
  {
    "id": "lentil-flour",
    "en": "Lentil flour",
    "it": "Farina di lenticchie",
    "category": "",
    "image": "assets/lentil-flour.png"
  }
];

const legumeIDs = new Set(["chickpeas", "chickpea-flour", "peas", "lentils", "fava-beans", "kidney-beans", "black-beans", "cannellini-beans", "borlotti-beans", "pinto-beans", "navy-beans", "green-beans", "mung-beans", "adzuki-beans", "black-eyed-peas", "lima-beans", "split-peas", "pea-protein", "pea-flour", "lentil-flour"]);
