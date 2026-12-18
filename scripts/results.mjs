import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { defaults, evaluateCity } from '../web/js/model.js';

const root = new URL('..', import.meta.url);
const data = JSON.parse(readFileSync(new URL('web/data/study.json', root)));
const base = defaults();

const rows = data.cities.map((c) => {
  const r = evaluateCity(c, base);
  return {
    id: c.id,
    city: `${c.name}, ${c.province}`,
    hdd18: Math.round(c.hdd18_yr),
    design_99_c: c.design_temp_99_c,
    sc_cop: r.hpEffectiveCop.toFixed(2),
    gas_bill_cad: Math.round(r.gasAnnualBillCad),
    hp_bill_cad: Math.round(r.hpAnnualBillCad),
    hybrid_bill_cad: Math.round(r.hybridAnnualBillCad),
    hp_savings_cad: Math.round(r.hpNetSavingsCadYr),
    co2_cut_pct: r.co2SavedPct.toFixed(1),
    econ_switch_c: r.economicSwitchoverC.toFixed(1),
    best_mode: r.bestMode,
  };
});

mkdirSync(new URL('results/', root), { recursive: true });
const keys = Object.keys(rows[0]);
writeFileSync(new URL('results/results.csv', root), [keys.join(','), ...rows.map((r) => keys.map((k) => `"${r[k]}"`).join(','))].join('\n') + '\n');
let md = `# Reference Results — Cold-Climate Heat Pump vs. Gas · Canada\n\n| City | HDD18 | 99% Temp | sCOP | Gas Bill | All-Elec HP | Hybrid | Annual Diff | CO₂ Change | Switchover °C | Winner |\n|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---|\n`;
for (const r of rows) {
  md += `| ${r.city} | ${r.hdd18} | ${r.design_99_c}°C | ${r.sc_cop} | $${r.gas_bill_cad} | $${r.hp_bill_cad} | $${r.hybrid_bill_cad} | $${r.hp_savings_cad} | ${r.co2_cut_pct}% | ${r.econ_switch_c}°C | ${r.best_mode} |\n`;
}
writeFileSync(new URL('results/RESULTS.md', root), md);
console.log(`wrote ${rows.length} rows`);
