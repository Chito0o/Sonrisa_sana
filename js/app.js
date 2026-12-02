const STORAGE_KEY = "sonrisa_sana_db_v1";
const BLOQUES_CLINICA = ["09:00", "10:00", "11:00", "12:00", "15:00", "16:00", "17:00"];

// =========================================================
// GESTOR DE BASE DE DATOS JSON EN LOCALSTORAGE
// =========================================================
const dbManager = {
  data: null,
  init() {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      this.data = JSON.parse(saved);
    } else {
      this.data = buildInitialSeed();
      this.save();
    }
  },
  save() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(this.data));
  },
  resetDB() {
    if (!confirm("¿Restaurar todos los datos iniciales de prueba?")) return;
    this.data = buildInitialSeed();
    this.save();
    ui.toast("Base de datos restaurada con datos de prueba.");
    app.refreshAll();
  },
  exportJSON() {
    const blob = new Blob([JSON.stringify(this.data, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `sonrisa_sana_backup_${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    ui.toast("Archivo JSON exportado correctamente.");
  },
  importJSON(event) {
    const file = event.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const parsed = JSON.parse(e.target.result);
        if (!parsed.PACIENTE || !parsed.CITA) throw new Error("Estructura inválida");
        this.data = parsed;
        this.save();
        ui.toast("Datos JSON importados con éxito.");
        app.refreshAll();
      } catch (err) {
        ui.toast("Error al importar archivo JSON.", true);
      }
    };
    reader.readAsText(file);
  }
};

// =========================================================
// UTILIDADES REGIONALES CHILE (RNF07)
// =========================================================
const utils = {
  formatCLP(num) {
    return "$" + Math.round(Number(num || 0)).toLocaleString("es-CL");
  },
  formatDateCL(isoDate) {
    if (!isoDate) return "";
    const [y, m, d] = isoDate.split("-");
    return `${d}/${m}/${y}`;
  },
  todayISO() {
    return new Date().toISOString().split("T")[0];
  },
  addMinutes(hhmm, mins) {
    const [h, m] = hhmm.split(":").map(Number);
    const total = h * 60 + m + mins;
    const nh = String(Math.floor(total / 60)).padStart(2, "0");
    const nm = String(total % 60).padStart(2, "0");
    return `${nh}:${nm}`;
  },
  validarRUT(rutRaw) {
    const clean = rutRaw.replace(/\./g, "").replace(/-/g, "").toUpperCase().trim();
    if (!/^\d{7,8}[0-9K]$/.test(clean)) return false;
    const body = clean.slice(0, -1);
    const dv = clean.slice(-1);
    let sum = 0, mul = 2;
    for (let i = body.length - 1; i >= 0; i--) {
      sum += parseInt(body[i], 10) * mul;
      mul = mul === 7 ? 2 : mul + 1;
    }
    const res = 11 - (sum % 11);
    const expected = res === 11 ? "0" : res === 10 ? "K" : String(res);
    return dv === expected;
  },
  normalizeRUT(rutRaw) {
    const clean = rutRaw.replace(/\./g, "").replace(/-/g, "").toUpperCase().trim();
    return clean.slice(0, -1) + "-" + clean.slice(-1);
  },
  getOdontologoInfo(idOdon) {
    const od = dbManager.data.ODONTOLOGO.find(o => o.ID_ODONTOLOGO === Number(idOdon));
    if (!od) return { nombre: "Desconocido", especialidad: "" };
    const usr = dbManager.data.USUARIO.find(u => u.ID_USUARIO === od.ID_USUARIO);
    const esp = dbManager.data.ESPECIALIDAD.find(e => e.ID_ESPECIALIDAD === od.ID_ESPECIALIDAD);
    return { nombre: usr ? usr.NOMBRE : "Odontólogo", especialidad: esp ? esp.NOMBRE : "" };
  },
  // Regla CU05: Verifica choque de odontólogo y de box clínico
  checkSlotAvailable(idOdontologo, fecha, horaInicio, ignoreCitaId = null) {
    const citasActivas = dbManager.data.CITA.filter(c =>
      c.FECHA === fecha &&
      c.HORA_INICIO === horaInicio &&
      !["Cancelada", "Inasistencia"].includes(c.ESTADO) &&
      c.ID_CITA !== ignoreCitaId
    );
    const docOcupado = citasActivas.some(c => c.ID_ODONTOLOGO === Number(idOdontologo));
    if (docOcupado) return { ok: false, reason: "Odontólogo ocupado en este bloque" };

    const boxesActivos = dbManager.data.BOX_ATENCION.filter(b => b.ACTIVO === 1);
    const boxesOcupados = citasActivas.map(c => c.ID_BOX);
    const boxLibre = boxesActivos.find(b => !boxesOcupados.includes(b.ID_BOX));
    if (!boxLibre) return { ok: false, reason: "Todos los sillones clínicos ocupados" };

    return { ok: true, boxId: boxLibre.ID_BOX };
  }
};

const ui = {
  toast(msg, isError = false) {
    const container = document.getElementById("toast-container");
    const div = document.createElement("div");
    div.className = "toast" + (isError ? " error" : "");
    div.textContent = msg;
    container.appendChild(div);
    setTimeout(() => div.remove(), 3600);
  }
};

// =========================================================
// AUTENTICACIÓN Y CONTROL DE ACCESO POR ROL (RBAC - RNF01)
// =========================================================
const auth = {
  currentUser: null,
  openLogin() {
    document.getElementById("modal-login").classList.remove("hidden");
  },
  closeLogin() {
    document.getElementById("modal-login").classList.add("hidden");
  },
  quickFill(correo) {
    document.getElementById("login-correo").value = correo;
    document.getElementById("login-pass").value = "Sonrisa2026";
  },
  login(e) {
    e.preventDefault();
    const correo = document.getElementById("login-correo").value.trim().toLowerCase();
    const pass = document.getElementById("login-pass").value;

    const user = dbManager.data.USUARIO.find(u => u.CORREO.toLowerCase() === correo && u.PASSWORD_HASH === pass);
    if (!user) return ui.toast("Credenciales incorrectas.", true);
    if (user.ACTIVO !== 1) return ui.toast("Cuenta desactivada. Contacte al Administrador.", true);

    const rolObj = dbManager.data.ROL.find(r => r.ID_ROL === user.ID_ROL);
    this.currentUser = { ...user, ROL_NOMBRE: rolObj.NOMBRE };
    this.closeLogin();
    ui.toast(`Bienvenido/a, ${user.NOMBRE}`);
    app.renderShell();
  },
  logout() {
    this.currentUser = null;
    ui.toast("Sesión cerrada.");
    app.renderShell();
  }
};

// =========================================================
// WIZARD DE RESERVA PÚBLICA (4 PASOS - CU04, CU05, CU06)
// =========================================================
const wizard = {
  state: { step: 1, idEspecialidad: null, idOdontologo: null, fecha: null, hora: null, boxId: null },
  init() {
    const grid = document.getElementById("grid-especialidades");
    grid.innerHTML = dbManager.data.ESPECIALIDAD.map(esp => `
      <div class="select-card" onclick="wizard.selectEspecialidad(${esp.ID_ESPECIALIDAD})">
        <h4>${esp.NOMBRE}</h4>
        <p class="muted small">Atención especializada con profesionales certificados.</p>
      </div>
    `).join("");

    const dateInput = document.getElementById("wiz-fecha");
    dateInput.min = utils.todayISO();
    dateInput.value = utils.todayISO();
  },
  goTo(stepNum) {
    this.state.step = stepNum;
    document.querySelectorAll(".wizard-pane").forEach(p => p.classList.remove("active"));
    document.getElementById(`step-${stepNum}`).classList.add("active");

    document.querySelectorAll("#wizard-stepper .step").forEach(s => {
      const n = Number(s.dataset.step);
      s.classList.remove("active", "done");
      if (n === stepNum) s.classList.add("active");
      if (n < stepNum) s.classList.add("done");
    });
  },
  selectEspecialidad(idEsp) {
    this.state.idEspecialidad = idEsp;
    const docs = dbManager.data.ODONTOLOGO.filter(o => o.ID_ESPECIALIDAD === idEsp);
    const grid = document.getElementById("grid-odontologos");
    grid.innerHTML = docs.map(d => {
      const info = utils.getOdontologoInfo(d.ID_ODONTOLOGO);
      return `
        <div class="select-card" onclick="wizard.selectOdontologo(${d.ID_ODONTOLOGO})">
          <h4>${info.nombre}</h4>
          <span class="badge st-Confirmada">${info.especialidad}</span>
          <p class="muted small mt-2">Bloques de 45 min · Agenda en línea</p>
        </div>
      `;
    }).join("");
    this.goTo(2);
  },
  selectOdontologo(idOdon) {
    this.state.idOdontologo = idOdon;
    const info = utils.getOdontologoInfo(idOdon);
    document.getElementById("wiz-doc-summary").innerHTML = `<strong>Profesional:</strong> ${info.nombre} (${info.especialidad})`;
    this.goTo(3);
    this.loadSlots();
  },
  loadSlots() {
    const fecha = document.getElementById("wiz-fecha").value;
    this.state.fecha = fecha;
    const container = document.getElementById("slots-container");
    const altBox = document.getElementById("alt-slots-container");
    altBox.classList.add("hidden");

    container.innerHTML = BLOQUES_CLINICA.map(hora => {
      const check = utils.checkSlotAvailable(this.state.idOdontologo, fecha, hora);
      if (check.ok) {
        return `<button type="button" class="slot-btn" onclick="wizard.selectSlot('${hora}', ${check.boxId})">${hora} hrs</button>`;
      } else {
        return `<button type="button" class="slot-btn busy" onclick="wizard.suggestAlternatives('${hora}')">${hora} (Ocupado)</button>`;
      }
    }).join("");
  },
  // CU06: Sugerir horarios alternativos cuando el bloque está ocupado
  suggestAlternatives(horaOcupada) {
    const fecha = this.state.fecha;
    const libresHoy = BLOQUES_CLINICA.filter(h => utils.checkSlotAvailable(this.state.idOdontologo, fecha, h).ok);
    const altBox = document.getElementById("alt-slots-container");
    altBox.classList.remove("hidden");

    if (libresHoy.length > 0) {
      altBox.innerHTML = `
        <strong>El bloque de las ${horaOcupada} hrs ya no está disponible.</strong>
        <p class="mt-2">Horarios alternativos disponibles para el ${utils.formatDateCL(fecha)}:</p>
        <div class="slots-wrapper mt-2">
          ${libresHoy.map(h => {
            const boxId = utils.checkSlotAvailable(this.state.idOdontologo, fecha, h).boxId;
            return `<button type="button" class="btn btn-outline btn-sm" onclick="wizard.selectSlot('${h}', ${boxId})">${h} hrs</button>`;
          }).join("")}
        </div>
      `;
    } else {
      altBox.innerHTML = `<strong>Sin cupos disponibles el ${utils.formatDateCL(fecha)}.</strong> Por favor selecciona otro día en el calendario.`;
    }
  },
  selectSlot(hora, boxId) {
    this.state.hora = hora;
    this.state.boxId = boxId;
    const info = utils.getOdontologoInfo(this.state.idOdontologo);
    const box = dbManager.data.BOX_ATENCION.find(b => b.ID_BOX === boxId);
    document.getElementById("wiz-final-summary").innerHTML = `
      <h4>Resumen de tu Reserva</h4>
      <hr class="mb-3 mt-2" />
      <p><strong>Especialidad:</strong> ${info.especialidad}</p>
      <p><strong>Odontólogo:</strong> ${info.nombre}</p>
      <p><strong>Fecha:</strong> ${utils.formatDateCL(this.state.fecha)}</p>
      <p><strong>Horario:</strong> ${this.state.hora} - ${utils.addMinutes(this.state.hora, 45)} hrs</p>
      <p><strong>Sillón asignado:</strong> ${box.NOMBRE}</p>
      <p class="muted small mt-2">* Valor consulta evaluación referencial: ${utils.formatCLP(20000)} (se paga en clínica).</p>
    `;
    this.goTo(4);
  },
  autofillPaciente() {
    const rutInput = document.getElementById("pub-rut").value;
    if (!utils.validarRUT(rutInput)) return;
    const norm = utils.normalizeRUT(rutInput);
    const pac = dbManager.data.PACIENTE.find(p => p.RUT === norm);
    if (pac) {
      document.getElementById("pub-nombre").value = pac.NOMBRE;
      document.getElementById("pub-telefono").value = pac.TELEFONO;
      document.getElementById("pub-correo").value = pac.CORREO;
      document.getElementById("pub-antecedentes").value = pac.ANTECEDENTES || "";
      ui.toast("Paciente reconocido en el sistema.");
    }
  },
  submitReserva(e) {
    e.preventDefault();
    const rutRaw = document.getElementById("pub-rut").value;
    if (!utils.validarRUT(rutRaw)) {
      return ui.toast("El RUT ingresado no es válido (verifique dígito verificador).", true);
    }
    const rut = utils.normalizeRUT(rutRaw);
    const nombre = document.getElementById("pub-nombre").value.trim();
    const telefono = document.getElementById("pub-telefono").value.trim();
    const correo = document.getElementById("pub-correo").value.trim();
    const antecedentes = document.getElementById("pub-antecedentes").value.trim();

    // Revalidación final de concurrencia (CU05)
    const check = utils.checkSlotAvailable(this.state.idOdontologo, this.state.fecha, this.state.hora);
    if (!check.ok) {
      ui.toast("Lo sentimos, ese horario acaba de ser tomado. Elige otro bloque.", true);
      return this.goTo(3);
    }

    let pac = dbManager.data.PACIENTE.find(p => p.RUT === rut);
    if (!pac) {
      const nextPacId = Math.max(1000, ...dbManager.data.PACIENTE.map(p => p.ID_PACIENTE)) + 1;
      pac = { ID_PACIENTE: nextPacId, ID_USUARIO: null, RUT: rut, NOMBRE: nombre, TELEFONO: telefono, CORREO: correo, ANTECEDENTES: antecedentes };
      dbManager.data.PACIENTE.push(pac);
    }

    const nextCitaId = Math.max(500, ...dbManager.data.CITA.map(c => c.ID_CITA)) + 1;
    const nuevaCita = {
      ID_CITA: nextCitaId,
      ID_PACIENTE: pac.ID_PACIENTE,
      ID_ODONTOLOGO: this.state.idOdontologo,
      ID_BOX: check.boxId,
      ID_SECRETARIA: null,
      FECHA: this.state.fecha,
      HORA_INICIO: this.state.hora,
      HORA_FIN: utils.addMinutes(this.state.hora, 45),
      ESTADO: "Pendiente"
    };
    dbManager.data.CITA.push(nuevaCita);
    dbManager.save();

    const info = utils.getOdontologoInfo(this.state.idOdontologo);
    document.getElementById("wiz-receipt").innerHTML = `
      <span class="badge st-Atendida mb-3">✓ Reserva Confirmada · Código #${nextCitaId}</span>
      <h3>¡Tu hora ha sido agendada con éxito!</h3>
      <p class="muted">Hemos registrado tu cita en estado <strong>Pendiente</strong>. Recibirás un recordatorio automático 24 a 48 horas antes en <strong>${correo}</strong>.</p>
      <div class="summary-box mt-4" style="text-align:left">
        <p><strong>Paciente:</strong> ${pac.NOMBRE} (${pac.RUT})</p>
        <p><strong>Odontólogo:</strong> ${info.nombre} · ${info.especialidad}</p>
        <p><strong>Fecha y Hora:</strong> ${utils.formatDateCL(nuevaCita.FECHA)} a las ${nuevaCita.HORA_INICIO} hrs</p>
      </div>
      <button class="btn btn-primary mt-4" onclick="wizard.goTo(1)">Agendar otra hora</button>
    `;
    this.goTo(5);
    ui.toast(`Cita #${nextCitaId} agendada correctamente.`);
  }
};

// =========================================================
// AUTOGESTIÓN PÚBLICA DEL PACIENTE (CU09 / HU07 / RNF12)
// =========================================================
const publicManage = {
  buscarCitas(e) {
    e.preventDefault();
    const rutRaw = document.getElementById("manage-rut").value;
    const container = document.getElementById("manage-results");
    if (!utils.validarRUT(rutRaw)) {
      return ui.toast("RUT inválido.", true);
    }
    const rut = utils.normalizeRUT(rutRaw);
    const pac = dbManager.data.PACIENTE.find(p => p.RUT === rut);
    if (!pac) {
      container.innerHTML = `<p class="muted">No se encontraron registros para el RUT ${rut}.</p>`;
      return;
    }
    const citas = dbManager.data.CITA.filter(c => c.ID_PACIENTE === pac.ID_PACIENTE);
    if (citas.length === 0) {
      container.innerHTML = `<p class="muted">El paciente ${pac.NOMBRE} no posee citas registradas.</p>`;
      return;
    }

    container.innerHTML = `
      <p class="mb-3"><strong>Paciente:</strong> ${pac.NOMBRE}</p>
      <div class="table-responsive">
        <table class="data-table">
          <thead>
            <tr><th>Código</th><th>Fecha</th><th>Hora</th><th>Odontólogo</th><th>Estado</th><th>Autogestión</th></tr>
          </thead>
          <tbody>
            ${citas.map(c => {
              const info = utils.getOdontologoInfo(c.ID_ODONTOLOGO);
              const citaDate = new Date(`${c.FECHA}T${c.HORA_INICIO}:00`);
              const diffHours = (citaDate - new Date()) / 36e5;
              const canCancel = ["Pendiente", "Confirmada"].includes(c.ESTADO) && diffHours >= 24;
              return `
                <tr>
                  <td>#${c.ID_CITA}</td>
                  <td>${utils.formatDateCL(c.FECHA)}</td>
                  <td>${c.HORA_INICIO}</td>
                  <td>${info.nombre}</td>
                  <td><span class="badge st-${c.ESTADO}">${c.ESTADO}</span></td>
                  <td>
                    ${canCancel
                      ? `<button class="btn btn-danger-soft btn-xs" onclick="publicManage.cancelarCita(${c.ID_CITA})">Cancelar Cita</button>`
                      : `<span class="muted small">${["Pendiente","Confirmada"].includes(c.ESTADO) ? "Menos de 24h (llamar a clínica)" : "Sin acciones"}</span>`
                    }
                  </td>
                </tr>
              `;
            }).join("")}
          </tbody>
        </table>
      </div>
    `;
  },
  cancelarCita(idCita) {
    if (!confirm("¿Confirmas la cancelación de tu cita? El bloque horario quedará liberado.")) return;
    const cita = dbManager.data.CITA.find(c => c.ID_CITA === idCita);
    cita.ESTADO = "Cancelada";
    dbManager.save();
    ui.toast(`Cita #${idCita} cancelada y bloque liberado.`);
    document.querySelector("#gestionar-cita form").dispatchEvent(new Event("submit"));
  }
};

// =========================================================
// MÓDULO SECRETARIA (RECEPCIÓN, PACIENTES Y CAJA)
// =========================================================
const recepcion = {
  init() {
    document.getElementById("sec-filter-fecha").value = utils.todayISO();
    const selDoc = document.getElementById("sec-filter-odontologo");
    selDoc.innerHTML = `<option value="">Todos los odontólogos</option>` +
      dbManager.data.ODONTOLOGO.map(o => {
        const info = utils.getOdontologoInfo(o.ID_ODONTOLOGO);
        return `<option value="${o.ID_ODONTOLOGO}">${info.nombre}</option>`;
      }).join("");
    this.renderAgenda();
    this.renderPacientes();
    this.renderCaja();
  },
  renderAgenda() {
    const fecha = document.getElementById("sec-filter-fecha").value;
    const idDoc = document.getElementById("sec-filter-odontologo").value;
    const search = document.getElementById("sec-quick-search").value.toLowerCase().trim();

    let citas = dbManager.data.CITA.slice();
    if (search) {
      citas = citas.filter(c => {
        const p = dbManager.data.PACIENTE.find(x => x.ID_PACIENTE === c.ID_PACIENTE);
        return p && (p.RUT.toLowerCase().includes(search) || p.NOMBRE.toLowerCase().includes(search));
      });
    } else if (fecha) {
      citas = citas.filter(c => c.FECHA === fecha);
    }
    if (idDoc) {
      citas = citas.filter(c => c.ID_ODONTOLOGO === Number(idDoc));
    }
    citas.sort((a, b) => (a.FECHA + a.HORA_INICIO).localeCompare(b.FECHA + b.HORA_INICIO));

    const tbody = document.getElementById("tbody-agenda-recepcion");
    if (citas.length === 0) {
      tbody.innerHTML = `<tr><td colspan="7" class="muted">No hay citas para los filtros seleccionados.</td></tr>`;
      return;
    }

    tbody.innerHTML = citas.map(c => {
      const pac = dbManager.data.PACIENTE.find(p => p.ID_PACIENTE === c.ID_PACIENTE);
      const box = dbManager.data.BOX_ATENCION.find(b => b.ID_BOX === c.ID_BOX);
      const info = utils.getOdontologoInfo(c.ID_ODONTOLOGO);
      const atencion = dbManager.data.ATENCION_CLINICA.find(a => a.ID_CITA === c.ID_CITA);
      const pago = atencion ? dbManager.data.COMPROBANTE_PAGO.find(cp => cp.ID_ATENCION === atencion.ID_ATENCION) : null;

      return `
        <tr>
          <td><strong>${c.HORA_INICIO}</strong><br><span class="small muted">${utils.formatDateCL(c.FECHA)}</span></td>
          <td>${box ? box.NOMBRE : "-"}</td>
          <td><strong>${pac.NOMBRE}</strong><br><span class="small muted">${pac.RUT}</span></td>
          <td>${info.nombre}<br><span class="small muted">${info.especialidad}</span></td>
          <td><span class="badge st-${c.ESTADO}">${c.ESTADO}</span></td>
          <td>${pago ? `<span class="badge st-Atendida">Pagado ${utils.formatCLP(pago.MONTO_CLP)}</span>` : (atencion ? `<span class="badge st-Pendiente">Pendiente</span>` : "-")}</td>
          <td>
            ${c.ESTADO === "Pendiente" ? `<button class="btn btn-outline btn-xs" onclick="recepcion.cambiarEstado(${c.ID_CITA}, 'Confirmada')">Confirmar</button>` : ""}
            ${["Pendiente", "Confirmada"].includes(c.ESTADO) ? `
              <button class="btn btn-ghost btn-xs" onclick="recepcion.openModalNuevaCita(${c.ID_CITA})">Reagendar</button>
              <button class="btn btn-danger-soft btn-xs" onclick="recepcion.cambiarEstado(${c.ID_CITA}, 'Cancelada')">Cancelar</button>
              <button class="btn btn-ghost btn-xs" onclick="recepcion.cambiarEstado(${c.ID_CITA}, 'Inasistencia')">No-Show</button>
            ` : ""}
            ${atencion && !pago ? `<button class="btn btn-primary btn-xs" onclick="recepcion.openModalCaja(${atencion.ID_ATENCION})">Cobrar</button>` : ""}
          </td>
        </tr>
      `;
    }).join("");
  },
  cambiarEstado(idCita, nuevoEstado) {
    const c = dbManager.data.CITA.find(x => x.ID_CITA === idCita);
    c.ESTADO = nuevoEstado;
    dbManager.save();
    ui.toast(`Cita #${idCita} actualizada a ${nuevoEstado}.`);
    this.renderAgenda();
  },
  openModalNuevaCita(idCitaEdit = null) {
    document.getElementById("sec-edit-cita-id").value = idCitaEdit || "";
    document.getElementById("modal-cita-title").textContent = idCitaEdit ? `Reagendar Cita #${idCitaEdit}` : "Agendar Nueva Cita";

    document.getElementById("sec-cita-paciente").innerHTML = dbManager.data.PACIENTE.map(p => `<option value="${p.ID_PACIENTE}">${p.RUT} - ${p.NOMBRE}</option>`).join("");
    document.getElementById("sec-cita-odontologo").innerHTML = dbManager.data.ODONTOLOGO.map(o => {
      const i = utils.getOdontologoInfo(o.ID_ODONTOLOGO);
      return `<option value="${o.ID_ODONTOLOGO}">${i.nombre} (${i.especialidad})</option>`;
    }).join("");
    document.getElementById("sec-cita-box").innerHTML = dbManager.data.BOX_ATENCION.filter(b => b.ACTIVO === 1).map(b => `<option value="${b.ID_BOX}">${b.NOMBRE}</option>`).join("");
    document.getElementById("sec-cita-fecha").value = document.getElementById("sec-filter-fecha").value || utils.todayISO();

    if (idCitaEdit) {
      const c = dbManager.data.CITA.find(x => x.ID_CITA === idCitaEdit);
      document.getElementById("sec-cita-paciente").value = c.ID_PACIENTE;
      document.getElementById("sec-cita-odontologo").value = c.ID_ODONTOLOGO;
      document.getElementById("sec-cita-fecha").value = c.FECHA;
      document.getElementById("sec-cita-hora").value = c.HORA_INICIO;
      document.getElementById("sec-cita-box").value = c.ID_BOX;
    }
    document.getElementById("modal-cita-sec").classList.remove("hidden");
  },
  closeModalCita() {
    document.getElementById("modal-cita-sec").classList.add("hidden");
  },
  guardarCitaModal(e) {
    e.preventDefault();
    const editId = Number(document.getElementById("sec-edit-cita-id").value) || null;
    const idPac = Number(document.getElementById("sec-cita-paciente").value);
    const idDoc = Number(document.getElementById("sec-cita-odontologo").value);
    const fecha = document.getElementById("sec-cita-fecha").value;
    const hora = document.getElementById("sec-cita-hora").value;
    const idBox = Number(document.getElementById("sec-cita-box").value);

    const check = utils.checkSlotAvailable(idDoc, fecha, hora, editId);
    if (!check.ok) return ui.toast(check.reason, true);

    if (editId) {
      const c = dbManager.data.CITA.find(x => x.ID_CITA === editId);
      Object.assign(c, { ID_PACIENTE: idPac, ID_ODONTOLOGO: idDoc, FECHA: fecha, HORA_INICIO: hora, HORA_FIN: utils.addMinutes(hora, 45), ID_BOX: idBox, ESTADO: "Confirmada" });
      ui.toast(`Cita #${editId} reagendada.`);
    } else {
      const nextId = Math.max(500, ...dbManager.data.CITA.map(c => c.ID_CITA)) + 1;
      dbManager.data.CITA.push({
        ID_CITA: nextId, ID_PACIENTE: idPac, ID_ODONTOLOGO: idDoc, ID_BOX: idBox,
        ID_SECRETARIA: auth.currentUser.ID_USUARIO, FECHA: fecha, HORA_INICIO: hora,
        HORA_FIN: utils.addMinutes(hora, 45), ESTADO: "Confirmada"
      });
      ui.toast(`Cita #${nextId} creada.`);
    }
    dbManager.save();
    this.closeModalCita();
    this.renderAgenda();
  },
  renderPacientes() {
    const q = (document.getElementById("sec-search-pac").value || "").toLowerCase();
    const list = dbManager.data.PACIENTE.filter(p => p.RUT.toLowerCase().includes(q) || p.NOMBRE.toLowerCase().includes(q));
    document.getElementById("tbody-pacientes").innerHTML = list.map(p => `
      <tr>
        <td>#${p.ID_PACIENTE}</td>
        <td><strong>${p.RUT}</strong></td>
        <td>${p.NOMBRE}</td>
        <td>${p.TELEFONO}</td>
        <td>${p.CORREO}</td>
      </tr>
    `).join("");
  },
  crearPaciente(e) {
    e.preventDefault();
    const rutRaw = document.getElementById("new-pac-rut").value;
    if (!utils.validarRUT(rutRaw)) return ui.toast("RUT chileno inválido.", true);
    const rut = utils.normalizeRUT(rutRaw);
    const correo = document.getElementById("new-pac-correo").value.trim().toLowerCase();

    if (dbManager.data.PACIENTE.some(p => p.RUT === rut || p.CORREO.toLowerCase() === correo)) {
      return ui.toast("Ya existe un paciente con ese RUT o correo electrónico.", true);
    }
    const nextId = Math.max(1000, ...dbManager.data.PACIENTE.map(p => p.ID_PACIENTE)) + 1;
    dbManager.data.PACIENTE.push({
      ID_PACIENTE: nextId, ID_USUARIO: null, RUT: rut,
      NOMBRE: document.getElementById("new-pac-nombre").value.trim(),
      TELEFONO: document.getElementById("new-pac-tel").value.trim(),
      CORREO: correo,
      ANTECEDENTES: document.getElementById("new-pac-ant").value.trim()
    });
    dbManager.save();
    e.target.reset();
    ui.toast(`Paciente registrado con Ficha #${nextId}.`);
    this.renderPacientes();
  },
  renderCaja() {
    const cobradasIds = dbManager.data.COMPROBANTE_PAGO.map(cp => cp.ID_ATENCION);
    const pendientes = dbManager.data.ATENCION_CLINICA.filter(a => !cobradasIds.includes(a.ID_ATENCION));

    const cont = document.getElementById("lista-pendientes-cobro");
    if (pendientes.length === 0) {
      cont.innerHTML = `<p class="muted">No hay atenciones pendientes de pago.</p>`;
    } else {
      cont.innerHTML = pendientes.map(a => {
        const cita = dbManager.data.CITA.find(c => c.ID_CITA === a.ID_CITA);
        const pac = cita ? dbManager.data.PACIENTE.find(p => p.ID_PACIENTE === cita.ID_PACIENTE) : dbManager.data.PACIENTE[0];
        const prest = dbManager.data.PRESTACION.find(pr => pr.ID_PRESTACION === a.ID_PRESTACION) || dbManager.data.PRESTACION[0];
        return `
          <div class="summary-box mb-3">
            <div style="display:flex;justify-content:space-between;align-items:center">
              <div>
                <strong>${pac.NOMBRE}</strong> (${pac.RUT})<br>
                <span class="small muted">Atención #${a.ID_ATENCION} · ${prest.NOMBRE}</span>
              </div>
              <button class="btn btn-primary btn-sm" onclick="recepcion.openModalCaja(${a.ID_ATENCION})">Cobrar ${utils.formatCLP(prest.PRECIO_REFERENCIAL_CLP)}</button>
            </div>
          </div>
        `;
      }).join("");
    }

    document.getElementById("tbody-comprobantes").innerHTML = dbManager.data.COMPROBANTE_PAGO.map(cp => {
      const at = dbManager.data.ATENCION_CLINICA.find(a => a.ID_ATENCION === cp.ID_ATENCION);
      const cita = at ? dbManager.data.CITA.find(c => c.ID_CITA === at.ID_CITA) : null;
      const pac = cita ? dbManager.data.PACIENTE.find(p => p.ID_PACIENTE === cita.ID_PACIENTE) : { NOMBRE: "Paciente" };
      return `
        <tr>
          <td><strong>${cp.NUMERO_COMPROBANTE}</strong></td>
          <td>${cp.FECHA_PAGO}</td>
          <td>${pac.NOMBRE}</td>
          <td>${cp.MEDIO_PAGO}</td>
          <td><strong>${utils.formatCLP(cp.MONTO_CLP)}</strong></td>
        </tr>
      `;
    }).join("");
  },
  openModalCaja(idAtencion) {
    const at = dbManager.data.ATENCION_CLINICA.find(a => a.ID_ATENCION === idAtencion);
    const prest = dbManager.data.PRESTACION.find(pr => pr.ID_PRESTACION === at.ID_PRESTACION) || dbManager.data.PRESTACION[0];
    document.getElementById("caja-atencion-id").value = idAtencion;
    document.getElementById("caja-monto").value = prest.PRECIO_REFERENCIAL_CLP;
    document.getElementById("caja-detalle-resumen").innerHTML = `
      <p><strong>Atención Clínica:</strong> #${at.ID_ATENCION} (Pieza ${at.PIEZA_DENTAL})</p>
      <p><strong>Prestación:</strong> ${prest.NOMBRE}</p>
      <p><strong>Tratamiento:</strong> ${at.TRATAMIENTO}</p>
    `;
    document.getElementById("modal-caja").classList.remove("hidden");
  },
  closeModalCaja() {
    document.getElementById("modal-caja").classList.add("hidden");
  },
  procesarPago(e) {
    e.preventDefault();
    const idAtencion = Number(document.getElementById("caja-atencion-id").value);
    const monto = Number(document.getElementById("caja-monto").value);
    const medio = document.getElementById("caja-medio").value;
    const nextId = Math.max(900, ...dbManager.data.COMPROBANTE_PAGO.map(c => c.ID_COMPROBANTE)) + 1;

    dbManager.data.COMPROBANTE_PAGO.push({
      ID_COMPROBANTE: nextId,
      ID_ATENCION: idAtencion,
      ID_SECRETARIA: auth.currentUser.ID_USUARIO,
      FECHA_PAGO: new Date().toLocaleString("es-CL"),
      MONTO_CLP: monto,
      MEDIO_PAGO: medio,
      ESTADO: "Pagado",
      NUMERO_COMPROBANTE: `BOL-000${nextId}`
    });
    dbManager.save();
    this.closeModalCaja();
    ui.toast(`Comprobante BOL-000${nextId} emitido por ${utils.formatCLP(monto)}.`);
    this.renderCaja();
    this.renderAgenda();
  }
};

// =========================================================
// MÓDULO ODONTÓLOGO: AGENDA Y BOX CLÍNICO (EXCLUSIVO ROL ODONTÓLOGO - RNF01)
// =========================================================
const boxClinico = {
  presupuestoItems: [],
  init() {
    // Barrera estricta RNF01
    if (!auth.currentUser || auth.currentUser.ROL_NOMBRE !== "Odontologo") return;

    const fechaInput = document.getElementById("doc-filter-fecha");
    if (fechaInput && !fechaInput.value) fechaInput.value = utils.todayISO();
    this.renderAgendaOdontologo();

    const sel = document.getElementById("doc-select-paciente");
    sel.innerHTML = `<option value="">-- Seleccionar Paciente para Atender --</option>` +
      dbManager.data.PACIENTE.map(p => `<option value="${p.ID_PACIENTE}">${p.RUT} · ${p.NOMBRE} (Ficha #${p.ID_PACIENTE})</option>`).join("");

    document.getElementById("aten-prestacion").innerHTML = dbManager.data.PRESTACION.map(pr =>
      `<option value="${pr.ID_PRESTACION}">${pr.NOMBRE} (${utils.formatCLP(pr.PRECIO_REFERENCIAL_CLP)})</option>`
    ).join("");
    document.getElementById("pres-prestacion-id").innerHTML = document.getElementById("aten-prestacion").innerHTML;

    document.getElementById("rec-med-id").innerHTML = dbManager.data.MEDICAMENTO.filter(m => m.ACTIVO === 1).map(m =>
      `<option value="${m.ID_MEDICAMENTO}">${m.NOMBRE} - ${m.PRESENTACION}</option>`
    ).join("");
  },
  renderAgendaOdontologo() {
    const od = dbManager.data.ODONTOLOGO.find(o => o.ID_USUARIO === auth.currentUser.ID_USUARIO);
    const tbody = document.getElementById("tbody-agenda-odontologo");
    if (!od || !tbody) return;

    const fecha = document.getElementById("doc-filter-fecha").value;
    const estado = document.getElementById("doc-filter-estado").value;

    let citas = dbManager.data.CITA.filter(c => c.ID_ODONTOLOGO === od.ID_ODONTOLOGO);
    if (fecha) citas = citas.filter(c => c.FECHA === fecha);
    if (estado) citas = citas.filter(c => c.ESTADO === estado);
    citas.sort((a, b) => a.HORA_INICIO.localeCompare(b.HORA_INICIO));

    if (citas.length === 0) {
      tbody.innerHTML = `<tr><td colspan="5" class="muted">No tienes citas programadas para los filtros seleccionados.</td></tr>`;
      return;
    }

    tbody.innerHTML = citas.map(c => {
      const pac = dbManager.data.PACIENTE.find(p => p.ID_PACIENTE === c.ID_PACIENTE);
      const box = dbManager.data.BOX_ATENCION.find(b => b.ID_BOX === c.ID_BOX);
      const puedeAtender = ["Pendiente", "Confirmada"].includes(c.ESTADO);
      return `
        <tr>
          <td><strong>${c.HORA_INICIO} - ${c.HORA_FIN}</strong><br><span class="small muted">${utils.formatDateCL(c.FECHA)}</span></td>
          <td>${box ? box.NOMBRE : "-"}</td>
          <td><strong>${pac.NOMBRE}</strong><br><span class="small muted">${pac.RUT}</span></td>
          <td><span class="badge st-${c.ESTADO}">${c.ESTADO}</span></td>
          <td>
            ${puedeAtender
              ? `<button class="btn btn-primary btn-xs" onclick="boxClinico.atenderDesdeAgenda(${c.ID_PACIENTE}, ${c.ID_CITA})">🦷 Atender en Box</button>`
              : `<button class="btn btn-outline btn-xs" onclick="boxClinico.atenderDesdeAgenda(${c.ID_PACIENTE}, null)">Ver Ficha</button>`
            }
          </td>
        </tr>
      `;
    }).join("");
  },
  atenderDesdeAgenda(idPac, idCita) {
    const menuBox = document.querySelector(`[onclick*="mod-box-clinico"]`);
    app.switchModule("mod-box-clinico", menuBox);
    document.getElementById("doc-select-paciente").value = idPac;
    this.cargarPaciente();
    if (idCita) {
      document.getElementById("aten-cita-id").value = idCita;
    }
  },
cargarPaciente() {
    const idPac = Number(document.getElementById("doc-select-paciente").value);
    const ws = document.getElementById("box-workspace");
    const empty = document.getElementById("box-empty-state");
    if (!idPac) {
      ws.classList.add("hidden");
      if (empty) empty.classList.remove("hidden");
      return;
    }
    if (empty) empty.classList.add("hidden");
    ws.classList.remove("hidden");

    const pac = dbManager.data.PACIENTE.find(p => p.ID_PACIENTE === idPac);
    document.getElementById("box-alert-antecedentes").innerHTML = `
      <strong>Paciente:</strong> ${pac.NOMBRE} (${pac.RUT}) · <strong>Antecedentes / Alergias:</strong> ${pac.ANTECEDENTES || "Sin antecedentes registrados."}
    `;

    // Citas activas del paciente
    const citasPac = dbManager.data.CITA.filter(c => c.ID_PACIENTE === idPac && ["Pendiente", "Confirmada"].includes(c.ESTADO));
    document.getElementById("aten-cita-id").innerHTML = `<option value="">Atención espontánea (sin cita previa)</option>` +
      citasPac.map(c => `<option value="${c.ID_CITA}">Cita #${c.ID_CITA} · ${utils.formatDateCL(c.FECHA)} ${c.HORA_INICIO}</option>`).join("");

    this.renderOdontograma(idPac);
    this.renderHistorialYDocumentos(idPac);
  },
  renderOdontograma(idPac) {
    const citasIds = dbManager.data.CITA.filter(c => c.ID_PACIENTE === idPac).map(c => c.ID_CITA);
    const tratadas = dbManager.data.ATENCION_CLINICA.filter(a => citasIds.includes(a.ID_CITA)).map(a => a.PIEZA_DENTAL);

    const sup = ["1.8","1.7","1.6","1.5","1.4","1.3","1.2","1.1","2.1","2.2","2.3","2.4","2.5","2.6","2.7","2.8"];
    const inf = ["4.8","4.7","4.6","4.5","4.4","4.3","4.2","4.1","3.1","3.2","3.3","3.4","3.5","3.6","3.7","3.8"];

    const makeRow = (arr) => `<div class="arch-row">${arr.map(t => `
      <button type="button" class="tooth-btn ${tratadas.includes(t) ? 'treated' : ''}" onclick="boxClinico.selectPieza('${t}', this)">
        <span>🦷</span><span>${t}</span>
      </button>
    `).join("")}</div>`;

    document.getElementById("odontograma-grid").innerHTML = makeRow(sup) + `<hr style="margin:8px 0;border-color:#e2e8f0">` + makeRow(inf);
  },
  selectPieza(pieza, btn = null) {
    document.querySelectorAll(".tooth-btn").forEach(b => b.classList.remove("selected"));
    if (btn) btn.classList.add("selected");
    document.getElementById("aten-pieza").value = pieza;
  },
  switchTab(tabId, btn) {
    document.querySelectorAll(".tab-btn").forEach(b => b.classList.remove("active"));
    btn.classList.add("active");
    document.querySelectorAll(".tab-pane").forEach(p => p.classList.add("hidden"));
    document.getElementById(tabId).classList.remove("hidden");
  },
  guardarAtencion(e) {
    e.preventDefault();
    const idPac = Number(document.getElementById("doc-select-paciente").value);
    const idCitaVal = document.getElementById("aten-cita-id").value;
    const idCita = idCitaVal ? Number(idCitaVal) : null;
    const nextId = Math.max(300, ...dbManager.data.ATENCION_CLINICA.map(a => a.ID_ATENCION)) + 1;

    dbManager.data.ATENCION_CLINICA.push({
      ID_ATENCION: nextId,
      ID_CITA: idCita,
      ID_PACIENTE_DIRECTO: idPac,
      FECHA_HORA: new Date().toLocaleString("es-CL"),
      PIEZA_DENTAL: document.getElementById("aten-pieza").value,
      ID_PRESTACION: Number(document.getElementById("aten-prestacion").value),
      DIAGNOSTICO: document.getElementById("aten-diagnostico").value.trim(),
      TRATAMIENTO: document.getElementById("aten-tratamiento").value.trim(),
      OBSERVACIONES: document.getElementById("aten-obs").value.trim()
    });

    // Regla de negocio CU11: marcar cita como Atendida
    if (idCita) {
      const cita = dbManager.data.CITA.find(c => c.ID_CITA === idCita);
      if (cita) cita.ESTADO = "Atendida";
    }
    dbManager.save();
    e.target.reset();
    document.getElementById("aten-pieza").value = "General";
    ui.toast(`Atención #${nextId} guardada. Cita marcada como Atendida.`);
    this.renderAgendaOdontologo();
    this.cargarPaciente();
  },
  renderHistorialYDocumentos(idPac) {
    const citasIds = dbManager.data.CITA.filter(c => c.ID_PACIENTE === idPac).map(c => c.ID_CITA);
    const atenciones = dbManager.data.ATENCION_CLINICA.filter(a => citasIds.includes(a.ID_CITA) || a.ID_PACIENTE_DIRECTO === idPac);

    document.getElementById("rec-atencion-id").innerHTML = atenciones.map(a =>
      `<option value="${a.ID_ATENCION}">Atención #${a.ID_ATENCION} · Pieza ${a.PIEZA_DENTAL} (${a.DIAGNOSTICO.slice(0, 30)}...)</option>`
    ).join("");

    document.getElementById("lista-historial-paciente").innerHTML = atenciones.length === 0
      ? `<p class="muted">Sin atenciones previas registradas (CU10).</p>`
      : atenciones.map(a => `
        <div class="summary-box mb-3">
          <strong>Fecha:</strong> ${a.FECHA_HORA} · <strong>Pieza FDI:</strong> ${a.PIEZA_DENTAL}<br>
          <strong>Diagnóstico:</strong> ${a.DIAGNOSTICO}<br>
          <strong>Tratamiento:</strong> ${a.TRATAMIENTO}<br>
          <span class="small muted">Obs: ${a.OBSERVACIONES || "-"}</span>
        </div>
      `).join("");

    // Recetas
    const atenIds = atenciones.map(a => a.ID_ATENCION);
    const recetas = dbManager.data.RECETA.filter(r => atenIds.includes(r.ID_ATENCION));
    document.getElementById("lista-recetas-paciente").innerHTML = recetas.length === 0
      ? `<p class="muted">No hay recetas emitidas.</p>`
      : recetas.map(r => {
        const dets = dbManager.data.RECETA_DETALLE.filter(d => d.ID_RECETA === r.ID_RECETA);
        return `
          <div class="summary-box mb-3">
            <strong>Receta #${r.ID_RECETA}</strong> (${r.FECHA_EMISION})
            ${dets.map(d => {
              const med = dbManager.data.MEDICAMENTO.find(m => m.ID_MEDICAMENTO === d.ID_MEDICAMENTO);
              return `<p class="small mt-2">💊 <strong>${med.NOMBRE} (${med.PRESENTACION})</strong>: ${d.DOSIS}, ${d.FRECUENCIA} por ${d.DURACION_DIAS} días. <em>${d.INSTRUCCIONES}</em></p>`;
            }).join("")}
          </div>
        `;
      }).join("");

    // Presupuestos
    const presList = dbManager.data.PRESUPUESTO.filter(pr => pr.ID_PACIENTE === idPac);
    document.getElementById("lista-presupuestos-paciente").innerHTML = presList.length === 0
      ? `<p class="muted">Sin presupuestos emitidos.</p>`
      : presList.map(pr => `
        <div class="summary-box mb-3">
          <strong>Presupuesto #${pr.ID_PRESUPUESTO}</strong> · ${pr.FECHA_EMISION}<br>
          <span>Sesiones estimadas: <strong>${pr.CANTIDAD_SESIONES}</strong> · Total: <strong>${utils.formatCLP(pr.TOTAL_CLP)}</strong></span>
        </div>
      `).join("");
  },
  emitirReceta(e) {
    e.preventDefault();
    const idAten = Number(document.getElementById("rec-atencion-id").value);
    if (!idAten) return ui.toast("Primero debes registrar una atención clínica.", true);

    const nextRecId = Math.max(400, ...dbManager.data.RECETA.map(r => r.ID_RECETA)) + 1;
    dbManager.data.RECETA.push({
      ID_RECETA: nextRecId, ID_ATENCION: idAten, FECHA_EMISION: utils.formatDateCL(utils.todayISO()), INDICACIONES_GENERALES: ""
    });
    dbManager.data.RECETA_DETALLE.push({
      ID_DETALLE_RECETA: Date.now(),
      ID_RECETA: nextRecId,
      ID_MEDICAMENTO: Number(document.getElementById("rec-med-id").value),
      DOSIS: document.getElementById("rec-dosis").value,
      FRECUENCIA: document.getElementById("rec-frecuencia").value,
      DURACION_DIAS: Number(document.getElementById("rec-dias").value),
      INSTRUCCIONES: document.getElementById("rec-instrucciones").value
    });
    dbManager.save();
    e.target.reset();
    ui.toast(`Receta Médica #${nextRecId} emitida.`);
    this.cargarPaciente();
  },
  agregarItemPresupuesto() {
    const idPrest = Number(document.getElementById("pres-prestacion-id").value);
    const cant = Number(document.getElementById("pres-cant").value);
    const ses = Number(document.getElementById("pres-sesiones").value);
    const prest = dbManager.data.PRESTACION.find(p => p.ID_PRESTACION === idPrest);
    this.presupuestoItems.push({
      ID_PRESTACION: idPrest, NOMBRE: prest.NOMBRE, CANTIDAD: cant,
      PRECIO_UNITARIO_CLP: prest.PRECIO_REFERENCIAL_CLP, SESIONES: ses
    });
    this.renderDraftPresupuesto();
  },
  renderDraftPresupuesto() {
    const tbody = document.getElementById("tbody-presupuesto-draft");
    let total = 0;
    tbody.innerHTML = this.presupuestoItems.map(it => {
      const sub = it.CANTIDAD * it.PRECIO_UNITARIO_CLP;
      total += sub;
      return `<tr><td>${it.NOMBRE}</td><td>${it.CANTIDAD}</td><td>${it.SESIONES}</td><td>${utils.formatCLP(sub)}</td></tr>`;
    }).join("");
    document.getElementById("pres-total-clp").textContent = utils.formatCLP(total);
  },
  guardarPresupuesto() {
    if (this.presupuestoItems.length === 0) return ui.toast("Agrega al menos una prestación.", true);
    const idPac = Number(document.getElementById("doc-select-paciente").value);
    const od = dbManager.data.ODONTOLOGO.find(o => o.ID_USUARIO === auth.currentUser.ID_USUARIO);
    const total = this.presupuestoItems.reduce((acc, i) => acc + i.CANTIDAD * i.PRECIO_UNITARIO_CLP, 0);
    const sesiones = this.presupuestoItems.reduce((acc, i) => acc + i.SESIONES, 0);
    const nextId = Math.max(800, ...dbManager.data.PRESUPUESTO.map(p => p.ID_PRESUPUESTO)) + 1;

    dbManager.data.PRESUPUESTO.push({
      ID_PRESUPUESTO: nextId, ID_PACIENTE: idPac, ID_ODONTOLOGO: od.ID_ODONTOLOGO,
      FECHA_EMISION: utils.formatDateCL(utils.todayISO()), CANTIDAD_SESIONES: sesiones,
      TOTAL_CLP: total, ESTADO: "Emitido"
    });
    this.presupuestoItems = [];
    this.renderDraftPresupuesto();
    dbManager.save();
    ui.toast(`Presupuesto #${nextId} emitido por ${utils.formatCLP(total)}.`);
    this.cargarPaciente();
  }
};

// =========================================================
// MÓDULO ADMINISTRADOR (REPORTES, USUARIOS Y CRON RECORDATORIOS)
// =========================================================
const adminModule = {
  init() {
    if (!auth.currentUser || auth.currentUser.ROL_NOMBRE !== "Administrador") return;
    this.renderDashboard();
    this.renderUsuarios();
    this.renderRecordatorios();
  },
  renderDashboard() {
    const pagos = dbManager.data.COMPROBANTE_PAGO.filter(p => p.ESTADO === "Pagado");
    const totalIngresos = pagos.reduce((s, p) => s + p.MONTO_CLP, 0);
    const citas = dbManager.data.CITA;
    const atendidas = citas.filter(c => c.ESTADO === "Atendida").length;
    const noShow = citas.filter(c => c.ESTADO === "Inasistencia").length;
    const tasaNoShow = citas.length ? ((noShow / citas.length) * 100).toFixed(1) : 0;

    document.getElementById("admin-kpis").innerHTML = `
      <div class="kpi-card"><span>Ingresos Totales (CLP)</span><strong>${utils.formatCLP(totalIngresos)}</strong></div>
      <div class="kpi-card"><span>Citas Atendidas</span><strong>${atendidas}</strong></div>
      <div class="kpi-card"><span>Tasa Ausentismo (No-Show)</span><strong>${tasaNoShow}%</strong></div>
      <div class="kpi-card"><span>Pacientes Registrados</span><strong>${dbManager.data.PACIENTE.length}</strong></div>
    `;

    const estados = ["Pendiente", "Confirmada", "Atendida", "Cancelada", "Inasistencia"];
    document.getElementById("chart-estados-citas").innerHTML = estados.map(st => {
      const cnt = citas.filter(c => c.ESTADO === st).length;
      const pct = citas.length ? Math.round((cnt / citas.length) * 100) : 0;
      return `
        <div class="bar-row">
          <div class="bar-label"><span>${st}</span><strong>${cnt} (${pct}%)</strong></div>
          <div class="bar-track"><div class="bar-fill" style="width:${pct}%"></div></div>
        </div>
      `;
    }).join("");

    const medios = ["Efectivo", "Debito", "Credito", "Transferencia"];
    document.getElementById("chart-medios-pago").innerHTML = medios.map(m => {
      const sum = pagos.filter(p => p.MEDIO_PAGO === m).reduce((s, p) => s + p.MONTO_CLP, 0);
      const pct = totalIngresos ? Math.round((sum / totalIngresos) * 100) : 0;
      return `
        <div class="bar-row">
          <div class="bar-label"><span>${m}</span><strong>${utils.formatCLP(sum)} (${pct}%)</strong></div>
          <div class="bar-track"><div class="bar-fill" style="width:${pct}%"></div></div>
        </div>
      `;
    }).join("");
  },
  renderUsuarios() {
    document.getElementById("tbody-admin-usuarios").innerHTML = dbManager.data.USUARIO.map(u => {
      const rol = dbManager.data.ROL.find(r => r.ID_ROL === u.ID_ROL);
      return `
        <tr>
          <td>#${u.ID_USUARIO}</td>
          <td><strong>${u.NOMBRE}</strong></td>
          <td>${u.CORREO}</td>
          <td><span class="badge st-Confirmada">${rol.NOMBRE}</span></td>
          <td>${u.ACTIVO === 1 ? '<span class="badge st-Atendida">Activo</span>' : '<span class="badge st-Cancelada">Inactivo</span>'}</td>
          <td>
            ${u.ID_USUARIO !== auth.currentUser.ID_USUARIO
              ? `<button class="btn btn-outline btn-xs" onclick="adminModule.toggleUsuario(${u.ID_USUARIO})">${u.ACTIVO === 1 ? "Desactivar" : "Activar"}</button>`
              : '<span class="small muted">Sesión actual</span>'
            }
          </td>
        </tr>
      `;
    }).join("");
  },
  toggleUsuario(idUsr) {
    const u = dbManager.data.USUARIO.find(x => x.ID_USUARIO === idUsr);
    u.ACTIVO = u.ACTIVO === 1 ? 0 : 1;
    dbManager.save();
    ui.toast(`Estado de cuenta actualizado.`);
    this.renderUsuarios();
  },
  crearUsuario(e) {
    e.preventDefault();
    const correo = document.getElementById("adm-usr-correo").value.trim().toLowerCase();
    if (dbManager.data.USUARIO.some(u => u.CORREO.toLowerCase() === correo)) {
      return ui.toast("El correo ya está registrado.", true);
    }
    const nextId = Math.max(...dbManager.data.USUARIO.map(u => u.ID_USUARIO)) + 1;
    dbManager.data.USUARIO.push({
      ID_USUARIO: nextId,
      ID_ROL: Number(document.getElementById("adm-usr-rol").value),
      NOMBRE: document.getElementById("adm-usr-nombre").value.trim(),
      CORREO: correo,
      PASSWORD_HASH: document.getElementById("adm-usr-pass").value,
      ACTIVO: 1
    });
    dbManager.save();
    e.target.reset();
    ui.toast("Usuario interno creado correctamente.");
    this.renderUsuarios();
  },
  renderRecordatorios() {
    document.getElementById("tbody-recordatorios").innerHTML = dbManager.data.RECORDATORIO.map(r => {
      const cita = dbManager.data.CITA.find(c => c.ID_CITA === r.ID_CITA);
      const pac = cita ? dbManager.data.PACIENTE.find(p => p.ID_PACIENTE === cita.ID_PACIENTE) : { NOMBRE: "-" };
      return `
        <tr>
          <td>#${r.ID_RECORDATORIO}</td>
          <td>Cita #${r.ID_CITA} (${cita ? utils.formatDateCL(cita.FECHA) : "-"})</td>
          <td>${pac.NOMBRE}</td>
          <td>${r.CANAL}</td>
          <td>Intento ${r.INTENTO}</td>
          <td><span class="badge st-Atendida">${r.ESTADO}</span></td>
          <td>${r.FECHA_ENVIO}</td>
        </tr>
      `;
    }).join("");
  },
  ejecutarCronRecordatorios() {
    const pendientes = dbManager.data.CITA.filter(c => ["Pendiente", "Confirmada"].includes(c.ESTADO));
    let enviados = 0;
    pendientes.forEach(c => {
      const yaEnviado = dbManager.data.RECORDATORIO.some(r => r.ID_CITA === c.ID_CITA);
      if (!yaEnviado) {
        const nextId = Math.max(700, ...dbManager.data.RECORDATORIO.map(r => r.ID_RECORDATORIO)) + 1;
        dbManager.data.RECORDATORIO.push({
          ID_RECORDATORIO: nextId, INTENTO: 1, ID_CITA: c.ID_CITA,
          FECHA_ENVIO: new Date().toLocaleString("es-CL"), CANAL: "Correo", ESTADO: "Enviado"
        });
        enviados++;
      }
    });
    dbManager.save();
    this.renderRecordatorios();
    ui.toast(`Cron Job ejecutado: ${enviados} recordatorio(s) despachados.`);
  }
};

// =========================================================
// CONTROLADOR PRINCIPAL DE APLICACIÓN Y NAVEGACIÓN RBAC
// =========================================================
const app = {
  init() {
    dbManager.init();
    wizard.init();
    this.renderShell();
  },
  goHome() {
    if (auth.currentUser) auth.logout();
  },
  renderShell() {
    const nav = document.getElementById("nav-actions");
    const pubView = document.getElementById("view-public");
    const intraView = document.getElementById("view-intranet");

    if (!auth.currentUser) {
      pubView.classList.remove("hidden");
      intraView.classList.add("hidden");
      nav.innerHTML = `
        <a href="#reservar-cita" class="btn btn-ghost btn-sm">Reservar Hora</a>
        <a href="#gestionar-cita" class="btn btn-ghost btn-sm">Mis Citas</a>
        <button class="btn btn-outline btn-sm" onclick="auth.openLogin()">🔒 Acceso Intranet</button>
      `;
      return;
    }

    // Vista autenticada (Intranet estricta por Rol)
    pubView.classList.add("hidden");
    intraView.classList.remove("hidden");
    const u = auth.currentUser;

    nav.innerHTML = `
      <span class="small muted">Sesión: <strong>${u.NOMBRE}</strong></span>
      <button class="btn btn-outline btn-sm" onclick="auth.logout()">Cerrar Sesión</button>
    `;

    document.getElementById("sidebar-user-info").innerHTML = `
      <strong>${u.NOMBRE}</strong><br>
      <span class="role-tag">Rol: ${u.ROL_NOMBRE}</span>
    `;

    const menuItems = [];
    if (u.ROL_NOMBRE === "Secretaria") {
      menuItems.push({ id: "mod-recepcion-agenda", label: "📅 Agenda Diaria" });
      menuItems.push({ id: "mod-recepcion-pacientes", label: "👥 Pacientes (RUT)" });
      menuItems.push({ id: "mod-recepcion-caja", label: "💳 Caja y Comprobantes" });
    } else if (u.ROL_NOMBRE === "Odontologo") {
      menuItems.push({ id: "mod-odontologo-agenda", label: "📅 Mi Agenda del Día" });
      menuItems.push({ id: "mod-box-clinico", label: "🦷 Box Clínico y Ficha" });
    } else if (u.ROL_NOMBRE === "Administrador") {
      menuItems.push({ id: "mod-admin-dashboard", label: "📊 Dashboard e Ingresos" });
      menuItems.push({ id: "mod-admin-usuarios", label: "🔐 Usuarios y Roles" });
      menuItems.push({ id: "mod-admin-recordatorios", label: "⏰ Recordatorios Cron" });
    }

    const menuEl = document.getElementById("sidebar-menu");
    menuEl.innerHTML = menuItems.map((m, idx) => `
      <li class="${idx === 0 ? "active" : ""}" onclick="app.switchModule('${m.id}', this)">${m.label}</li>
    `).join("");

    if (menuItems.length > 0) {
      this.switchModule(menuItems[0].id, menuEl.firstElementChild);
    }
    this.refreshAll();
  },
  switchModule(moduleId, liEl) {
    // Validación de seguridad RBAC en ruta (RNF01)
    const rol = auth.currentUser?.ROL_NOMBRE;
    if ((moduleId.startsWith("mod-box") || moduleId.startsWith("mod-odontologo")) && rol !== "Odontologo") {
      return ui.toast("Acceso denegado: solo el Odontólogo puede ver fichas clínicas (RNF01).", true);
    }
    if (moduleId.startsWith("mod-admin") && rol !== "Administrador") {
      return ui.toast("Acceso denegado: módulo exclusivo de Administración.", true);
    }

    document.querySelectorAll(".sidebar-menu li").forEach(li => li.classList.remove("active"));
    if (liEl) liEl.classList.add("active");

    document.querySelectorAll(".module-pane").forEach(p => p.classList.add("hidden"));
    document.getElementById(moduleId).classList.remove("hidden");
  },
  refreshAll() {
    if (!auth.currentUser) return;
    if (auth.currentUser.ROL_NOMBRE === "Secretaria") recepcion.init();
    if (auth.currentUser.ROL_NOMBRE === "Odontologo") boxClinico.init();
    if (auth.currentUser.ROL_NOMBRE === "Administrador") adminModule.init();
  }
};

document.addEventListener("DOMContentLoaded", () => app.init());