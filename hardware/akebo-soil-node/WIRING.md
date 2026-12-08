# AKEBO Soil Node wiring checklist

This is a wiring checklist, not a pinout for a particular carrier board. Use the exact SIM7670G board schematic and sensor datasheet before applying power.

## RS485 probe to transceiver

| Soil probe | RS485 transceiver |
|---|---|
| A / D+ | A |
| B / D- | B |
| GND | Signal ground / reference, where required by both manuals |
| V+ | Regulated supply matching the probe label |

If Modbus returns no response, check A/B polarity, slave ID, baud rate, parity, stop bits, termination and biasing. A/B naming is not perfectly consistent across vendors; follow the probe and transceiver manuals.

## Transceiver to ESP32-S3

| Transceiver signal | ESP32-S3 |
|---|---|
| RO | Configured SOIL_RX_PIN |
| DI | Configured SOIL_TX_PIN |
| DE and /RE | Tie together, then connect to SOIL_DE_RE_PIN |
| GND | Common logic ground |
| VCC | Logic voltage supported by the specific transceiver |

Do not connect a 5 V UART output directly to a 3.3 V ESP32-S3 input. Choose a 3.3 V-compatible RS485 transceiver or add proper level shifting.

## SIM7670G modem

Use the exact carrier-board schematic for modem UART RX/TX, power key, reset and supply. The modem can have high current peaks during LTE transmission; do not power it from the ESP32 3.3 V pin. Use the board manufacturer's recommended supply design and antenna.

## Before power-on

- Confirm sensor supply voltage and current from its datasheet.
- Confirm the transceiver logic voltage and ESP32 pin voltage limits.
- Confirm the modem's peak-current requirement and antenna connection.
- Confirm all grounds and avoid connecting RS485 A/B to UART pins directly.
- Verify no connector pinout is mirrored between cable and board.
- Test the sensor alone first, then the modem, then both together.
