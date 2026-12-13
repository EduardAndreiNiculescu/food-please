// Ordonarea dinamică a standurilor: PROMOVAT primul, apoi cei cu așteptare mică, jos cei plini și cei închiși.
// Benzi de 3 minute + schimbare doar după două recalculări la rând, ca lista să nu pâlpâie.

export interface RankItem {
  id: string;
  available: boolean;
  /** Deschis, dar la limita de comenzi active: stă sub cele libere și deasupra celor închise. */
  full?: boolean;
  promoted: boolean;
  etaMin: number;
  orders15: number;
  fixedOrder: number;
}

export interface BandMemo {
  band: number;
  candidate: number | null;
  streak: number;
}

export const BAND_MIN = 3;
export const CONFIRMATIONS = 2;

export function nextBand(memo: BandMemo | undefined, etaMin: number): BandMemo {
  const band = Math.floor(Math.max(0, etaMin) / BAND_MIN);
  if (!memo) return { band, candidate: null, streak: 0 };
  if (band === memo.band) return { band, candidate: null, streak: 0 };
  if (memo.candidate === band) {
    const streak = memo.streak + 1;
    return streak >= CONFIRMATIONS ? { band, candidate: null, streak: 0 } : { ...memo, streak };
  }
  return { band: memo.band, candidate: band, streak: 1 };
}

export interface RankResult {
  ids: string[];
  memo: Map<string, BandMemo>;
  promotedId: string | null;
}

export function rankVendors(
  items: readonly RankItem[],
  prevMemo: ReadonlyMap<string, BandMemo>,
  dynamic: boolean,
): RankResult {
  const memo = new Map<string, BandMemo>();
  for (const it of items) memo.set(it.id, nextBand(prevMemo.get(it.id), it.etaMin));

  const promoted = items.find((it) => it.promoted && it.available) ?? null;
  const open = items.filter((it) => it.available && it !== promoted);
  const closed = items.filter((it) => !it.available);

  if (dynamic) {
    open.sort(
      (a, b) =>
        memo.get(a.id)!.band - memo.get(b.id)!.band ||
        a.orders15 - b.orders15 ||
        a.fixedOrder - b.fixedOrder,
    );
  } else {
    open.sort((a, b) => a.fixedOrder - b.fixedOrder);
  }
  closed.sort((a, b) => Number(!!b.full) - Number(!!a.full) || a.fixedOrder - b.fixedOrder);

  const ids = [...(promoted ? [promoted.id] : []), ...open.map((o) => o.id), ...closed.map((c) => c.id)];
  return { ids, memo, promotedId: promoted?.id ?? null };
}

/** Probabilitatea relativă ca un participant să aleagă un stand de pe poziția `rank` (0 = sus). */
export function positionWeight(rank: number): number {
  return 1 / (1 + 0.35 * rank);
}
