/* Dashboard de AgroScan: alerta temprana de riesgo por parcela (datos de ejemplo). */
const dashboardPlots = [
  {id: 'norte', name: 'Parcela Norte', crop: 'Papa', area: '1.2 ha', zone: 'Concepción', soil: 28, humidity: 88, temp: 17, frost: false, cases: 2, inspected: 9, lastScan: 'Posible rancha'},
  {id: 'sur', name: 'Parcela Sur', crop: 'Maíz', area: '0.8 ha', zone: 'Concepción', soil: 41, humidity: 70, temp: 22, frost: false, cases: 1, inspected: 6, lastScan: 'Posible roya'},
  {id: 'loma', name: 'Lote La Loma', crop: 'Papa', area: '0.6 ha', zone: 'Matahuasi', soil: 52, humidity: 64, temp: 3, frost: true, cases: 0, inspected: 4, lastScan: 'Sin síntomas'},
  {id: 'rio', name: 'Lote Río', crop: 'Maíz', area: '1.5 ha', zone: 'Orcotuna', soil: 58, humidity: 60, temp: 21, frost: false, cases: 0, inspected: 3, lastScan: 'Sin síntomas'},
  {id: 'huerta', name: 'Huerta Familiar', crop: 'Papa', area: '0.3 ha', zone: 'Concepción', soil: 47, humidity: 74, temp: 16, frost: false, cases: 1, inspected: 15, lastScan: 'Sin síntomas'}
];

const riskFactors = [
  {key: 'hidrico', test: p => p.soil < 35 ? 30 : p.soil < 45 ? 15 : 0, reason: 'estrés hídrico', action: 'Verificar la frecuencia de riego hoy por la mañana'},
  {key: 'clima', test: p => p.crop === 'Papa' && p.humidity >= 85 && p.temp >= 10 && p.temp <= 22 ? 25 : p.humidity >= 80 ? 10 : 0, reason: 'rancha por clima húmedo', action: 'Revisar el envés de las hojas en el sector más húmedo'},
  {key: 'helada', test: p => p.frost || p.temp <= 4 ? 30 : p.temp >= 28 ? 20 : 0, reason: 'helada', action: 'Cubrir los surcos o regar ligeramente antes del anochecer'},
  {key: 'plagas', test: p => Math.min(p.cases * 12, 30), reason: 'plaga por casos recientes', action: 'Escanear las plantas vecinas a los casos anteriores'},
  {key: 'inspeccion', test: p => p.inspected > 14 ? 25 : p.inspected > 7 ? 15 : 0, reason: 'daño no detectado por falta de inspección', action: 'Programar una inspección técnica esta semana'}
];

function plotRisk(plot) {
  const parts = riskFactors.map(f => ({...f, points: f.test(plot)})).sort((a, b) => b.points - a.points);
  const score = Math.min(100, parts.reduce((sum, f) => sum + f.points, 0));
  const level = score >= 60 ? 'critico' : score >= 30 ? 'medio' : 'bajo';
  return {score, level, main: parts[0].points ? parts[0] : null, parts};
}
const levelText = {bajo: 'Bajo', medio: 'Medio', critico: 'Crítico'};
const levelState = {bajo: 'Sana', medio: 'En observación', critico: 'En alerta'};

function dashState(key, fallback) { try { return JSON.parse(readStorage(key, fallback)); } catch (error) { return JSON.parse(fallback); } }
function dashSave(key, value) { writeStorage(key, JSON.stringify(value)); }

function riskSeries(plot, score) {
  const seed = plot.id.split('').reduce((sum, c) => sum + c.charCodeAt(0), 0);
  return Array.from({length: 14}, (_, i) => {
    const wave = Math.sin((seed + i) * 0.9) * 6;
    const trend = (score - 30) * (i / 13);
    return Math.max(3, Math.min(98, Math.round(28 + trend + wave)));
  }).map((v, i, arr) => i === arr.length - 1 ? score : v);
}

function trendChart(series) {
  const w = 560, h = 190, padL = 34, padB = 26, padT = 16;
  const x = i => padL + i * (w - padL - 10) / (series.length - 1);
  const y = v => padT + (100 - v) * (h - padT - padB) / 100;
  const days = series.map((_, i) => { const d = new Date(); d.setDate(d.getDate() - (series.length - 1 - i)); return d; });
  const points = series.map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(' ');
  const band = (from, to, cls) => `<rect class="band ${cls}" x="${padL}" y="${y(to)}" width="${w - padL - 10}" height="${y(from) - y(to)}"/>`;
  const labels = [0, 30, 60, 100].map(v => `<text x="${padL - 6}" y="${y(v) + 4}" text-anchor="end">${v}</text>`).join('');
  const xlabels = days.map((d, i) => i % 3 === 1 ? `<text x="${i === days.length - 1 ? x(i) + 6 : x(i)}" y="${h - 6}" text-anchor="${i === days.length - 1 ? 'end' : 'middle'}">${d.getDate()}/${d.getMonth() + 1}</text>` : '').join('');
  const last = series[series.length - 1];
  return `<svg class="trend" viewBox="0 0 ${w} ${h}" role="img" aria-label="Nivel de riesgo de los últimos 14 días; hoy ${last} de 100">${band(0, 30, 'b-low')}${band(30, 60, 'b-mid')}${band(60, 100, 'b-high')}${labels}${xlabels}<polyline points="${points}"/>${series.map((v, i) => `<circle cx="${x(i)}" cy="${y(v)}" r="${i === series.length - 1 ? 5 : 2.5}"><title>${days[i].toLocaleDateString('es-PE')}: ${v}</title></circle>`).join('')}</svg>`;
}

function syncLabel() {
  const sync = dashState('agroscan-sync', '{"last":0,"pending":0}');
  const online = navigator.onLine;
  const ago = sync.last ? Math.max(0, Math.round((Date.now() - sync.last) / 60000)) : null;
  const when = ago === null ? 'aún no sincronizado' : ago < 1 ? 'hace menos de 1 min' : ago < 60 ? `hace ${ago} min` : `el ${new Date(sync.last).toLocaleString('es-PE')}`;
  if (!online) return `<span class="sync off" role="status">● Sin conexión · ${sync.pending} cambio(s) pendiente(s) · última sincronización ${when}</span>`;
  if (sync.pending) return `<span class="sync wait" role="status">● En línea · ${sync.pending} cambio(s) por sincronizar</span>`;
  return `<span class="sync ok" role="status">● Datos al día · sincronizado ${when}</span>`;
}
function syncNow() {
  const sync = dashState('agroscan-sync', '{"last":0,"pending":0}');
  if (!navigator.onLine) { notify('Sin conexión: los cambios se guardan en este navegador y se sincronizarán al volver la señal.'); return; }
  dashSave('agroscan-sync', {last: Date.now(), pending: 0});
}
function queueChange() {
  const sync = dashState('agroscan-sync', '{"last":0,"pending":0}');
  sync.pending += 1; dashSave('agroscan-sync', sync);
  if (navigator.onLine) syncNow();
}

let dashboardPlot = 'norte';
let dashboardDetail = '';

function renderDashboard() {
  const data = dashboardPlots.map(p => ({...p, risk: plotRisk(p)}));
  const attended = dashState('agroscan-attended', '[]');
  const history = dashState('agroscan-alert-history', '[]');
  const count = level => data.filter(p => p.risk.level === level).length;
  const priority = data.filter(p => p.risk.level !== 'bajo').sort((a, b) => b.risk.score - a.risk.score);
  const latestScan = records[0];
  const selected = data.find(p => p.id === dashboardPlot) || data[0];

  const priorityHtml = priority.length ? priority.slice(0, 3).map(p => {
    const done = attended.includes(p.id);
    return `<article class="priority ${p.risk.level}${done ? ' done' : ''}"><div><span class="pill ${p.risk.level}">${levelText[p.risk.level]} · ${p.risk.score}/100</span><h4>${escapeText(p.name)} — riesgo ${p.risk.level === 'critico' ? 'alto' : 'moderado'} de ${p.risk.main.reason} en 48–72 h</h4><p class="todo">Qué hacer ya: <strong>${p.risk.main.action}.</strong></p></div><button type="button" class="small-button" data-attend="${p.id}" ${done ? 'disabled' : ''}>${done ? '✓ Atendida' : 'Marcar como atendida'}</button></article>`;
  }).join('') : '<p>No hay parcelas con riesgo hoy.</p>';

  const cards = data.map(p => `<article class="risk-card ${p.risk.level}"><div class="light" aria-hidden="true"><i></i><i></i><i></i></div><div><h4>${escapeText(p.name)}</h4><p>${p.crop} · ${p.area} · ${p.zone}</p><strong>Riesgo ${levelText[p.risk.level]}</strong><span class="score">${p.risk.score}/100</span></div></article>`).join('');

  const rows = data.map(p => {
    const scan = latestScan && latestScan.crop === p.crop && p.id === (p.crop === 'Papa' ? 'norte' : 'sur') ? `${latestScan.result} · ${latestScan.date}` : `${p.lastScan} · hace ${p.inspected} día(s)`;
    const open = dashboardDetail === p.id;
    const detail = open ? `<tr class="detail"><td colspan="4"><div class="signals"><span>Humedad del suelo <b>${p.soil} %</b></span><span>Humedad relativa <b>${p.humidity} %</b></span><span>Temperatura <b>${p.temp} °C${p.frost ? ' (helada prevista)' : ''}</b></span><span>Casos de plaga (30 días) <b>${p.cases}</b></span><span>Días sin inspección <b>${p.inspected}</b></span></div><p>${p.risk.parts.filter(f => f.points).map(f => `${f.reason} (+${f.points})`).join(' · ') || 'Sin factores de riesgo activos.'}</p></td></tr>` : '';
    return `<tr><td><strong>${escapeText(p.name)}</strong><br><small>${p.crop} · ${p.area}</small></td><td>${escapeText(scan)}</td><td><span class="pill ${p.risk.level}">${levelState[p.risk.level]}</span></td><td><button type="button" class="link-button" data-detail="${p.id}" aria-expanded="${open}">${open ? 'Ocultar' : 'Ver detalle'}</button></td></tr>${detail}`;
  }).join('');

  const historyHtml = [...history,
    {plot: 'Parcela Sur', text: 'Riesgo de roya por lluvias seguidas', state: 'Prevenida', date: 'hace 3 días'},
    {plot: 'Lote Río', text: 'Estrés hídrico tras 5 días sin riego', state: 'Atendida', date: 'hace 6 días'},
    {plot: 'Parcela Norte', text: 'Rancha detectada en el sector B', state: 'Atendida', date: 'hace 11 días'}
  ].slice(0, 6).map(a => `<li><span class="pill ${a.state === 'Prevenida' ? 'bajo' : 'ok'}">${a.state}</span><div><strong>${escapeText(a.plot)}</strong> — ${escapeText(a.text)}<small>${escapeText(a.date)}</small></div></li>`).join('');

  content.innerHTML = `<div class="dash-head"><div><p class="eyebrow">PANEL DE RIESGO</p><h3>Antes de que se malogre</h3><p>Alertas tempranas por parcela calculadas con humedad, clima, plagas e inspecciones. <em>Datos de ejemplo.</em></p></div><div class="sync-box">${syncLabel()}<button type="button" class="small-button" id="sync-now">Sincronizar ahora</button></div></div>
  <div class="counters"><div><b>${data.length}</b><span>Parcelas monitoreadas</span></div><div class="c-bajo"><b>${count('bajo')}</b><span>Sanas</span></div><div class="c-medio"><b>${count('medio')}</b><span>En observación</span></div><div class="c-critico"><b>${count('critico')}</b><span>En alerta</span></div></div>
  <section class="dash-block"><h4>◆ Prioridad hoy</h4>${priorityHtml}</section>
  <section class="dash-block"><h4>Riesgo de cultivo por parcela</h4><div class="risk-grid">${cards}</div></section>
  <div class="dash-two"><section class="dash-block"><div class="block-head"><h4>Tendencia de riesgo · últimos 14 días</h4><select id="trend-plot" aria-label="Parcela del gráfico">${data.map(p => `<option value="${p.id}" ${p.id === selected.id ? 'selected' : ''}>${escapeText(p.name)}</option>`).join('')}</select></div>${trendChart(riskSeries(selected, selected.risk.score))}<p class="legend"><span class="b-low"></span>Bajo <span class="b-mid"></span>Medio <span class="b-high"></span>Crítico</p></section>
  <section class="dash-block"><h4>Historial de alertas</h4><ul class="alert-history">${historyHtml}</ul></section></div>
  <section class="dash-block"><h4>Estado de parcelas y cultivos</h4><div class="table-wrap"><table class="plots"><thead><tr><th>Parcela</th><th>Último escaneo / diagnóstico</th><th>Estado</th><th></th></tr></thead><tbody>${rows}</tbody></table></div></section>`;
}

content.addEventListener('click', event => {
  if (event.target.id === 'sync-now') { syncNow(); renderDashboard(); if (navigator.onLine) notify('Datos sincronizados.'); return; }
  const detail = event.target.closest('[data-detail]');
  if (detail) { dashboardDetail = dashboardDetail === detail.dataset.detail ? '' : detail.dataset.detail; renderDashboard(); return; }
  const attend = event.target.closest('[data-attend]');
  if (attend) {
    const plot = dashboardPlots.find(p => p.id === attend.dataset.attend);
    const attended = dashState('agroscan-attended', '[]'); attended.push(plot.id); dashSave('agroscan-attended', attended);
    const history = dashState('agroscan-alert-history', '[]');
    history.unshift({plot: plot.name, text: `Riesgo de ${plotRisk(plot).main.reason}`, state: 'Atendida', date: new Date().toLocaleString('es-PE')});
    dashSave('agroscan-alert-history', history.slice(0, 10));
    queueChange(); renderDashboard(); notify(`Alerta de ${plot.name} marcada como atendida.`);
  }
});
content.addEventListener('change', event => {
  if (event.target.id === 'trend-plot') { dashboardPlot = event.target.value; renderDashboard(); document.querySelector('#trend-plot').focus(); }
});
['online', 'offline'].forEach(type => window.addEventListener(type, () => {
  if (type === 'online') syncNow();
  if (document.querySelector('#sync-now')) renderDashboard();
}));
