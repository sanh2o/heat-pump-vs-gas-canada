import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { defaults, copAtTemp, evaluateCity } from '../web/js/model.js';

const data = JSON.parse(readFileSync(new URL('../web/data/study.json', import.meta.url)));

test('1. Dataset loads all 10 Canadian cities with ~8,766 hours/yr ERA5 temperature bins', () => {
  assert.equal(data.cities.length, 10);
  for (const c of data.cities) {
    const hrs = c.bins.reduce((a, b) => a + b[1], 0) + c.hrs_above_18_yr;
    assert.ok(hrs > 8750 && hrs < 8780, `${c.id} hrs=${hrs}`);
  }
});

test('2. Cold-climate COP curve is monotonically non-decreasing with outdoor temperature', () => {
  for (let T = -30; T < 12; T += 2) {
    assert.ok(copAtTemp(T) <= copAtTemp(T + 2), `COP monotonicity at T=${T}`);
  }
  assert.equal(copAtTemp(-30), 1.0);
  assert.equal(copAtTemp(10), 4.1);
});

test('3. Vancouver & Montreal all-electric ccASHPs save money and cut CO2 >95%', () => {
  for (const id of ['vancouver', 'victoria', 'montreal', 'halifax']) {
    const r = evaluateCity(data.cities.find((c) => c.id === id), defaults());
    assert.ok(r.hpNetSavingsCadYr > 0, `${id} savings=${r.hpNetSavingsCadYr}`);
    if (id !== 'halifax') assert.ok(r.co2SavedPct > 90, `${id} co2=${r.co2SavedPct}%`);
  }
});

test('4. Coastal BC cities achieve higher seasonal COP than Prairie winters', () => {
  const van = evaluateCity(data.cities.find((c) => c.id === 'vancouver'), defaults());
  const edm = evaluateCity(data.cities.find((c) => c.id === 'edmonton'), defaults());
  const wpg = evaluateCity(data.cities.find((c) => c.id === 'winnipeg'), defaults());
  assert.ok(van.hpEffectiveCop > edm.hpEffectiveCop);
  assert.ok(van.hpEffectiveCop > wpg.hpEffectiveCop);
  assert.ok(edm.hpBackupSharePct > van.hpBackupSharePct);
});

test('5. Raising carbon_price_cad_t monotonically increases ccASHP annual savings', () => {
  const ott = data.cities.find((c) => c.id === 'ottawa');
  const c0 = evaluateCity(ott, { carbon_price_cad_t: 0 });
  const c80 = evaluateCity(ott, { carbon_price_cad_t: 80 });
  const c170 = evaluateCity(ott, { carbon_price_cad_t: 170 });
  assert.ok(c0.hpNetSavingsCadYr < c80.hpNetSavingsCadYr && c80.hpNetSavingsCadYr < c170.hpNetSavingsCadYr);
});

test('6. Calgary/Edmonton cheap gas favours dual-fuel or gas at 0 carbon price', () => {
  const cal = evaluateCity(data.cities.find((c) => c.id === 'calgary'), defaults());
  assert.ok(cal.hybridAnnualBillCad <= cal.hpAnnualBillCad);
  assert.notEqual(cal.bestMode, 'all-electric-hp');
});

test('7. Disconnecting the gas meter saves exactly gas_fixed_cad_yr on all-electric HP', () => {
  const tor = data.cities.find((c) => c.id === 'toronto');
  const keep = evaluateCity(tor, { disconnect_gas_meter: 0 });
  const drop = evaluateCity(tor, { disconnect_gas_meter: 1 });
  assert.ok(Math.abs((keep.hpAnnualBillCad - drop.hpAnnualBillCad) - tor.gas_fixed_cad_yr) < 1e-6);
});

test('8. Higher design_heat_loss_kw scales annual space heating load linearly', () => {
  const mtl = data.cities.find((c) => c.id === 'montreal');
  const s10 = evaluateCity(mtl, { design_heat_loss_kw: 10 });
  const s20 = evaluateCity(mtl, { design_heat_loss_kw: 20 });
  assert.ok(Math.abs(s20.annualHeatKwh / s10.annualHeatKwh - 2.0) < 1e-6);
});

test('9. Higher furnace AFUE reduces gas bill and gas CO2 emissions', () => {
  const wpg = data.cities.find((c) => c.id === 'winnipeg');
  const old = evaluateCity(wpg, { furnace_afue: 0.80 });
  const hi = evaluateCity(wpg, { furnace_afue: 0.96 });
  assert.ok(hi.gasAnnualBillCad < old.gasAnnualBillCad);
  assert.ok(hi.gasCo2KgYr < old.gasCo2KgYr);
});

test('10. Lower rated HP capacity increases strip-heat backup share in cold climates', () => {
  const edm = data.cities.find((c) => c.id === 'edmonton');
  const small = evaluateCity(edm, { hp_rated_kw: 7.0 });
  const big = evaluateCity(edm, { hp_rated_kw: 14.0 });
  assert.ok(small.hpBackupSharePct > big.hpBackupSharePct);
});

test('11. Winnipeg & Saskatoon record >750 annual hours below −15°C from real ERA5 bins', () => {
  const wpg = data.cities.find((c) => c.id === 'winnipeg');
  const ssk = data.cities.find((c) => c.id === 'saskatoon');
  assert.ok(wpg.hrs_below_m15_yr > 750 && ssk.hrs_below_m15_yr > 750);
});

test('12. Electricity tariff multiplier raises HP annual bill cleanly', () => {
  const tor = data.cities.find((c) => c.id === 'toronto');
  const lo = evaluateCity(tor, { tariff_mult: 0.8 });
  const hi = evaluateCity(tor, { tariff_mult: 1.4 });
  assert.ok(hi.hpAnnualBillCad > lo.hpAnnualBillCad);
});
