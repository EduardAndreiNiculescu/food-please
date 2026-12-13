// Push prin APNs direct din Node (HTTP/2 + cheia .p8), fără Firebase și fără bibliotecă.
// Merge doar cu cont Apple Developer plătit. Fără cheie configurată, serviciul stă oprit.
import { createPrivateKey, sign, type KeyObject } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import http2 from 'node:http2';
import type { Config } from '../config.ts';

export type PushResult = 'ok' | 'bad_token' | 'error';

const b64url = (buf: Buffer | string) => Buffer.from(buf).toString('base64url');

export class Apns {
  readonly configured: boolean;
  lastOkAt: number | null = null;
  lastError: string | null = null;
  private key: KeyObject | null = null;
  private jwt: { token: string; at: number } | null = null;
  private session: http2.ClientHttp2Session | null = null;
  private cfg: Config['apns'];

  constructor(cfg: Config['apns']) {
    this.cfg = cfg;
    let ok = false;
    if (cfg.keyPath && cfg.keyId && cfg.teamId && cfg.bundleId) {
      if (existsSync(cfg.keyPath)) {
        try {
          this.key = createPrivateKey(readFileSync(cfg.keyPath, 'utf8'));
          ok = true;
        } catch (err) {
          this.lastError = `Cheia .p8 nu se poate citi: ${(err as Error).message}`;
        }
      } else {
        this.lastError = `Nu găsesc cheia la ${cfg.keyPath}`;
      }
    }
    this.configured = ok;
  }

  get host(): string {
    return this.cfg.production ? 'https://api.push.apple.com' : 'https://api.sandbox.push.apple.com';
  }

  private token(): string {
    const now = Math.floor(Date.now() / 1000);
    if (this.jwt && now - this.jwt.at < 45 * 60) return this.jwt.token;
    const header = b64url(JSON.stringify({ alg: 'ES256', kid: this.cfg.keyId }));
    const claims = b64url(JSON.stringify({ iss: this.cfg.teamId, iat: now }));
    const signature = sign('sha256', Buffer.from(`${header}.${claims}`), { key: this.key!, dsaEncoding: 'ieee-p1363' });
    this.jwt = { token: `${header}.${claims}.${b64url(signature)}`, at: now };
    return this.jwt.token;
  }

  private connect(): http2.ClientHttp2Session {
    if (this.session && !this.session.closed && !this.session.destroyed) return this.session;
    const s = http2.connect(this.host);
    s.on('error', (err) => {
      this.lastError = err.message;
      s.destroy();
    });
    s.on('goaway', () => s.close());
    this.session = s;
    return s;
  }

  async send(
    deviceToken: string,
    msg: { title: string; body: string; collapseId: string; data: Record<string, string> },
  ): Promise<PushResult> {
    if (!this.configured) return 'error';
    const body = JSON.stringify({
      aps: { alert: { title: msg.title, body: msg.body }, sound: 'default', 'thread-id': msg.data.orderId ?? 'nibiru' },
      ...msg.data,
    });
    return new Promise<PushResult>((resolve) => {
      let req: http2.ClientHttp2Stream;
      try {
        req = this.connect().request({
          ':method': 'POST',
          ':path': `/3/device/${deviceToken}`,
          authorization: `bearer ${this.token()}`,
          'apns-topic': this.cfg.bundleId,
          'apns-push-type': 'alert',
          'apns-priority': '10',
          'apns-collapse-id': msg.collapseId.slice(0, 64),
          'content-type': 'application/json',
        });
      } catch (err) {
        this.lastError = (err as Error).message;
        resolve('error');
        return;
      }
      let status = 0;
      let data = '';
      const timer = setTimeout(() => {
        req.close();
        this.lastError = 'Timeout APNs';
        resolve('error');
      }, 8000);
      req.setEncoding('utf8');
      req.on('response', (h) => {
        status = Number(h[':status']);
      });
      req.on('data', (chunk: string) => {
        data += chunk;
      });
      req.on('end', () => {
        clearTimeout(timer);
        if (status === 200) {
          this.lastOkAt = Date.now();
          resolve('ok');
          return;
        }
        let reason = '';
        try {
          reason = (JSON.parse(data) as { reason?: string }).reason ?? '';
        } catch {
          reason = data;
        }
        this.lastError = `APNs ${status} ${reason}`;
        resolve(status === 410 || reason === 'BadDeviceToken' || reason === 'Unregistered' ? 'bad_token' : 'error');
      });
      req.on('error', (err) => {
        clearTimeout(timer);
        this.lastError = err.message;
        resolve('error');
      });
      req.end(body);
    });
  }

  close(): void {
    this.session?.close();
  }
}
