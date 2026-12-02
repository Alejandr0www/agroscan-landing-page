const content = document.querySelector('#view-content');
const status = document.querySelector('#app-status');
const logout = document.querySelector('#logout');
const links = document.querySelectorAll('[data-view]');
let user = '';
let role = 'agricultor';
let currentId = '';
let records = [];
let lastCrop = 'papa';
function dataKey(key) { return currentId ? key + ':' + currentId : key; }
function readStorage(key, fallback) { try { return localStorage.getItem(dataKey(key)) || fallback; } catch (error) { return fallback; } }
function writeStorage(key, value) { try { localStorage.setItem(dataKey(key), value); } catch (error) { /* Sin almacenamiento, los cambios solo duran en esta sesión. */ } }
let currentResult = null;
const escapeText = value => String(value).replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
function notify(message) { status.textContent = message; }
function show(view) {
  if (!allowedViews.includes(view)) return;
  status.textContent = '';
  if (view === 'dashboard' && role !== 'agricultor') {
    links.forEach(link => link.classList.toggle('active', link.dataset.view === view));
    renderRoleDashboard();
    return;
  }
  links.forEach(link => link.classList.toggle('active', link.dataset.view === view));
  if (view === 'home') content.innerHTML = `<p class="eyebrow">MI ESPACIO</p><h3>Hola, ${escapeText(user)} 👋</h3><p>Tu cultivo merece una mirada. ¿Qué quieres hacer hoy?</p><div class="app-grid"><article class="app-card dash-cta"><h4>⚑ Panel de riesgo</h4><p>Mira qué parcelas necesitan atención antes de que se malogren.</p><button data-go="dashboard">Ver panel →</button></article><article class="app-card"><h4>✳ Analizar una hoja</h4><p>Prueba un resultado de ejemplo para papa o maíz.</p><button data-go="scan">Comenzar →</button></article><article class="app-card"><h4>▤ Mis registros</h4><p>Tienes ${records.length} resultado(s) guardado(s) en este navegador.</p><button data-go="history">Ver historial →</button></article><article class="app-card"><h4>✉ Hablar con un técnico</h4><p>Escribe una consulta de prueba sobre tu cultivo.</p><button data-go="consult">Crear consulta →</button></article><article class="app-card"><h4>☀ Preferencias</h4><p>Activa el modo de mayor contraste para explorar la interfaz.</p><button data-go="settings">Ver preferencias →</button></article></div>`;
  if (view === 'home') content.innerHTML += `<div class="app-card" style="margin-top:14px"><h4>Tu perfil: ${role === 'agricultor' ? 'Agricultor o comunero' : role === 'tecnico' ? 'Técnico o extensionista' : 'Administrador de cooperativa'}</h4><p>Explora las tareas y los ejemplos pensados para tu perfil.</p><button data-go="segment">Abrir mi espacio →</button></div>`;
  if ((view === 'dashboard' || view === 'risk') && typeof renderDashboard === 'function') renderDashboard();
  if (view === 'segment') {
    const segments = {
      agricultor: `<p class="eyebrow">AGRICULTOR O COMUNERO</p><h3>Tu parcela</h3><p>Revisa tus cultivos, consulta resultados y solicita orientación.</p><div class="app-grid"><article class="app-card"><h4>Analizar cultivo</h4><p>Selecciona papa o maíz y observa un resultado simulado.</p><button data-go="scan">Analizar hoja →</button></article><article class="app-card"><h4>Mis observaciones</h4><p>Consulta tus resultados de ejemplo guardados en este navegador.</p><button data-go="history">Ver historial →</button></article><article class="app-card"><h4>Orientación</h4><p>Escribe una consulta de prueba a un técnico.</p><button data-go="consult">Consultar →</button></article></div>`,
      tecnico: `<p class="eyebrow">TÉCNICO O EXTENSIONISTA</p><h3>Seguimiento de campo</h3><p>Registra inspecciones de ejemplo durante tus visitas. Se guardan solo en este navegador.</p><form id="inspection-form" class="app-card"><label for="plot">Nombre de parcela</label><input id="plot" required maxlength="60" placeholder="Ejemplo: Parcela Norte"><label for="inspection-crop">Cultivo</label><select id="inspection-crop"><option>Papa</option><option>Maíz</option></select><label for="observation">Observación</label><textarea id="observation" required rows="3" maxlength="300" placeholder="Describe lo observado"></textarea><p><button class="button">Guardar inspección de prueba</button></p></form><div id="inspection-list"></div>`,
      cooperativa: `<p class="eyebrow">ADMINISTRADOR DE COOPERATIVA</p><h3>Avisos preventivos</h3><p>Organiza los avisos de la cooperativa. Los mensajes se guardan localmente y no se envían a socios reales.</p><div class="app-card" style="margin-top:14px"><h4>Crear aviso preventivo</h4><p>Escribe un aviso de ejemplo para la comunidad. No se envía a personas reales.</p><form id="alert-form"><label for="alert-message">Mensaje del aviso</label><textarea id="alert-message" rows="3" required maxlength="300" placeholder="Ejemplo: Revisar las hojas de papa"></textarea><p><button class="button">Guardar aviso de prueba</button></p></form><div id="alert-result"></div></div>`
    }; content.innerHTML=segments[role]; if(role === 'tecnico') renderInspections(); if(role === 'cooperativa') renderNotices();
  }
  if (view === 'scan') content.innerHTML = `<p class="eyebrow">ANÁLISIS DE EJEMPLO</p><h3>Cuéntanos sobre tu cultivo</h3><p>Selecciona la parcela y, si deseas, una imagen de la hoja. El resultado es fijo y no analiza la fotografía, pero actualiza el riesgo de la parcela.</p><form id="scan-form">${typeof scanPlotField === 'function' ? scanPlotField() : ''}<label for="crop">Cultivo</label><select id="crop"><option value="papa" ${lastCrop === 'papa' ? 'selected' : ''}>Papa</option><option value="maiz" ${lastCrop === 'maiz' ? 'selected' : ''}>Maíz</option></select><label for="photo">Fotografía de la hoja (opcional)</label><input id="photo" type="file" accept="image/*"><p><button class="button">Simular análisis ↗</button></p></form><div id="result"></div>`;
  if (view === 'history') content.innerHTML = `<p class="eyebrow">MIS REGISTROS</p><h3>Historial de ejemplos</h3><p>Los registros se guardan solo en este navegador y pueden eliminarse.</p><div id="history-list">${records.length ? records.map((r,i) => `<div class="history-item"><strong>${r.plot ? escapeText(r.plot) + ' · ' : ''}${escapeText(r.crop)} · ${escapeText(r.result)}</strong><br><small>${escapeText(r.date)} · Resultado simulado</small> <button class="plain" data-delete="${i}">Eliminar</button></div>`).join('') : '<p>Aún no tienes resultados guardados. Prueba un análisis.</p>'}</div><button class="small-button" data-go="scan">Nuevo análisis →</button>`;
  if (view === 'consult') content.innerHTML = `<p class="eyebrow">CONSULTA DE PRUEBA</p><h3>Consulta a un técnico</h3><p>Escribe tu duda. La respuesta es automática y no se envía a una persona.</p><form id="consult-form"><label for="question">Tu consulta</label><textarea id="question" required rows="4" maxlength="500" placeholder="Describe lo que observaste en tu cultivo"></textarea><p><button class="button">Enviar consulta simulada ↗</button></p></form><div id="reply"></div>`;
  if (view === 'settings') content.innerHTML = `<p class="eyebrow">PREFERENCIAS</p><h3>Una pantalla más cómoda</h3><p>Prueba el contraste pensado para mejorar la lectura en el campo.</p><div class="app-card"><h4>☀ Modo Sol</h4><p>Aumenta el contraste en esta demostración.</p><button id="sun" aria-pressed="${document.body.classList.contains('sun')}">${document.body.classList.contains('sun') ? 'Desactivar' : 'Activar'} modo Sol</button></div><p>La asistencia por voz y la versión en quechua son funcionalidades propuestas para la aplicación móvil; aún no están implementadas en esta demo.</p>`;
}
content.addEventListener('click', event => {
  const go = event.target.closest('[data-go]'); if (go) { show(go.dataset.go); return; }
  const del = event.target.closest('[data-delete]'); if (del) { records.splice(Number(del.dataset.delete),1); writeStorage('agroscan-records', JSON.stringify(records)); show('history'); notify('Registro eliminado de este navegador.'); return; }
  if (event.target.id === 'save-result' && currentResult) { records.unshift(currentResult); writeStorage('agroscan-records', JSON.stringify(records)); event.target.disabled = true; notify('Resultado de ejemplo guardado en el historial.'); }
  if (event.target.id === 'sun') { document.body.classList.toggle('sun'); writeStorage('agroscan-sun', document.body.classList.contains('sun') ? '1' : '0'); show('settings'); notify('Preferencia de contraste actualizada.'); }
});
function renderInspections() { const node = document.querySelector('#inspection-list'); if (!node) return; let entries=[]; try { entries=JSON.parse(readStorage('agroscan-inspections','[]')); } catch(error) {} node.innerHTML=entries.length ? '<h4>Inspecciones de ejemplo</h4>'+entries.map(x=>`<div class="history-item"><strong>${escapeText(x.plot)} · ${escapeText(x.crop)}</strong><p>${escapeText(x.observation)}</p></div>`).join('') : '<p>Aún no hay inspecciones registradas.</p>'; }
content.addEventListener('submit', event => {
  event.preventDefault();
  if (event.target.id === 'inspection-form' && role === 'tecnico') { let entries=[]; try { entries=JSON.parse(readStorage('agroscan-inspections','[]')); } catch(error) {} entries.unshift({plot:document.querySelector('#plot').value.trim(),crop:document.querySelector('#inspection-crop').value,observation:document.querySelector('#observation').value.trim()}); writeStorage('agroscan-inspections', JSON.stringify(entries)); event.target.reset(); renderInspections(); notify('Inspección de prueba guardada localmente si el navegador lo permite.'); }
  if (event.target.id === 'alert-form' && role === 'cooperativa') {
    const entries = dashState('agroscan-notices', []);
    entries.unshift({message: document.querySelector('#alert-message').value.trim(), date: new Date().toLocaleString('es-PE')});
    dashSave('agroscan-notices', entries);
    event.target.reset(); renderNotices(); notify('Aviso guardado localmente. No se ha enviado una notificación.');
  }
  if (event.target.id === 'scan-form' && role !== 'cooperativa') { lastCrop = document.querySelector('#crop').value; writeStorage('agroscan-crop', lastCrop); const selectedPlot = document.querySelector('#scan-plot'); if (selectedPlot) { lastCrop = selectedPlot.selectedOptions[0].dataset.crop; writeStorage('agroscan-crop', lastCrop); } const crop = lastCrop === 'papa' ? 'Papa' : 'Maíz'; const result = lastCrop === 'papa' ? 'Posible rancha' : 'Posible roya'; currentResult = {crop, result, date:new Date().toLocaleString('es-PE')}; document.querySelector('#result').innerHTML = `<div class="result"><strong>Ejemplo: ${result}</strong><p>Confianza y severidad: datos ilustrativos, sin análisis real.</p><p>Observa la planta y consulta a un técnico antes de aplicar cualquier producto. Usa protección y sigue la etiqueta del producto.</p><button type="button" class="small-button" id="save-result">Guardar ejemplo</button> ${role === 'agricultor' ? '<button type="button" class="small-button" data-go="consult">Consultar a un técnico</button>' : '<button type="button" class="small-button" data-go="segment">Registrar inspección</button>'}</div>`; notify('El resultado mostrado es una simulación.'); }
  if (event.target.id === 'consult-form' && role === 'agricultor') { document.querySelector('#reply').innerHTML = '<div class="result"><strong>Respuesta de ejemplo</strong><p>Gracias por tu consulta. Revisa la planta con un técnico de tu zona antes de tomar una decisión. Este mensaje es automático.</p></div>'; notify('Consulta simulada; no se ha enviado ningún mensaje.'); }
});

const roleConfig = {
  agricultor: {label: 'Agricultor o comunero', views: {dashboard:'Panel de riesgo',home:'Mi inicio',scan:'Analizar hoja',history:'Mis análisis',consult:'Consultar a un técnico',segment:'Mi parcela',settings:'Preferencias'}},
  tecnico: {label: 'Técnico o extensionista', views: {dashboard:'Resumen técnico',risk:'Riesgo por parcela',segment:'Inspecciones de campo',scan:'Analizar hoja',history:'Historial de análisis',settings:'Preferencias'}},
  cooperativa: {label: 'Administrador de cooperativa', views: {dashboard:'Resumen comunitario',risk:'Seguimiento de parcelas',segment:'Avisos preventivos',settings:'Preferencias'}}
};
const allowedViews = [];
function renderNotices() {
  const node = document.querySelector('#alert-result');
  if (!node) return;
  const entries = dashState('agroscan-notices', []);
  node.innerHTML = entries.length ? '<h4>Avisos guardados</h4>' + entries.map(entry => '<div class="history-item"><strong>' + escapeText(entry.message) + '</strong><br><small>' + escapeText(entry.date) + ' · Aviso local</small></div>').join('') : '<p>No hay avisos registrados.</p>';
}
function actionCard(title, description, view, button) {
  return '<article class="app-card"><h4>' + title + '</h4><p>' + description + '</p><button data-go="' + view + '">' + button + ' →</button></article>';
}
function metric(value, label) {
  return '<div><b>' + value + '</b><span>' + label + '</span></div>';
}
function renderRoleDashboard() {
  const plots = getPlots();
  const risk = plots.filter(plot => plotRisk(plot).level !== 'bajo').length;
  const inspections = dashState('agroscan-inspections', []);
  const notices = dashState('agroscan-notices', []);
  const heading = role === 'tecnico' ? 'Seguimiento de campo' : 'Cuidemos la comunidad';
  const greeting = '<p class="eyebrow">' + escapeText(roleConfig[role].label.toUpperCase()) + ' · DATOS DE EJEMPLO</p><h3>' + heading + '</h3><p>Hola, ' + escapeText(user) + '. ' + (role === 'tecnico' ? 'Organiza tus visitas y registra observaciones de campo.' : 'Revisa las parcelas de ejemplo y organiza avisos para la comunidad.') + '</p>';
  if (role === 'tecnico') {
    content.innerHTML = greeting + '<div class="counters role-counters">' + metric(plots.length,'Parcelas de ejemplo') + metric(risk,'Requieren revisión') + metric(inspections.length,'Inspecciones guardadas') + metric(records.length,'Análisis guardados') + '</div><div class="app-grid">' +
      actionCard('Inspecciones de campo','Registra parcela, cultivo y observación de una visita.','segment','Registrar inspección') +
      actionCard('Riesgo por parcela','Consulta señales de riesgo y marca acciones realizadas.','risk','Revisar parcelas') +
      actionCard('Análisis de hojas','Simula un diagnóstico y actualiza el riesgo.','scan','Analizar hoja') +
      actionCard('Historial de análisis','Consulta resultados guardados en tu perfil.','history','Ver historial') + '</div>';
  } else {
    content.innerHTML = greeting + '<div class="counters role-counters">' + metric(plots.length,'Parcelas de ejemplo') + metric(risk,'Parcelas por revisar') + metric(plots.length-risk,'Parcelas con riesgo bajo') + metric(notices.length,'Avisos guardados') + '</div><div class="app-grid">' +
      actionCard('Seguimiento de parcelas','Consulta riesgos y tendencias de las parcelas de ejemplo.','risk','Ver seguimiento') +
      actionCard('Avisos preventivos','Redacta avisos y revisa el historial local. No se envían a usuarios reales.','segment','Gestionar avisos') + '</div>';
  }
}
function initializeDashboard() {
  let account;
  try {
    const id = sessionStorage.getItem('agroscan-session');
    const accounts = JSON.parse(localStorage.getItem('agroscan-demo-accounts-v1') || '[]');
    account = accounts.find(entry => entry.id === id);
  } catch (error) {}
  if (!account || !Object.prototype.hasOwnProperty.call(roleConfig, account.role)) {
    location.replace('index.html#experiencia'); return;
  }
  user = account.name; role = account.role; currentId = account.id;
  try { records = JSON.parse(readStorage('agroscan-records', '[]')); if (!Array.isArray(records)) records = []; } catch (error) { records = []; }
  lastCrop = readStorage('agroscan-crop','papa');
  document.body.classList.toggle('sun', readStorage('agroscan-sun','0') === '1');
  const config = roleConfig[role];
  allowedViews.push(...Object.keys(config.views));
  document.querySelector('#profile-label').textContent = config.label;
  document.querySelector('#account-label').textContent = user + ' · ' + config.label;
  const nav = document.querySelector('#dashboard-nav');
  const toggle = document.querySelector('#dashboard-menu');
  const sidebar = document.querySelector('.dashboard-sidebar');
  function closeMenu() { sidebar.classList.remove('menu-open'); toggle.setAttribute('aria-expanded','false'); }
  toggle.addEventListener('click', () => { const opened = sidebar.classList.toggle('menu-open'); toggle.setAttribute('aria-expanded',String(opened)); });
  links.forEach(link => {
    const view = link.dataset.view;
    link.hidden = !allowedViews.includes(view);
    if (!link.hidden) {
      const icon = link.textContent.trim().split(/\s+/)[0];
      link.textContent = icon + '  ' + config.views[view];
      link.addEventListener('click', () => { show(view); closeMenu(); window.scrollTo(0,0); });
    }
  });
  logout.addEventListener('click', () => { sessionStorage.removeItem('agroscan-session'); location.replace('index.html#experiencia'); });
  window.addEventListener('pageshow', () => { if (sessionStorage.getItem('agroscan-session') !== currentId) location.replace('index.html#experiencia'); });
  document.querySelector('#dashboard-shell').hidden = false;
  show('dashboard');
}
document.addEventListener('DOMContentLoaded', initializeDashboard);
