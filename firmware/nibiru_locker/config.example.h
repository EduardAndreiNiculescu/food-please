#pragma once
// Copiază fișierul ăsta în config.h (ignorat de git) și completează rețeaua ta.
// Dacă nu există config.h, firmware-ul folosește valorile de aici.

// Rețeaua principală și una de rezervă (ESP32 merge doar pe 2,4 GHz).
#define WIFI_SSID_1 "NUMELE_RETELEI"
#define WIFI_PASS_1 "PAROLA_RETELEI"
#define WIFI_SSID_2 ""
#define WIFI_PASS_2 ""

// Serverul: întâi după nume (Bonjour/mDNS, fără „.local”), apoi IP-ul fix ca rezervă.
#define SERVER_HOSTNAME "nibiru-server"
#define SERVER_IP "192.168.1.10"
#define SERVER_PORT 3000

// Lockerul fizic din baza de date.
#define LOCKER_ID "A1"

// Pinii (vezi plan/locker-hardware.md).
#define PIN_RELAY_FRONT 26
#define PIN_RELAY_BACK 27
#define PIN_REED_FRONT 32
#define PIN_REED_BACK 33

// true dacă modulul tău de releu se activează pe LOW (cele „low level trigger”).
#define RELAY_ACTIVE_LOW false

// Senzorii magnetici de ușă (reed). Cu ei, ușa din spate închisă = „Am încărcat” automat.
#define USE_REED_SENSORS false
