(function(){
  const baseShow = show;
  const baseRoles = roleConfig;
  Object.assign(baseRoles.agricultor.views,{parcels:"Mis parcelas",treatments:"Tratamientos y revisión",connection:"Conexión y pendientes"});
  Object.assign(baseRoles.tecnico.views,{route:"Ruta de inspección",inbox:"Consultas de agricultores",connection:"Conexión y pendientes"});
  Object.assign(baseRoles.cooperativa.views,{community:"Mapa y reportes",connection:"Conexión y pendientes"});
  const safe = escapeText;
  const store=(key,fallback)=>dashState("agroscan-"+key,fallback);
  const save=(key,value)=>{dashSave("agroscan-"+key,value);queueChange();updateConnection();};
  const shared=(key,fallback)=>{try{return JSON.parse(sessionStorage.getItem("agroscan-demo-"+key))??fallback;}catch(e){return fallback;}};
  const share=(key,value)=>sessionStorage.setItem("agroscan-demo-"+key,JSON.stringify(value));
  const stamp=()=>new Date().toISOString();
  const dateText=s=>new Date(s).toLocaleString("es-PE");
  const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7);
  const head=(eyebrow,title,description)=>`<p class="eyebrow">${eyebrow}</p><h3>${title}</h3><p>${description}</p>`;
  const card=(title,description,view,label)=>`<article class="app-card"><h4>${title}</h4><p>${description}</p><button data-go="${view}">${label} →</button></article>`;
  const options=(items,selected)=>items.map(x=>`<option value="${safe(x)}" ${x===selected?"selected":""}>${safe(x)}</option>`).join("");
  const plotOptions=()=>getPlots().map(p=>`<option value="${safe(p.id)}">${safe(p.name)} · ${safe(p.crop)}</option>`).join("");
  const pills=(level)=>`<span class="pill ${level==="Severo"?"critico":level==="Moderado"?"medio":"bajo"}">${safe(level)}</span>`;
  let currentView="dashboard", diagnosis=null, scanPreview="", comparisons={}, noticeFilter="", reportRows=[];
  const exampleImage=crop=>`assets/images/${crop==="Maíz"?"maiz":"papa"}.png`;
  const online=()=>navigator.onLine && sessionStorage.getItem("agroscan-demo-offline")!=="1";
  window.agroscanOnline=online;
  function updateConnection(){
    const node=document.querySelector("#global-connection");
    if(!node||!currentId)return;
    const state=store("sync",{last:0,pending:0});
    node.textContent=(online()?"● Con conexión":"● Sin conexión (demo)")+" · "+state.pending+" pendiente(s)";
  }
  function speak(text){
    if(!("speechSynthesis" in window)){notify("Este navegador no admite lectura por voz.");return;}
    speechSynthesis.cancel();const utterance=new SpeechSynthesisUtterance(text);utterance.lang="es-PE";utterance.rate=.9;speechSynthesis.speak(utterance);
  }
  function stopVoice(){if("speechSynthesis" in window)speechSynthesis.cancel();}
  function recognition(target){
    const Recognition=window.SpeechRecognition||window.webkitSpeechRecognition;
    if(!Recognition){notify("El dictado no está disponible en este navegador. Puedes escribir el texto.");return;}
    try {const instance=new Recognition();instance.lang="es-PE";instance.onresult=e=>{target.value+=(target.value?" ":"")+e.results[0][0].transcript;};instance.onerror=()=>notify("No se pudo reconocer la voz. Escribe tu observación.");instance.start();}catch(e){notify("No se pudo iniciar el micrófono.");}
  }
  function renderScan(){
    diagnosis=null;scanPreview="";
    content.innerHTML=head("DIAGNÓSTICO · DEMOSTRACIÓN","Analizar una hoja","Selecciona una parcela y una fotografía de ejemplo o de tu galería. No se ejecuta un modelo de IA real.")+`<div class="core-grid"><form id="core-scan" class="app-card"><label for="core-plot">Parcela y cultivo</label><select id="core-plot">${plotOptions()}</select><div class="capture-guide" id="capture-guide"><img id="scan-preview" src="${exampleImage(getPlots()[0].crop)}" alt="Imagen de ejemplo del cultivo"><span>Encuadra una hoja en el centro</span></div><label for="core-photo">Foto de la hoja</label><input id="core-photo" type="file" accept="image/*"><label for="scan-quality">Condición de la imagen (simulada)</label><select id="scan-quality"><option value="good">Clara y enfocada</option><option value="blur">Borrosa</option><option value="dark">Oscura</option><option value="none">Sin hoja visible</option></select><label for="scan-scenario">Escenario de prueba</label><select id="scan-scenario"><option value="normal">Síntomas visibles</option><option value="low">Síntomas poco claros · confianza baja</option><option value="healthy">Hoja sin síntomas</option></select><div class="core-actions"><button class="button" type="submit">Simular diagnóstico</button><button type="button" class="small-button" data-core="capture-voice">Escuchar guía</button></div></form><section class="app-card" id="core-result" aria-live="polite"><h4>Resultado del análisis</h4><p>Completa el formulario para ver el diagnóstico de demostración.</p></section></div>`;
  }
  function renderDiagnosis(){
    const d=diagnosis; if(!d)return;
    const alternatives=d.confidence<70?`<div class="core-callout"><strong>Confianza baja</strong><p>Otras causas posibles: estrés por humedad o daño físico. Consulta a un técnico antes de decidir.</p></div>`:"";
    document.querySelector("#core-result").innerHTML=`<p class="eyebrow">RESULTADO SIMULADO</p><h4>${safe(d.result)}</h4><p>${safe(d.plot)} · ${safe(d.crop)}</p><div class="core-metrics"><div><b>${d.confidence}%</b><small>Confianza de ejemplo</small></div><div>${pills(d.severity)}<small>Severidad</small></div></div>${alternatives}<details><summary>Ficha orientativa de la plaga</summary><img class="reference-leaf" src="${exampleImage(d.crop)}" alt="Ilustración del cultivo de ${safe(d.crop)}"><p>${d.crop==="Papa"?"La rancha puede causar manchas oscuras y deterioro del follaje en condiciones húmedas.":"La roya puede presentar manchas o pústulas en las hojas."} La imagen es del cultivo, no una evidencia clínica.</p></details><div class="core-callout"><strong>Recomendación segura</strong><ol><li>Observa las hojas vecinas y registra los síntomas.</li><li>Documenta el avance con fotografías.</li><li>Consulta a un especialista para confirmar la causa y el manejo.</li></ol><p>No apliques productos basándote en esta simulación. Un técnico debe confirmar el tratamiento, la etiqueta, protección y periodo de carencia.</p></div><div class="core-actions"><button class="small-button" data-core="read-diagnosis">Escuchar resultado</button><button class="small-button" data-core="stop-voice">Detener audio</button><button class="button" data-core="save-diagnosis" ${d.saved?"disabled":""}>Guardar diagnóstico</button>${role==="agricultor"?'<button class="small-button" data-go="consult">Consultar al técnico</button><button class="small-button" data-go="treatments">Registrar seguimiento</button>':'<button class="small-button" data-go="segment">Registrar inspección</button>'}</div>`;
  }
  function renderHistory(){
    const list=records;const treatments=store("treatments",[]);
    content.innerHTML=head("REGISTROS DE CAMPO","Historial sanitario","Consulta diagnósticos y seguimientos de tus parcelas.")+`<div class="app-card"><label for="history-filter">Filtrar por parcela</label><select id="history-filter"><option value="">Todas</option>${options([...new Set([...list.map(r=>r.plot).filter(Boolean),...treatments.map(r=>r.plot)])])}</select><div id="history-results"></div></div>`;
    fillHistory("");
  }
  function fillHistory(plot){
    const rows=records.map((r,i)=>({...r,i})).filter(r=>!plot||r.plot===plot);
    const t=store("treatments",[]).filter(r=>!plot||r.plot===plot);
    document.querySelector("#history-results").innerHTML=rows.map(r=>`<article class="history-item"><strong>${safe(r.plot||"Sin parcela")} · ${safe(r.result)}</strong><p>${safe(r.crop)} · ${safe(r.date)} ${r.confidence!=null?" · Confianza "+r.confidence+"%":""}</p><button class="small-button" data-core="read-record" data-index="${r.i}">Escuchar</button> <button class="plain" data-delete="${r.i}">Eliminar</button></article>`).join("")+t.map(r=>`<article class="history-item"><strong>${safe(r.plot)} · Seguimiento</strong><p>${safe(r.action)} · ${safe(r.date)}</p></article>`).join("")||"<p>No hay registros para esta parcela.</p>";
  }
  function renderParcels(){
    content.innerHTML=head("MIS CULTIVOS","Mis parcelas","Registra parcelas y organiza tus diagnósticos.")+`<div class="core-grid"><form id="parcel-form" class="app-card"><h4>Nueva parcela</h4><label for="parcel-name">Nombre</label><input id="parcel-name" required maxlength="60"><label for="parcel-crop">Cultivo</label><select id="parcel-crop"><option>Papa</option><option>Maíz</option></select><label for="parcel-zone">Ubicación o comunidad de ejemplo</label><input id="parcel-zone" required maxlength="60"><label for="parcel-area">Área (ha)</label><input id="parcel-area" type="number" min=".01" max="10000" step=".01" required><p><button class="button">Registrar parcela</button></p></form><section class="app-card"><h4>Parcelas registradas</h4>${getPlots().map(p=>`<div class="history-item"><strong>${safe(p.name)}</strong><p>${safe(p.crop)} · ${safe(p.zone)} · ${safe(p.area)}</p><span class="pill ${plotRisk(p).level}">Riesgo ${levelText[plotRisk(p).level]}</span></div>`).join("")}</section></div>`;
  }
  function renderTreatments(){
    const entries=store("treatments",[]);
    content.innerHTML=head("SEGUIMIENTO","Tratamientos y re-evaluación","Registra las acciones de cuidado que realizaste y planifica una nueva observación. No es una prescripción.")+`<div class="core-grid"><form id="treatment-form" class="app-card"><label for="treatment-plot">Parcela</label><select id="treatment-plot">${plotOptions()}</select><label for="treatment-action">Acción realizada</label><select id="treatment-action"><option>Inspección de hojas</option><option>Registro fotográfico</option><option>Consulta con especialista</option><option>Medida indicada por un técnico</option></select><label for="treatment-date">Fecha de la acción</label><input id="treatment-date" type="date" required value="${new Date().toISOString().slice(0,10)}"><label for="review-date">Fecha de próxima revisión</label><input id="review-date" type="date" required><p><button class="button">Guardar seguimiento</button></p></form><section class="app-card"><h4>Próximas revisiones</h4>${entries.map((r,i)=>`<div class="history-item"><strong>${safe(r.plot)} · ${safe(r.action)}</strong><p>Realizado: ${safe(r.date)} · Revisar: ${safe(r.review)}</p><span class="pill ${r.done?"ok":"medio"}">${r.done?"Revisado":"Pendiente"}</span> ${r.done?"":`<button class="small-button" data-core="review-done" data-index="${i}">Marcar revisado</button>`}</div>`).join("")||"<p>No hay seguimientos todavía.</p>"}</section></div><section class="app-card core-spaced"><h4>Comparar antes y después</h4><p>Selecciona dos fotos de la misma planta. La comparación es visual, no un análisis médico o fitosanitario automático.</p><div class="core-grid">${["Antes","Después"].map((label,i)=>`<div><label for="compare-${i}">${label}</label><input id="compare-${i}" type="file" accept="image/*"><img class="compare-photo" id="compare-img-${i}" hidden alt="Foto ${label.toLowerCase()}"></div>`).join("")}</div></section>`;
  }
  function messages(){return shared("messages",[]);}
  function renderConsult(){
    const entries=messages().filter(m=>m.owner===currentId);
    content.innerHTML=head("AGRICULTOR · CONSULTAS","Consultar a un técnico","Intercambia mensajes de demostración. No contacta a profesionales reales; las consultas se conservan en esta pestaña.")+`<div class="core-grid"><form class="app-card" id="core-consult"><h4>Nueva consulta</h4><label for="consult-kind">Tipo de consulta</label><select id="consult-kind"><option>Orientación sobre diagnóstico</option><option>Solicitud de visita</option></select><label for="consult-plot">Parcela</label><select id="consult-plot">${plotOptions()}</select><label for="consult-tech">Técnico de ejemplo</label><select id="consult-tech"><option>Técnico de campo · Papa y maíz</option><option>Extensionista · Sanidad vegetal</option></select><label for="consult-text">Mensaje de prueba</label><textarea id="consult-text" required maxlength="500" rows="4"></textarea><label for="consult-photo">Adjuntar foto (opcional)</label><input id="consult-photo" type="file" accept="image/*"><label for="consult-audio">Adjuntar nota de voz (opcional)</label><input id="consult-audio" type="file" accept="audio/*"><div class="core-actions"><button type="button" data-core="dictate" data-target="consult-text">Dictar mensaje</button><button class="button">Enviar consulta de prueba</button></div></form><section class="app-card"><h4>Mis consultas</h4>${entries.map(m=>messageCard(m,false)).join("")||"<p>Todavía no has enviado consultas.</p>"}</section></div>`;
  }
  function messageCard(m,technician){
    return `<article class="history-item"><span class="pill ${m.status==="Respondida"?"ok":"medio"}">${safe(m.status)}</span><h4>${safe(m.kind)} · ${safe(m.plot)}</h4><p>${safe(m.text)}</p><small>${safe(m.photo||"Sin foto")} · ${safe(m.audio||"Sin audio")} · ${dateText(m.date)}</small>${m.reply?`<div class="core-callout"><strong>Respuesta de prueba</strong><p>${safe(m.reply)}</p><button class="small-button" data-core="read-message" data-id="${safe(m.id)}">Escuchar respuesta</button></div>`:technician&&m.status!=="En cola"?`<form class="reply-form" data-id="${safe(m.id)}"><label for="reply-${safe(m.id)}">Respuesta de demostración</label><textarea id="reply-${safe(m.id)}" required maxlength="500" rows="2"></textarea><p><button class="button">Responder</button></p></form>`:""}</article>`;
  }
  function renderInbox(){
    const entries=messages().filter(m=>m.status!=="En cola");
    content.innerHTML=head("TÉCNICO · BANDEJA","Consultas de agricultores","Responde los mensajes de ejemplo enviados desde el perfil agricultor en esta misma pestaña.")+`<section class="app-card">${entries.map(m=>messageCard(m,true)).join("")||"<p>No hay consultas recibidas. Envía una desde una cuenta de agricultor o crea una consulta ficticia.</p>"}<p><button class="small-button" data-core="seed-message">Crear consulta de ejemplo</button></p></section>`;
  }
  function renderRoute(){
    const plots=getPlots().slice().sort((a,b)=>plotRisk(b).score-plotRisk(a).score);
    const entries=store("inspections",[]);
    content.innerHTML=head("TÉCNICO · RUTA DEL DÍA","Visitas priorizadas","Las parcelas con mayor riesgo aparecen primero. Los datos y ubicaciones son simulados.")+`<div class="counters role-counters"><div><b>${plots.length}</b><span>Parcelas</span></div><div><b>${entries.length}</b><span>Inspecciones registradas</span></div><div><b>${plots.filter(p=>plotRisk(p).level!=="bajo").length}</b><span>Por revisar</span></div><div><b>${store("sync",{pending:0}).pending}</b><span>Pendientes de sincronizar</span></div></div><section class="app-card">${plots.map((p,i)=>`<article class="history-item core-list-row"><div><strong>${i+1}. ${safe(p.name)}</strong><p>${safe(p.zone)} · ${safe(p.crop)} · riesgo ${levelText[plotRisk(p).level]}</p></div><button class="small-button" data-core="inspect" data-id="${safe(p.id)}">Registrar visita</button></article>`).join("")}</section><div class="core-actions"><button class="small-button" data-go="segment">Ver inspecciones</button><button class="small-button" data-core="export-inspections">Exportar CSV</button></div>`;
  }
  let selectedInspection="";
  function renderInspection(){
    const p=getPlots().find(x=>x.id===selectedInspection)||getPlots()[0];
    const entries=store("inspections",[]);
    content.innerHTML=head("TÉCNICO · REGISTRO","Inspecciones de campo","Ficha de ejemplo con fecha, parcela, diagnóstico y ubicación simulada.")+`<div class="core-grid"><form class="app-card" id="core-inspection"><label for="inspection-plot">Parcela</label><select id="inspection-plot">${plotOptions()}</select><label for="inspection-owner">Agricultor de ejemplo</label><input id="inspection-owner" required maxlength="60" placeholder="Socio de demostración"><label for="inspection-location">Ubicación de ejemplo</label><input id="inspection-location" required maxlength="100" value="${safe(p.zone)}"><label for="inspection-date">Fecha y hora</label><input id="inspection-date" readonly value="${safe(new Date().toLocaleString("es-PE"))}"><label for="inspection-ai">Diagnóstico sugerido</label><input id="inspection-ai" readonly value="${safe(p.lastScan)}"><label for="inspection-verdict">Validación técnica</label><select id="inspection-verdict"><option>Confirmar sugerencia de ejemplo</option><option>Corregir diagnóstico</option><option>Requiere evaluación adicional</option></select><label for="inspection-correction">Diagnóstico corregido (si corresponde)</label><input id="inspection-correction" maxlength="100"><label for="inspection-note">Observación</label><textarea id="inspection-note" required rows="3" maxlength="500"></textarea><label for="inspection-photos">Evidencias fotográficas</label><input id="inspection-photos" type="file" multiple accept="image/*"><div class="core-actions"><button type="button" data-core="dictate" data-target="inspection-note">Dictar observación</button><button class="button">Guardar inspección</button></div></form><section class="app-card"><h4>Inspecciones registradas</h4>${entries.map(r=>`<div class="history-item"><strong>${safe(r.plot)} · ${safe(r.crop)}</strong><p>${safe(r.observation||"")}</p><small>${safe(r.owner||"Socio de ejemplo")} · ${safe(r.verdict||"Sin validación")} · ${safe(r.date||"")}</small></div>`).join("")||"<p>No hay inspecciones registradas.</p>"}<p><button class="small-button" data-core="export-inspections">Exportar CSV</button></p></section></div>`;
    document.querySelector("#inspection-plot").value=p.id;
  }
  function communityCases(){
    const base=getPlots().filter(p=>p.cases>0).map(p=>({plot:p.name,owner:"Socio de ejemplo",zone:p.zone,crop:p.crop,result:p.lastScan,severity:plotRisk(p).level==="critico"?"Severo":"Moderado",date:stamp(),count:p.cases,status:"Activo"}));
    return [...shared("cases",[]),...base];
  }
  function renderCommunity(){
    const all=communityCases();
    const zones=[...new Set(getPlots().map(p=>p.zone).concat(all.map(c=>c.zone)))];
    const groups=zones.map(z=>{const cases=all.filter(c=>c.zone===z);return {z,cases:cases.reduce((n,c)=>n+c.count,0),severe:cases.some(c=>c.severity==="Severo")};});
    const outbreak=groups.filter(g=>g.cases>=3);
    content.innerHTML=head("COOPERATIVA · MONITOREO","Mapa y reportes sanitarios","Mapa esquemático de zonas de ejemplo, no geolocalización real. Consolida datos simulados y registros compartidos en esta pestaña.")+`<div class="counters role-counters"><div><b>${all.filter(c=>c.status==="Activo").reduce((n,c)=>n+c.count,0)}</b><span>Casos activos</span></div><div><b>${all.filter(c=>c.status==="Controlado").reduce((n,c)=>n+c.count,0)}</b><span>Casos controlados</span></div><div><b>${zones.length}</b><span>Zonas</span></div><div><b>${outbreak.length}</b><span>Alertas de brote de ejemplo</span></div></div><section class="dash-block"><h4>Mapa de calor · esquema de zonas</h4><div class="zone-map">${groups.map(g=>`<button class="zone-tile ${g.severe?"zone-high":g.cases?"zone-mid":"zone-low"}" data-core="zone-filter" data-zone="${safe(g.z)}"><strong>${safe(g.z)}</strong><b>${g.cases}</b><span>caso(s) de ejemplo</span></button>`).join("")}</div><p class="muted">Verde: sin casos · amarillo: casos · rojo: severidad alta</p>${outbreak.map(g=>`<p class="core-callout"><strong>Alerta simulada:</strong> ${safe(g.z)} acumula ${g.cases} casos. Coordina una revisión técnica.</p>`).join("")}</section><section class="dash-block"><h4>Filtrar historial y reportes</h4><div class="filter-grid"><label>Zona<select id="report-zone"><option value="">Todas</option>${options(zones)}</select></label><label>Cultivo<select id="report-crop"><option value="">Todos</option>${options(["Papa","Maíz"])}</select></label><label>Severidad<select id="report-severity"><option value="">Todas</option>${options(["Leve","Moderado","Severo"])}</select></label><label>Plaga o resultado<select id="report-result"><option value="">Todos</option>${options([...new Set(all.map(c=>c.result))])}</select></label><label>Desde<input type="date" id="report-date"></label></div><div id="report-results"></div><p><button class="small-button" data-core="export-report">Exportar reporte CSV</button> <button class="small-button" data-go="segment">Crear aviso preventivo</button></p></section>`;
    fillReport();
  }
  function fillReport(){
    const value=id=>document.querySelector(id).value;
    reportRows=communityCases().filter(c=>(!value("#report-zone")||c.zone===value("#report-zone"))&&(!value("#report-crop")||c.crop===value("#report-crop"))&&(!value("#report-severity")||c.severity===value("#report-severity"))&&(!value("#report-result")||c.result===value("#report-result"))&&(!value("#report-date")||c.date.slice(0,10)>=value("#report-date")));
    document.querySelector("#report-results").innerHTML=`<p>${reportRows.length} registro(s) encontrados</p><div class="table-wrap"><table class="plots"><thead><tr><th>Socio / parcela</th><th>Zona / cultivo</th><th>Resultado</th><th>Severidad</th><th>Casos</th></tr></thead><tbody>${reportRows.map(c=>`<tr><td>${safe(c.owner)}<br>${safe(c.plot)}</td><td>${safe(c.zone)} · ${safe(c.crop)}</td><td>${safe(c.result)}</td><td>${pills(c.severity)}</td><td>${c.count}</td></tr>`).join("")}</tbody></table></div>`;
  }
  function renderConnection(){
    const state=store("sync",{last:0,pending:0});
    content.innerHTML=head("DATOS LOCALES","Conexión y pendientes","Prueba el funcionamiento con y sin señal. No hay servidor ni transferencia real de datos.")+`<section class="app-card"><h4>${online()?"Con conexión":"Sin conexión"}</h4><p>${state.pending} cambio(s) en cola. Última sincronización de ejemplo: ${state.last?dateText(state.last):"sin registro"}.</p><div class="core-actions"><button class="button" data-core="toggle-offline">${sessionStorage.getItem("agroscan-demo-offline")==="1"?"Recuperar señal simulada":"Simular pérdida de señal"}</button><button class="small-button" data-core="sync">Sincronizar ahora</button></div><p>Los registros permanecen guardados en este navegador.</p></section>`;
  }
  function renderSettings(){
    baseShow("settings");
    content.insertAdjacentHTML("beforeend",`<div class="app-card core-spaced"><h4>Modo guantes</h4><p>Botones grandes de 64 px y más espacio para trabajar en campo.</p><button data-core="gloves" aria-pressed="${document.body.classList.contains("gloves")}">${document.body.classList.contains("gloves")?"Desactivar":"Activar"} modo guantes</button></div><div class="app-card core-spaced"><h4>Asistencia por voz</h4><p>Lectura en español mediante el navegador. Quechua no disponible en esta demo.</p><button data-core="capture-voice">Probar voz</button> <button data-core="stop-voice">Detener</button></div>`);
  }
  show=function(view){
    if(!allowedViews.includes(view))return;
    currentView=view;stopVoice();status.textContent="";
    links.forEach(link=>{const active=link.dataset.view===view;link.classList.toggle("active",active);if(active)link.setAttribute("aria-current","page");else link.removeAttribute("aria-current");});
    const views={scan:renderScan,history:renderHistory,parcels:renderParcels,treatments:renderTreatments,consult:renderConsult,route:renderRoute,inbox:renderInbox,community:renderCommunity,connection:renderConnection,settings:renderSettings};
    if(view==="segment"&&role==="tecnico")renderInspection();
    else if(views[view])views[view]();
    else {baseShow(view);if(view==="dashboard"&&role==="agricultor")content.insertAdjacentHTML("afterbegin",`<div class="quick-actions"><button class="button" data-go="scan">Analizar hoja</button><button class="small-button" data-go="parcels">Mis parcelas</button><button class="small-button" data-go="treatments">Seguimiento</button><button class="small-button" data-go="consult">Mis consultas</button></div>`);if(view==="dashboard"&&role==="tecnico")content.insertAdjacentHTML("beforeend",`<div class="app-grid">${card("Ruta de inspección","Ordena las visitas según la severidad.","route","Ver ruta")}${card("Bandeja de consultas","Responde consultas simuladas.","inbox","Ver consultas")}</div>`);if(view==="dashboard"&&role==="cooperativa")content.insertAdjacentHTML("beforeend",`<div class="app-grid">${card("Mapa de zonas","Identifica zonas con casos y revisa alertas simuladas.","community","Ver mapa y reportes")}</div>`);}
    updateConnection();
  };
  function syncMessages(){if(!online())return;const entries=messages();entries.forEach(m=>{if(m.owner===currentId&&m.status==="En cola")m.status="Enviada";});share("messages",entries);}
  function updateImage(input,target){
    const file=input.files[0];if(!file||!file.type.startsWith("image/"))return;
    const img=document.querySelector(target);if(!img)return;
    if(img.dataset.objectUrl)URL.revokeObjectURL(img.dataset.objectUrl);
    const url=URL.createObjectURL(file);img.src=url;img.dataset.objectUrl=url;img.hidden=false;
  }
  function csv(name,rows){
    const cell=v=>'"'+String(v??"").replace(/^[=+\-@]/,"'$&").replace(/"/g,'""')+'"';
    const blob=new Blob(["\ufeff"+rows.map(row=>row.map(cell).join(",")).join("\n")],{type:"text/csv;charset=utf-8"});
    const url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download=name;a.click();URL.revokeObjectURL(url);
  }
  content.addEventListener("change",event=>{
    const el=event.target;
    if(el.id==="core-photo")updateImage(el,"#scan-preview");
    if(el.id==="core-plot"&&!document.querySelector("#core-photo").files.length){const p=getPlots().find(x=>x.id===el.value);document.querySelector("#scan-preview").src=exampleImage(p.crop);}
    if(el.id==="history-filter")fillHistory(el.value);
    if(el.id.startsWith("report-")&&document.querySelector("#report-results"))fillReport();
    if(el.id==="compare-0"||el.id==="compare-1")updateImage(el,"#compare-img-"+el.id.slice(-1));
    if(el.id==="inspection-plot"){const p=getPlots().find(x=>x.id===el.value);document.querySelector("#inspection-location").value=p.zone;document.querySelector("#inspection-ai").value=p.lastScan;}
  });
  content.addEventListener("submit",event=>{
    const form=event.target,id=form.id;
    const val=k=>document.querySelector("#"+k).value.trim();
    if(id==="core-scan"){
      event.preventDefault();
      if(val("scan-quality")!=="good"){document.querySelector("#core-result").innerHTML='<div class="core-callout" role="alert"><strong>La imagen no cumple la calidad de ejemplo.</strong><p>Intenta otra vez con una hoja bien iluminada y enfocada.</p></div>';diagnosis=null;return;}
      const p=getPlots().find(x=>x.id===val("core-plot")), scenario=val("scan-scenario"), healthy=scenario==="healthy";
      diagnosis={plotId:p.id,plot:p.name,crop:p.crop,result:healthy?"Sin síntomas en el ejemplo":p.crop==="Papa"?"Posible rancha":"Posible roya",confidence:scenario==="low"?58:healthy?93:86,severity:healthy?"Leve":scenario==="low"?"Moderado":"Severo",date:new Date().toLocaleString("es-PE"),saved:false,healthy};
      renderDiagnosis();notify("Diagnóstico simulado listo.");
    }
    if(id==="parcel-form"&&role==="agricultor"){
      const plots=getPlots();plots.push({id:uid(),name:val("parcel-name"),crop:val("parcel-crop"),area:val("parcel-area")+" ha",zone:val("parcel-zone"),soil:55,humidity:65,temp:18,frost:false,cases:0,inspected:0,lastScan:"Sin diagnóstico",lastScanDate:""});savePlots(plots);queueChange();show("parcels");notify("Parcela guardada localmente.");
    }
    if(id==="treatment-form"&&role==="agricultor"){
      if(val("review-date")<val("treatment-date")){notify("La revisión debe ser posterior o igual a la fecha de la acción.");return;}
      const p=getPlots().find(x=>x.id===val("treatment-plot"));const entries=store("treatments",[]);entries.unshift({plot:p.name,action:val("treatment-action"),date:val("treatment-date"),review:val("review-date"),done:false});save("treatments",entries);show("treatments");notify("Seguimiento y fecha de revisión guardados.");
    }
    if(id==="core-consult"&&role==="agricultor"){
      const p=getPlots().find(x=>x.id===val("consult-plot")),entries=messages();entries.unshift({id:uid(),owner:currentId,kind:val("consult-kind"),plot:p.name,text:val("consult-text"),photo:document.querySelector("#consult-photo").files[0]?.name||"",audio:document.querySelector("#consult-audio").files[0]?.name||"",date:stamp(),status:online()?"Enviada":"En cola",reply:""});share("messages",entries);queueChange();show("consult");notify("Consulta guardada en la demostración.");
    }
    if(form.classList.contains("reply-form")&&role==="tecnico"){
      const entries=messages(),m=entries.find(x=>x.id===form.dataset.id);if(m){m.reply=form.querySelector("textarea").value.trim();m.status="Respondida";share("messages",entries);show("inbox");notify("Respuesta de prueba registrada.");}
    }
    if(id==="core-inspection"&&role==="tecnico"){
      const p=getPlots().find(x=>x.id===val("inspection-plot")),verdict=val("inspection-verdict");
      if(verdict==="Corregir diagnóstico"&&!val("inspection-correction")){notify("Escribe el diagnóstico corregido.");return;}
      const entries=store("inspections",[]),entry={plot:p.name,crop:p.crop,owner:val("inspection-owner"),location:val("inspection-location"),date:val("inspection-date"),diagnosis:verdict==="Corregir diagnóstico"?val("inspection-correction"):val("inspection-ai"),verdict,observation:val("inspection-note"),photos:Array.from(document.querySelector("#inspection-photos").files,x=>x.name)};entries.unshift(entry);save("inspections",entries);const plots=getPlots(),target=plots.find(x=>x.id===p.id);target.inspected=0;savePlots(plots);const cases=shared("cases",[]);cases.unshift({plot:p.name,owner:entry.owner,zone:p.zone,crop:p.crop,result:entry.diagnosis,severity:plotRisk(p).level==="critico"?"Severo":"Moderado",date:stamp(),count:1,status:"Activo"});share("cases",cases);show("segment");notify("Inspección registrada.");
    }
  });
  content.addEventListener("click",event=>{
    const button=event.target.closest("[data-core]");if(!button)return;
    const action=button.dataset.core;
    if(action==="capture-voice")speak("Elige tu cultivo. Coloca una hoja en el centro de la imagen. Busca buena luz y evita que la foto salga borrosa.");
    if(action==="stop-voice")stopVoice();
    if(action==="read-diagnosis"&&diagnosis)speak(`${diagnosis.result}. Confianza de ejemplo ${diagnosis.confidence} por ciento. Severidad ${diagnosis.severity}. Consulta a un técnico para confirmar.`);
    if(action==="save-diagnosis"&&diagnosis&&!diagnosis.saved){
      const d=diagnosis,plots=getPlots(),p=plots.find(x=>x.id===d.plotId);
      if(d.healthy){p.inspected=0;p.lastScan=d.result;p.lastScanDate=d.date;savePlots(plots);queueChange();}
      else registerScan(p.id,d.result);
      d.saved=true;records.unshift({...d});writeStorage("agroscan-records",JSON.stringify(records));const cases=shared("cases",[]);if(!d.healthy){cases.unshift({plot:p.name,owner:"Agricultor de ejemplo",zone:p.zone,crop:p.crop,result:d.result,severity:d.severity,date:stamp(),count:1,status:"Activo"});share("cases",cases);}renderDiagnosis();updateConnection();notify("Diagnóstico guardado; riesgo actualizado.");
    }
    if(action==="read-record"){const r=records[Number(button.dataset.index)];if(r)speak(r.result+". "+(r.plot||""));}
    if(action==="review-done"&&role==="agricultor"){const list=store("treatments",[]);const entry=list[Number(button.dataset.index)];if(entry){entry.done=true;save("treatments",list);show("treatments");notify("Revisión marcada como completada.");}}
    if(action==="dictate")recognition(document.querySelector("#"+button.dataset.target));
    if(action==="read-message"){const m=messages().find(x=>x.id===button.dataset.id);if(m&&m.reply)speak(m.reply);}
    if(action==="seed-message"&&role==="tecnico"){const list=messages();list.unshift({id:uid(),owner:"demo",kind:"Orientación sobre diagnóstico",plot:"Parcela Norte",text:"Encontré manchas en las hojas. ¿Podemos revisar el cultivo?",date:stamp(),status:"Enviada",reply:""});share("messages",list);show("inbox");}
    if(action==="inspect"&&role==="tecnico"){selectedInspection=button.dataset.id;show("segment");}
    if(action==="export-inspections"&&role==="tecnico")csv("inspecciones-agroscan.csv",[["Parcela","Cultivo","Socio","Fecha","Diagnóstico","Observación"],...store("inspections",[]).map(r=>[r.plot,r.crop,r.owner,r.date,r.diagnosis,r.observation])]);
    if(action==="zone-filter"&&role==="cooperativa"){document.querySelector("#report-zone").value=button.dataset.zone;fillReport();}
    if(action==="export-report"&&role==="cooperativa")csv("reporte-agroscan.csv",[["Socio","Parcela","Zona","Cultivo","Resultado","Severidad","Casos","Fecha"],...reportRows.map(r=>[r.owner,r.plot,r.zone,r.crop,r.result,r.severity,r.count,r.date])]);
    if(action==="gloves"){const enabled=document.body.classList.toggle("gloves");writeStorage("agroscan-gloves",enabled?"1":"0");show("settings");}
    if(action==="toggle-offline"){const offline=sessionStorage.getItem("agroscan-demo-offline")==="1";sessionStorage.setItem("agroscan-demo-offline",offline?"0":"1");if(online()){syncNow();syncMessages();}show("connection");}
    if(action==="sync"){if(syncNow())syncMessages();show("connection");notify(online()?"Sincronización de demostración completada.":"Sin conexión. Cambios conservados localmente.");}
  });
  document.addEventListener("DOMContentLoaded",()=>{if(!currentId)return;document.body.classList.toggle("gloves",readStorage("agroscan-gloves","0")==="1");syncMessages();updateConnection();});
  window.addEventListener("online",()=>{syncMessages();updateConnection();});window.addEventListener("offline",updateConnection);
})();