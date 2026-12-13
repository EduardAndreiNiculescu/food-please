// Nibiru Food · lockerul fizic (ESP32, Arduino core 3.x).
// Două uși: în față pentru client, în spate pentru stand. Fiecare are o yală de 12 V pe un releu.
// La fiecare 0,5 s întreabă serverul dacă are ceva de deschis; la 5 s trimite un semn de viață.
// Fără biblioteci externe: doar WiFi, HTTPClient și ESPmDNS din pachetul ESP32.

#include <ESPmDNS.h>
#include <HTTPClient.h>
#include <WiFi.h>
#include <WiFiMulti.h>

#if __has_include("config.h")
#include "config.h"
#else
#include "config.example.h"
#endif

enum Door { FRONT = 0, BACK = 1 };

const int PIN_BOOT = 0;
const int PIN_LED = 2;
const unsigned long POLL_MS = 500;
const unsigned long HEARTBEAT_MS = 5000;
const unsigned long RESOLVE_EVERY_MS = 60000;
const unsigned long COOLDOWN_MS = 2000;
const unsigned long MAX_PULSE_MS = 1500;
const unsigned long COMMAND_MAX_AGE_MS = 10000;
const uint16_t HTTP_TIMEOUT_MS = 1500;

WiFiMulti wifiMulti;
String serverBase;
String lastCommandId;
unsigned long lastPoll = 0;
unsigned long lastBeat = 0;
unsigned long lastResolve = 0;
unsigned long pulseEnd[2] = {0, 0};
unsigned long lastPulse[2] = {0, 0};
bool pulsing[2] = {false, false};
int lastReed[2] = {-1, -1};
int httpErrors = 0;
bool bootWasDown = false;
unsigned long bootDownAt = 0;

const int relayPin(Door d) { return d == FRONT ? PIN_RELAY_FRONT : PIN_RELAY_BACK; }

void relayWrite(Door d, bool on) {
  bool level = RELAY_ACTIVE_LOW ? !on : on;
  digitalWrite(relayPin(d), level ? HIGH : LOW);
}

// Un puls scurt pe yală. Ținută alimentată mult timp, yala se încălzește.
bool pulse(Door d, unsigned long ms) {
  unsigned long now = millis();
  if (lastPulse[d] != 0 && now - lastPulse[d] < COOLDOWN_MS) return false;
  if (ms == 0 || ms > MAX_PULSE_MS) ms = 800;
  relayWrite(d, true);
  pulsing[d] = true;
  pulseEnd[d] = now + ms;
  lastPulse[d] = now;
  Serial.printf("[usa] %s deschisa %lu ms\n", d == FRONT ? "fata" : "spate", ms);
  return true;
}

void endPulses() {
  for (int i = 0; i < 2; i++) {
    if (pulsing[i] && (long)(millis() - pulseEnd[i]) >= 0) {
      relayWrite((Door)i, false);
      pulsing[i] = false;
    }
  }
}

void resolveServer() {
  lastResolve = millis();
  IPAddress ip = MDNS.queryHost(SERVER_HOSTNAME, 2000);
  if (ip != IPAddress(0, 0, 0, 0)) {
    serverBase = "http://" + ip.toString() + ":" + String(SERVER_PORT);
    Serial.printf("[server] gasit prin mDNS: %s\n", serverBase.c_str());
  } else {
    serverBase = "http://" + String(SERVER_IP) + ":" + String(SERVER_PORT);
    Serial.printf("[server] mDNS n-a raspuns, folosesc IP-ul fix: %s\n", serverBase.c_str());
  }
  httpErrors = 0;
}

int request(const char* method, const String& path, String* body) {
  HTTPClient http;
  http.setTimeout(HTTP_TIMEOUT_MS);
  http.setConnectTimeout(HTTP_TIMEOUT_MS);
  if (!http.begin(serverBase + path)) return -1;
  int code = strcmp(method, "POST") == 0 ? http.POST("") : http.GET();
  if (body && code > 0) *body = http.getString();
  http.end();
  if (code <= 0) httpErrors++;
  else httpErrors = 0;
  return code;
}

String lockerPath(const char* suffix) {
  return String("/api/lockers/") + LOCKER_ID + suffix;
}

void ack(const String& id, bool ok) {
  request("POST", lockerPath("/ack") + "?id=" + id + "&ok=" + (ok ? "1" : "0"), nullptr);
}

// Răspunsul serverului: „none” sau „cmd <id> <front|back> <pulseMs> <ageMs>”.
void poll() {
  String body;
  int code = request("GET", lockerPath("/next-command?fmt=text"), &body);
  if (code != 200) return;
  body.trim();
  if (!body.startsWith("cmd ")) return;

  int a = body.indexOf(' ', 4);
  int b = body.indexOf(' ', a + 1);
  int c = body.indexOf(' ', b + 1);
  if (a < 0 || b < 0 || c < 0) return;
  String id = body.substring(4, a);
  String door = body.substring(a + 1, b);
  unsigned long pulseMs = body.substring(b + 1, c).toInt();
  unsigned long ageMs = body.substring(c + 1).toInt();

  if (id == lastCommandId) {
    ack(id, true);  // aceeași comandă: doar confirmăm din nou, nu mai deschidem
    return;
  }
  lastCommandId = id;
  if (ageMs > COMMAND_MAX_AGE_MS) {
    Serial.println("[comanda] prea veche, o ignor");
    ack(id, false);
    return;
  }
  bool ok = pulse(door == "back" ? BACK : FRONT, pulseMs);
  ack(id, ok);
}

void heartbeat() {
  String q = "?rssi=" + String(WiFi.RSSI()) + "&uptime=" + String(millis() / 1000);
  request("POST", lockerPath("/heartbeat") + q, nullptr);
}

// Senzorii reed: magnetul aproape = ușă închisă = pin LOW (cu pull-up intern).
void checkReeds() {
  if (!USE_REED_SENSORS) return;
  const int pins[2] = {PIN_REED_FRONT, PIN_REED_BACK};
  for (int i = 0; i < 2; i++) {
    int closed = digitalRead(pins[i]) == LOW ? 1 : 0;
    if (closed != lastReed[i]) {
      if (lastReed[i] != -1) {
        String q = String("?door=") + (i == FRONT ? "front" : "back") + "&state=" + (closed ? "closed" : "open");
        request("POST", lockerPath("/door") + q, nullptr);
      }
      lastReed[i] = closed;
    }
  }
}

// Butonul BOOT de pe placă deschide ușa din față, pentru demo, dacă pică rețeaua.
void checkBootButton() {
  bool down = digitalRead(PIN_BOOT) == LOW;
  if (down && !bootWasDown) bootDownAt = millis();
  if (!down && bootWasDown && millis() - bootDownAt > 40) {
    Serial.println("[buton] BOOT: deschid usa din fata");
    pulse(FRONT, 800);
  }
  bootWasDown = down;
}

// LED: rar = caut rețeaua, aprins = conectat la server, repede = eroare.
void updateLed() {
  unsigned long t = millis();
  if (WiFi.status() != WL_CONNECTED) digitalWrite(PIN_LED, (t / 500) % 2);
  else if (httpErrors > 3) digitalWrite(PIN_LED, (t / 120) % 2);
  else digitalWrite(PIN_LED, HIGH);
}

void setup() {
  Serial.begin(115200);
  delay(200);
  Serial.println("\nNibiru Food · locker " LOCKER_ID);

  pinMode(PIN_RELAY_FRONT, OUTPUT);
  pinMode(PIN_RELAY_BACK, OUTPUT);
  relayWrite(FRONT, false);
  relayWrite(BACK, false);
  pinMode(PIN_BOOT, INPUT_PULLUP);
  pinMode(PIN_LED, OUTPUT);
  if (USE_REED_SENSORS) {
    pinMode(PIN_REED_FRONT, INPUT_PULLUP);
    pinMode(PIN_REED_BACK, INPUT_PULLUP);
  }

  WiFi.mode(WIFI_STA);
  WiFi.setSleep(false);  // fără economie de energie: răspuns mai rapid la polling
  wifiMulti.addAP(WIFI_SSID_1, WIFI_PASS_1);
  if (strlen(WIFI_SSID_2) > 0) wifiMulti.addAP(WIFI_SSID_2, WIFI_PASS_2);
  MDNS.begin("nibiru-locker");
}

void loop() {
  endPulses();
  checkBootButton();
  updateLed();

  if (wifiMulti.run(1000) != WL_CONNECTED) {
    delay(20);
    return;
  }

  unsigned long now = millis();
  if (serverBase.length() == 0 || now - lastResolve > RESOLVE_EVERY_MS || httpErrors > 5) resolveServer();
  if (now - lastPoll >= POLL_MS) {
    lastPoll = now;
    poll();
  }
  if (now - lastBeat >= HEARTBEAT_MS) {
    lastBeat = now;
    heartbeat();
  }
  checkReeds();
  delay(5);
}
