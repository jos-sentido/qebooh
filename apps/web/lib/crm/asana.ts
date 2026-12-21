import "server-only";
import { db } from "./datos";
import type { Actividad, AjusteAsana, Prospecto } from "./tipos";

/**
 * Espejo de las actividades del CRM en Asana, en una sola dirección:
 * CRM → Asana. Excepción acotada a la regla "Asana: sólo lectura" de
 * CLAUDE.md §8, autorizada para este uso:
 *  - crear la tarea al crear la actividad (en el proyecto elegido en Ajustes),
 *  - marcarla completada o reabrirla cuando cambia en el CRM,
 *  - al borrar la actividad, sólo dejar un comentario: nunca se borra en Asana.
 *
 * El token (ASANA_TOKEN) es de un usuario de Asana: las tareas aparecen creadas
 * por él. Si Asana falla, la actividad se guarda igual en el CRM y queda
 * marcada `asanaPendiente` para reintentar desde Ajustes.
 */

// ASANA_API_URL sólo sirve para probar en local contra un servidor falso.
const API = process.env.ASANA_API_URL || "https://app.asana.com/api/1.0";
const URL_CRM = "https://propuestas.qeb.mx/crm";

export function asanaConfigurado(): boolean {
  return Boolean(process.env.ASANA_TOKEN);
}

async function llamar<T>(ruta: string, init?: { method?: string; body?: unknown }): Promise<T> {
  const r = await fetch(API + ruta, {
    method: init?.method ?? "GET",
    headers: {
      Authorization: `Bearer ${process.env.ASANA_TOKEN}`,
      Accept: "application/json",
      ...(init?.body ? { "Content-Type": "application/json" } : {}),
    },
    body: init?.body ? JSON.stringify({ data: init.body }) : undefined,
    cache: "no-store",
  });
  if (!r.ok) {
    const detalle = await r.text().catch(() => "");
    throw new Error(`Asana ${r.status} en ${ruta}: ${detalle.slice(0, 300)}`);
  }
  return ((await r.json()) as { data: T }).data;
}

export type ProyectoAsana = { gid: string; nombre: string; workspaceGid: string; workspace: string };

/** Quién es el dueño del token: para mostrarlo en Ajustes. */
export async function cuentaAsana(): Promise<{ nombre: string; correo: string } | null> {
  if (!asanaConfigurado()) return null;
  const yo = await llamar<{ name: string; email: string }>("/users/me?opt_fields=name,email");
  return { nombre: yo.name, correo: yo.email };
}

/** Proyectos activos de todos los espacios de trabajo a los que tiene acceso el token. */
export async function proyectosAsana(): Promise<ProyectoAsana[]> {
  const espacios = await llamar<{ gid: string; name: string }[]>("/workspaces?opt_fields=name");
  const listas = await Promise.all(
    espacios.map(async (w) => {
      const ps = await llamar<{ gid: string; name: string }[]>(
        `/projects?workspace=${w.gid}&archived=false&limit=100&opt_fields=name`,
      );
      return ps.map((p) => ({ gid: p.gid, nombre: p.name, workspaceGid: w.gid, workspace: w.name }));
    }),
  );
  return listas.flat().sort((a, b) => a.nombre.localeCompare(b.nombre));
}

/**
 * Proyecto de Asana acordado para el CRM (2026-12-21): «Comercial», espacio
 * Sentido (1113680433356414), proyecto 1211973108501269, sección «Prospeccion»
 * (1220874486021045). Se usa mientras nadie elija otro en Ajustes; elegir
 * «No sincronizar» ahí lo apaga.
 */
const SECCION_PREDETERMINADA = "1220874486021045";
const PROYECTO_PREDETERMINADO = { proyectoGid: "1211973108501269", workspaceGid: "1113680433356414" };

export async function ajusteAsana(): Promise<Pick<AjusteAsana, "proyectoGid" | "workspaceGid"> | null> {
  const guardado = await db().obtener("ajustes", "asana");
  if (guardado) return guardado.proyectoGid ? guardado : null;
  return process.env.ASANA_API_URL ? null : PROYECTO_PREDETERMINADO;
}

/** Usuario de Asana con el mismo correo que el del CRM (o nadie: queda sin asignar). */
async function asignadoPorCorreo(workspaceGid: string, correo: string): Promise<string | undefined> {
  if (!correo) return undefined;
  try {
    const usuarios = await llamar<{ gid: string; email?: string }[]>(
      `/users?workspace=${workspaceGid}&limit=100&opt_fields=email`,
    );
    return usuarios.find((u) => u.email?.toLowerCase() === correo.toLowerCase())?.gid;
  } catch {
    return undefined;
  }
}

/** Fecha en Asana: con hora si la tiene, sólo el día si vence a medianoche de México. */
function vencimiento(iso: string | null): { due_at?: string; due_on?: string } {
  if (!iso) return {};
  const d = new Date(iso);
  const hora = d.toLocaleTimeString("es-MX", { timeZone: "America/Mexico_City", hour12: false, hour: "2-digit", minute: "2-digit" });
  if (hora === "00:00") return { due_on: d.toLocaleDateString("en-CA", { timeZone: "America/Mexico_City" }) };
  return { due_at: d.toISOString() };
}

const PRIORIDAD: Record<Actividad["prioridad"], string> = { alta: "Alta", media: "Media", baja: "Baja" };

/** Nombre, notas y fecha de la tarea a partir de la actividad (al crear y al editar). */
function cuerpoTarea(a: Actividad, p: Prospecto) {
  const notas = [
    a.descripcion || null,
    a.descripcion ? "" : null,
    `Prospecto: ${p.empresa}${p.contacto ? ` (${p.contacto})` : ""}`,
    `Prioridad: ${PRIORIDAD[a.prioridad]}`,
    `Ficha en el CRM: ${URL_CRM}/prospectos/${p.id}`,
    "",
    "Creada desde el CRM de QEB. Los cambios hechos aquí no regresan al CRM.",
  ]
    .filter((l) => l !== null)
    .join("\n");
  return { name: `${a.titulo} · ${p.empresa}`, notes: notas };
}

/**
 * Crea la tarea espejo. Devuelve los cambios a guardar en la actividad; nunca
 * lanza: si algo falla, la marca como pendiente.
 */
export async function crearEnAsana(
  a: Actividad,
  p: Prospecto,
  correoAsignado: string,
): Promise<Pick<Actividad, "asana" | "asanaPendiente"> | null> {
  if (!asanaConfigurado()) return null;
  const ajuste = await ajusteAsana();
  if (!ajuste) return null;
  try {
    const assignee = await asignadoPorCorreo(ajuste.workspaceGid, correoAsignado);
    const tarea = await llamar<{ gid: string; permalink_url: string }>("/tasks?opt_fields=permalink_url", {
      method: "POST",
      body: {
        ...cuerpoTarea(a, p),
        projects: [ajuste.proyectoGid],
        ...(assignee ? { assignee } : {}),
        ...vencimiento(a.vence),
        ...(a.completada ? { completed: true } : {}),
      },
    });
    // En el proyecto acordado va a la sección «Prospeccion». Si esto falla la
    // tarea ya existe (en la primera sección), así que no se marca pendiente.
    if (ajuste.proyectoGid === PROYECTO_PREDETERMINADO.proyectoGid) {
      await llamar(`/sections/${SECCION_PREDETERMINADA}/addTask`, { method: "POST", body: { task: tarea.gid } }).catch(
        (error) => console.error("[crm] La tarea se creó pero no se pudo mover de sección:", error),
      );
    }
    return { asana: { gid: tarea.gid, url: tarea.permalink_url }, asanaPendiente: false };
  } catch (error) {
    console.error("[crm] No se pudo crear la tarea en Asana:", error);
    return { asanaPendiente: true };
  }
}

/** Refleja una edición (título, detalle, fecha, responsable). Devuelve si quedó pendiente. */
export async function editarEnAsana(a: Actividad, p: Prospecto, correoAsignado: string): Promise<boolean> {
  if (!asanaConfigurado() || !a.asana) return false;
  const ajuste = await ajusteAsana();
  try {
    const assignee = ajuste ? await asignadoPorCorreo(ajuste.workspaceGid, correoAsignado) : undefined;
    const fecha = vencimiento(a.vence);
    await llamar(`/tasks/${a.asana.gid}`, {
      method: "PUT",
      body: {
        ...cuerpoTarea(a, p),
        assignee: assignee ?? null,
        ...(fecha.due_at ? { due_at: fecha.due_at } : fecha.due_on ? { due_on: fecha.due_on } : { due_on: null }),
        completed: a.completada,
      },
    });
    return false;
  } catch (error) {
    console.error("[crm] No se pudo editar la tarea en Asana:", error);
    return true;
  }
}

/** Refleja completada / reabierta. Devuelve si quedó pendiente. */
export async function completarEnAsana(a: Actividad): Promise<boolean> {
  if (!asanaConfigurado() || !a.asana) return false;
  try {
    await llamar(`/tasks/${a.asana.gid}`, { method: "PUT", body: { completed: a.completada } });
    return false;
  } catch (error) {
    console.error("[crm] No se pudo actualizar la tarea en Asana:", error);
    return true;
  }
}

/** Al borrar la actividad en el CRM sólo se avisa en la tarea; no se borra nada en Asana. */
export async function avisarCancelacionEnAsana(a: Actividad, quien: string): Promise<void> {
  if (!asanaConfigurado() || !a.asana) return;
  try {
    await llamar(`/tasks/${a.asana.gid}/stories`, {
      method: "POST",
      body: { text: `${quien} eliminó esta actividad en el CRM. La tarea se conserva aquí como registro.` },
    });
  } catch (error) {
    console.error("[crm] No se pudo comentar en Asana:", error);
  }
}
