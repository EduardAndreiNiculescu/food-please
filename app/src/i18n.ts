import type { Lang } from './types';

// Textele din afara zonei de mâncare, în ambele limbi.
export const welcomeStrings: Record<
  Lang,
  {
    title: string;
    description: string;
    register: string;
    guest: string;
    haveAccount: string;
    login: string;
  }
> = {
  ro: {
    title: 'INTRĂ ÎN\nUNIVERSUL NIBIRU',
    description:
      'Creează-ți contul Nibiru pentru a accesa evenimente, oferte exclusive și biletul tău digital.',
    register: 'Înregistrează-te acum',
    guest: 'Continuă fără cont',
    haveAccount: 'Ai deja un cont?',
    login: 'Intră în cont',
  },
  en: {
    title: 'JOIN THE NIBIRU\nUNIVERSE.',
    description:
      'Create your Nibiru account to access events, exclusive offers and your digital ticket.',
    register: 'Register now',
    guest: 'Continue without account',
    haveAccount: 'Already have an account?',
    login: 'Log in',
  },
};

const ro = {
  tabs: { home: 'ACASĂ', events: 'EVENIMENTE', food: 'MÂNCARE', map: 'HARTĂ', calendar: 'CALENDAR', profile: 'PROFIL' },
  search: 'Caută festival, artist, loc…',
  clear: 'Șterge',
  back: 'Înapoi',
  notifications: 'Notificări',
  cart: 'Coș',
  profile: 'Profil',
  locationPrompt: 'Ești la mare? Pornește locația pentru oferte și notificări potrivite.',
  enable: 'Pornește',
  dismiss: 'Închide',
  festivals: 'Festivaluri',
  teaser: 'Cumperi din timp, plătești mai puțin. Dai 10 lei acum ca să blochezi prețul, restul în rate lunare.',
  fullPrice: 'PREȚ ÎNTREG',
  inInstalments: 'În rate',
  buyTicket: 'Cumpără bilet',
  events: 'Evenimente',
  featured: 'Recomandat',
  from: (price: string, nights: number) => `de la ${price} · ${nights} nopți`,
  instalments: (price: string) => `În rate de la ${price}`,
  calendar: 'Calendar',
  calendarSub: 'Toate evenimentele NIBIRU',
  soon: 'În curând',
  noEvents: 'Programul săptămânii ăsteia apare în curând.',
  account: 'Contul meu',
  accountBody: 'Creează-ți contul NIBIRU pentru evenimente și oferte exclusive.',
  registerFree: 'Înregistrează-te gratuit',
  haveAccount: 'Ai deja cont? Intră în cont',
  recenter: 'Recentrează harta',
  notInDemo: 'În curând. Deocamdată funcționează comanda de mâncare.',
};

const en: typeof ro = {
  tabs: { home: 'HOME', events: 'EVENTS', food: 'FOOD', map: 'MAP', calendar: 'CALENDAR', profile: 'PROFILE' },
  search: 'Search festival, artist, location…',
  clear: 'Clear',
  back: 'Back',
  notifications: 'Notifications',
  cart: 'Cart',
  profile: 'Profile',
  locationPrompt: 'At the seaside? Turn on location for personalized offers and notifications.',
  enable: 'Enable',
  dismiss: 'Dismiss',
  festivals: 'Festivals',
  teaser: 'Buy early, get the best price! Pay 10 lei now to lock the price, the rest in monthly instalments.',
  fullPrice: 'FULL PRICE',
  inInstalments: 'In instalments',
  buyTicket: 'Buy ticket',
  events: 'Events',
  featured: 'Featured',
  from: (price: string, nights: number) => `from ${price} · ${nights} nights`,
  instalments: (price: string) => `Available in instalments from ${price}`,
  calendar: 'Calendar',
  calendarSub: 'All events and happenings from NIBIRU',
  soon: 'Coming soon',
  noEvents: 'The schedule for this week is coming soon.',
  account: 'My account',
  accountBody: 'Create your NIBIRU account for access to events and exclusive offers.',
  registerFree: 'Register for free',
  haveAccount: 'Already have an account? Log in',
  recenter: 'Recenter the map',
  notInDemo: 'Coming soon. For now, food ordering is what works.',
};

export const shellStrings: Record<Lang, typeof ro> = { ro, en };
