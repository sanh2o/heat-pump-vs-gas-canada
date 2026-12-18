// Cold-Climate Heat Pump vs. Gas Furnace vs. Dual-Fuel Hybrid across 10 Canadian Cities

export const DEFAULTS = {
  design_heat_loss_kw: 11.0,
  balance_temp_c: 16.0,
  furnace_afue: 0.95,
  hp_rated_kw: 10.5,
  hp_net_capex_cad: 5000, // $7,500 incremental capex - $2,500 grant/rebate
  carbon_price_cad_t: 0,
  dual_fuel_switchover_c: -12,
  disconnect_gas_meter: 1,
  tariff_mult: 1.0,
};

export const PARAMS = {
  design_heat_loss_kw: [11.0, 5.0, 22.0, 0.5, 'kW', 'Design heat loss', 'physics', 'Peak space heating load at 99% winter design temperature'],
  balance_temp_c: [16.0, 13.0, 19.0, 0.5, '°C', 'Building balance temp', 'physics', 'Outdoor temp where solar/internal gains cover envelope loss'],
  furnace_afue: [0.95, 0.80, 0.98, 0.01, 'share', 'Gas furnace AFUE', 'physics', 'Annual Fuel Utilization Efficiency of natural gas furnace'],
  hp_rated_kw: [10.5, 6.0, 18.0, 0.5, 'kW', 'Heat pump rated cap', 'input', 'ccASHP nominal thermal output before extreme-cold derate'],
  hp_net_capex_cad: [5000, 0, 14000, 500, '$', 'Net HP capex (after grant)', 'cost', 'Incremental upgrade cost over furnace replacement after rebates'],
  carbon_price_cad_t: [0, 0, 170, 10, '$/tCO₂', 'Consumer carbon levy', 'input', 'Federal fuel charge scenario (0 post-2025 removal vs 80–170 benchmark)'],
  dual_fuel_switchover_c: [-12, -25, 2, 1, '°C', 'Dual-fuel cutover temp', 'input', 'Below this outdoor temp, hybrid switches cleanly from ccASHP to gas'],
  disconnect_gas_meter: [1, 0, 1, 1, 'mode', 'Drop gas meter fee', 'input', '1 = All-electric saves $210–340/yr fixed gas connection fee'],
  tariff_mult: [1.0, 0.7, 1.5, 0.05, '×', 'Electricity rate mult', 'cost', 'Utility rate multiplier relative to 2025/2026 provincial tariffs'],
};

const GJ_PER_KWH = 0.0036;
const GAS_KG_CO2_PER_GJ = 50.0; // natural gas combustion ~50 kg CO2/GJ

export function copAtTemp(T) {
  if (T >= 8.3) return 4.1;
  if (T >= -8.3) return 2.8 + ((T + 8.3) / 16.6) * (4.1 - 2.8);
  if (T >= -15.0) return 2.1 + ((T + 15.0) / 6.7) * (2.8 - 2.1);
  if (T >= -25.0) return 1.65 + ((T + 25.0) / 10.0) * (2.1 - 1.65);
  if (T >= -28.0) return 1.0 + ((T + 28.0) / 3.0) * (1.65 - 1.0);
  return 1.0; // lock-out / backup resistance below -28C
}

export function capacityFractionAtTemp(T) {
  if (T >= -15.0) return 1.0;
  if (T >= -25.0) return 0.78 + ((T + 25.0) / 10.0) * 0.22;
  if (T >= -28.0) return 0.65;
  return 0.0;
}

export function defaults() {
  return { ...DEFAULTS };
}

export function evaluateCity(city, params = {}) {
  const p = { ...DEFAULTS, ...params };
  const elecRate = city.elec_cad_kwh * p.tariff_mult;
  const gasCarbonAddGj = p.carbon_price_cad_t * (GAS_KG_CO2_PER_GJ / 1000);
  const gasRateGj = city.gas_cad_gj + gasCarbonAddGj;
  const gasRatePerThermalKwh = (gasRateGj * GJ_PER_KWH) / p.furnace_afue;

  const uaKwPerC = p.design_heat_loss_kw / Math.max(8, p.balance_temp_c - city.design_temp_99_c);

  let annualHeatKwh = 0;
  let hpElecKwh = 0;
  let backupElecKwh = 0;
  let hybElecKwh = 0;
  let hybGasHeatKwh = 0;

  for (const [tempMid, hrs] of city.bins) {
    if (tempMid >= p.balance_temp_c || hrs <= 0) continue;
    const loadKw = Math.min(p.design_heat_loss_kw * 1.25, uaKwPerC * (p.balance_temp_c - tempMid));
    const binHeatKwh = loadKw * hrs;
    annualHeatKwh += binHeatKwh;

    const cop = copAtTemp(tempMid);
    const capKw = p.hp_rated_kw * capacityFractionAtTemp(tempMid);
    const hpDeliveredKw = Math.min(loadKw, capKw);
    const backupKw = Math.max(0, loadKw - hpDeliveredKw);

    // All-electric ccASHP + resistance strip backup
    hpElecKwh += (hpDeliveredKw / cop + backupKw) * hrs;
    backupElecKwh += backupKw * hrs;

    // Hybrid dual-fuel
    if (tempMid >= p.dual_fuel_switchover_c) {
      hybElecKwh += (hpDeliveredKw / cop) * hrs;
      hybGasHeatKwh += backupKw * hrs;
    } else {
      hybGasHeatKwh += binHeatKwh;
    }
  }

  const fixedGasFee = city.gas_fixed_cad_yr;
  const gasEnergyCost = annualHeatKwh * gasRatePerThermalKwh;
  const gasAnnualBillCad = gasEnergyCost + fixedGasFee;
  const gasFuelGj = (annualHeatKwh / p.furnace_afue) * GJ_PER_KWH;
  const gasCo2KgYr = gasFuelGj * GAS_KG_CO2_PER_GJ;

  const hpFixedGas = Math.round(p.disconnect_gas_meter) === 1 ? 0 : fixedGasFee;
  const hpAnnualBillCad = hpElecKwh * elecRate + hpFixedGas;
  const hpCo2KgYr = (hpElecKwh * city.grid_gco2_kwh) / 1000;
  const hpEffectiveCop = annualHeatKwh / Math.max(1, hpElecKwh);
  const hpBackupSharePct = (backupElecKwh / Math.max(1, hpElecKwh)) * 100;

  const hybGasGj = (hybGasHeatKwh / p.furnace_afue) * GJ_PER_KWH;
  const hybridAnnualBillCad = hybElecKwh * elecRate + hybGasHeatKwh * gasRatePerThermalKwh + fixedGasFee;
  const hybridCo2KgYr = (hybElecKwh * city.grid_gco2_kwh) / 1000 + hybGasGj * GAS_KG_CO2_PER_GJ;

  const hpNetSavingsCadYr = gasAnnualBillCad - hpAnnualBillCad;
  const hpPaybackYrs = hpNetSavingsCadYr > 50 ? p.hp_net_capex_cad / hpNetSavingsCadYr : null;
  const co2SavedPct = ((gasCo2KgYr - hpCo2KgYr) / Math.max(1, gasCo2KgYr)) * 100;

  // Exact temperature where marginal elec/COP equals gas/(AFUE)
  let economicSwitchoverC = -30;
  for (let T = 10; T >= -28; T -= 0.5) {
    if (elecRate / copAtTemp(T) <= gasRatePerThermalKwh) economicSwitchoverC = T;
  }

  let bestMode = 'gas-furnace';
  const minBill = Math.min(gasAnnualBillCad, hpAnnualBillCad, hybridAnnualBillCad);
  if (minBill === hpAnnualBillCad) bestMode = 'all-electric-hp';
  else if (minBill === hybridAnnualBillCad) bestMode = 'hybrid-dual-fuel';

  return {
    id: city.id,
    name: city.name,
    province: city.province,
    annualHeatKwh,
    gasAnnualBillCad,
    hpAnnualBillCad,
    hybridAnnualBillCad,
    gasCo2KgYr,
    hpCo2KgYr,
    hybridCo2KgYr,
    hpEffectiveCop,
    hpBackupSharePct,
    hpNetSavingsCadYr,
    hpPaybackYrs,
    co2SavedPct,
    economicSwitchoverC,
    bestMode,
  };
}
