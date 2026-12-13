// Pornirea serverului: `npm start` (sau `npm run dev`, care repornește la fiecare modificare).
import { networkInterfaces, hostname } from 'node:os';
import { createNibiruServer } from './app.ts';
import { config } from './config.ts';

const server = createNibiruServer(config);
const port = await server.listen(config.port, config.host);

const ips = Object.values(networkInterfaces())
  .flat()
  .filter((i) => i && i.family === 'IPv4' && !i.internal)
  .map((i) => i!.address);

console.log('');
console.log('  Nibiru Food · serverul merge');
console.log(`  Local:    http://localhost:${port}`);
for (const ip of ips) console.log(`  Rețea:    http://${ip}:${port}`);
console.log(`  Bonjour:  http://${hostname().replace(/\.local$/, '')}.local:${port}`);
console.log(`  Push APNs: ${server.ctx.apns.configured ? 'configurat' : 'neconfigurat (notificările merg prin aplicație)'}`);
console.log(`  LLM:       ${server.ctx.llm.configured ? 'configurat' : 'neconfigurat (reguli de rezervă)'}`);
console.log('');

let closing = false;
const shutdown = async (signal: string) => {
  if (closing) return;
  closing = true;
  console.log(`\n  ${signal}: opresc serverul…`);
  await server.close();
  process.exit(0);
};
process.on('SIGINT', () => void shutdown('SIGINT'));
process.on('SIGTERM', () => void shutdown('SIGTERM'));
