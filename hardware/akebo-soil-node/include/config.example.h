#pragma once
// Copy this file to include/config.h and fill every value from the exact
// modem-board and soil-probe datasheets. Do not guess UART pins or Modbus registers.

#define AKEBO_API_HOST "akebo.vercel.app"
#define AKEBO_INGEST_PATH "/api/soil-sensors/ingest"
#define AKEBO_API_PORT 443
#define AKEBO_DEVICE_TOKEN "PASTE_ONE_TIME_DEVICE_TOKEN"
#define AKEBO_APN "YOUR_MOBILE_OPERATOR_APN"
#define AKEBO_APN_USER ""
#define AKEBO_APN_PASSWORD ""

// SIM7670G modem UART pins vary by carrier board.
#define MODEM_RX_PIN 17
#define MODEM_TX_PIN 18
#define MODEM_BAUD 115200
#define MODEM_PWRKEY_PIN -1

// RS485 transceiver UART and direction control.
#define SOIL_RX_PIN 15
#define SOIL_TX_PIN 16
#define SOIL_DE_RE_PIN 4
#define SOIL_BAUD 9600
#define SOIL_MODBUS_ID 1

// Select the function code only after checking the probe's Modbus manual.
// true = holding registers (0x03); false = input registers (0x04).
#define SOIL_USE_HOLDING_REGISTERS true

// REQUIRED: replace each address and scale using the exact probe manual.
// Addresses below are intentionally invalid sentinels so an unconfigured
// build fails rather than silently reading fabricated/wrong measurements.
#define REG_PH 0xFFFF
#define REG_NITROGEN 0xFFFF
#define REG_PHOSPHORUS 0xFFFF
#define REG_POTASSIUM 0xFFFF
#define REG_MOISTURE 0xFFFF
#define REG_TEMPERATURE 0xFFFF
#define REG_EC 0xFFFF

// Example only: a manual might specify raw pH x 100. Confirm per model.
#define SCALE_PH 100.0f
#define SCALE_NITROGEN 1.0f
#define SCALE_PHOSPHORUS 1.0f
#define SCALE_POTASSIUM 1.0f
#define SCALE_MOISTURE 10.0f
#define SCALE_TEMPERATURE 10.0f
#define SCALE_EC 1.0f

// Set units exactly as documented by the selected probe.
#define UNIT_NITROGEN "mg/kg"
#define UNIT_PHOSPHORUS "mg/kg"
#define UNIT_POTASSIUM "mg/kg"
#define UNIT_MOISTURE "%"
#define UNIT_TEMPERATURE "°C"
#define UNIT_EC "µS/cm"

// Name of a CA certificate file already uploaded to the SIM7670G modem.
// TinyGSM selects the modem-stored file; it does not upload PEM text.
#define AKEBO_ROOT_CA_FILE "akebo-root-ca.pem"

// Use the CA certificate chain for the AKEBO deployment host.
// Never disable certificate validation in production.
