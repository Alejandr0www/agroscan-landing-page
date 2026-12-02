/* Panel de riesgo de AgroScan: alerta temprana por parcela.
   Las parcelas parten de datos de ejemplo y cambian con lo que hace el usuario
   (análisis de hojas y alertas atendidas). Todo se guarda solo en este navegador. */
const defaultPlots = [
  {id: 'norte', name: 'Parcela Norte', crop: 'Papa', area: '1.2 ha', zone: 'Concepción', soil: 28, humidity: 88, temp: 17, frost: false, cases: 2, inspected: 9, lastScan: 'Posible rancha', lastScanDate: ''},
  {id: 'sur', name: 'Parcela Sur', crop: 'Maíz', area: '0.8 ha', zone: 'Concepción', soil: 41, humidity: 70, temp: 22, frost: false, cases: 1, inspected: 6, lastScan: 'Posible roya', lastScanDate: ''},
  {id: 'loma', name: 'Lote La Loma', crop: 'Papa', area: '0.6 ha', zone: 'Matahuasi', soil: 52, humidity: 64, temp: 3, frost: true, cases: 0, inspected: 4, lastScan: 'Sin síntomas', lastScanDate: ''},
  {id: 'rio', name: 'Lote Río', crop: 'Maíz', area: '1.5 ha', zone: 'Orcotuna', soil: 58, humidity: 60, temp: 21, frost: false, cases: 0, inspected: 3, lastScan: 'Sin síntomas', lastScanDate: ''},
  {id: 'huerta', name: 'Huerta Familiar', crop: 'Papa', area: '0.3 ha', zone: 'Concepción', soil: 47, humidity: 74, temp: 16, frost: false, cases: 1, inspected: 15, lastScan: 'Sin síntomas', lastScanDate: ''}
];

const riskFactors = [
  {key: 'hidrico', test: p => p.soil < 35 ? 30 : p.soil < 45 ? 15 : 0,
    headline: () => 'riesgo de estrés hídrico en 48–72 h', reason: 'suelo seco',
    action: 'Verificar la frecuencia de riego hoy por la mañana', done: 'Riego ajustado',
    mitigate: p => { p.soil = 55; }},
  {key: 'clima', test: p => p.protected ? 0 : p.crop === 'Papa' && p.humidity >= 85 && p.temp >= 10 && p.temp <= 22 ? 25 : p.humidity >= 80 ? 10 : 0,
    headline: () => 'clima favorable para la rancha en 48–72 h', reason: 'clima húmedo',
    action: 'Revisar el envés de las hojas en el sector más húmedo', done: 'Revisión preventiva hecha',
    mitigate: p => { p.protected = true; }},
  {key: 'helada', test: p => p.frostReady ? 0 : p.frost || p.temp <= 4 ? 30 : p.temp >= 28 ? 20 : 0,
    headline: () => 'posible helada en las próximas 48 h', reason: 'helada prevista',
    action: 'Cubrir los surcos o regar ligeramente antes del anochecer', done: 'Cultivo protegido de la helada',
    mitigate: p => { p.frostReady = true; }},
  {key: 'plagas', test: p => Math.min(p.cases * 12, 30),
    headline: () => 'la plaga podría extenderse en 48–72 h', reason: 'casos recientes de plaga',
    action: 'Revisar y escanear las plantas vecinas a los casos detectados', done: 'Focos de plaga controlados',
    mitigate: p => { p.cases = 0; }},
  {key: 'inspeccion', test: p => p.inspected > 14 ? 25 : p.inspected > 7 ? 15 : 0,
    headline: p => `${p.inspected} días sin revisar: un problema podría pasar desapercibido`, reason: 'días sin inspección',
    action: 'Programar una inspección técnica esta semana', done: 'Inspección realizada',
    mitigate: p => { p.inspected = 0; }}
];

function plotRisk(plot) {
  const parts = riskFactors.map(f => ({...f, points: f.test(plot)})).sort((a, b) => b.points - a.points);
  const score = Math.min(100, parts.reduce((sum, f) => sum + f.points, 0));
  const level = score >= 60 ? 'critico' : score >= 30 ? 'medio' : 'bajo';
  return {score, level, main: parts[0].points ? parts[0] : null, parts};
}
const levelText = {bajo: 'Bajo', medio: 'Medio', critico: 'Crítico'};
const levelState = {bajo: 'Sana', medio: 'En observación', critico: 'En alerta'};
const levelAlert = {medio: 'Riesgo moderado', critico: 'Riesgo alto'};

function dashState(key, fallback) { try { const v = JSON.parse(readStorage(key, JSON.stringify(fallback))); return v ?? fallback; } catch (error) { return fallback; } }
function dashSave(key, value) { writeStorage(key, JSON.stringify(value)); }
function getPlots() {
  const saved = dashState('agroscan-plots', null);
  return Array.isArray(saved) && saved.length ? saved : defaultPlots.map(p => ({...p}));
}
function savePlots(plots) { dashSave('agroscan-plots', plots); }
function addHistory(entry) {
  const history = dashState('agroscan-alert-history', []);
  history.unshift({...entry, date: new Date().toLocaleString('es-PE')});
  dashSave('agroscan-alert-history', history.slice(0, 12));
}

/* Registro diario del puntaje: los días sin registro se muestran como estimación de ejemplo. */
function dayKey(date) { const d = new Date(date.getTime() - date.getTimezoneOffset() * 60000); return d.toISOString().slice(0, 10); }
function logScores(plots) {
  const log = dashState('agroscan-risk-log', {});
  const today = dayKey(new Date());
  plots.forEach(p => { log[p.id] = log[p.id] || {}; log[p.id][today] = plotRisk(p).score; });
  dashSave('agroscan-risk-log', log);
  return log;
}
function riskSeries(plot, log) {
  const seed = plot.id.split('').reduce((sum, c) => sum + c.charCodeAt(0), 0);
  const base = defaultPlots.find(p => p.id === plot.id);
  const start = base ? plotRisk(base).score : 30;
  return Array.from({length: 14}, (_, i) => {
    const d = new Date(); d.setDate(d.getDate() - (13 - i));
    const real = log[plot.id] && log[plot.id][dayKey(d)];
    if (real !== undefined) return {date: d, value: real, real: true};
    const estimate = Math.round(28 + (start - 28) * (i / 13) + Math.sin((seed + i) * 0.9) * 6);
    return {date: d, value: Math.max(3, Math.min(98, estimate)), real: false};
  });
}

function trendChart(series) {
  const w = 560, h = 190, padL = 34, padB = 26, padT = 16;
  const x = i => padL + i * (w - padL - 10) / (series.length - 1);
  const y = v => padT + (100 - v) * (h - padT - padB) / 100;
  const points = series.map((s, i) => `${x(i).toFixed(1)},${y(s.value).toFixed(1)}`).join(' ');
  const band = (from, to, cls) => `<rect class="band ${cls}" x="${padL}" y="${y(to)}" width="${w - padL - 10}" height="${y(from) - y(to)}"/>`;
  const labels = [0, 30, 60, 100].map(v => `<text x="${padL - 6}" y="${y(v) + 4}" text-anchor="end">${v}</text>`).join('');
  const last = series.length - 1;
  const xlabels = series.map((s, i) => i % 3 === 1 ? `<text x="${i === last ? x(i) + 6 : x(i)}" y="${h - 6}" text-anchor="${i === last ? 'end' : 'middle'}">${s.date.getDate()}/${s.date.getMonth() + 1}</text>` : '').join('');
  const dots = series.map((s, i) => `<circle class="${s.real ? 'real' : 'est'}" cx="${x(i)}" cy="${y(s.value)}" r="${i === last ? 5 : 3}"><title>${s.date.toLocaleDateString('es-PE')}: ${s.value}${s.real ? '' : ' (estimado)'}</title></circle>`).join('');
  return `<svg class="trend" viewBox="0 0 ${w} ${h}" role="img" aria-label="Nivel de riesgo de los últimos 14 días; hoy ${series[last].value} de 100">${band(0, 30, 'b-low')}${band(30, 60, 'b-mid')}${band(60, 100, 'b-high')}${labels}${xlabels}<polyline points="${points}"/>${dots}</svg>`;
}

function syncLabel() {
  const sync = dashState('agroscan-sync', {last: 0, pending: 0});
  const ago = sync.last ? Math.max(0, Math.round((Date.now() - sync.last) / 60000)) : null;
  const when = ago === null ? 'aún no sincronizado' : ago < 1 ? 'hace menos de 1 min' : ago < 60 ? `hace ${ago} min` : `el ${new Date(sync.last).toLocaleString('es-PE')}`;
  if (!(window.agroscanOnline ? window.agroscanOnline() : navigator.onLine)) return `<span class="sync off" role="status">● Sin conexión · ${sync.pending} cambio(s) pendiente(s)</span>`;
  if (sync.pending) return `<span class="sync wait" role="status">● ${sync.pending} cambio(s) por sincronizar</span>`;
  return `<span class="sync ok" role="status">● Demo local · ${when}</span>`;
}
function syncNow() {
  if (!(window.agroscanOnline ? window.agroscanOnline() : navigator.onLine)) { notify('Sin conexión: los cambios se guardan en este navegador y se marcarán como sincronizados al volver la señal.'); return false; }
  dashSave('agroscan-sync', {last: Date.now(), pending: 0});
  return true;
}
function queueChange() {
  const sync = dashState('agroscan-sync', {last: 0, pending: 0});
  sync.pending += 1; dashSave('agroscan-sync', sync);
  if ((window.agroscanOnline ? window.agroscanOnline() : navigator.onLine)) syncNow();
}

let dashboardPlot = 'norte';
let dashboardDetail = '';
let dashboardMore = true;

function renderDashboard() {
  if (!currentId) return;
  const plots = getPlots();
  const log = logScores(plots);
  const data = plots.map(p => ({...p, risk: plotRisk(p)}));
  const history = dashState('agroscan-alert-history', []);
  const count = level => data.filter(p => p.risk.level === level).length;
  const priority = data.filter(p => p.risk.level !== 'bajo').sort((a, b) => b.risk.score - a.risk.score);
  const selected = data.find(p => p.id === dashboardPlot) || data[0];

  const priorityHtml = priority.length ? priority.slice(0, 3).map(p => `<article class="priority ${p.risk.level}"><div><span class="pill ${p.risk.level}">${levelAlert[p.risk.level]}</span><h4>${escapeText(p.name)} — ${p.risk.main.headline(p)}</h4><p class="todo">Qué hacer ya: <strong>${p.risk.main.action}.</strong></p></div>${role !== 'cooperativa' ? '<button type="button" class="small-button" data-attend="' + p.id + '">Ya lo hice</button>' : ''}</article>`).join('')
    : '<p class="all-good">Todo en orden hoy: ninguna parcela necesita atención urgente.</p>';

  const cards = data.map(p => `<article class="risk-card ${p.risk.level}"><div class="light" aria-hidden="true"><i></i><i></i><i></i></div><div><h4>${escapeText(p.name)}</h4><p>${p.crop} · ${escapeText(p.area)}</p><strong>Riesgo ${levelText[p.risk.level]}</strong><span class="why">${p.risk.main ? p.risk.main.reason : 'sin alertas'}</span></div></article>`).join('');

  const rows = data.map(p => {
    const scan = p.lastScanDate ? `${p.lastScan} · ${p.lastScanDate}` : `${p.lastScan} · hace ${p.inspected} día(s)`;
    const open = dashboardDetail === p.id;
    const detail = open ? `<tr class="detail"><td colspan="4"><div class="signals"><span>Humedad del suelo <b>${p.soil} %</b></span><span>Humedad relativa <b>${p.humidity} %</b></span><span>Temperatura <b>${p.temp} °C${p.frost ? ' (helada prevista)' : ''}</b></span><span>Casos de plaga <b>${p.cases}</b></span><span>Días sin inspección <b>${p.inspected}</b></span></div><p>Puntaje ${p.risk.score}/100: ${p.risk.parts.filter(f => f.points).map(f => `${f.reason} (+${f.points})`).join(' · ') || 'sin factores de riesgo activos.'}</p></td></tr>` : '';
    return `<tr><td><strong>${escapeText(p.name)}</strong><br><small>${p.crop} · ${escapeText(p.area)} · ${escapeText(p.zone)}</small></td><td>${escapeText(scan)}</td><td><span class="pill ${p.risk.level}">${levelState[p.risk.level]}</span></td><td><button type="button" class="link-button" data-detail="${p.id}" aria-expanded="${open}">${open ? 'Ocultar' : 'Ver detalle'}</button></td></tr>${detail}`;
  }).join('');

  const historyHtml = history.length ? history.slice(0, 6).map(a => `<li><span class="pill ${a.state === 'Detectada' ? 'medio' : 'ok'}">${escapeText(a.state)}</span><div><strong>${escapeText(a.plot)}</strong> — ${escapeText(a.text)}<small>${escapeText(a.date)}</small></div></li>`).join('')
    : '<li class="empty">Aún no hay alertas atendidas ni análisis. Cuando marques «Ya lo hice» o analices una hoja, aparecerán aquí.</li>';

  content.innerHTML = `<div class="dash-head"><div><p class="eyebrow">PANEL DE RIESGO · DATOS DE EJEMPLO</p><h3>${role === 'agricultor' ? 'Antes de que se malogre' : 'Seguimiento de parcelas'}</h3></div><div class="sync-box">${syncLabel()}<button type="button" class="link-button" id="sync-now">Sincronizar ahora</button></div></div>
  <section class="dash-block"><h4>Prioridad hoy</h4>${priorityHtml}</section>
  <section class="dash-block"><div class="block-head"><h4>${role === 'agricultor' ? 'Tus parcelas' : 'Parcelas de ejemplo'}</h4><p class="mini-count"><span class="pill bajo">${count('bajo')} sanas</span> <span class="pill medio">${count('medio')} en observación</span> <span class="pill critico">${count('critico')} en alerta</span></p></div><div class="risk-grid">${cards}</div>${role !== 'cooperativa' ? '<p class="dash-tip">Analiza una hoja para actualizar el riesgo de una parcela. <button type="button" class="link-button" data-go="scan">Analizar una hoja →</button></p>' : '<p class="dash-tip">Vista de seguimiento de ejemplo. Las acciones de campo corresponden al agricultor o técnico.</p>'}</section>
  <details class="dash-more" id="dash-more" ${dashboardMore ? 'open' : ''}><summary>Ver más: tendencia, historial y estado de cada parcela</summary>
  <div class="dash-two"><section class="dash-block"><div class="block-head"><h4>Tendencia de riesgo · 14 días</h4><select id="trend-plot" aria-label="Parcela del gráfico">${data.map(p => `<option value="${p.id}" ${p.id === selected.id ? 'selected' : ''}>${escapeText(p.name)}</option>`).join('')}</select></div>${trendChart(riskSeries(selected, log))}<p class="legend"><span class="b-low"></span>Bajo <span class="b-mid"></span>Medio <span class="b-high"></span>Crítico <span class="dot real"></span>Registrado <span class="dot est"></span>Estimado</p></section>
  <section class="dash-block"><h4>Historial de alertas</h4><ul class="alert-history">${historyHtml}</ul></section></div>
  <section class="dash-block"><h4>Estado de parcelas y cultivos</h4><div class="table-wrap"><table class="plots"><thead><tr><th>Parcela</th><th>Último escaneo / diagnóstico</th><th>Estado</th><th></th></tr></thead><tbody>${rows}</tbody></table></div>${role !== 'cooperativa' ? '<p><button type="button" class="link-button" id="reset-plots">Restablecer datos de ejemplo</button></p>' : ''}</section></details>`;
}

/* Integración con el análisis de hojas */
function scanPlotField() {
  const plots = getPlots();
  const crop = lastCrop === 'papa' ? 'Papa' : 'Maíz';
  const first = (plots.find(p => p.crop === crop) || plots[0]).id;
  return `<label for="scan-plot">Parcela</label><select id="scan-plot">${plots.map(p => `<option value="${p.id}" data-crop="${p.crop === 'Papa' ? 'papa' : 'maiz'}" ${p.id === first ? 'selected' : ''}>${escapeText(p.name)} (${p.crop})</option>`).join('')}</select>`;
}
function registerScan(plotId, result) {
  const plots = getPlots();
  const plot = plots.find(p => p.id === plotId);
  if (!plot) return null;
  const before = plotRisk(plot);
  plot.inspected = 0;
  plot.cases += 1;
  plot.protected = false;
  plot.lastScan = result;
  plot.lastScanDate = new Date().toLocaleString('es-PE');
  savePlots(plots);
  const after = plotRisk(plot);
  addHistory({plot: plot.name, text: `Análisis de hoja: ${result}`, state: 'Detectada'});
  queueChange();
  return {plot, before, after};
}

content.addEventListener('change', event => {
  if (event.target.id === 'trend-plot') { dashboardPlot = event.target.value; renderDashboard(); document.querySelector('#trend-plot').focus(); }
  if (event.target.id === 'scan-plot') { const crop = document.querySelector('#crop'); if (crop) crop.value = event.target.selectedOptions[0].dataset.crop; }
});
content.addEventListener('toggle', event => { if (event.target.id === 'dash-more') dashboardMore = event.target.open; }, true);
content.addEventListener('submit', event => {
  if (event.target.id !== 'scan-form') return;
  const select = document.querySelector('#scan-plot');
  if (!select || !currentResult) return;
  const change = registerScan(select.value, currentResult.result);
  if (!change) return;
  currentResult.plot = change.plot.name;
  const moved = change.before.level === change.after.level ? `sigue en <strong>${levelText[change.after.level]}</strong>` : `pasó de ${levelText[change.before.level]} a <strong>${levelText[change.after.level]}</strong>`;
  document.querySelector('#result').insertAdjacentHTML('beforeend', `<p class="scan-impact">Riesgo de ${escapeText(change.plot.name)}: ${moved} (${change.before.score} → ${change.after.score}). <button type="button" class="link-button" data-go="dashboard">Ver panel de riesgo →</button></p>`);
});
content.addEventListener('click', event => {
  const summary = event.target.closest('#dash-more > summary'); if (summary) { dashboardMore = !summary.parentElement.open; return; }
  if (event.target.id === 'sync-now') { if (syncNow()) notify('Sincronización simulada completada.'); renderDashboard(); return; }
  if (event.target.id === 'reset-plots' && role !== 'cooperativa') { savePlots(defaultPlots.map(p => ({...p}))); dashSave('agroscan-risk-log', {}); dashSave('agroscan-alert-history', []); renderDashboard(); notify('Se restablecieron los datos de ejemplo.'); return; }
  const detail = event.target.closest('[data-detail]');
  if (detail) { dashboardDetail = dashboardDetail === detail.dataset.detail ? '' : detail.dataset.detail; renderDashboard(); return; }
  const attend = event.target.closest('[data-attend]');
  if (attend && role !== 'cooperativa') {
    const plots = getPlots();
    const plot = plots.find(p => p.id === attend.dataset.attend);
    const risk = plotRisk(plot);
    if (!risk.main) return;
    risk.main.mitigate(plot);
    savePlots(plots);
    const after = plotRisk(plot);
    addHistory({plot: plot.name, text: risk.main.done, state: 'Atendida'});
    queueChange(); renderDashboard();
    notify(`${plot.name}: ${risk.main.done.toLowerCase()}. Riesgo ${levelText[risk.level]} → ${levelText[after.level]} (${risk.score} → ${after.score}).`);
  }
});
['online', 'offline'].forEach(type => window.addEventListener(type, () => {
  if (type === 'online' && currentId) syncNow();
  if (document.querySelector('#sync-now')) renderDashboard();
}));
