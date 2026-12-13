// GENERAT din shared/ de scripts/sync-shared.mjs. Nu edita aici: editează shared/ și rulează scriptul.
// Cele 8 standuri ale festivalului, cu meniuri și programul scenelor. Prețurile sunt în bani.
// Le folosește serverul la seed și aplicația în modul offline.
import type { Category } from './types';

export interface SeedItem {
  section: string;
  name: string;
  description: string;
  price: number;
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  allergens: string[];
  prepMin: number;
  popular?: boolean;
  /** Poza produsului: id-ul ei pe images.unsplash.com (vezi shared/photos.ts). */
  photo: string;
}

export interface SeedVendor {
  id: string;
  name: string;
  category: Category;
  tagline: string;
  description: string;
  color: string;
  mapX: number;
  mapY: number;
  stations: number;
  /** Doar pentru simulare: cât de repede lucrează standul în realitate față de timpii declarați. */
  trueSpeed: number;
  /** Doar pentru simulare: cât de căutat e standul. */
  popularity: number;
  /** Poza de copertă a standului (id images.unsplash.com). */
  photo: string;
  items: SeedItem[];
}

const S = 'Băuturi';

export const SEED_VENDORS: SeedVendor[] = [
  {
    id: 'smash-lab',
    name: 'Patty Club',
    category: 'burgers',
    tagline: 'Smash burgeri pe plită, în chiflă brioche',
    description: 'Chiftele de vită presate pe plita încinsă, crocante pe margini. Cartofi tăiați gros și sosuri făcute în casă.',
    color: '#FF6B4A',
    mapX: 80,
    mapY: 245,
    stations: 3,
    trueSpeed: 1.25,
    popularity: 1.4,
    photo: 'photo-1568901346375-23c9450c58cd',
    items: [
      { section: 'Burgeri', name: 'Classic Smash', description: 'Două chiftele smash, cheddar, ceapă, castraveți murați, sosul casei.', price: 4800, kcal: 720, protein: 38, carbs: 42, fat: 44, allergens: ['gluten', 'lactoză', 'ou', 'muștar'], prepMin: 6, popular: true, photo: 'photo-1607013251379-e6eecfffe234' },
      { section: 'Burgeri', name: 'Double Bacon Smash', description: 'Două chiftele, bacon crocant, cheddar dublu, sos BBQ.', price: 5900, kcal: 980, protein: 52, carbs: 44, fat: 66, allergens: ['gluten', 'lactoză', 'ou'], prepMin: 7, photo: 'photo-1572802419224-296b0aeee0d9' },
      { section: 'Burgeri', name: 'Spicy Jalapeño', description: 'Chiftele smash, pepper jack, jalapeño, maioneză cu chipotle.', price: 5400, kcal: 810, protein: 40, carbs: 45, fat: 50, allergens: ['gluten', 'lactoză', 'ou'], prepMin: 6, photo: 'photo-1571091718767-18b5b1457add' },
      { section: 'Burgeri', name: 'Crispy Chicken', description: 'Pulpă de pui crocantă, salată coleslaw, sos de usturoi.', price: 5200, kcal: 760, protein: 36, carbs: 68, fat: 36, allergens: ['gluten', 'ou'], prepMin: 8, photo: 'photo-1705131186176-1c7cdb830815' },
      { section: 'Garnituri', name: 'Cartofi prăjiți', description: 'Cartofi tăiați gros, sare de mare.', price: 1800, kcal: 380, protein: 5, carbs: 48, fat: 18, allergens: [], prepMin: 4, photo: 'photo-1541592106381-b31e9677c0e5' },
      { section: 'Garnituri', name: 'Cartofi cu parmezan și trufe', description: 'Cartofi prăjiți, parmezan, ulei de trufe.', price: 2400, kcal: 460, protein: 10, carbs: 50, fat: 24, allergens: ['lactoză'], prepMin: 4, photo: 'photo-1647705195905-671a25be159d' },
      { section: S, name: 'Limonadă casei', description: 'Lămâie, mentă, sirop de soc.', price: 1600, kcal: 140, protein: 0, carbs: 34, fat: 0, allergens: [], prepMin: 1, photo: 'photo-1763379978357-482f322c93f5' },
      { section: S, name: 'Apă plată 0,5 l', description: '', price: 900, kcal: 0, protein: 0, carbs: 0, fat: 0, allergens: [], prepMin: 0.5, photo: 'photo-1523362628745-0c100150b504' },
    ],
  },
  {
    id: 'forno-450',
    name: 'Forno 450',
    category: 'pizza',
    tagline: 'Pizza napoletană din cuptor cu lemne',
    description: 'Aluat dospit 48 de ore, coaptă 90 de secunde la 450 de grade.',
    color: '#FFD66B',
    mapX: 111,
    mapY: 248,
    stations: 2,
    trueSpeed: 0.9,
    popularity: 1.2,
    photo: 'photo-1622880833523-7cf1c0bd4296',
    items: [
      { section: 'Pizza', name: 'Margherita', description: 'Sos de roșii San Marzano, fior di latte, busuioc.', price: 4500, kcal: 820, protein: 32, carbs: 110, fat: 26, allergens: ['gluten', 'lactoză'], prepMin: 5, popular: true, photo: 'photo-1574071318508-1cdbab80d002' },
      { section: 'Pizza', name: 'Diavola', description: 'Roșii, mozzarella, salam picant, ulei cu chili.', price: 5200, kcal: 940, protein: 40, carbs: 108, fat: 38, allergens: ['gluten', 'lactoză'], prepMin: 5, photo: 'photo-1534308983496-4fabb1a015ee' },
      { section: 'Pizza', name: 'Quattro Formaggi', description: 'Mozzarella, gorgonzola, parmezan, scamorza afumată.', price: 5600, kcal: 1020, protein: 46, carbs: 104, fat: 48, allergens: ['gluten', 'lactoză'], prepMin: 6, photo: 'photo-1513104890138-7c749659a591' },
      { section: 'Pizza', name: 'Prosciutto e Funghi', description: 'Roșii, mozzarella, prosciutto cotto, ciuperci.', price: 5400, kcal: 900, protein: 42, carbs: 108, fat: 32, allergens: ['gluten', 'lactoză'], prepMin: 6, photo: 'photo-1604382354936-07c5d9983bd3' },
      { section: 'Pizza', name: 'Felie Margherita', description: 'O felie mare, pentru drum.', price: 2200, kcal: 410, protein: 16, carbs: 55, fat: 13, allergens: ['gluten', 'lactoză'], prepMin: 2, photo: 'photo-1644396256035-34c1c1570596' },
      { section: 'Desert', name: 'Tiramisu la pahar', description: 'Mascarpone, cafea, cacao.', price: 2400, kcal: 420, protein: 8, carbs: 40, fat: 25, allergens: ['gluten', 'lactoză', 'ou'], prepMin: 1, photo: 'photo-1766232333746-b0a2697d6d0d' },
      { section: S, name: 'Apă minerală 0,5 l', description: '', price: 900, kcal: 0, protein: 0, carbs: 0, fat: 0, allergens: [], prepMin: 0.5, photo: 'photo-1762423255554-afdb20ca0c10' },
    ],
  },
  {
    id: 'shaorma-noptii',
    name: 'Levant',
    category: 'shawarma',
    tagline: 'Shaorma la cărbune și falafel, în lipie caldă',
    description: 'Carne marinată 24 de ore, lipie coaptă pe loc, hummus și sosuri făcute în casă.',
    color: '#9B7BFF',
    mapX: 156,
    mapY: 247,
    stations: 3,
    trueSpeed: 1.0,
    popularity: 1.3,
    photo: 'photo-1786174045055-1eb50942e273',
    items: [
      { section: 'Shaorma', name: 'Shaorma clasică de pui', description: 'Pui, cartofi, salată, sos de usturoi, lipie.', price: 3800, kcal: 780, protein: 42, carbs: 70, fat: 34, allergens: ['gluten', 'ou', 'susan'], prepMin: 4, popular: true, photo: 'photo-1633321702518-7feccafb94d5' },
      { section: 'Shaorma', name: 'Shaorma mare cu de toate', description: 'Porție dublă de pui, cartofi, varză, castraveți, ambele sosuri.', price: 4500, kcal: 1050, protein: 55, carbs: 92, fat: 48, allergens: ['gluten', 'ou', 'susan'], prepMin: 5, photo: 'photo-1778168199427-4e839943d20f' },
      { section: 'Shaorma', name: 'Shaorma de vită', description: 'Vită marinată, ceapă roșie, pătrunjel, tahini.', price: 4500, kcal: 860, protein: 46, carbs: 70, fat: 40, allergens: ['gluten', 'ou', 'susan'], prepMin: 5, photo: 'photo-1529006557810-274b9b2fc783' },
      { section: 'Shaorma', name: 'Farfurie de shaorma', description: 'Pui, cartofi, salată, lipie separat, două sosuri.', price: 4800, kcal: 1100, protein: 58, carbs: 95, fat: 50, allergens: ['gluten', 'ou', 'susan'], prepMin: 6, photo: 'photo-1771285119318-b342c3ecc51c' },
      { section: 'Shaorma', name: 'Falafel wrap', description: 'Falafel, hummus, legume murate, tahini.', price: 3400, kcal: 640, protein: 20, carbs: 82, fat: 26, allergens: ['gluten', 'susan'], prepMin: 4, photo: 'photo-1786174045057-89e6449f47d9' },
      { section: S, name: 'Ayran', description: '', price: 1000, kcal: 90, protein: 5, carbs: 7, fat: 5, allergens: ['lactoză'], prepMin: 0.5, photo: 'photo-1577593955244-55c972445c20' },
      { section: S, name: 'Suc la doză', description: '', price: 1200, kcal: 140, protein: 0, carbs: 35, fat: 0, allergens: [], prepMin: 0.5, photo: 'photo-1782046820433-99b6fce8f9b9' },
    ],
  },
  {
    id: 'langoseria',
    name: 'Langoșeria Bunicii',
    category: 'langos',
    tagline: 'Langoși pufoși, prăjiți la comandă',
    description: 'Aluat dospit peste noapte, prăjit pe loc. Telemea rasă, smântână grasă, usturoi.',
    color: '#FFB45C',
    mapX: 187,
    mapY: 255,
    stations: 2,
    trueSpeed: 1.1,
    popularity: 1.0,
    photo: 'photo-1787690376659-e5e7cd2ae452',
    items: [
      { section: 'Langoși', name: 'Langoș cu brânză', description: 'Brânză telemea rasă, smântână.', price: 2600, kcal: 620, protein: 20, carbs: 68, fat: 30, allergens: ['gluten', 'lactoză'], prepMin: 4, popular: true, photo: 'photo-1597566360895-5d93e580554e' },
      { section: 'Langoși', name: 'Langoș cu smântână și usturoi', description: 'Clasicul de bâlci.', price: 2400, kcal: 590, protein: 14, carbs: 66, fat: 30, allergens: ['gluten', 'lactoză'], prepMin: 4, photo: 'photo-1678527051201-db85050003d9' },
      { section: 'Langoși', name: 'Langoș cu de toate', description: 'Brânză, smântână, șuncă, ceapă verde.', price: 3200, kcal: 780, protein: 26, carbs: 70, fat: 44, allergens: ['gluten', 'lactoză'], prepMin: 5, photo: 'photo-1786082271424-10450164ebb6' },
      { section: 'Langoși', name: 'Langoș cu Nutella', description: 'Cu zahăr pudră deasupra.', price: 2800, kcal: 690, protein: 12, carbs: 88, fat: 32, allergens: ['gluten', 'lactoză', 'alune'], prepMin: 4, photo: 'photo-1565087170449-fa23854a6100' },
      { section: 'Langoși', name: 'Langoș simplu', description: 'Doar aluat și sare.', price: 1800, kcal: 450, protein: 10, carbs: 64, fat: 18, allergens: ['gluten'], prepMin: 3, photo: 'photo-1612950365098-e3914d82ee85' },
      { section: S, name: 'Socată', description: 'Din flori de soc, făcută în casă.', price: 1400, kcal: 110, protein: 0, carbs: 27, fat: 0, allergens: [], prepMin: 0.5, photo: 'photo-1557601844-4b26ff847982' },
    ],
  },
  {
    id: 'mici-fum',
    name: 'Mici de Obor',
    category: 'grill',
    tagline: 'Mici, cârnați și ceafă pe grătar cu cărbuni',
    description: 'Mici de vită și porc, muștar de Tecuci și pâine caldă. Grătarul merge toată ziua.',
    color: '#FF4D6D',
    mapX: 237,
    mapY: 230,
    stations: 2,
    trueSpeed: 1.35,
    popularity: 1.1,
    photo: 'photo-1555939594-58d7cb561ad1',
    items: [
      { section: 'Grătar', name: '5 mici cu pâine și muștar', description: 'Mici de vită și porc.', price: 3800, kcal: 880, protein: 48, carbs: 40, fat: 58, allergens: ['gluten', 'muștar'], prepMin: 7, popular: true, photo: 'photo-1624772398061-bbfa87ec6b5a' },
      { section: 'Grătar', name: '10 mici cu pâine și muștar', description: 'Pentru doi. Sau unul foarte flămând.', price: 7200, kcal: 1720, protein: 94, carbs: 72, fat: 116, allergens: ['gluten', 'muștar'], prepMin: 8, photo: 'photo-1624772404867-08060beaaa1b' },
      { section: 'Grătar', name: 'Cârnați de Pleșcoi', description: 'Picanți, cu muștar și pâine.', price: 3600, kcal: 760, protein: 34, carbs: 30, fat: 56, allergens: ['gluten', 'muștar'], prepMin: 8, photo: 'photo-1750461325721-4dea035dc0e1' },
      { section: 'Grătar', name: 'Ceafă la grătar cu cartofi', description: 'Ceafă de porc, cartofi țărănești, murături.', price: 4800, kcal: 980, protein: 52, carbs: 56, fat: 58, allergens: [], prepMin: 10, photo: 'photo-1544025162-d76694265947' },
      { section: 'Grătar', name: 'Porumb la grătar', description: 'Cu unt și sare.', price: 1500, kcal: 220, protein: 6, carbs: 40, fat: 5, allergens: ['lactoză'], prepMin: 5, photo: 'photo-1533520958595-9ffb2b514373' },
      { section: S, name: 'Bere fără alcool', description: '', price: 1500, kcal: 90, protein: 1, carbs: 20, fat: 0, allergens: ['gluten'], prepMin: 0.5, photo: 'photo-1618885472179-5e474019f2a9' },
    ],
  },
  {
    id: 'wok-stage',
    name: 'Wok Republic',
    category: 'asian',
    tagline: 'Noodles și orez trase în wok, în fața ta',
    description: 'Flacără mare, sosuri făcute în casă, porții generoase.',
    color: '#2FB8C4',
    mapX: 268,
    mapY: 235,
    stations: 2,
    trueSpeed: 1.15,
    popularity: 0.9,
    photo: 'photo-1585032226651-759b368d7246',
    items: [
      { section: 'Wok', name: 'Pad Thai cu pui', description: 'Tăiței de orez, pui, ou, arahide, lime.', price: 4600, kcal: 740, protein: 36, carbs: 92, fat: 24, allergens: ['arahide', 'ou', 'soia', 'pește'], prepMin: 6, popular: true, photo: 'photo-1637806930600-37fa8892069d' },
      { section: 'Wok', name: 'Noodles teriyaki cu vită', description: 'Udon, vită, legume, sos teriyaki.', price: 5200, kcal: 820, protein: 40, carbs: 96, fat: 28, allergens: ['gluten', 'soia', 'susan'], prepMin: 6, photo: 'photo-1788601299617-3052a7c8fa70' },
      { section: 'Wok', name: 'Orez prăjit cu legume', description: 'Orez, ou, legume, ceapă verde.', price: 4200, kcal: 610, protein: 14, carbs: 104, fat: 16, allergens: ['soia', 'ou'], prepMin: 5, photo: 'photo-1512058564366-18510be2db19' },
      { section: 'Wok', name: 'Ramen tonkotsu', description: 'Supă de porc, tăiței, ou marinat.', price: 5200, kcal: 880, protein: 38, carbs: 90, fat: 38, allergens: ['gluten', 'soia', 'ou'], prepMin: 7, photo: 'photo-1569718212165-3a8278d5f624' },
      { section: 'Gustări', name: 'Gyoza (6 buc.)', description: 'Colțunași cu porc și varză, prăjiți.', price: 2800, kcal: 380, protein: 16, carbs: 44, fat: 14, allergens: ['gluten', 'soia'], prepMin: 5, photo: 'photo-1738681336104-608b4e7dc3b0' },
      { section: S, name: 'Ceai rece cu lămâie', description: '', price: 1400, kcal: 120, protein: 0, carbs: 30, fat: 0, allergens: [], prepMin: 0.5, photo: 'photo-1758705206938-a196ac3ae3bb' },
    ],
  },
  {
    id: 'verde-bowl',
    name: 'Bowl Theory',
    category: 'vegan',
    tagline: 'Bowl-uri vegane, cu multă proteină',
    description: 'Totul pe bază de plante: quinoa, năut, tofu, legume coapte și sosuri cu tahini.',
    color: '#4ADE80',
    mapX: 299,
    mapY: 242,
    stations: 2,
    trueSpeed: 0.95,
    popularity: 0.6,
    photo: 'photo-1512621776951-a57141f2eefd',
    items: [
      { section: 'Bowl-uri', name: 'Buddha bowl cu hummus', description: 'Quinoa, năut copt, hummus, legume, tahini.', price: 4200, kcal: 640, protein: 22, carbs: 76, fat: 26, allergens: ['susan'], prepMin: 4, popular: true, photo: 'photo-1771074168450-11e3f8b7aa53' },
      { section: 'Bowl-uri', name: 'Bowl cu tofu teriyaki', description: 'Orez, tofu glazurat, edamame, varză roșie.', price: 4600, kcal: 680, protein: 30, carbs: 78, fat: 24, allergens: ['soia', 'susan', 'gluten'], prepMin: 5, photo: 'photo-1763000215238-38350d3e41ac' },
      { section: 'Bowl-uri', name: 'Salată de quinoa', description: 'Quinoa, castravete, roșii, mentă, lămâie.', price: 3800, kcal: 480, protein: 16, carbs: 58, fat: 20, allergens: [], prepMin: 3, photo: 'photo-1623428187969-5da2dcea5ebf' },
      { section: 'Wraps și burgeri', name: 'Wrap cu falafel și tahini', description: 'Falafel, salată, murături, tahini.', price: 3600, kcal: 590, protein: 18, carbs: 72, fat: 24, allergens: ['gluten', 'susan'], prepMin: 4, photo: 'photo-1593001872095-7d5b3868fb1d' },
      { section: 'Wraps și burgeri', name: 'Burger vegan', description: 'Chiftea din plante, cheddar vegan, sos special.', price: 4800, kcal: 690, protein: 28, carbs: 64, fat: 34, allergens: ['gluten', 'soia'], prepMin: 6, photo: 'photo-1520072959219-c595dc870360' },
      { section: S, name: 'Smoothie verde', description: 'Spanac, banană, mango, lapte de ovăz.', price: 2200, kcal: 210, protein: 4, carbs: 44, fat: 2, allergens: ['gluten'], prepMin: 2, photo: 'photo-1610970881699-44a5587cabec' },
    ],
  },
  {
    id: 'dulce-drop',
    name: 'Sugar Rush',
    category: 'dessert',
    tagline: 'Clătite, waffles și cafea de specialitate',
    description: 'Pentru pauza dintre două seturi.',
    color: '#FF94CA',
    mapX: 53,
    mapY: 307,
    stations: 2,
    trueSpeed: 1.0,
    popularity: 0.8,
    photo: 'photo-1519676867240-f03562e64548',
    items: [
      { section: 'Desert', name: 'Clătite cu Nutella', description: 'Două clătite, banană, zahăr pudră.', price: 2600, kcal: 560, protein: 10, carbs: 70, fat: 26, allergens: ['gluten', 'lactoză', 'ou', 'alune'], prepMin: 4, popular: true, photo: 'photo-1515467837915-15c4777ba46a' },
      { section: 'Desert', name: 'Clătite cu dulceață de vișine', description: 'Ca acasă.', price: 2400, kcal: 480, protein: 9, carbs: 78, fat: 14, allergens: ['gluten', 'lactoză', 'ou'], prepMin: 4, photo: 'photo-1771250248306-3da13dac0a50' },
      { section: 'Desert', name: 'Waffle belgian cu fructe', description: 'Fructe de pădure, frișcă.', price: 3000, kcal: 590, protein: 10, carbs: 80, fat: 26, allergens: ['gluten', 'lactoză', 'ou'], prepMin: 5, photo: 'photo-1568051243851-f9b136146e97' },
      { section: 'Desert', name: 'Înghețată (2 cupe)', description: 'Vanilie și ciocolată.', price: 1800, kcal: 320, protein: 5, carbs: 38, fat: 16, allergens: ['lactoză'], prepMin: 1, photo: 'photo-1597249536924-b226b1a1259d' },
      { section: 'Cafea', name: 'Espresso', description: '', price: 1200, kcal: 5, protein: 0, carbs: 1, fat: 0, allergens: [], prepMin: 1, photo: 'photo-1558416165-5fb04b79b0e7' },
      { section: 'Cafea', name: 'Flat white', description: 'Dublu espresso, lapte catifelat.', price: 1600, kcal: 120, protein: 6, carbs: 9, fat: 6, allergens: ['lactoză'], prepMin: 2, photo: 'photo-1502462041640-b3d7e50d0662' },
      { section: 'Cafea', name: 'Cold brew', description: 'Infuzat la rece 18 ore.', price: 1800, kcal: 10, protein: 0, carbs: 2, fat: 0, allergens: [], prepMin: 1, photo: 'photo-1758221055824-7f28e5372308' },
    ],
  },
];

/** Standul promovat la pornire. */
export const SEED_PROMOTED = 'forno-450';

/** Zona lockerelor pe hartă. */
export const LOCKER_ZONE = { name: 'Lockere Food A', mapX: 40, mapY: 345 };

/** Programul scenelor, relativ la momentul seed-ului (minute). */
export const SEED_SETS: { stage: string; artist: string; startMin: number; endMin: number; headliner: boolean }[] = [
  { stage: 'Scena Mare', artist: 'Nova Drift', startMin: -45, endMin: 20, headliner: true },
  { stage: 'Scena Mare', artist: 'Kosmo', startMin: 35, endMin: 95, headliner: true },
  { stage: 'Scena Mare', artist: 'Aurora Lane', startMin: 110, endMin: 170, headliner: true },
  { stage: 'Scena Pădure', artist: 'Delta Bloom', startMin: -25, endMin: 10, headliner: false },
  { stage: 'Scena Pădure', artist: 'Lumen', startMin: 20, endMin: 65, headliner: false },
  { stage: 'Scena Pădure', artist: 'Mira Vale', startMin: 80, endMin: 125, headliner: false },
];

export function itemId(vendorId: string, index: number): string {
  return `${vendorId}-${index + 1}`;
}
