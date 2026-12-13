# Aplicația Nibiru (React Native CLI, iOS)

Shell-ul Nibiru (HOME, EVENTS, MAP, CALENDAR, PROFILE) + tab-ul **FOOD**: standurile ordonate live, meniul cu macronutrienți, coșul cu estimarea AI, plata (simulată, doar card), comanda live, lockerul care se deschide din aplicație și pinii pe hartă.

## Prima rulare pe Mac (M1)
```bash
cd app
npm install
cd ios && bundle install && bundle exec pod install && cd ..
open ios/Nibiru.xcworkspace
```
În Xcode: target **Nibiru** → Signing & Capabilities → alegi echipa ta (Team). Bundle ID-ul e `ro.hackstage.nibirufood`; dacă e luat, pune altul.

Pe iPhone: Settings → Privacy & Security → **Developer Mode** pornit. La prima instalare: Settings → General → VPN & Device Management → „Trust” pentru contul tău.

## Rulare
- Dezvoltare (cu Metro): `npm start`, apoi Run din Xcode pe iPhone.
- **Demo (fără Metro):** în Xcode, Product → Scheme → Edit Scheme → Run → Build Configuration: **Release**, apoi Run. Sau: `npx react-native run-ios --mode Release --device`.

## Serverul
Aplicația caută serverul la `http://nibiru-server.local:3000` (numele Mac-ului în rețea, setat din System Settings → General → Sharing → Local hostname).
- Prima oară, iOS cere voie pentru **rețeaua locală**: apasă Allow. Dacă ai refuzat: Settings → Privacy & Security → Local Network → Nibiru.
- **Setările ascunse:** apăsare lungă pe titlul „Mâncare” din tab-ul FOOD. Acolo schimbi adresa serverului (de exemplu `http://192.168.1.10:3000`), testezi conexiunea, pornești modul offline, trimiți o notificare de test, schimbi limba.
- Dacă serverul nu răspunde în 5 secunde și nu sunt date salvate, aplicația trece singură pe **modul demo offline** (comandă locală care trece prin toate etapele în ~40 s).

## Notificări
- „~10 minute” și „E în locker” vin de la server pe socket și apar ca notificări (și cu aplicația deschisă).
- **Cu cont Apple plătit (push cu telefonul blocat):** Xcode → Signing & Capabilities → + Capability → **Push Notifications**. Tokenul APNs ajunge singur la server (vezi `ios/Nibiru/AppDelegate.swift`); pe server completezi `APNS_*` din `server/.env`.
- **Fără cont plătit:** notificarea de 10 minute e programată local pe telefon; „E în locker” vine cât aplicația e deschisă sau abia ieșită din ecran.

## Pozele și iconița
- Pozele standurilor și ale produselor sunt de pe Unsplash (licență gratuită). Fiecare are id-ul în `../shared/seed.ts` (`photo: 'photo-…'`); ca să schimbi o poză, schimbi id-ul acolo și rulezi `node ../scripts/sync-shared.mjs`.
- Se încarcă din CDN-ul Unsplash, deci telefonul are nevoie de internet prima dată. Apoi stau în cache pe disc (`AppDelegate.swift` mărește cache-ul la 256 MB), iar fără internet apare iconița categoriei.
- Iconița aplicației e în `ios/Nibiru/Images.xcassets/AppIcon.appiconset` (o singură imagine de 1024 px), iar logo-ul de la pornire în `LaunchLogo.imageset`. Dacă iPhone-ul arată ecranul de pornire vechi, șterge aplicația de pe telefon și rulează din nou.

## Live Activity (ecranul blocat și Dynamic Island)
- Ca la Bolt: „Gata în 7:32” cu bara care se umple, apoi „Te așteaptă în lockerul 27”, apoi „Poftă bună!”. Pornește singură la plasarea comenzii.
- Numărătoarea și bara le desenează iOS, deci merg și cu aplicația închisă, fără push și fără cont Apple plătit. Etapa nouă (în locker, ridicată) apare când aplicația rulează sau când o deschizi.
- Codul: ținta `NibiruLiveActivity` din Xcode (`ios/NibiruLiveActivity/`, SwiftUI), structura comună `NibiruOrderAttributes.swift` (compilată în ambele ținte), modulul `ios/Nibiru/NibiruNative.swift` + `.m` și partea de JS din `src/native.ts` și `src/food/liveActivity.ts`.
- Prima dată în Xcode: alege Team-ul și la ținta **NibiruLiveActivity** (Signing & Capabilities), nu doar la Nibiru. Bundle id-ul extensiei trebuie să înceapă cu cel al aplicației (`ro.hackstage.nibirufood.LiveActivity`).
- Pe iPhone: Settings → Nibiru → Live Activities trebuie să fie pornit (e pornit implicit).

## Verificări
```bash
npx tsc --noEmit      # tipuri
npx jest              # teste mici
npx react-native bundle --platform ios --dev false --entry-file index.js --bundle-output /tmp/main.jsbundle   # tot JS-ul se împachetează
```

## Structura
- `src/App.tsx`: navigarea (native-stack, animații iOS și swipe înapoi), pornirea, notificările apăsate.
- `src/food/`: tot FOOD — `store.ts` (starea, salvată pe telefon), `live.ts` (socket, reconectare, push), `api.ts`, `notifications.ts`, `mock.ts` (offline), `progress.ts` + `liveActivity.ts` + `livePayload.ts` (comanda activă, pe ecranul blocat), `ui.tsx` + `components.tsx` (componente), `screens/`.
- `src/screens/`, `src/components/`: shell-ul Nibiru din designul de referință (`../nibiru-claude-handoff-2026-12-04`).
- `src/shared/`: **generat** din `../shared` cu `node ../scripts/sync-shared.mjs`. Nu-l edita aici.

## De verificat pe telefon
- Harta 3D: pinii standurilor sunt calculați pentru înclinarea din design (perspectivă 900, 38°, ×1,55). Dacă pe iPhone harta se înclină invers față de captura `references/04-map-3d.png`, schimbă semnul unghiului în `src/screens/MapScreen.tsx` (în stil și în `project`).
- Mărimile: iPhone SE (cel mai mic) și Pro Max (cel mai mare) în simulator.
