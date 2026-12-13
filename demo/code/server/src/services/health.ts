// Pagina de sănătate: fiecare piesă verde sau roșie, pe un singur ecran.
import { lookup } from 'node:dns/promises';
import type { Health } from '../../../shared/types.ts';
import { clock } from '../clock.ts';
import { PHYSICAL_LOCKER } from '../seed.ts';
import type { Ctx } from './context.ts';

let internet: { ok: boolean; checkedAt: number } = { ok: false, checkedAt: 0 };

export async function checkInternet(): Promise<void> {
  try {
    await Promise.race([lookup('apple.com'), new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), 2500))]);
    internet = { ok: true, checkedAt: Date.now() };
  } catch {
    internet = { ok: false, checkedAt: Date.now() };
  }
}

const ago = (ts: number | null) => (ts === null ? null : Math.round((Date.now() - ts) / 1000));

export function health(ctx: Ctx): Health {
  const now = clock.now();
  let dbOk = true;
  try {
    ctx.db.get('SELECT 1');
  } catch {
    dbOk = false;
  }
  const a1 = ctx.db.get<{ last_seen_at: number | null; rssi: number | null }>('SELECT last_seen_at, rssi FROM lockers WHERE id = ?', PHYSICAL_LOCKER);
  const seenAgo = a1?.last_seen_at ? Math.round((now - a1.last_seen_at) / 1000) : null;
  const lockerOk = seenAgo !== null && seenAgo < 15;
  const sockets = ctx.emit.socketCount();
  const pushAgo = ago(ctx.apns.lastOkAt);
  const llmAgo = ago(ctx.llm.lastOkAt);

  return {
    now,
    uptimeS: Math.round((Date.now() - ctx.startedAt) / 1000),
    server: { ok: true, detail: `pornit de ${Math.round((Date.now() - ctx.startedAt) / 60000)} min` },
    db: { ok: dbOk, detail: dbOk ? 'SQLite, pe server' : 'baza nu răspunde' },
    sockets: { ok: true, count: sockets, detail: `${sockets} ${sockets === 1 ? 'conexiune' : 'conexiuni'} live` },
    locker: {
      ok: lockerOk,
      lastSeenAgoS: seenAgo,
      rssi: a1?.rssi ?? null,
      detail: seenAgo === null ? 'ESP32 nu s-a conectat încă' : lockerOk ? `online, semnal ${a1?.rssi ?? '?'} dBm` : `offline de ${seenAgo} s`,
    },
    push: {
      ok: ctx.apns.configured && !(ctx.apns.lastError && !ctx.apns.lastOkAt),
      configured: ctx.apns.configured,
      detail: !ctx.apns.configured
        ? ctx.apns.lastError ?? 'neconfigurat (notificările merg prin aplicație)'
        : pushAgo !== null
          ? `ultimul push acum ${pushAgo} s`
          : ctx.apns.lastError ?? 'configurat, niciun push trimis încă',
    },
    llm: {
      ok: ctx.llm.configured && !(ctx.llm.lastError && !ctx.llm.lastOkAt),
      configured: ctx.llm.configured,
      detail: !ctx.llm.configured ? 'neconfigurat (folosim regulile de rezervă)' : llmAgo !== null ? `ultimul răspuns acum ${llmAgo} s` : ctx.llm.lastError ?? 'configurat',
    },
    internet: { ok: internet.ok, detail: internet.checkedAt === 0 ? 'verific…' : internet.ok ? 'conectat' : 'fără internet (demo-ul merge, push-ul nu)' },
  };
}
