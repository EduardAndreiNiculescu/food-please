import type { Lang, PosterVariant } from './types';

// Only values visible in the reference frames. Nothing here is live data.

/** Un text în ambele limbi. */
export type L10n = Record<Lang, string>;

export type Festival = {
  id: string;
  title: string;
  dates: L10n;
  venue?: string;
  poster: PosterVariant;
  posterLabel: string;
  featured?: boolean;
  // Events list
  fromPrice?: L10n;
  nights?: number;
  monthlyFrom?: L10n;
  // Home card
  fullPrice?: L10n;
  nowPrice?: L10n;
  thenLine?: L10n;
};

export const festivals: Festival[] = [
  {
    id: 'galaxia',
    title: 'Galaxia Festival 2027',
    dates: { ro: '15-18 iulie 2027', en: '15-18 July 2027' },
    venue: 'Nibiru Arena',
    poster: 'galaxia',
    posterLabel: 'GALAXIA',
    featured: true,
    fromPrice: { ro: '101,7 €', en: '101.7 €' },
    nights: 4,
    monthlyFrom: { ro: '11,19 €/lună', en: '11.19 €/month' },
    fullPrice: { ro: '101,7 €', en: '101.7 €' },
    nowPrice: { ro: '1,89 € acum', en: '1.89 € now' },
    thenLine: { ro: 'apoi 9 rate de 12,22 €/lună', en: 'then 9 instalments of 12.22 €/month' },
  },
  {
    id: 'nebula',
    title: 'Nebula X Festival 2027',
    dates: { ro: '22-25 iulie 2027', en: '22-25 July 2027' },
    poster: 'nebula',
    posterLabel: 'NEBULA X',
    featured: true,
    fromPrice: { ro: '37,55 €', en: '37.55 €' },
    nights: 4,
    monthlyFrom: { ro: '4,13 €/lună', en: '4.13 €/month' },
  },
  {
    id: 'kpop',
    title: 'K-Pop Days 2027',
    dates: { ro: '6-8 august 2027', en: '6-8 August 2027' },
    poster: 'kpop',
    posterLabel: 'K-POP DAYS',
    fromPrice: { ro: '82,83 €', en: '82.83 €' },
    nights: 3,
    monthlyFrom: { ro: '9,11 €/lună', en: '9.11 €/month' },
  },
];

// Second Home card: only its header is visible in the reference frame.
export const homeSecondFestival = {
  id: 'retrograde',
  title: 'RETROGRADE 2027',
  dates: { ro: '27-29 august 2027 · Nibiru Arena', en: '27-29 August 2027 · Nibiru Arena' } as L10n,
  poster: 'retrograde' as PosterVariant,
  posterLabel: 'RETROGRADE',
};

export type Week = { id: number; label: L10n; range: L10n; heading: L10n };

// Weeks 1 to 3 are the ones (partly) visible in the reference.
export const weeks: Week[] = [
  { id: 1, label: { ro: 'Săptămâna 1', en: 'Week 1' }, range: { ro: '24-27 IUN', en: '24-27 JUN' }, heading: { ro: '(24-27 iunie)', en: '(24-27 June)' } },
  { id: 2, label: { ro: 'Săptămâna 2', en: 'Week 2' }, range: { ro: '28 IUN-4 IUL', en: '28 JUN-4 JUL' }, heading: { ro: '(28 iunie-4 iulie)', en: '(28 June-4 July)' } },
  { id: 3, label: { ro: 'Săptămâna 3', en: 'Week 3' }, range: { ro: '5-11 IUL', en: '5-11 JUL' }, heading: { ro: '(5-11 iulie)', en: '(5-11 July)' } },
];

export type CalendarDay = {
  id: string;
  day: L10n;
  date: L10n;
  event?: {
    title: string;
    date: L10n;
    tag: string;
    poster: PosterVariant;
    posterLabel: string;
  };
};

export const week1Days: CalendarDay[] = [
  {
    id: 'thu',
    day: { ro: 'JOI', en: 'THURSDAY' },
    date: { ro: '24 iunie', en: '24 June' },
    event: {
      title: 'Irina Rimes @ NIBIRU Center Stage',
      date: { ro: '24 iunie 2027', en: '24 June 2027' },
      tag: 'Nibiru Promenade',
      poster: 'irina',
      posterLabel: 'IRINA RIMES',
    },
  },
  {
    id: 'fri',
    day: { ro: 'VINERI', en: 'FRIDAY' },
    date: { ro: '25 iunie', en: '25 June' },
    event: {
      title: 'Luis Gabriel @ Berăria Nibiru',
      date: { ro: '25 iunie 2027', en: '25 June 2027' },
      tag: 'The Beer Garden',
      poster: 'luis',
      posterLabel: 'LUIS GABRIEL',
    },
  },
  { id: 'sat', day: { ro: 'SÂMBĂTĂ', en: 'SATURDAY' }, date: { ro: '26 iunie', en: '26 June' } },
  { id: 'sun', day: { ro: 'DUMINICĂ', en: 'SUNDAY' }, date: { ro: '27 iunie', en: '27 June' } },
];
