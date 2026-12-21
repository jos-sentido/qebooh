import "server-only";
import { prospectos as registroPresentacion, type Prospecto as Registro } from "@/lib/prospectos";
import { db } from "./datos";
import { etapas } from "./crm";
import { ahora } from "./formato";
import type { Etapa, Nota, Prospecto, Usuario } from "./tipos";

/**
 * Puente entre el registro de prospectos de la presentación comercial
 * (`prospectos_propuestas`, lib/prospectos.ts) y el pipeline del CRM.
 *
 * Regla: el CRM **sólo lee** ese registro. Nunca escribe ni borra ahí; lo que se
 * llenó en la junta sigue siendo la fuente y la presentación lo puede seguir
 * editando. Cada registro entra al pipeline una sola vez, como un prospecto con
 * id derivado (`pres-{id}`): repetir la sincronización no duplica nada, y si
 * alguien archiva ese prospecto en el CRM tampoco reaparece, porque el
 * documento sigue existiendo.
 */

export const PREFIJO_ID = "pres-";

// --- Notas de la junta con sus fechas ----------------------------------------

const TITULO_JUNTA = "Notas de la junta (presentación)";
const MESES: Record<string, string> = {
  ene: "01", feb: "02", mar: "03", abr: "04", may: "05", jun: "06",
  jul: "07", ago: "08", sep: "09", oct: "10", nov: "11", dic: "12",
};
const FECHA_EN_TEXTO = /\b(\d{1,2})[-\s/]+(ene|feb|mar|abr|may|jun|jul|ago|sept?|oct|nov|dic)[a-z]*\.?[-\s/]+(\d{4})\b/i;

/** Día (AAAA-MM-DD) en hora de México. */
function diaMx(iso: string): string {
  return new Date(iso).toLocaleDateString("en-CA", { timeZone: "America/Mexico_City" });
}

/**
 * Las notas de la junta suelen juntar varias fechas en un mismo texto
 * ("ESTADO (21-dic-2026)…", "DE LA 1.ª JUNTA (25-nov-2026)…"). Se parten por
 * párrafo: cada párrafo con una fecha distinta abre un bloque nuevo con esa
 * fecha, y los párrafos sin fecha van con el bloque en el que están (los del
 * principio, con el primero que tenga fecha). Sin ninguna fecha, todo es un
 * bloque con la fecha de respaldo. Si el día coincide con el respaldo se usa el
 * respaldo (con su hora); si no, las 12:00 de ese día.
 */
export function notasPorFecha(texto: string, respaldo: string): { texto: string; creado: string }[] {
  const parrafos = texto.trim().split(/\n\s*\n/).map((x) => x.trim()).filter(Boolean);
  const bloques: { dia: string | null; parrafos: string[] }[] = [];
  for (const par of parrafos) {
    const m = par.match(FECHA_EN_TEXTO);
    const dia = m ? `${m[3]}-${MESES[m[2]!.slice(0, 3).toLowerCase()]}-${m[1]!.padStart(2, "0")}` : null;
    const ultimo = bloques[bloques.length - 1];
    if (!ultimo || (dia && ultimo.dia && dia !== ultimo.dia)) bloques.push({ dia, parrafos: [par] });
    else {
      ultimo.parrafos.push(par);
      if (dia && !ultimo.dia) ultimo.dia = dia;
    }
  }
  return bloques.map((b) => ({
    texto: b.parrafos.join("\n\n"),
    creado: !b.dia || b.dia === diaMx(respaldo) ? respaldo : new Date(`${b.dia}T12:00:00-06:00`).toISOString(),
  }));
}

/** Escribe las notas de la junta como una nota por fecha: `base`, `base-2`, … */
async function guardarNotasJunta(base: string, prospectoId: string, autorId: string, texto: string, respaldo: string) {
  const bloques = notasPorFecha(texto, respaldo);
  for (const [i, b] of bloques.entries()) {
    const nota: Nota = {
      id: i === 0 ? base : `${base}-${i + 1}`,
      prospectoId,
      tipo: "nota",
      texto: `${TITULO_JUNTA}:\n${b.texto}`,
      autorId,
      creado: b.creado,
    };
    await db().guardar("notas", nota);
  }
}

/**
 * Arreglo de las notas de la junta que entraron como un solo bloque con la
 * fecha de la primera junta. Sólo toca esas notas automáticas (ids fijos) y no
 * pierde texto: lo reparte en una nota por fecha. No hace nada si ya está bien.
 */
export async function repararNotasJunta(p: Prospecto, r: Registro | null): Promise<void> {
  const bases = [`n-junta-${p.id}`, `n-comerciales-${p.id}`];
  const notas = await Promise.all(bases.map((b) => db().obtener("notas", b)));
  for (const [i, base] of bases.entries()) {
    const nota = notas[i];
    if (!nota || !nota.texto.startsWith(`${TITULO_JUNTA}:\n`)) continue;
    const cuerpo = nota.texto.slice(TITULO_JUNTA.length + 2);
    const bloques = notasPorFecha(cuerpo, r?.actualizado ?? nota.creado);
    if (bloques.length === 1 && diaMx(bloques[0]!.creado) === diaMx(nota.creado)) continue;
    await guardarNotasJunta(base, p.id, nota.autorId, cuerpo, r?.actualizado ?? nota.creado);
  }
}


export function idDesdeRegistro(registroId: string): string {
  return `${PREFIJO_ID}${registroId}`;
}

const normal = (t: string) =>
  t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().toLowerCase();

/** El asesor viene como texto libre ("Bladimir"): se busca entre los usuarios del CRM. */
function responsable(asesor: string, usuarios: Usuario[], porDefecto: string): string {
  const buscado = normal(asesor);
  if (!buscado) return porDefecto;
  const activos = usuarios.filter((u) => u.activo);
  const exacto = activos.find((u) => normal(u.nombre) === buscado);
  const parcial = activos.find((u) => {
    const nombre = normal(u.nombre);
    return nombre.includes(buscado) || buscado.includes(nombre.split(" ")[0] ?? "\u0000");
  });
  return (exacto ?? parcial)?.id ?? porDefecto;
}

/** Texto que la importación anterior copiaba en "Notas comerciales"; sirve para reconocerlo. */
export function notasDesde(r: Registro): string {
  const lineas = [
    r.licencia && r.licencia !== "Por definir" ? `Licencia de interés: ${r.licencia}` : "",
    r.inventario ? `Inventario aproximado: ${r.inventario} caras` : "",
    r.usuarios ? `Usuarios: ${r.usuarios}` : "",
    r.diagnostico ? `Afinidad del precalificador: ${r.diagnostico.afinidad}% (${r.diagnostico.nivel})` : "",
    r.diagnostico?.dolores.length ? `Dolores marcados: ${r.diagnostico.dolores.join("; ")}` : "",
    r.notas,
  ];
  return lineas.filter(Boolean).join("\n");
}

function aProspecto(r: Registro, etapa: Etapa, orden: number, responsableId: string): Prospecto {
  return {
    id: idDesdeRegistro(r.id),
    empresa: r.empresa,
    contacto: r.contacto,
    correo: r.correo,
    telefono: r.telefono,
    sitioWeb: "",
    ciudad: "",
    etapaId: etapa.id,
    orden,
    estatus: "abierto",
    motivoPerdida: "",
    responsableId,
    colaboradores: [],
    etiquetas: ["presentación"],
    contactos: r.contacto
      ? [{ id: `c-${r.id}`, nombre: r.contacto, puesto: r.cargo, correo: r.correo, telefono: r.telefono }]
      : [],
    detalles: {
      valor: 0,
      moneda: "MXN",
      recurrencia: "unico",
      probabilidad: etapa.probabilidad,
      cierreEstimado: "",
      fuente: "Presentación comercial",
      industria: "",
      plazas: r.plazas,
      formatos: [...r.formatos, r.otrosFormatos].filter(Boolean).join(", "),
      periodoVenta: "",
      condicionesPago: "",
      // El texto libre va a la bitácora, no a los detalles (ver más abajo).
      notas: "",
    },
    creadoPor: responsableId,
    creado: r.creado,
    actualizado: ahora(),
    cerrado: null,
    origen: { presentacion: r.id, notas: r.notas.trim() },
  };
}

/**
 * Trae al pipeline los registros de la presentación que aún no están. Se llama
 * al abrir el pipeline; si el registro no responde, el CRM sigue funcionando.
 */
const sinAcentos = (t: string) =>
  t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s+/g, " ").trim();

/**
 * Etapa en la que entran los prospectos registrados desde la presentación: la
 * que se llame «Presentación realizada» (sin importar acentos ni mayúsculas).
 * Si no existe, la que tenga «presentación» en el nombre; si tampoco, la
 * primera del pipeline. Su % de probabilidad es el que toman al entrar.
 */
export function etapaDeEntrada(lista: Etapa[]): Etapa | undefined {
  return (
    lista.find((e) => sinAcentos(e.nombre) === "presentacion realizada") ??
    lista.find((e) => sinAcentos(e.nombre).includes("presentacion")) ??
    lista[0]
  );
}

/** Lee el registro de la presentación sin romper la página si falla. */
export async function leerRegistros(): Promise<Registro[]> {
  try {
    return await registroPresentacion().listar();
  } catch (error) {
    console.error("[crm] No se pudo leer el registro de la presentación:", error);
    return [];
  }
}

/**
 * Recibe lo que la página ya leyó (registros y prospectos, en paralelo con lo
 * demás) para no volver a leer. Devuelve cuántos prospectos nuevos entraron.
 */
export async function sincronizarPresentacion(registros: Registro[], guardados: Prospecto[]): Promise<number> {
  if (registros.length === 0) return 0;

  const existentes = new Set(guardados.map((p) => p.id));
  await traerNotasEditadas(registros, guardados);
  const nuevos = registros.filter((r) => !existentes.has(idDesdeRegistro(r.id)));
  if (nuevos.length === 0) return 0;

  const usuarios = await db().listar("usuarios");
  const admin = usuarios
    .filter((u) => u.activo && u.rol === "admin")
    .sort((a, b) => a.creado.localeCompare(b.creado))[0];
  if (!admin) return 0;

  const primera = etapaDeEntrada(await etapas());
  if (!primera) return 0;
  let orden = (await db().donde("prospectos", "etapaId", primera.id)).length;

  for (const r of nuevos) {
    const resp = responsable(r.asesor, usuarios, admin.id);
    await db().guardar("prospectos", aProspecto(r, primera, orden++, resp));
    const nota: Nota = {
      id: `n-${idDesdeRegistro(r.id)}`,
      prospectoId: idDesdeRegistro(r.id),
      tipo: "sistema",
      texto:
        `Entró desde el registro de la presentación comercial` +
        (r.presentacion ? ` («${r.presentacion}»)` : "") +
        (r.asesor ? `, asesor: ${r.asesor}` : "") +
        ".",
      autorId: resp,
      creado: ahora(),
    };
    await db().guardar("notas", nota);
    if (r.notas.trim()) {
      await guardarNotasJunta(`n-junta-${idDesdeRegistro(r.id)}`, idDesdeRegistro(r.id), resp, r.notas.trim(), r.actualizado);
    }
  }
  return nuevos.length;
}

/**
 * Si las notas de la junta cambiaron en la presentación después de entrar al
 * CRM, el texto nuevo se agrega a la bitácora (sin tocar lo anterior).
 */
async function traerNotasEditadas(registros: Registro[], guardados: Prospecto[]): Promise<void> {
  const porRegistro = new Map(registros.map((r) => [r.id, r]));
  for (const p of guardados) {
    const r = p.origen && porRegistro.get(p.origen.presentacion);
    if (!p.origen || !r) continue;
    const actuales = r.notas.trim();
    // Prospectos importados antes de llevar esta cuenta: lo de hoy es la base.
    if (p.origen.notas === undefined) {
      await db().actualizar("prospectos", p.id, { origen: { ...p.origen, notas: actuales } });
      continue;
    }
    if (actuales === p.origen.notas) continue;
    if (actuales) {
      const nota: Nota = {
        id: `n-junta-${p.id}-${r.actualizado}`,
        prospectoId: p.id,
        tipo: "nota",
        texto: `Notas de la junta actualizadas en la presentación:\n${actuales}`,
        autorId: p.responsableId,
        creado: r.actualizado,
      };
      await db().guardar("notas", nota);
    }
    await db().actualizar("prospectos", p.id, { origen: { ...p.origen, notas: actuales } });
  }
}

/** Registro vivo de la presentación para la ficha del prospecto (puede haber cambiado desde que entró). */
export async function registroDe(p: Prospecto): Promise<Registro | null> {
  const id = p.origen?.presentacion;
  if (!id) return null;
  try {
    return await registroPresentacion().obtener(id);
  } catch {
    return null;
  }
}

/**
 * "Notas comerciales" dejó de existir como campo: todo el texto libre vive en la
 * bitácora. Lo que ya estaba escrito ahí se pasa a la bitácora como una nota con
 * la fecha de creación del prospecto, y sólo después se vacía el campo, así que
 * no se pierde nada. Es idempotente (id fijo) y no hace nada si ya se movió.
 *
 * Si el texto es exactamente el resumen que generaba la importación (licencia,
 * inventario, afinidad + notas de la junta), sólo se pasan las notas de la
 * junta: lo demás sigue a la vista en "Registro de la presentación".
 */
export async function moverNotasComerciales(lista: Prospecto[]): Promise<void> {
  const pendientes = lista.filter((p) => p.detalles.notas?.trim());
  if (pendientes.length === 0) return;

  let registros: Registro[] = [];
  if (pendientes.some((p) => p.origen)) {
    try {
      registros = await registroPresentacion().listar();
    } catch {
      registros = [];
    }
  }

  for (const p of pendientes) {
    let texto = p.detalles.notas.trim();
    let titulo = "Notas comerciales";
    const r = p.origen ? registros.find((x) => x.id === p.origen?.presentacion) : undefined;
    if (r && texto === notasDesde(r).trim()) {
      texto = r.notas.trim();
      titulo = TITULO_JUNTA;
    }
    if (texto && titulo === TITULO_JUNTA) {
      await guardarNotasJunta(`n-comerciales-${p.id}`, p.id, p.creadoPor, texto, r?.actualizado ?? p.creado);
    } else if (texto) {
      const nota: Nota = {
        id: `n-comerciales-${p.id}`,
        prospectoId: p.id,
        tipo: "nota",
        texto: `${titulo}:\n${texto}`,
        autorId: p.creadoPor,
        creado: p.creado,
      };
      await db().guardar("notas", nota);
    }
    await db().actualizar("prospectos", p.id, { detalles: { ...p.detalles, notas: "" } });
    p.detalles = { ...p.detalles, notas: "" };
  }
}
