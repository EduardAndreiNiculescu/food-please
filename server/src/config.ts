// Configurarea serverului, din variabile de mediu și din server/.env (ignorat de git).
import { existsSync } from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const envFile = path.join(root, '.env');
if (existsSync(envFile)) process.loadEnvFile(envFile);

const env = process.env;

export const config = {
  root,
  port: Number(env.PORT ?? 3000),
  host: env.HOST ?? '0.0.0.0',
  dbPath: env.DB_PATH ?? path.join(root, 'data', 'nibiru.db'),
  panelDist: env.PANEL_DIST ?? path.resolve(root, '..', 'panel', 'dist'),
  apns: {
    keyPath: env.APNS_KEY_PATH ?? '',
    keyId: env.APNS_KEY_ID ?? '',
    teamId: env.APNS_TEAM_ID ?? '',
    bundleId: env.APNS_BUNDLE_ID ?? '',
    production: env.APNS_ENV === 'production',
  },
  llm: {
    anthropicKey: env.ANTHROPIC_API_KEY ?? '',
    anthropicModel: env.ANTHROPIC_MODEL ?? 'claude-haiku-5-5',
    openaiKey: env.OPENAI_API_KEY ?? '',
    openaiModel: env.OPENAI_MODEL ?? '',
    timeoutMs: Number(env.LLM_TIMEOUT_MS ?? 2000),
  },
  /** Oprește buclele de fundal (pentru teste). */
  quiet: env.NIBIRU_QUIET === '1',
};

export type Config = typeof config;
