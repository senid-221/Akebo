#include <Arduino.h>
#include <math.h>
#include <ArduinoJson.h>
#include <LittleFS.h>
#include <ModbusMaster.h>
#include "config.h"

#define TINY_GSM_MODEM_SIM7670G
#define TINY_GSM_RX_BUFFER 1024
#include <TinyGsmClient.h>

#if REG_PH == 0xFFFF || REG_NITROGEN == 0xFFFF || REG_PHOSPHORUS == 0xFFFF || REG_POTASSIUM == 0xFFFF || REG_MOISTURE == 0xFFFF || REG_TEMPERATURE == 0xFFFF || REG_EC == 0xFFFF
#error "Configure every Modbus register address from the exact soil-probe datasheet before building."
#endif

HardwareSerial ModemSerial(1);
HardwareSerial SoilSerial(2);
TinyGsm modem(ModemSerial);
TinyGsmClientSecure secureClient(modem, 0);
ModbusMaster soil;
static const char *QUEUE_FILE = "/soil-queue.jsonl";
static const uint32_t SAMPLE_INTERVAL_MS = 5UL * 60UL * 1000UL;
static uint32_t lastSampleAt = 0;

void rs485Transmit() { digitalWrite(SOIL_DE_RE_PIN, HIGH); }
void rs485Receive() { digitalWrite(SOIL_DE_RE_PIN, LOW); }

bool readRegister(uint16_t address, float scale, float &out, bool signedValue = false) {
  uint8_t result;
#if SOIL_USE_HOLDING_REGISTERS
  result = soil.readHoldingRegisters(address, 1);
#else
  result = soil.readInputRegisters(address, 1);
#endif
  if (result != soil.ku8MBSuccess) return false;
  const uint16_t raw = soil.getResponseBuffer(0);
  out = (signedValue ? static_cast<int16_t>(raw) : static_cast<int32_t>(raw)) / scale;
  return isfinite(out);
}

String makeReadingPayload() {
  float ph, n, p, k, moisture, temperature, ec;
  if (!readRegister(REG_PH, SCALE_PH, ph) ||
      !readRegister(REG_NITROGEN, SCALE_NITROGEN, n) ||
      !readRegister(REG_PHOSPHORUS, SCALE_PHOSPHORUS, p) ||
      !readRegister(REG_POTASSIUM, SCALE_POTASSIUM, k) ||
      !readRegister(REG_MOISTURE, SCALE_MOISTURE, moisture) ||
      !readRegister(REG_TEMPERATURE, SCALE_TEMPERATURE, temperature, true) ||
      !readRegister(REG_EC, SCALE_EC, ec)) {
    Serial.println("Sensor read failed; no partial or synthetic reading queued.");
    return String();
  }

  JsonDocument doc;
  doc["ph"] = ph;
  doc["nitrogen"] = n;
  doc["nitrogenUnit"] = UNIT_NITROGEN;
  doc["phosphorus"] = p;
  doc["phosphorusUnit"] = UNIT_PHOSPHORUS;
  doc["potassium"] = k;
  doc["potassiumUnit"] = UNIT_POTASSIUM;
  doc["moisture"] = moisture;
  doc["moistureUnit"] = UNIT_MOISTURE;
  doc["temperature"] = temperature;
  doc["temperatureUnit"] = UNIT_TEMPERATURE;
  doc["ec"] = ec;
  doc["ecUnit"] = UNIT_EC;
  doc["calibrationStatus"] = "UNCALIBRATED";
  doc["measurementMethod"] = "RS485 Modbus probe; raw values scaled per configured datasheet";
  String payload;
  serializeJson(doc, payload);
  return payload;
}

bool connectCellular() {
  if (!modem.isNetworkConnected()) {
    if (!modem.waitForNetwork(60000L)) return false;
  }
  if (!modem.isGprsConnected()) {
    if (!modem.gprsConnect(AKEBO_APN, AKEBO_APN_USER, AKEBO_APN_PASSWORD)) return false;
  }
  return modem.isGprsConnected();
}

bool postPayload(const String &payload) {
  if (!connectCellular()) {
    Serial.println("Cellular network unavailable.");
    return false;
  }
  secureClient.stop();
  if (!secureClient.setCertificate(AKEBO_ROOT_CA_FILE)) {
    Serial.println("Could not configure TLS CA certificate.");
    return false;
  }
  if (!secureClient.connect(AKEBO_API_HOST, AKEBO_API_PORT)) {
    Serial.println("TLS connection to AKEBO failed.");
    return false;
  }

  secureClient.print(String("POST ") + AKEBO_INGEST_PATH + " HTTP/1.1\r\n");
  secureClient.print(String("Host: ") + AKEBO_API_HOST + "\r\n");
  secureClient.print("Authorization: Bearer " AKEBO_DEVICE_TOKEN "\r\n");
  secureClient.print("Content-Type: application/json\r\n");
  secureClient.print("Connection: close\r\n");
  secureClient.print(String("Content-Length: ") + payload.length() + "\r\n\r\n");
  secureClient.print(payload);

  const uint32_t started = millis();
  while (!secureClient.available() && secureClient.connected() && millis() - started < 15000) delay(50);
  String statusLine = secureClient.readStringUntil('\n');
  statusLine.trim();
  Serial.println(statusLine);
  const bool accepted = statusLine.indexOf(" 201 ") >= 0;
  secureClient.stop();
  return accepted;
}

void queuePayload(const String &payload) {
  File file = LittleFS.open(QUEUE_FILE, FILE_APPEND);
  if (!file) {
    Serial.println("Cannot open offline queue.");
    return;
  }
  file.println(payload);
  file.close();
}

void flushQueue() {
  if (!LittleFS.exists(QUEUE_FILE) || !connectCellular()) return;
  File input = LittleFS.open(QUEUE_FILE, FILE_READ);
  if (!input) return;
  String remaining;
  while (input.available()) {
    String line = input.readStringUntil('\n');
    line.trim();
    if (line.isEmpty()) continue;
    if (!postPayload(line)) {
      remaining += line + "\n";
      while (input.available()) {
        String rest = input.readStringUntil('\n');
        rest.trim();
        if (!rest.isEmpty()) remaining += rest + "\n";
      }
      break;
    }
    delay(250);
  }
  input.close();
  LittleFS.remove(QUEUE_FILE);
  if (!remaining.isEmpty()) {
    File output = LittleFS.open(QUEUE_FILE, FILE_WRITE);
    if (output) { output.print(remaining); output.close(); }
  }
}

void setup() {
  Serial.begin(115200);
  pinMode(SOIL_DE_RE_PIN, OUTPUT);
  rs485Receive();

  SoilSerial.begin(SOIL_BAUD, SERIAL_8N1, SOIL_RX_PIN, SOIL_TX_PIN);
  soil.begin(SOIL_MODBUS_ID, SoilSerial);
  soil.preTransmission(rs485Transmit);
  soil.postTransmission(rs485Receive);

  ModemSerial.begin(MODEM_BAUD, SERIAL_8N1, MODEM_RX_PIN, MODEM_TX_PIN);
  if (!LittleFS.begin(false)) Serial.println("LittleFS unavailable; offline queue disabled.");

  if (String(AKEBO_DEVICE_TOKEN).startsWith("PASTE_")) { Serial.println("Set the AKEBO device token in config.h."); while (true) delay(1000); }
  Serial.println("AKEBO soil node starting.");
  modem.restart();
  if (!connectCellular()) Serial.println("Initial cellular connection unavailable; will retry.");
}

void loop() {
  flushQueue();
  if (millis() - lastSampleAt >= SAMPLE_INTERVAL_MS || lastSampleAt == 0) {
    lastSampleAt = millis();
    String payload = makeReadingPayload();
    if (!payload.isEmpty()) {
      queuePayload(payload);
      flushQueue();
    }
  }
  delay(1000);
}
