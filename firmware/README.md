# Firmware pentru locker (ESP32)

Codul din `nibiru_locker/` leagă lockerul fizic, cu o ușă în față pentru client și una în spate pentru vendor, la serverul Food Please.

1. Copiază `nibiru_locker/config.example.h` ca `nibiru_locker/config.h`.
2. Completează rețeaua Wi-Fi și adresa serverului. Fișierul `config.h` nu intră în git.
3. Încarcă `nibiru_locker.ino` pe placă din Arduino IDE.

Placa întreabă serverul dacă are o ușă de deschis, confirmă execuția și trimite un semn de viață. O comandă de deschidere expiră după 10 secunde.

Demo-ul public nu controlează acest locker.
