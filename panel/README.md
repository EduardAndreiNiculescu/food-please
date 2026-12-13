# Panoul web

Panoul standurilor și al organizatorului. Îl construiești o dată și îl servește serverul, la aceeași adresă: `http://nibiru-server.local:3000`.

```bash
cd panel
npm install
npm run build     # → dist/, servit de server
npm run dev       # în timp ce lucrezi: http://localhost:5173, cu proxy către serverul de pe 3000
```

## Paginile
- `/` alegi standul (dispozitivul ține minte ultima alegere)
- `/stand/:id` comenzile standului: Noi → Acceptate → În preparare → Gata → În locker, pauză, posturi, incidente scrise liber, sunet la comandă nouă, scurtături pe laptop (A, S, G, L)
- `/organizator` ordinea din aplicație cu motivele, PROMOVAT, lockerele, comutatoarele, „Reset demo”, „Sari +5 min”, valul live de comenzi simulate, scenele
- `/sim` stres-testul: fără AI vs cu AI vs cu AI și listă dinamică
- `/demo` povestea vizuală de 27 de secunde: comandă în drum vs comandă la stand (scenariu ilustrativ, fără apeluri la server)
- `/health` sănătatea: server, bază, ESP32, push, LLM, internet

Se adaptează la telefon (o coloană, file), tabletă (3 coloane) și laptop (5 coloane).
