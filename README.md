# Food, Please!

**The commerce engine for live entertainment.**

Demo public, fără cont și fără instalare: **https://foodplease-demo.netlify.app**

![Pagina de start a demo-ului](docs/start.png)

## Ce este

La festival, mâncarea înseamnă de obicei o coadă. Cât timp stai la rând, pierzi concertul, iar standul pierde clienții care renunță.

Food, Please! mută comanda în aplicația festivalului:

1. **Comanzi din telefon.** Vezi standurile, meniurile și timpul estimat la fiecare.
2. **Standul pregătește.** Vendorul primește comanda în panoul lui și o trece prin preparare.
3. **Ridici când e gata.** Primești o notificare și iei mâncarea de la ghișeu sau dintr-un smart locker, pe care îl deschizi din aplicație.

Food, Please! este făcut ca modul în aplicația unui festival. Prototipul folosește aplicația Nibiru.

## Ce îl face diferit

**Nu mutăm coada în telefon.** Fiecare vendor stabilește câte comenzi digitale active poate duce. Când ajunge la limită:

- serverul refuză comenzile digitale noi, chiar dacă două sosesc simultan pentru ultimul loc;
- participantul vede că standul este plin și primește o alternativă disponibilă;
- comenzile deja primite rămân la stand.

| Vendorul se apropie de limită | Participantul vede alternativa | Ridicarea din locker |
| --- | --- | --- |
| ![Panoul vendorului](docs/limita-vendor.png) | ![Limita în aplicație](docs/limita-participant.png) | ![Comanda în locker](docs/ridicare.png) |

## Pentru cine

| Cine | Ce primește |
| --- | --- |
| Participantul | Comandă fără coadă, timp estimat, notificare când mâncarea este gata |
| Vendorul | Comenzi ordonate, limită proprie, pauză și număr de posturi de lucru |
| Festivalul | Imagine live asupra standurilor și un loc promovat, marcat ca atare în aplicație |

## Încearcă în 90 de secunde

Deschide [demo-ul](https://foodplease-demo.netlify.app) și apasă **Start guided demo**. Turul trece aceeași comandă prin ambele perspective, participant și vendor. Poți folosi aplicația direct sau poți apăsa **Next**.

## Ce este real și ce este simulat

| În demo-ul public | Stare |
| --- | --- |
| Aplicația, panoul, regulile comenzii, limita pe vendor, estimarea timpului | Codul produsului, rulat în browser |
| Standuri, meniuri, prețuri, artiști și comenzi marcate SIM | Date de test |
| Plata | Simulată. Nu se cer și nu se procesează date bancare |
| Deschiderea lockerului | Simulată. Prototipul fizic realizat de echipă nu este conectat la demo |

Fiecare tab are sesiunea lui. Ce faci tu nu vede altcineva, iar **Restart Demo** reface starea inițială.

## Cum funcționează

```text
Aplicația participantului  <-->  Server  <-->  Panoul vendorului
        React Native         Node + SQLite        React
                                   |
                              Locker (ESP32)
```

O comandă trece prin: plasată, acceptată, în preparare, gata, în locker, ridicată. Serverul validează fiecare trecere și anunță live ambele părți.

Timpul estimat este calculat din coada standului, numărul de posturi, durata produselor și viteza observată la comenzile anterioare. Estimarea folosește reguli și statistică, nu un model generativ.

| Folder | Conținut |
| --- | --- |
| `app/` | Aplicația festivalului (React Native, iOS), cu secțiunea de mâncare |
| `panel/` | Panoul vendorilor și al organizatorului (React, Vite) |
| `server/` | API, timp real, limită, estimare, notificări, SQLite |
| `firmware/` | Codul lockerului fizic (ESP32) |
| `shared/` | Tipuri și date de test comune |
| `demo/` | Versiunea publică din browser. `demo/code/` este o copie a surselor de mai sus |

## Rulare locală

Ai nevoie de Node 22.18 sau mai nou.

Serverul și panoul:

```bash
cd panel && npm install && npm run build
cd ../server && npm install && npm start
```

Deschide `http://localhost:3000`.

Demo-ul din browser:

```bash
cd demo
npm install --legacy-peer-deps
npm run dev
```

Aplicația iOS cere un Mac cu Xcode. Pașii sunt în [app/README.md](app/README.md).

Testele serverului:

```bash
cd server && npm test
```

## Stadiu

Prototip realizat pentru HACKSTAGE 2026. Pentru un festival real mai sunt necesare un procesator de plăți, integrarea cu aplicația festivalului și un test pe teren cu vendori.

## In English

Food, Please! lets festival-goers order food from the festival app, follow preparation live and pick it up when it is ready. Vendors set their own limit for active digital orders, so the queue does not simply move into the phone. [Open the interactive demo](https://foodplease-demo.netlify.app): no account, simulated payments.
