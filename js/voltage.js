/**
 * Voltage divider model for the kiln-glaze potentiometer.
 * The wiper position (0..1) splits the resistive track into R_A and R_B,
 * directly determining how supply voltage is distributed between Motor A and Motor B.
 */
class VoltageDivider {
  /**
   * @param {object} [options]
   * @param {number} [options.supplyVoltage=24.0] Total DC bus voltage (V)
   * @param {number} [options.totalResistance=10.0] Total glaze track resistance (kΩ)
   */
  constructor(options = {}) {
    this.supplyVoltage = options.supplyVoltage ?? 24.0;
    this.totalResistance = options.totalResistance ?? 10.0;
  }

  /**
   * Calculate voltage, resistance, and motor power split for the current wiper position.
   * @param {number} wiper Wiper position along the track (0 = full A, 1 = full B)
   * @param {number} [throttle=1] Master throttle / kiln heat factor (0..1.15)
   */
  compute(wiper, throttle = 1) {
    const w = Math.max(0, Math.min(1, wiper));
    const t = Math.max(0.15, Math.min(1.15, throttle));

    // Split resistive track between the two output branches
    const resistanceA = this.totalResistance * (1 - w);
    const resistanceB = this.totalResistance * w;

    // Thermal/internal line drop (higher at low throttle, slight thermal drift at peak heat)
    const usableFraction = Math.min(0.92, Math.max(0.25, 0.42 + t * 0.44));
    const usableVoltage = this.supplyVoltage * usableFraction;
    const lossVoltage = Math.max(0, this.supplyVoltage - usableVoltage);

    // Classic voltage division: V_out = V_usable * (R_branch / R_total)
    const voltageA = usableVoltage * (1 - w);
    const voltageB = usableVoltage * w;

    // Motor power percentages relative to full supply voltage
    const motorAPct = Math.min(100, Math.round((voltageA / this.supplyVoltage) * 100));
    const motorBPct = Math.min(100, Math.round((voltageB / this.supplyVoltage) * 100));

    return {
      wiper: w,
      supplyVoltage: this.supplyVoltage,
      resistanceA,
      resistanceB,
      voltageA,
      voltageB,
      lossVoltage,
      motorAPct,
      motorBPct,
    };
  }
}
