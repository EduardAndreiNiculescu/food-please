# Serverul Nibiru Food

Un singur proces Node pe MacBook: API REST, timp real (Socket.io), SQLite încorporat, AI-ul de estimare, ordonarea dinamică, notificările, simulatorul și panoul web (servit din `../panel/dist`).

## Pornire
Cere Node 22.18 sau mai nou (TypeScript rulat direct, SQLite încorporat).
```bash
cd server
npm install
cp .env.example .env        # opțional: APNs, LLM
npm run dev                  # repornește la fiecare modificare
# sau, pentru demo:
caffeinate -i npm start      # Mac-ul nu adoarme cât merge serverul
```
La pornire scrie adresele: `http://localhost:3000`, IP-urile din rețea și numele Bonjour. Panoul e la aceeași adresă (după `npm run build` în `../panel`).

## Comenzi
| Comandă | Ce face |
| --- | --- |
| `npm test` | testele (motorul de estimare, ordonarea, regulile, API-ul cap-coadă) |
| `npm run smoke` | o comandă trece prin toate statusurile pe serverul pornit (`npm run smoke -- http://nibiru-server.local:3000`) |
| `npm run load` | test de încărcare pe o bază separată, în memorie |
| `npm run bench` | cifrele pentru deck: o seară simulată, fără AI vs cu AI vs cu AI și listă dinamică |
| `npm run reset` | reface datele de demo (prin server, dacă merge) |
| `npm run typecheck` | tipurile |

## Ce e unde
- `src/engine/`: funcții pure — estimarea (`eta.ts`), ordonarea (`ranking.ts`), regulile comenzii și notificărilor (`rules.ts`), simulatorul (`sim.ts`).
- `src/services/`: comenzile, lockerele, estimările live, notificările, APNs, LLM, roboții pentru simulare, sănătatea.
- `src/http/`: API-ul (`routes.ts`) și Socket.io (`realtime.ts`).
- `src/seed.ts` + `../shared/seed.ts`: datele mock (8 standuri, meniuri, scene, lockere A1–A12; A1 e cutia fizică).
- Baza: `data/nibiru.db` (ignorată de git). Ștearsă → se reface la pornire.

## Statusurile comenzii
`placed` → `accepted` → `preparing` → `ready` → `in_locker` → `picked_up`, plus `rejected`, `cancelled`, `expired` (60 de minute în locker). Pentru client, „gata” înseamnă `in_locker`.

## Notificările
- Pe socket ajung mereu (aplicația le afișează).
- Prin APNs doar dacă `APNS_*` sunt completate în `.env` și aplicația nu e deschisă pe ecran. Aplicațiile instalate din Xcode folosesc mediul de test: `APNS_ENV=development`.

## ESP32
- `GET /api/lockers/A1/next-command?fmt=text` → `none` sau `cmd <id> <front|back> <pulseMs> <ageMs>`
- `POST /api/lockers/A1/ack?id=<id>&ok=1`, `POST /api/lockers/A1/heartbeat?rssi=-60`, `POST /api/lockers/A1/door?door=back&state=closed`
- O comandă expiră după 10 s, ca ușa să nu se deschidă brusc după ce ESP32-ul revine online.
