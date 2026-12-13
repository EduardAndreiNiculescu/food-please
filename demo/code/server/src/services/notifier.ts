// Notificările: „~10 minute”, „E în locker”, întârzierea și „mai ai 10 minute”.
// Pe socket ajung mereu; prin APNs doar când aplicația nu e deschisă (ca să nu vină de două ori).
import type { Lang, NotifyKind, NotifyPayload } from '../../../shared/types.ts';
import { clock } from '../clock.ts';
import { dueNotifications, notifyText } from '../engine/rules.ts';
import { orderRow, orderRows } from '../repo.ts';
import { getFlags, type Ctx } from './context.ts';

const COLUMN: Record<NotifyKind, string> = {
  ten: 'notif_10_at',
  ready: 'notif_ready_at',
  delay: 'notif_delay_at',
  expiring: 'notif_expiring_at',
};

export class Notifier {
  private ctx: Ctx;
  sent = 0;

  constructor(ctx: Ctx) {
    this.ctx = ctx;
  }

  tick(): void {
    const now = clock.now();
    const rows = orderRows(this.ctx.db, "o.is_sim = 0 AND o.status IN ('accepted','preparing','ready','in_locker')");
    for (const r of rows) {
      const due = dueNotifications(
        {
          status: r.status,
          etaAt: r.eta_at,
          inLockerAt: r.in_locker_at,
          notif10At: r.notif_10_at,
          notifDelayAt: r.notif_delay_at,
          notifExpiringAt: r.notif_expiring_at,
          etaAtAtTen: r.eta_at_ten,
        },
        now,
      );
      for (const kind of due) this.deliver(r.id, kind);
    }
  }

  /** Trimite o notificare o singură dată (coloana notif_* e „lacătul”). */
  deliver(orderId: string, kind: NotifyKind): void {
    const { db, emit, presence, apns } = this.ctx;
    const now = clock.now();
    const col = COLUMN[kind];
    const claimed = db.run(`UPDATE orders SET ${col} = ? WHERE id = ? AND ${col} IS NULL`, now, orderId).changes === 1;
    if (!claimed) return;
    const r = orderRow(db, orderId);
    if (!r) return;
    if (kind === 'ten') db.run('UPDATE orders SET eta_at_ten = eta_at WHERE id = ?', orderId);

    const device = db.get<{ lang: Lang; push_token: string | null }>('SELECT lang, push_token FROM devices WHERE id = ?', r.device_id);
    const lang: Lang = device?.lang === 'en' ? 'en' : 'ro';
    const etaMin = r.eta_at !== null ? (r.eta_at - now) / 60_000 : null;
    const text = notifyText(kind, lang, { vendor: r.vendor_name, locker: r.locker_no !== null ? String(r.locker_no) : r.locker_id, etaMin });
    const payload: NotifyPayload = { kind, orderId, title: text.title, body: text.body, at: now };

    emit.notify(r.device_id, payload);
    this.sent++;

    const flags = getFlags(db);
    if (flags.push && apns.configured && device?.push_token && !presence.isForeground(r.device_id)) {
      void apns.send(device.push_token, { title: text.title, body: text.body, collapseId: `${orderId}:${kind}`, data: { orderId, kind } }).then((res) => {
        if (res === 'bad_token') db.run('UPDATE devices SET push_token = NULL WHERE id = ?', r.device_id);
      });
    }
  }
}
