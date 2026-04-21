const token = localStorage.getItem('token');
const rol = localStorage.getItem('rol');

let estadiasLocales = [];
let personalLocal = []; 
let filtroPestanaActual = (rol === 'subdireccion') ? ['en_subdireccion'] : ['en_vinculacion'];

if (!token) window.location.href = 'login.html';
document.getElementById('txtUser').textContent = `${localStorage.getItem('usuario')} (${rol.toUpperCase()})`;

if (rol === 'alumno') {
    document.getElementById('seccionAlumno').classList.remove('d-none');
} else {
    document.getElementById('filtrosContainer').classList.remove('d-none');
    if (rol === 'tutor') document.getElementById('divFiltroAsesor').classList.remove('d-none');
    
    if (['vinculacion', 'subdireccion', 'admin'].includes(rol)) {
        document.getElementById('panelMetricas').classList.remove('d-none');
        document.getElementById('vincTabs').classList.remove('d-none');
        if(rol === 'subdireccion') {
            document.getElementById('tabVinc').classList.remove('active');
            document.getElementById('tabSub').classList.add('active');
        }
        if(rol === 'admin') {
            document.getElementById('btnAdminUsers').classList.remove('d-none');
            document.getElementById('tituloHeader').textContent = "Panel de Administrador";
        }
    }
}

async function cargar() {
    const resp = await fetch('http://localhost:3000/api/estadias', { headers: { 'Authorization': `Bearer ${token}` } });
    estadiasLocales = await resp.json();

    const respP = await fetch('http://localhost:3000/api/personal', { headers: { 'Authorization': `Bearer ${token}` } });
    if(respP.ok) {
        personalLocal = await respP.json();
        const selectFiltroAsesor = document.getElementById('filtroAsesor');
        if(selectFiltroAsesor) {
            selectFiltroAsesor.innerHTML = '<option value="">Asesor Externo</option>';
            personalLocal.filter(p => p.rol === 'asesor').forEach(a => {
                selectFiltroAsesor.innerHTML += `<option value="${a.id}">${a.nombre}</option>`;
            });
        }
    }
    
    const matriculas = {};
    estadiasLocales.forEach(e => {
        if(!matriculas[e.alumno_matricula]) matriculas[e.alumno_matricula] = [];
        matriculas[e.alumno_matricula].push(e);
    });
    for(let mat in matriculas) {
        matriculas[mat].sort((a,b) => a.id - b.id).forEach((e, i) => { e.numero_propuesta = i + 1; });
    }

    if(['vinculacion', 'subdireccion', 'admin'].includes(rol)) {
        const alumnosConPropuesta = [...new Set(estadiasLocales.map(e => e.alumno_matricula))];
        const asignados = [...new Set(estadiasLocales.filter(e => e.estatus === 'aprobado').map(e => e.alumno_matricula))];
        const enProceso = alumnosConPropuesta.filter(x => !asignados.includes(x));

        document.getElementById('kpiTotal').textContent = alumnosConPropuesta.length;
        document.getElementById('kpiProceso').textContent = enProceso.length;
        document.getElementById('kpiAprobados').textContent = asignados.length;
        generarCenso();
    }

    if (rol === 'alumno') manejarVistaAlumno();
    else filtrar();
}

function formatearFecha(fechaDB) {
    if (!fechaDB) return 'Sin agendar';
    return new Date(fechaDB).toLocaleString('es-MX', { dateStyle: 'short', timeStyle: 'short' });
}

function obtenerNombrePersonal(id) {
    if (!id) return "No asignado";
    const p = personalLocal.find(x => x.id == id);
    return p ? p.nombre : "No asignado";
}

function manejarVistaAlumno() {
    const cont = document.getElementById('lista');
    const aprobada = estadiasLocales.find(e => e.estatus === 'aprobado');
    
    if (aprobada) {
        document.getElementById('seccionAlumno').classList.add('d-none');
        document.getElementById('tituloSeccion').textContent = "Mi Progreso";
        
        let nombreTutor = obtenerNombrePersonal(aprobada.tutor_id);
        let nombreAsesor = obtenerNombrePersonal(aprobada.asesor_externo);

        const asis1 = (aprobada.cita1_asistencia || 'pendiente').toUpperCase();
        const asis2 = (aprobada.cita2_asistencia || 'pendiente').toUpperCase();
        const asis3 = (aprobada.cita3_asistencia || 'pendiente').toUpperCase();

        cont.innerHTML = `
            <div class="col-12 mb-4"><div class="alert alert-success border-0 shadow-sm rounded-4"><h5 class="fw-bold mb-0"><i class="bi bi-check-circle-fill"></i> ¡Propuesta Aceptada! Revisa tu progreso.</h5></div></div>
            <div class="col-12 mb-4">
                <div class="card card-modern border-success border-2 shadow">
                    <div class="card-body p-4">
                        <div class="row align-items-center">
                            <div class="col-md-8 border-end">
                                <h4 class="fw-bold text-success mb-1"><i class="bi bi-check-circle-fill me-2"></i> Propuesta #${aprobada.numero_propuesta}</h4>
                                <h5 class="fw-bold text-dark mb-2"><i class="bi bi-building text-utm"></i> ${aprobada.empresa_nombre}</h5>
                                <div class="row small text-secondary">
                                    <div class="col-sm-6 mb-2"><i class="bi bi-geo-alt-fill text-muted"></i> ${aprobada.direccion_empresa}</div>
                                    <div class="col-sm-6 mb-2"><i class="bi bi-person-fill text-muted"></i> ${aprobada.persona_contacto}</div>
                                    <div class="col-sm-6 mb-2"><i class="bi bi-telephone-fill text-muted"></i> ${aprobada.telefono_contacto}</div>
                                    <div class="col-sm-6 mb-2"><i class="bi bi-envelope-fill text-muted"></i> ${aprobada.correo_contacto || 'N/A'}</div>
                                </div>
                                <div class="mt-3 bg-light p-3 rounded border" style="font-size: 0.8rem;">
                                    <strong class="text-utm">Descripción del proyecto:</strong><br>
                                    <p class="fst-italic text-secondary mb-0">${aprobada.descripcion || 'El alumno no ha registrado una descripción para esta propuesta.'}</p>
                                </div>
                            </div>
                            <div class="col-md-4 ps-md-4 mt-3 mt-md-0">
                                <h6 class="fw-bold text-utm mb-3"><i class="bi bi-people-fill"></i> Personal Asignado</h6>
                                <div class="p-2 bg-light rounded border mb-2"><small class="text-muted d-block" style="font-size: 11px;">Tutor Académico</small><span class="fw-bold text-dark"><i class="bi bi-journal-check text-success"></i> ${nombreTutor}</span></div>
                                <div class="p-2 bg-light rounded border"><small class="text-muted d-block" style="font-size: 11px;">Asesor Externo</small><span class="fw-bold text-dark"><i class="bi bi-graph-up-arrow text-primary"></i> ${nombreAsesor}</span></div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
            <div class="col-md-5"><div class="card card-modern h-100"><div class="card-accent"></div><div class="card-body p-4"><h6 class="fw-bold text-utm mb-4"><i class="bi bi-folder-check"></i> Tracker de Documentos</h6><ul class="list-group list-group-flush small"><li class="list-group-item px-0 d-flex justify-content-between align-items-center">Carta Presentación <span class="badge bg-${aprobada.carta_presentacion?'success':'secondary'}">${aprobada.carta_presentacion?'Entregado':'Falta'}</span></li><li class="list-group-item px-0 d-flex justify-content-between align-items-center">Carta Aceptación <span class="badge bg-${aprobada.carta_aceptacion?'success':'secondary'}">${aprobada.carta_aceptacion?'Entregado':'Falta'}</span></li><li class="list-group-item px-0 d-flex justify-content-between align-items-center">CBUT <span class="badge bg-${aprobada.cbut?'success':'secondary'}">${aprobada.cbut?'Entregado':'Falta'}</span></li><li class="list-group-item px-0 d-flex justify-content-between align-items-center">Control de Visitas <span class="badge bg-${aprobada.control_visitas?'success':'secondary'}">${aprobada.control_visitas?'Entregado':'Falta'}</span></li><li class="list-group-item px-0 d-flex justify-content-between align-items-center">Carta Liberación <span class="badge bg-${aprobada.carta_liberacion?'success':'secondary'}">${aprobada.carta_liberacion?'Entregado':'Falta'}</span></li></ul></div></div></div>
            <div class="col-md-7"><div class="card card-modern h-100"><div class="card-accent"></div><div class="card-body p-4"><h6 class="fw-bold text-utm mb-4"><i class="bi bi-calendar3"></i> Historial de Revisiones</h6><div class="bg-light p-3 rounded-3 mb-3 border"><div class="d-flex justify-content-between align-items-center border-bottom pb-2 mb-2"><span class="fw-bold text-dark small">Revisión 1</span><span class="badge bg-${aprobada.cita1_asistencia==='asistio'?'success':(aprobada.cita1_asistencia==='falto'?'danger':'secondary')}">${asis1}</span></div><div class="row small"><div class="col-6"><span class="text-muted">Fecha:</span> <br><b>${formatearFecha(aprobada.cita1_fecha)}</b></div><div class="col-6"><span class="text-muted">Avance:</span> <br><b class="text-primary fs-6">${aprobada.avance1_porcentaje || 0}%</b></div><div class="col-12 mt-2"><span class="text-muted">Notas:</span> <br><span class="fst-italic">${aprobada.retro1 || 'Sin comentarios.'}</span></div></div></div><div class="bg-light p-3 rounded-3 mb-3 border"><div class="d-flex justify-content-between align-items-center border-bottom pb-2 mb-2"><span class="fw-bold text-dark small">Revisión 2</span><span class="badge bg-${aprobada.cita2_asistencia==='asistio'?'success':(aprobada.cita2_asistencia==='falto'?'danger':'secondary')}">${asis2}</span></div><div class="row small"><div class="col-6"><span class="text-muted">Fecha:</span> <br><b>${formatearFecha(aprobada.cita2_fecha)}</b></div><div class="col-6"><span class="text-muted">Avance:</span> <br><b class="text-primary fs-6">${aprobada.avance2_porcentaje || 0}%</b></div><div class="col-12 mt-2"><span class="text-muted">Notas:</span> <br><span class="fst-italic">${aprobada.retro2 || 'Sin comentarios.'}</span></div></div></div><div class="bg-light p-3 rounded-3 border"><div class="d-flex justify-content-between align-items-center border-bottom pb-2 mb-2"><span class="fw-bold text-dark small">Revisión 3 (Final)</span><span class="badge bg-${aprobada.cita3_asistencia==='asistio'?'success':(aprobada.cita3_asistencia==='falto'?'danger':'secondary')}">${asis3}</span></div><div class="row small"><div class="col-6"><span class="text-muted">Fecha:</span> <br><b>${formatearFecha(aprobada.cita3_fecha)}</b></div><div class="col-6"><span class="text-muted">Avance:</span> <br><b class="text-primary fs-6">${aprobada.avance3_porcentaje || 0}%</b></div><div class="col-12 mt-2"><span class="text-muted">Notas:</span> <br><span class="fst-italic">${aprobada.retro3 || 'Sin comentarios.'}</span></div></div></div></div></div></div>`;
        return;
    }

    const totalEnviadas = estadiasLocales.length;
    if (totalEnviadas >= 3) document.getElementById('btnNuevaPropuesta').classList.add('d-none');

    let warningHTML = `<div class="alert alert-primary border-0 shadow-sm rounded-4 mb-3"><i class="bi bi-info-circle-fill"></i> <b>Nota:</b> El orden en que registraste tus propuestas define tu prioridad. La <b>Propuesta #1</b> es tu opción principal.</div>`;
    if (totalEnviadas === 1) warningHTML += `<div class="alert alert-warning border-0 shadow-sm rounded-4"><i class="bi bi-exclamation-triangle-fill"></i> <b>Advertencia:</b> Solo has enviado 1 propuesta. Si es rechazada, podrías quedarte sin estadía. Busca un respaldo.</div>`;
    else if (totalEnviadas >= 3) warningHTML = `<div class="alert alert-info border-0 shadow-sm rounded-4"><i class="bi bi-lock-fill"></i> <b>Límite alcanzado:</b> Has enviado 3 propuestas. Espera a que sean revisadas.</div>`;

    let cardsHTML = '';
    estadiasLocales.forEach(e => {
        let textEstado = e.estatus === 'en_vinculacion' ? 'Revisión Vinculación' : (e.estatus === 'en_subdireccion' ? 'Revisión Subdirección' : 'Rechazada');
        let colorBar = e.estatus.includes('rechazado') ? 'bg-danger' : (e.estatus === 'en_vinculacion' ? 'bg-warning' : 'bg-info');
        let widthBar = e.estatus.includes('rechazado') ? '100%' : (e.estatus === 'en_vinculacion' ? '33%' : '66%');
        cardsHTML += `<div class="col-md-6"><div class="card card-modern h-100"><div class="card-body p-4"><h6 class="fw-bold text-dark mb-1">Propuesta #${e.numero_propuesta}: ${e.empresa_nombre}</h6><p class="text-muted small mb-3">Estatus: <b>${textEstado}</b></p><div class="progress" style="height: 6px;"><div class="progress-bar ${colorBar}" style="width: ${widthBar}"></div></div></div></div></div>`;
    });
    cont.innerHTML = `<div class="col-12">${warningHTML}</div> ${cardsHTML}`;
}

function filtrar() {
    const busqueda = document.getElementById('buscarAlumno')?.value.toLowerCase().trim() || "";
    const esp = document.getElementById('filtroEspecialidad')?.value.trim() || "";
    const per = document.getElementById('filtroPeriodo')?.value.trim() || "";
    const gra = document.getElementById('filtroGrado')?.value.trim() || "";
    const gru = document.getElementById('filtroGrupo')?.value.trim().toUpperCase() || "";
    const ase = document.getElementById('filtroAsesor')?.value.trim() || "";

    const matriculasAprobadas = estadiasLocales.filter(e => ['en_subdireccion', 'aprobado'].includes(e.estatus)).map(e => e.alumno_matricula);

    const primerPropuestaVinc = {};
    estadiasLocales.forEach(e => {
        if (e.estatus === 'en_vinculacion') {
            if (!primerPropuestaVinc[e.alumno_matricula] || e.numero_propuesta < primerPropuestaVinc[e.alumno_matricula].numero_propuesta) {
                primerPropuestaVinc[e.alumno_matricula] = e;
            }
        }
    });

    let datosFiltrados = estadiasLocales.filter(e => {
        const matchNombre = e.alumno_nombre.toLowerCase().includes(busqueda);
        const matchEsp = esp === "" || (e.especialidad && e.especialidad === esp);
        const matchPer = per === "" || (e.periodo && e.periodo === per);
        const matchGra = gra === "" || (e.grado && String(e.grado).trim() === gra);
        const matchGru = gru === "" || (e.grupo && String(e.grupo).trim().toUpperCase() === gru);
        const matchAse = ase === "" || (e.asesor_externo && String(e.asesor_externo) === ase);
        const matchPestana = ['vinculacion', 'subdireccion', 'admin'].includes(rol) ? filtroPestanaActual.includes(e.estatus) : true;

        if (['vinculacion', 'admin'].includes(rol) && filtroPestanaActual.includes('en_vinculacion')) {
            if (matriculasAprobadas.includes(e.alumno_matricula)) return false;
            if (primerPropuestaVinc[e.alumno_matricula] && primerPropuestaVinc[e.alumno_matricula].id !== e.id) return false;
        }
        
        if (rol === 'subdireccion' && filtroPestanaActual.includes('en_vinculacion')) {
             if (matriculasAprobadas.includes(e.alumno_matricula)) return false;
        }

        return matchNombre && matchEsp && matchPer && matchGra && matchGru && matchAse && matchPestana;
    });

    renderizarTarjetasPersonal(datosFiltrados);
}

function cambiarFiltroEstatus(botonHTML, ...estatusVarios) {
    filtroPestanaActual = estatusVarios; 
    document.querySelectorAll('#vincTabs .nav-link').forEach(btn => btn.classList.remove('active'));
    botonHTML.classList.add('active');
    filtrar();
}

function htmlCitaInput(id, rev, obj) {
    let f = obj[`cita${rev}_fecha`] ? new Date(new Date(obj[`cita${rev}_fecha`]).getTime() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16) : '';
    let a = obj[`cita${rev}_asistencia`]; 
    let p = obj[`avance${rev}_porcentaje`] || 0; 
    let r = obj[`retro${rev}`] || '';
    
    return `
        <div class="border rounded p-2 mb-3 bg-white">
            <h6 class="fw-bold text-primary mb-2 small">Revisión ${rev}</h6>
            <div class="row g-2">
                <div class="col-6"><label class="small text-muted" style="font-size: 11px;">Cita:</label><input type="datetime-local" class="form-control form-control-sm" id="cita${rev}_${id}" value="${f}"></div>
                <div class="col-6"><label class="small text-muted" style="font-size: 11px;">Asistencia:</label><select class="form-select form-select-sm" id="asis${rev}_${id}"><option value="pendiente" ${a==='pendiente'?'selected':''}>Pendiente</option><option value="asistio" ${a==='asistio'?'selected':''}>Asistió</option><option value="falto" ${a==='falto'?'selected':''}>Faltó</option></select></div>
                <div class="col-12"><label class="small text-muted" style="font-size: 11px;">% Avance:</label><input type="number" class="form-control form-control-sm" id="avance${rev}_${id}" value="${p}" min="0" max="100"></div>
                <div class="col-12"><textarea class="form-control form-control-sm" id="retro${rev}_${id}" rows="1" placeholder="Notas...">${r}</textarea></div>
            </div>
        </div>`;
}

function generarHTMLTarjeta(e, tituloCard, badgeColor) {
    const textoGradoGrupo = (e.grado && e.grado !== 'N/A' && e.grado !== 'null') ? `${e.grado}° "${e.grupo}" - ${e.especialidad}` : `${e.especialidad || 'Sin registro'}`;
    let controles = '';

    if (['vinculacion', 'subdireccion', 'admin'].includes(rol)) {
        if (['vinculacion', 'admin'].includes(rol) && e.estatus === 'en_vinculacion') {
            controles = `<div class="d-flex gap-2 mt-4 border-top pt-3"><button onclick="vincular(${e.id}, 'en_subdireccion')" class="btn btn-success w-100 fw-bold">Aprobar</button><button onclick="vincular(${e.id}, 'rechazado_vinc')" class="btn btn-outline-danger w-100 fw-bold">Rechazar</button></div>`;
        }
        if (['subdireccion', 'admin'].includes(rol) && e.estatus === 'en_subdireccion') {
            
            let opcionesTutor = '<option value="" disabled selected>Seleccionar Tutor...</option>';
            let opcionesAsesor = '<option value="" disabled selected>Seleccionar Asesor...</option>';
            
            personalLocal.forEach(p => {
                if(p.rol === 'tutor') opcionesTutor += `<option value="${p.id}">${p.nombre}</option>`;
                if(p.rol === 'asesor') opcionesAsesor += `<option value="${p.id}">${p.nombre}</option>`;
            });

            controles = `
                <div class="mt-4 border-top pt-3">
                    <label class="small text-muted mb-1">Asignar Personal:</label>
                    <select id="tutor_${e.id}" class="form-select form-select-sm mb-2 bg-light border-0">${opcionesTutor}</select>
                    <select id="asesor_${e.id}" class="form-select form-select-sm mb-3 bg-light border-0">${opcionesAsesor}</select>
                    <div class="d-flex gap-2"><button onclick="asignarSubdir(${e.id})" class="btn btn-primary w-100 btn-sm fw-bold">Asignar</button><button onclick="vincular(${e.id}, 'rechazado_subdir')" class="btn btn-outline-danger w-100 btn-sm fw-bold">Rechazar</button></div>
                </div>`;
        }
        return `
            <div class="col-md-6 col-lg-4"><div class="card card-modern h-100"><div class="card-accent"></div><div class="card-body p-4">
                <div class="d-flex justify-content-between align-items-center mb-3"><h6 class="fw-bold mb-0 text-utm">${tituloCard}</h6><span class="badge ${badgeColor} px-2 py-1">${e.estatus.replace('_',' ').toUpperCase()}</span></div>
                <h4 class="fw-bold text-dark mb-1">${e.alumno_nombre}</h4><p class="text-muted small mb-3"><i class="bi bi-mortarboard text-utm"></i> <b>${textoGradoGrupo}</b></p>
                <div class="p-3 bg-light rounded-4 mb-3" style="font-size: 0.85rem;">
                    <div class="fw-bold text-dark mb-1"><i class="bi bi-building"></i> ${e.empresa_nombre}</div>
                    <div class="text-secondary small fst-italic mb-2"><i class="bi bi-geo-alt-fill"></i> ${e.direccion_empresa}</div>
                    <div class="text-secondary fw-bold border-top pt-2"><i class="bi bi-person-fill text-utm"></i> Contacto:</div>
                    <div class="text-secondary">${e.persona_contacto} <br><i class="bi bi-telephone-fill"></i> ${e.telefono_contacto} <br><i class="bi bi-envelope-fill"></i> ${e.correo_contacto || 'Sin correo'}</div>
                </div>
                <div class="bg-white border rounded-4 p-3 mb-3" style="font-size: 0.85rem;">
                    <p class="small text-secondary mb-1">Descripción de actividades:</p>
                    <p class="text-dark fst-italic mb-0">${e.descripcion || 'Sin descripción detallada por el momento.'}</p>
                </div>
                ${controles}
            </div></div></div>`;
    }

    let formsHtml = '';
    if (rol === 'tutor') {
        let nombreAsesor = obtenerNombrePersonal(e.asesor_externo);
        formsHtml = `
            <div class="row g-4"><div class="col-md-6 border-end"><h6 class="fw-bold text-dark mb-3"><i class="bi bi-building"></i> ${e.empresa_nombre}</h6><p class="small text-muted mb-1"><i class="bi bi-geo-alt"></i> ${e.direccion_empresa}</p><p class="small text-muted mb-1"><i class="bi bi-person"></i> ${e.persona_contacto} (${e.telefono_contacto})</p><div class="mt-3 p-2 bg-white rounded border border-warning"><small class="text-muted fw-bold">Asesor Asignado:</small> <span class="fw-bold text-dark">${nombreAsesor}</span></div></div>
            <div class="col-md-6"><h6 class="fw-bold text-utm mb-3"><i class="bi bi-folder-check"></i> Documentación Física</h6>
                <div class="form-check form-switch mb-1"><input class="form-check-input" type="checkbox" id="doc1_${e.id}" ${e.carta_presentacion?'checked':''} onchange="actualizarTutor(${e.id})"><label class="form-check-label small">Carta Presentación</label></div>
                <div class="form-check form-switch mb-1"><input class="form-check-input" type="checkbox" id="doc2_${e.id}" ${e.carta_aceptacion?'checked':''} onchange="actualizarTutor(${e.id})"><label class="form-check-label small">Carta Aceptación</label></div>
                <div class="form-check form-switch mb-1"><input class="form-check-input" type="checkbox" id="doc3_${e.id}" ${e.cbut?'checked':''} onchange="actualizarTutor(${e.id})"><label class="form-check-label small">CBUT</label></div>
                <div class="form-check form-switch mb-1"><input class="form-check-input" type="checkbox" id="doc4_${e.id}" ${e.control_visitas?'checked':''} onchange="actualizarTutor(${e.id})"><label class="form-check-label small">Control Visitas</label></div>
                <div class="form-check form-switch"><input class="form-check-input" type="checkbox" id="doc5_${e.id}" ${e.carta_liberacion?'checked':''} onchange="actualizarTutor(${e.id})"><label class="form-check-label small fw-bold text-success">Carta Liberación</label></div>
            </div></div>`;
    }

    if (rol === 'asesor') {
        formsHtml = `
            <div class="row g-4"><div class="col-md-5 border-end"><h6 class="fw-bold text-dark mb-3"><i class="bi bi-building"></i> ${e.empresa_nombre}</h6><p class="small text-muted mb-1"><i class="bi bi-geo-alt"></i> ${e.direccion_empresa}</p><p class="small text-muted mb-3"><i class="bi bi-person"></i> ${e.persona_contacto} (${e.telefono_contacto})</p><p class="small fst-italic text-secondary bg-white p-2 rounded border">${e.descripcion || 'Sin descripción'}</p><button class="btn btn-primary btn-sm w-100 fw-bold mt-2" onclick="actualizarAsesor(${e.id})"><i class="bi bi-save"></i> Guardar Avances</button></div>
            <div class="col-md-7">${htmlCitaInput(e.id, 1, e)} ${htmlCitaInput(e.id, 2, e)} ${htmlCitaInput(e.id, 3, e)}</div></div>`;
    }

    return `
        <div class="col-12 mb-1"><div class="card card-modern"><div class="card-body p-3 d-flex justify-content-between align-items-center hover-bg" data-bs-toggle="collapse" data-bs-target="#col_${e.id}" style="cursor: pointer;"><div class="d-flex align-items-center gap-3"><div class="bg-light rounded-circle d-flex justify-content-center align-items-center text-utm fw-bold" style="width: 45px; height: 45px;"><i class="bi bi-person-fill fs-5"></i></div><div><h6 class="fw-bold mb-0 text-dark">${e.alumno_nombre} <span class="text-muted fw-normal ms-2 small">| ${tituloCard}</span></h6><small class="text-muted">${textoGradoGrupo}</small></div></div><div class="text-end"><span class="badge ${badgeColor} mb-1">${e.estatus.toUpperCase()}</span><br><small class="text-primary fw-bold"><i class="bi bi-arrows-expand"></i> Click para gestionar</small></div></div><div class="collapse" id="col_${e.id}"><div class="card-body border-top bg-light p-4">${formsHtml}</div></div></div></div>`;
}

function renderizarTarjetasPersonal(data) {
    const cont = document.getElementById('lista');
    cont.innerHTML = '';
    if(data.length === 0) { cont.innerHTML = `<div class="col-12 text-center text-muted py-5"><h4>Bandeja vacía.</h4></div>`; return; }

    data.forEach(e => {
        const tituloCard = `Propuesta #${e.numero_propuesta}`;
        const badgeColor = { 'aprobado': 'bg-success text-white', 'rechazado_vinc': 'bg-danger text-white', 'rechazado_subdir': 'bg-danger text-white' }[e.estatus] || ((e.estatus === 'en_subdireccion') ? 'bg-info text-dark' : 'bg-warning text-dark');
        cont.innerHTML += generarHTMLTarjeta(e, tituloCard, badgeColor);
    });
}

async function vincular(id, estatus) {
    const resp = await fetch(`http://localhost:3000/api/estadias/${id}/vinc`, { method: 'PUT', headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` }, body: JSON.stringify({ estatus }) });
    if (resp.ok) cargar();
}
async function asignarSubdir(id) {
    const t_id = document.getElementById(`tutor_${id}`).value;
    const a_id = document.getElementById(`asesor_${id}`).value;
    if(!t_id || !a_id) return alert("Por favor, selecciona a un Tutor y a un Asesor de las listas.");

    const body = { estatus: 'aprobado', tutor_id: t_id, asesor_id: a_id };
    const resp = await fetch(`http://localhost:3000/api/estadias/${id}/vinc`, { method: 'PUT', headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` }, body: JSON.stringify(body) });
    if (resp.ok) cargar();
}
async function actualizarTutor(id) {
    const body = { carta_presentacion: document.getElementById(`doc1_${id}`).checked, carta_aceptacion: document.getElementById(`doc2_${id}`).checked, cbut: document.getElementById(`doc3_${id}`).checked, control_visitas: document.getElementById(`doc4_${id}`).checked, carta_liberacion: document.getElementById(`doc5_${id}`).checked };
    await fetch(`http://localhost:3000/api/estadias/${id}/tutor`, { method: 'PUT', headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` }, body: JSON.stringify(body) });
}
async function actualizarAsesor(id) {
    const body = { cita1_fecha: document.getElementById(`cita1_${id}`).value, cita1_asistencia: document.getElementById(`asis1_${id}`).value, avance1_porcentaje: document.getElementById(`avance1_${id}`).value, retro1: document.getElementById(`retro1_${id}`).value, cita2_fecha: document.getElementById(`cita2_${id}`).value, cita2_asistencia: document.getElementById(`asis2_${id}`).value, avance2_porcentaje: document.getElementById(`avance2_${id}`).value, retro2: document.getElementById(`retro2_${id}`).value, cita3_fecha: document.getElementById(`cita3_${id}`).value, cita3_asistencia: document.getElementById(`asis3_${id}`).value, avance3_porcentaje: document.getElementById(`avance3_${id}`).value, retro3: document.getElementById(`retro3_${id}`).value };
    const resp = await fetch(`http://localhost:3000/api/estadias/${id}/asesor`, { method: 'PUT', headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` }, body: JSON.stringify(body) });
    if (resp.ok) { alert("Revisiones guardadas con éxito"); cargar(); }
    else { const err = await resp.json(); alert("Error:\n" + err.error); }
}

document.getElementById('formPropuesta')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const body = { empresa_nombre: document.getElementById('empresa_nombre').value, direccion_empresa: document.getElementById('direccion_empresa').value, persona_contacto: document.getElementById('persona_contacto').value, telefono_contacto: document.getElementById('telefono_contacto').value, correo_contacto: document.getElementById('correo_contacto').value, descripcion_propuesta: document.getElementById('descripcion_propuesta').value.trim() };
    const resp = await fetch('http://localhost:3000/api/estadias', { method: 'POST', headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` }, body: JSON.stringify(body) });
    if (resp.ok) { e.target.reset(); bootstrap.Modal.getInstance(document.getElementById('modalPropuesta')).hide(); cargar(); }
});

document.getElementById('formAdmin')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const body = { identificador: document.getElementById('adm_id').value, nombre: document.getElementById('adm_nombre').value, password: document.getElementById('adm_pass').value, rol: document.getElementById('adm_rol').value };
    const resp = await fetch('http://localhost:3000/api/usuarios', { method: 'POST', headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` }, body: JSON.stringify(body) });
    if (resp.ok) { e.target.reset(); bootstrap.Modal.getInstance(document.getElementById('modalAdmin')).hide(); alert("Personal creado con éxito"); cargar(); }
});

async function generarCenso() {
    try {
        const resp = await fetch('https://raw.githubusercontent.com/KenaiRodriguez/api-sce-utm/main/alumnos.json');
        const universoAlumnos = await resp.json();
        const asignados = [...new Set(estadiasLocales.filter(e => e.estatus === 'aprobado').map(e => e.alumno_matricula))];
        const enProceso = [...new Set(estadiasLocales.filter(e => e.estatus !== 'aprobado').map(e => e.alumno_matricula))];

        const grupos = {};
        universoAlumnos.forEach(alu => {
            const llave = `${alu.grado}° "${alu.grupo}" - ${alu.carrera}`;
            if (!grupos[llave]) grupos[llave] = { total: 0, asig: 0, proc: 0, faltan: 0 };
            grupos[llave].total++;
            if (asignados.includes(alu.matricula)) grupos[llave].asig++;
            else if (enProceso.includes(alu.matricula)) grupos[llave].proc++;
            else grupos[llave].faltan++;
        });
        let htmlCenso = `<div class="row g-3">`;
        for (let g in grupos) {
            const data = grupos[g];
            htmlCenso += `<div class="col-md-6"><div class="p-3 border rounded-4 bg-light shadow-sm"><h6 class="fw-bold text-utm mb-3">${g}</h6><div class="d-flex justify-content-between border-bottom pb-1 mb-1"><span class="text-muted">Total:</span> <strong>${data.total}</strong></div><div class="d-flex justify-content-between border-bottom pb-1 mb-1"><span class="text-muted">Asignados (OK):</span> <strong class="text-success">${data.asig}</strong></div><div class="d-flex justify-content-between border-bottom pb-1 mb-1"><span class="text-muted">En Revisión:</span> <strong class="text-info">${data.proc}</strong></div><div class="d-flex justify-content-between"><span class="text-muted">Sin Propuesta:</span> <strong class="${data.faltan>0?'text-danger':'text-success'}">${data.faltan}</strong></div></div></div>`;
        }
        document.getElementById('bodyCenso').innerHTML = htmlCenso + `</div>`;
    } catch (e) {}
}

function logout() { localStorage.clear(); window.location.href = 'index.html'; }
cargar();