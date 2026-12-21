/**
 * Modelo de datos del CRM.
 *
 * Todo se guarda como documentos planos en colecciones (ver lib/datos): un
 * prospecto no anida sus actividades ni su bitácora, para que dos personas
 * puedan escribir a la vez en el mismo prospecto sin pisarse.
 *
 * Las fechas van en ISO 8601 (UTC). Se formatean al mostrarlas.
 */

export type Rol = "admin" | "vendedor";

export type Usuario = {
  id: string;
  nombre: string;
  correo: string;
  rol: Rol;
  /** Color con el que aparece en el calendario y en los avatares. */
  color: string;
  activo: boolean;
  /** scrypt: `sal:hash` en hexadecimal. */
  hashClave: string;
  /** Se incrementa al cambiar la clave o desactivar: invalida sesiones viejas. */
  versionSesion: number;
  creado: string;
};

/** Lo que sí puede viajar al navegador. */
export type UsuarioPublico = Pick<Usuario, "id" | "nombre" | "correo" | "rol" | "color" | "activo">;

export type Etapa = {
  id: string;
  nombre: string;
  orden: number;
  /** Probabilidad de cierre sugerida al entrar a la etapa (0–100). */
  probabilidad: number;
};

export type Estatus = "abierto" | "ganado" | "perdido";

export type Contacto = {
  id: string;
  nombre: string;
  puesto: string;
  correo: string;
  telefono: string;
};

/**
 * Detalles comerciales. Los campos de OOH (plazas, formatos, periodo) son
 * texto libre a propósito: cada operador los nombra a su manera.
 */
export type DetallesComerciales = {
  valor: number;
  moneda: "MXN" | "USD";
  /** Recurrencia del ingreso: único, mensual, anual… */
  recurrencia: "unico" | "mensual" | "anual";
  probabilidad: number;
  /**
   * true cuando alguien fijó la probabilidad a mano: entonces cambiar de etapa
   * ya no la reemplaza por la de la etapa. Sin el campo, manda la etapa.
   */
  probabilidadManual?: boolean;
  cierreEstimado: string;
  fuente: string;
  industria: string;
  plazas: string;
  formatos: string;
  periodoVenta: string;
  condicionesPago: string;
  notas: string;
};

export type Prospecto = {
  id: string;
  empresa: string;
  /** Contacto principal, para la tarjeta del tablero. */
  contacto: string;
  correo: string;
  telefono: string;
  sitioWeb: string;
  ciudad: string;
  etapaId: string;
  /** Orden dentro de la columna del tablero. */
  orden: number;
  estatus: Estatus;
  motivoPerdida: string;
  responsableId: string;
  colaboradores: string[];
  etiquetas: string[];
  contactos: Contacto[];
  detalles: DetallesComerciales;
  creadoPor: string;
  creado: string;
  actualizado: string;
  cerrado: string | null;
  /**
   * Archivado en vez de borrado: sale del pipeline y de los reportes, pero su
   * historia se conserva y un admin lo puede restaurar.
   */
  archivado?: boolean;
  /**
   * Si entró desde el registro de la presentación: el id de ese registro y las
   * últimas notas de la junta que ya pasaron a la bitácora (para detectar
   * cambios hechos después en la presentación).
   */
  origen?: { presentacion: string; notas?: string };
};

export type TipoActividad = "tarea" | "llamada" | "correo" | "whatsapp" | "seguimiento";

export type Actividad = {
  id: string;
  prospectoId: string;
  tipo: TipoActividad;
  titulo: string;
  descripcion: string;
  asignadoId: string;
  vence: string | null;
  prioridad: "baja" | "media" | "alta";
  completada: boolean;
  completadaEn: string | null;
  creadoPor: string;
  creado: string;
  /** Tarea espejo en Asana (lib/crm/asana.ts), si la sincronización está activa. */
  asana?: { gid: string; url: string };
  /** Algo no llegó a Asana (crear o completar) y queda para reintentar. */
  asanaPendiente?: boolean;
};

/** Configuración de la sincronización con Asana (un solo documento, id "asana"). */
export type AjusteAsana = {
  id: "asana";
  proyectoGid: string;
  proyectoNombre: string;
  workspaceGid: string;
  actualizadoPor: string;
  actualizado: string;
};

/**
 * Bitácora. `nota` la escribe una persona; las demás las genera el sistema al
 * cambiar algo, para que la historia del prospecto se lea completa en un lugar.
 */
export type TipoNota = "nota" | "llamada" | "visita" | "sistema";

export type Nota = {
  id: string;
  prospectoId: string;
  tipo: TipoNota;
  texto: string;
  autorId: string;
  creado: string;
};

export type Adjunto = {
  id: string;
  prospectoId: string;
  nombre: string;
  tipoMime: string;
  tamano: number;
  /** Ruta dentro del almacén de archivos. */
  ruta: string;
  subidoPor: string;
  creado: string;
};

export type Modalidad = "virtual" | "presencial";

export type Reunion = {
  id: string;
  prospectoId: string;
  titulo: string;
  modalidad: Modalidad;
  inicio: string;
  fin: string;
  /** Virtual: enlace de la videollamada. */
  enlace: string;
  plataforma: string;
  /** Presencial: dirección. */
  lugar: string;
  descripcion: string;
  organizadorId: string;
  participantes: string[];
  /** Correos de invitados externos (del lado del prospecto). */
  invitados: string[];
  estado: "programada" | "realizada" | "cancelada";
  creado: string;
};

export type Colecciones = {
  usuarios: Usuario;
  etapas: Etapa;
  prospectos: Prospecto;
  actividades: Actividad;
  notas: Nota;
  adjuntos: Adjunto;
  reuniones: Reunion;
  ajustes: AjusteAsana;
};

export type NombreColeccion = keyof Colecciones;
