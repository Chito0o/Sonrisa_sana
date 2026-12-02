const SEED_DATA = {
  ROL: [
    { ID_ROL: 1, NOMBRE: "Administrador" },
    { ID_ROL: 2, NOMBRE: "Secretaria" },
    { ID_ROL: 3, NOMBRE: "Odontologo" },
    { ID_ROL: 4, NOMBRE: "Paciente" }
  ],
  USUARIO: [
    { ID_USUARIO: 1, ID_ROL: 1, NOMBRE: "Tatiana Erices (Admin)", CORREO: "admin@sonrisasana.cl", PASSWORD_HASH: "Sonrisa2026", ACTIVO: 1 },
    { ID_USUARIO: 2, ID_ROL: 2, NOMBRE: "Marcela Fuentes (Recepción)", CORREO: "secretaria@sonrisasana.cl", PASSWORD_HASH: "Sonrisa2026", ACTIVO: 1 },
    { ID_USUARIO: 3, ID_ROL: 3, NOMBRE: "Dr. Cristóbal Mendoza", CORREO: "dr.mendoza@sonrisasana.cl", PASSWORD_HASH: "Sonrisa2026", ACTIVO: 1 },
    { ID_USUARIO: 4, ID_ROL: 3, NOMBRE: "Dra. Valentina Rojas", CORREO: "dra.rojas@sonrisasana.cl", PASSWORD_HASH: "Sonrisa2026", ACTIVO: 1 },
    { ID_USUARIO: 5, ID_ROL: 3, NOMBRE: "Dr. Sebastián Silva", CORREO: "dr.silva@sonrisasana.cl", PASSWORD_HASH: "Sonrisa2026", ACTIVO: 1 }
  ],
  ESPECIALIDAD: [
    { ID_ESPECIALIDAD: 1, NOMBRE: "Odontología General" },
    { ID_ESPECIALIDAD: 2, NOMBRE: "Ortodoncia" },
    { ID_ESPECIALIDAD: 3, NOMBRE: "Endodoncia" },
    { ID_ESPECIALIDAD: 4, NOMBRE: "Implantología" }
  ],
  ODONTOLOGO: [
    { ID_ODONTOLOGO: 1, ID_USUARIO: 3, ID_ESPECIALIDAD: 1, RUT: "15234876-5" },
    { ID_ODONTOLOGO: 2, ID_USUARIO: 4, ID_ESPECIALIDAD: 2, RUT: "16987321-0" },
    { ID_ODONTOLOGO: 3, ID_USUARIO: 5, ID_ESPECIALIDAD: 3, RUT: "14876543-2" }
  ],
  HORARIO_ODONTOLOGO: [
    // Lunes a Sábado (1..6) bloques estándar
    { ID_HORARIO: 1, ID_ODONTOLOGO: 1, DIA_SEMANA: 1, HORA_INICIO: "09:00", HORA_FIN: "18:00" },
    { ID_HORARIO: 2, ID_ODONTOLOGO: 1, DIA_SEMANA: 2, HORA_INICIO: "09:00", HORA_FIN: "18:00" },
    { ID_HORARIO: 3, ID_ODONTOLOGO: 1, DIA_SEMANA: 3, HORA_INICIO: "09:00", HORA_FIN: "18:00" },
    { ID_HORARIO: 4, ID_ODONTOLOGO: 1, DIA_SEMANA: 4, HORA_INICIO: "09:00", HORA_FIN: "18:00" },
    { ID_HORARIO: 5, ID_ODONTOLOGO: 1, DIA_SEMANA: 5, HORA_INICIO: "09:00", HORA_FIN: "18:00" },
    { ID_HORARIO: 6, ID_ODONTOLOGO: 2, DIA_SEMANA: 1, HORA_INICIO: "10:00", HORA_FIN: "18:00" },
    { ID_HORARIO: 7, ID_ODONTOLOGO: 2, DIA_SEMANA: 3, HORA_INICIO: "10:00", HORA_FIN: "18:00" },
    { ID_HORARIO: 8, ID_ODONTOLOGO: 2, DIA_SEMANA: 5, HORA_INICIO: "10:00", HORA_FIN: "18:00" },
    { ID_HORARIO: 9, ID_ODONTOLOGO: 3, DIA_SEMANA: 2, HORA_INICIO: "09:00", HORA_FIN: "17:00" },
    { ID_HORARIO: 10, ID_ODONTOLOGO: 3, DIA_SEMANA: 4, HORA_INICIO: "09:00", HORA_FIN: "17:00" }
  ],
  BOX_ATENCION: [
    { ID_BOX: 1, NOMBRE: "Box 1 · General", ACTIVO: 1 },
    { ID_BOX: 2, NOMBRE: "Box 2 · Ortodoncia", ACTIVO: 1 },
    { ID_BOX: 3, NOMBRE: "Box 3 · Cirugía/Endo", ACTIVO: 1 }
  ],
  PACIENTE: [
    {
      ID_PACIENTE: 1001, ID_USUARIO: null, RUT: "16789234-5",
      NOMBRE: "Camila Andrea Soto Pérez", TELEFONO: "+56987654321",
      CORREO: "camila.soto@gmail.com", ANTECEDENTES: "Alergia a la Penicilina. Sin enfermedades crónicas."
    },
    {
      ID_PACIENTE: 1002, ID_USUARIO: null, RUT: "14321987-K",
      NOMBRE: "Rodrigo Alejandro Muñoz Díaz", TELEFONO: "+56976543210",
      CORREO: "rmunoz@outlook.cl", ANTECEDENTES: "Hipertensión arterial controlada con Losartán 50mg."
    },
    {
      ID_PACIENTE: 1003, ID_USUARIO: null, RUT: "19456789-3",
      NOMBRE: "Fernanda Paz Contreras Ruiz", TELEFONO: "+56965432109",
      CORREO: "fer.contreras@gmail.com", ANTECEDENTES: "Sin alergias conocidas."
    }
  ],
  CITA: [],
  ATENCION_CLINICA: [],
  MEDICAMENTO: [
    { ID_MEDICAMENTO: 1, NOMBRE: "Amoxicilina", PRESENTACION: "Comprimidos 500 mg", ACTIVO: 1 },
    { ID_MEDICAMENTO: 2, NOMBRE: "Ibuprofeno", PRESENTACION: "Comprimidos 400 mg", ACTIVO: 1 },
    { ID_MEDICAMENTO: 3, NOMBRE: "Ketorolaco", PRESENTACION: "Comprimidos 10 mg", ACTIVO: 1 },
    { ID_MEDICAMENTO: 4, NOMBRE: "Clorhexidina 0,12%", PRESENTACION: "Colutorio bucal 250 ml", ACTIVO: 1 },
    { ID_MEDICAMENTO: 5, NOMBRE: "Azitromicina", PRESENTACION: "Comprimidos 500 mg (Alt. Penicilina)", ACTIVO: 1 }
  ],
  RECETA: [],
  RECETA_DETALLE: [],
  PRESTACION: [
    { ID_PRESTACION: 1, NOMBRE: "Consulta Diagnóstico y Evaluación", DESCRIPCION: "Examen clínico integral y plan de tratamiento", PRECIO_REFERENCIAL_CLP: 20000, ACTIVO: 1 },
    { ID_PRESTACION: 2, NOMBRE: "Destartraje Supragingival (Limpieza)", DESCRIPCION: "Profilaxis ultrasónica y pulido coronario", PRECIO_REFERENCIAL_CLP: 38000, ACTIVO: 1 },
    { ID_PRESTACION: 3, NOMBRE: "Restauración Resina Compuesta", DESCRIPCION: "Obturación estética fotocurada por pieza", PRECIO_REFERENCIAL_CLP: 45000, ACTIVO: 1 },
    { ID_PRESTACION: 4, NOMBRE: "Endodoncia Unirradicular", DESCRIPCION: "Tratamiento de conducto pieza anterior", PRECIO_REFERENCIAL_CLP: 135000, ACTIVO: 1 },
    { ID_PRESTACION: 5, NOMBRE: "Instalación Ortodoncia Metálica", DESCRIPCION: "Estudio e instalación brackets arco completo", PRECIO_REFERENCIAL_CLP: 280000, ACTIVO: 1 },
    { ID_PRESTACION: 6, NOMBRE: "Exodoncia Simple", DESCRIPCION: "Extracción dental con anestesia local", PRECIO_REFERENCIAL_CLP: 35000, ACTIVO: 1 }
  ],
  PRESUPUESTO: [],
  PRESUPUESTO_DETALLE: [],
  RECORDATORIO: [],
  COMPROBANTE_PAGO: []
};

// Genera fechas dinámicas relativas a hoy para que el prototipo siempre tenga agenda activa
function buildInitialSeed() {
  const db = JSON.parse(JSON.stringify(SEED_DATA));
  const today = new Date();
  const fmtISO = (d) => d.toISOString().split("T")[0];

  const dToday = fmtISO(today);
  const dIn3Days = fmtISO(new Date(today.getTime() + 3 * 86400000));
  const dYesterday = fmtISO(new Date(today.getTime() - 86400000));

  db.CITA = [
    // Cita histórica ya atendida y pagada
    { ID_CITA: 501, ID_PACIENTE: 1001, ID_ODONTOLOGO: 1, ID_BOX: 1, ID_SECRETARIA: 2, FECHA: dYesterday, HORA_INICIO: "10:00", HORA_FIN: "10:45", ESTADO: "Atendida" },
    // 2 citas de HOY ya atendidas en Box Clínico y listas para cobrar en Caja (CU15)
    { ID_CITA: 506, ID_PACIENTE: 1001, ID_ODONTOLOGO: 1, ID_BOX: 1, ID_SECRETARIA: 2, FECHA: dToday, HORA_INICIO: "09:00", HORA_FIN: "09:45", ESTADO: "Atendida" },
    { ID_CITA: 507, ID_PACIENTE: 1003, ID_ODONTOLOGO: 2, ID_BOX: 2, ID_SECRETARIA: 2, FECHA: dToday, HORA_INICIO: "09:00", HORA_FIN: "09:45", ESTADO: "Atendida" },
    // Citas activas del día y futuras
    { ID_CITA: 502, ID_PACIENTE: 1002, ID_ODONTOLOGO: 1, ID_BOX: 1, ID_SECRETARIA: 2, FECHA: dToday, HORA_INICIO: "10:00", HORA_FIN: "10:45", ESTADO: "Confirmada" },
    { ID_CITA: 503, ID_PACIENTE: 1003, ID_ODONTOLOGO: 2, ID_BOX: 2, ID_SECRETARIA: null, FECHA: dToday, HORA_INICIO: "11:00", HORA_FIN: "11:45", ESTADO: "Pendiente" },
    // Cita Cancelada de HOY (para demostración de los 5 estados y bloque liberado)
    { ID_CITA: 508, ID_PACIENTE: 1001, ID_ODONTOLOGO: 1, ID_BOX: 1, ID_SECRETARIA: 2, FECHA: dToday, HORA_INICIO: "12:00", HORA_FIN: "12:45", ESTADO: "Cancelada" },
    // Cita de Inasistencia de HOY (para demostración visual en agenda del día y KPIs)
    { ID_CITA: 509, ID_PACIENTE: 1002, ID_ODONTOLOGO: 3, ID_BOX: 3, ID_SECRETARIA: 2, FECHA: dToday, HORA_INICIO: "15:00", HORA_FIN: "15:45", ESTADO: "Inasistencia" },
    // Cita futura (en 3 días) y cita histórica con inasistencia
    { ID_CITA: 504, ID_PACIENTE: 1001, ID_ODONTOLOGO: 1, ID_BOX: 1, ID_SECRETARIA: null, FECHA: dIn3Days, HORA_INICIO: "15:00", HORA_FIN: "15:45", ESTADO: "Pendiente" },
    { ID_CITA: 505, ID_PACIENTE: 1002, ID_ODONTOLOGO: 3, ID_BOX: 3, ID_SECRETARIA: 2, FECHA: dYesterday, HORA_INICIO: "16:00", HORA_FIN: "16:45", ESTADO: "Inasistencia" }
  ];

  db.ATENCION_CLINICA = [
    {
      ID_ATENCION: 301, ID_CITA: 501, FECHA_HORA: `${dYesterday} 10:40`,
      PIEZA_DENTAL: "1.6", DIAGNOSTICO: "Caries oclusal dentinaria pieza 1.6",
      TRATAMIENTO: "Restauración Resina Compuesta", OBSERVACIONES: "Paciente tolera bien anestesia sin vasoconstrictor.",
      ID_PRESTACION: 3
    },
    {
      ID_ATENCION: 302, ID_CITA: 506, FECHA_HORA: `${dToday} 09:40`,
      PIEZA_DENTAL: "General", DIAGNOSTICO: "Gingivitis leve asociada a placa bacteriana",
      TRATAMIENTO: "Destartraje Supragingival (Limpieza completa)", OBSERVACIONES: "Refuerzo técnica de cepillado. Pasar a caja.",
      ID_PRESTACION: 2 // $38.000 CLP - Pendiente de cobro
    },
    {
      ID_ATENCION: 303, ID_CITA: 507, FECHA_HORA: `${dToday} 09:42`,
      PIEZA_DENTAL: "2.1", DIAGNOSTICO: "Apiñamiento dentario anterior superior",
      TRATAMIENTO: "Consulta Diagnóstico y Evaluación Ortodoncia", OBSERVACIONES: "Se solicita radiografía panorámica. Pasar a caja.",
      ID_PRESTACION: 1 // $20.000 CLP - Pendiente de cobro
    }
  ];

  // Solo la atención 301 está pagada; las 302 y 303 quedan pendientes para probar Caja
  db.COMPROBANTE_PAGO = [
    {
      ID_COMPROBANTE: 901, ID_ATENCION: 301, ID_SECRETARIA: 2,
      FECHA_PAGO: `${dYesterday} 10:50`, MONTO_CLP: 45000,
      MEDIO_PAGO: "Debito", ESTADO: "Pagado", NUMERO_COMPROBANTE: "BOL-000901"
    }
  ];

  db.RECORDATORIO = [
    {
      ID_RECORDATORIO: 701, INTENTO: 1, ID_CITA: 502,
      FECHA_ENVIO: `${dYesterday} 09:00`, CANAL: "Correo", ESTADO: "Confirmado"
    }
  ];

  return db;
}