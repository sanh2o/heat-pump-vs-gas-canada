import { renderChrome, fmt, COL, svg, text, scale, hBars, clear, hover } from './kit.js';
import { defaults, copAtTemp, evaluateCity } from './model.js';

export const REPO = 'https://github.com/sanh2o/heat-pump-vs-gas-canada';
export async function loadData() {
  const d = await (await fetch('data/study.json')).json();
  d.byId = Object.fromEntries(d.cities.map((c) => [c.id, c]));
  return d;
}
export function chrome(active) {
  renderChrome({
    brandMain: 'Heat Pump vs. Gas', brandSub: '· Canada', repo: REPO,
    tabs: [['index', 'index.html', 'Cities'], ['calc', 'calculator.html', 'Calculator'], ['methods', 'methods.html', 'Methods &amp; sources']],
    active,
    footerHtml: `Independent residential heating study under <a href="https://sanh2o.github.io/">sanh2o / TeraCanada</a>. ERA5 2020–2024 + NEEP ccASHP curves. Model in <a href="${REPO}/blob/main/web/js/model.js">model.js</a>.`,
  });
}
export function badge(m) {
  return m === 'all-electric-hp' ? ['good', 'all-electric HP wins'] : m === 'hybrid-dual-fuel' ? ['warn', 'hybrid dual-fuel'] : ['bad', 'gas cheaper'];
}
export function tempBinSvg(host, city, switchoverC, { W = 540, H = 220 } = {}) {
  const bins = city.bins.filter(([t]) => t >= -36 && t <= 16);
  const L = 44, R = 16, T = 20, B = 30;
  const maxHrs = Math.max(400, ...bins.map((b) => b[1])) * 1.1;
  const xS = scale(0, bins.length, L, W - R), yS = scale(0, maxHrs, H - B, T);
  const bw = (W - L - R) / bins.length - 1.5;
  const el = svg('svg', { viewBox: `0 0 ${W} ${H}`, class: 'chart' });
  bins.forEach(([t, hrs], i) => {
    const col = t >= switchoverC ? COL.teal : t >= -25 ? COL.ochre : COL.terra;
    const h = (H - B) - yS(hrs);
    const bar = svg('rect', { x: xS(i), y: yS(hrs), width: Math.max(2, bw), height: Math.max(1, h), rx: 2, fill: col }, el);
    hover(bar, `<b>${t - 1}°C to ${t + 1}°C</b><br>${fmt.n(hrs, 0)} avg hrs/yr<br>ccASHP COP: ${fmt.n(copAtTemp(t), 2)}`);
    if ((t - 1) % 10 === 0) text(el, xS(i) + bw / 2, H - 9, `${t - 1}°C`, { 'text-anchor': 'middle', class: 'lbl' });
  });
  text(el, L, T, `ERA5 5-yr temperature hours/yr (${city.name})`, { class: 'lbl' });
  text(el, W - R, T, `Teal ≥ ${switchoverC}°C · Terra < −25°C`, { 'text-anchor': 'end', class: 'lbl', fill: COL.muted });
  host.appendChild(el);
}
export { fmt, COL, svg, text, scale, hBars, clear, hover, defaults, evaluateCity };
