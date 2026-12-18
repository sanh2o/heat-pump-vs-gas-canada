import { chrome, loadData, fmt, COL, clear, hBars, tempBinSvg, badge, defaults, evaluateCity } from './common.js';
import { PARAMS } from './model.js';
chrome('calc');
const data = await loadData();
const $ = (id) => document.getElementById(id);
const q = new URLSearchParams(location.search);
const state = { cId: data.byId[q.get('c')] ? q.get('c') : 'ottawa', p: defaults() };
for (const k of Object.keys(PARAMS)) if (q.has(k) && isFinite(+q.get(k))) state.p[k] = +q.get(k);

$('city').innerHTML = data.cities.map((x) => `<option value="${x.id}">${x.name}, ${x.province}</option>`).join('');
const host = $('params');
for (const [k, [, lo, hi, step, unit, label, kind, note]] of Object.entries(PARAMS)) {
  const d = document.createElement('div'); d.className = 'ctl';
  d.innerHTML = `<label for="p-${k}">${label} <span class="v" id="pv-${k}"></span></label><input type="range" id="p-${k}" min="${lo}" max="${hi}" step="${step}"><div class="src"><span class="kind ${kind}">${kind}</span> ${note}</div>`;
  host.appendChild(d);
  $('p-' + k).oninput = () => { state.p[k] = +$('p-' + k).value; render(); };
}
$('city').onchange = () => { state.cId = $('city').value; render(); };
$('reset').onclick = () => { state.p = defaults(); render(); };

function render() {
  $('city').value = state.cId;
  for (const [k, [, , , , unit]] of Object.entries(PARAMS)) {
    $('p-' + k).value = state.p[k];
    $('pv-' + k).textContent = unit === 'share' ? fmt.pct(state.p[k], 0) : unit === 'mode' ? (Math.round(state.p[k]) === 1 ? 'Yes (save fee)' : 'No (keep gas)') : `${fmt.n(state.p[k], state.p[k] % 1 ? 2 : 0)} ${unit}`;
  }
  const base = defaults(), u = new URLSearchParams({ c: state.cId });
  for (const [k, v] of Object.entries(state.p)) if (v !== base[k]) u.set(k, v);
  history.replaceState(null, '', '?' + u.toString());

  const city = data.byId[state.cId], r = evaluateCity(city, state.p), [cls, word] = badge(r.bestMode);
  $('title').textContent = `${city.name}, ${city.province}`;
  $('lede').textContent = city.note;
  const kpis = [
    [`$${fmt.n(r.hpAnnualBillCad, 0)}/yr`, 'all-electric ccASHP bill', r.hpAnnualBillCad <= r.gasAnnualBillCad ? 'good' : 'warn'],
    [`$${fmt.n(r.gasAnnualBillCad, 0)}/yr`, 'gas furnace bill (incl meter fee)', ''],
    [`$${fmt.n(r.hybridAnnualBillCad, 0)}/yr`, `hybrid bill (cutover ${state.p.dual_fuel_switchover_c}°C)`, ''],
    [`${fmt.n(r.hpEffectiveCop, 2)}`, `seasonal COP (${fmt.n(r.hpBackupSharePct, 1)}% strip backup)`, ''],
    [`${fmt.n(r.co2SavedPct, 1)}%`, `CO₂ cut (${fmt.n(r.hpCo2KgYr, 0)} vs ${fmt.n(r.gasCo2KgYr, 0)} kg/yr)`, r.co2SavedPct > 70 ? 'good' : ''],
    [`${r.hpPaybackYrs == null ? 'No payback' : fmt.n(r.hpPaybackYrs, 1) + ' yr'}`, `simple payback on $${fmt.n(state.p.hp_net_capex_cad)} net`, ''],
  ];
  $('kpis').innerHTML = kpis.map(([b, s, c]) => `<div class="kpi ${c}"><b>${b}</b><span>${s}</span></div>`).join('') +
    `<div class="kpi"><b><span class="chip ${cls}">${word}</span></b><span>economic balance at ${r.economicSwitchoverC}°C</span></div>`;

  tempBinSvg(clear($('temp-chart')), city, state.p.dual_fuel_switchover_c);
  hBars(clear($('bill-comp')), [
    ['Gas Furnace', r.gasAnnualBillCad, COL.terra, `Fuel + $${city.gas_fixed_cad_yr} meter fee (${fmt.n(r.gasCo2KgYr)} kg CO₂)`],
    ['All-Electric HP', r.hpAnnualBillCad, COL.teal, `ccASHP + resistance strips (${fmt.n(r.hpCo2KgYr)} kg CO₂)`],
    ['Hybrid Dual-Fuel', r.hybridAnnualBillCad, COL.ochre, `HP above ${state.p.dual_fuel_switchover_c}°C + gas below`],
  ], { W: 540, left: 135, unit: (v) => `$${fmt.n(v, 0)}/yr` });
}
render();
