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

function notasDesde(r: Registro): string {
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
      notas: notasDesde(r),
    },
    creadoPor: responsableId,
    creado: r.creado,
    actualizado: ahora(),
    cerrado: null,
    origen: { presentacion: r.id },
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

  const existentes = new Set((await db().listar("prospectos")).map((p) => p.id));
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
  }
  return nuevos.length;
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
