import { chrome, loadData, fmt, COL, hBars, badge, defaults, evaluateCity } from './common.js';
chrome('index');
const data = await loadData();
const rows = data.cities.map((c) => ({ c, r: evaluateCity(c, defaults()) }));

hBars(document.getElementById('bill-chart'), rows.map(({ c, r }) => [
  `${c.name} (${c.province})`, r.hpAnnualBillCad, r.bestMode === 'all-electric-hp' ? COL.sage : r.bestMode === 'hybrid-dual-fuel' ? COL.ochre : COL.terra,
  `<b>${c.name}, ${c.province}</b><br>All-Elec HP: $${fmt.n(r.hpAnnualBillCad, 0)}/yr (sCOP ${fmt.n(r.hpEffectiveCop, 2)})<br>Gas Furnace: $${fmt.n(r.gasAnnualBillCad, 0)}/yr<br>Hybrid: $${fmt.n(r.hybridAnnualBillCad, 0)}/yr`,
]), { W: 540, left: 145, unit: (v) => `$${fmt.n(v, 0)}/yr` });

hBars(document.getElementById('co2-chart'), rows.map(({ c, r }) => [
  `${c.name} (${c.province})`, r.co2SavedPct, r.co2SavedPct >= 75 ? COL.teal : r.co2SavedPct >= 0 ? COL.ochre : COL.terra,
  `<b>${c.name}</b><br>Gas CO₂: ${fmt.n(r.gasCo2KgYr, 0)} kg/yr → HP CO₂: ${fmt.n(r.hpCo2KgYr, 0)} kg/yr (${fmt.n(r.co2SavedPct, 1)}% change)`,
]), { W: 540, left: 145, unit: (v) => `${fmt.n(v, 0)}%` });

document.getElementById('city-rows').innerHTML = rows.map(({ c, r }) => {
  const [cls, word] = badge(r.bestMode);
  return `<tr>
    <td><a href="calculator.html?c=${c.id}"><strong>${c.name}, ${c.province}</strong></a><div class="small">${fmt.n(c.hdd18_yr)} HDD · 99% ${c.design_temp_99_c}°C</div></td>
    <td><span class="chip ${cls}">${word}</span></td>
    <td class="n">${fmt.n(r.hpEffectiveCop, 2)}</td>
    <td class="n">$${fmt.n(r.gasAnnualBillCad, 0)}</td>
    <td class="n">$${fmt.n(r.hpAnnualBillCad, 0)}</td>
    <td class="n">$${fmt.n(r.hybridAnnualBillCad, 0)}</td>
    <td class="n">${fmt.n(r.co2SavedPct, 0)}%</td>
    <td class="n">${r.economicSwitchoverC}°C</td>
  </tr>`;
}).join('');

document.getElementById('findings').innerHTML = [
  ['1. Tariffs matter as much as −30°C weather', 'Winnipeg endures 819 hrs/yr below −15°C yet still breaks roughly even on bills because hydro electricity is 9.8¢/kWh—while mild Calgary loses on operating cost at 19.5¢/kWh vs. $7.50/GJ gas.'],
  ['2. Disconnecting the gas meter flips Toronto & Ottawa', 'Removing the $300/yr fixed natural-gas meter fee is worth more than ~200 HDDs of winter COP gain; keeping gas solely as a backup locks in that fixed overhead.'],
  ['3. Provincial grid mix decides whether carbon drops or stalls', 'Hydro-rich BC, Québec, and Manitoba slash heating CO₂ by >98%; coal/gas-heavy Alberta and Saskatchewan drop seasonal CO₂ only modestly until grid clean-up or dual-fuel pairing.'],
].map(([t, b]) => `<div class="card"><h3>${t}</h3><p class="small" style="color:var(--ink2)">${b}</p></div>`).join('');
