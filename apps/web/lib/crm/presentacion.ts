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
export async function sincronizarPresentacion(): Promise<number> {
  let registros: Registro[];
  try {
    registros = await registroPresentacion().listar();
  } catch (error) {
    console.error("[crm] No se pudo leer el registro de la presentación:", error);
    return 0;
  }
  if (registros.length === 0) return 0;

  const guardados = await db().listar("prospectos");
  const existentes = new Set(guardados.map((p) => p.id));
  await traerNotasEditadas(registros, guardados);
  const nuevos = registros.filter((r) => !existentes.has(idDesdeRegistro(r.id)));
  if (nuevos.length === 0) return 0;

  const usuarios = await db().listar("usuarios");
  const admin = usuarios
    .filter((u) => u.activo && u.rol === "admin")
    .sort((a, b) => a.creado.localeCompare(b.creado))[0];
  if (!admin) return 0;

  const [primera] = await etapas();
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
      const junta: Nota = {
        id: `n-junta-${idDesdeRegistro(r.id)}`,
        prospectoId: idDesdeRegistro(r.id),
        tipo: "nota",
        texto: `Notas de la junta (presentación):\n${r.notas.trim()}`,
        autorId: resp,
        creado: r.creado,
      };
      await db().guardar("notas", junta);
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
    return (await registroPresentacion().listar()).find((r) => r.id === id) ?? null;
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
      titulo = "Notas de la junta (presentación)";
    }
    if (texto) {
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
