"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { ajusteAsana, avisarCancelacionEnAsana, completarEnAsana, crearEnAsana, editarEnAsana, proyectosAsana } from "./asana";
import { archivos, db } from "./datos";
import { anotarSistema, etapas, hayUsuarios, puedeEditar } from "./crm";
import { COLORES_USUARIO, ETIQUETA_ESTATUS, ahora, dinero, fecha, nuevoId } from "./formato";
import {
  abrirSesion,
  cerrarSesion,
  claveCorrecta,
  hashearClave,
  requerirAdmin,
  requerirUsuario,
} from "./sesion";
import type {
  Actividad,
  DetallesComerciales,
  Estatus,
  Nota,
  Prospecto,
  Reunion,
  TipoActividad,
  TipoNota,
  Usuario,
} from "./tipos";

export type Resultado = { error?: string; ok?: string } | undefined;

const texto = (f: FormData, campo: string) => String(f.get(campo) ?? "").trim();
const numero = (f: FormData, campo: string) => {
  const n = Number(texto(f, campo).replace(/[$,\s]/g, ""));
  return Number.isFinite(n) ? n : 0;
};
const lista = (f: FormData, campo: string) => f.getAll(campo).map(String).filter(Boolean);
const correoValido = (c: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(c);

async function prospectoEditable(id: string) {
  const usuario = await requerirUsuario();
  const p = await db().obtener("prospectos", id);
  if (!p) throw new Error("El prospecto no existe.");
  if (!puedeEditar(p, usuario)) throw new Error("Sólo el responsable, sus colaboradores o un admin pueden editarlo.");
  return { usuario, p };
}

function refrescar(prospectoId?: string) {
  revalidatePath("/crm", "layout");
  if (prospectoId) revalidatePath(`/crm/prospectos/${prospectoId}`);
}

// --- Acceso -------------------------------------------------------------------

export async function entrar(_: Resultado, f: FormData): Promise<Resultado> {
  const correo = texto(f, "correo").toLowerCase();
  const [usuario] = await db().donde("usuarios", "correo", correo);
  if (!usuario || !usuario.activo || !(await claveCorrecta(texto(f, "clave"), usuario.hashClave))) {
    return { error: "Correo o contraseña incorrectos." };
  }
  await abrirSesion(usuario);
  redirect("/crm");
}

export async function salir(): Promise<void> {
  await cerrarSesion();
  redirect("/crm/entrar");
}

/** Sólo existe mientras el CRM no tiene usuarios: crea al primer admin. */
export async function registrarPrimerAdmin(_: Resultado, f: FormData): Promise<Resultado> {
  if (await hayUsuarios()) return { error: "El CRM ya tiene usuarios. Pide acceso a un administrador." };
  const nombre = texto(f, "nombre");
  const correo = texto(f, "correo").toLowerCase();
  const clave = texto(f, "clave");
  if (!nombre || !correoValido(correo)) return { error: "Escribe tu nombre y un correo válido." };
  if (clave.length < 8) return { error: "La contraseña necesita al menos 8 caracteres." };
  const usuario: Usuario = {
    id: nuevoId(),
    nombre,
    correo,
    rol: "admin",
    color: COLORES_USUARIO[0]!,
    activo: true,
    hashClave: await hashearClave(clave),
    versionSesion: 1,
    creado: ahora(),
  };
  await db().guardar("usuarios", usuario);
  await abrirSesion(usuario);
  redirect("/crm");
}

// --- Equipo -------------------------------------------------------------------

export async function crearUsuario(_: Resultado, f: FormData): Promise<Resultado> {
  await requerirAdmin();
  const nombre = texto(f, "nombre");
  const correo = texto(f, "correo").toLowerCase();
  const clave = texto(f, "clave");
  if (!nombre || !correoValido(correo)) return { error: "Nombre y correo válido son obligatorios." };
  if (clave.length < 8) return { error: "La contraseña temporal necesita al menos 8 caracteres." };
  if ((await db().donde("usuarios", "correo", correo)).length > 0) return { error: "Ya existe un usuario con ese correo." };
  const total = (await db().listar("usuarios")).length;
  await db().guardar("usuarios", {
    id: nuevoId(),
    nombre,
    correo,
    rol: texto(f, "rol") === "admin" ? "admin" : "vendedor",
    color: COLORES_USUARIO[total % COLORES_USUARIO.length]!,
    activo: true,
    hashClave: await hashearClave(clave),
    versionSesion: 1,
    creado: ahora(),
  });
  refrescar();
  return { ok: `Listo. Comparte con ${nombre} su correo y la contraseña temporal.` };
}

export async function actualizarUsuario(f: FormData): Promise<void> {
  const admin = await requerirAdmin();
  const id = texto(f, "id");
  const u = await db().obtener("usuarios", id);
  if (!u) return;
  const activo = texto(f, "activo") === "si";
  const rol = texto(f, "rol") === "admin" ? "admin" : "vendedor";
  // Un admin no puede quitarse a sí mismo el acceso: evitaría quedarse sin admins.
  if (u.id === admin.id && (!activo || rol !== "admin")) return;
  await db().actualizar("usuarios", id, {
    rol,
    activo,
    color: texto(f, "color") || u.color,
    versionSesion: activo === u.activo ? u.versionSesion : u.versionSesion + 1,
  });
  refrescar();
}

export async function restablecerClave(_: Resultado, f: FormData): Promise<Resultado> {
  await requerirAdmin();
  const u = await db().obtener("usuarios", texto(f, "id"));
  const clave = texto(f, "clave");
  if (!u) return { error: "Usuario no encontrado." };
  if (clave.length < 8) return { error: "Mínimo 8 caracteres." };
  await db().actualizar("usuarios", u.id, { hashClave: await hashearClave(clave), versionSesion: u.versionSesion + 1 });
  return { ok: "Contraseña restablecida." };
}

export async function cambiarMiClave(_: Resultado, f: FormData): Promise<Resultado> {
  const u = await requerirUsuario();
  if (!(await claveCorrecta(texto(f, "actual"), u.hashClave))) return { error: "La contraseña actual no coincide." };
  const nueva = texto(f, "nueva");
  if (nueva.length < 8) return { error: "La nueva contraseña necesita al menos 8 caracteres." };
  const actualizado = { ...u, hashClave: await hashearClave(nueva), versionSesion: u.versionSesion + 1 };
  await db().guardar("usuarios", actualizado);
  await abrirSesion(actualizado);
  return { ok: "Contraseña actualizada." };
}

// --- Etapas -------------------------------------------------------------------

export async function guardarEtapas(_: Resultado, f: FormData): Promise<Resultado> {
  try {
    await requerirAdmin();
    const ids = lista(f, "id");
    const nombres = f.getAll("nombre").map((x) => String(x).trim());
    if (nombres.some((n, i) => !n && ids[i] !== "nueva")) return { error: "Cada etapa necesita un nombre." };
    const antes = new Map((await etapas()).map((e) => [e.id, e]));
    for (const [i, id] of ids.entries()) {
      const nombre = nombres[i] ?? "";
      const probabilidad = Math.min(100, Math.max(0, Math.round(Number(f.getAll("probabilidad")[i] ?? 0))));
      if (!nombre) continue;
      if (id === "nueva") {
        await db().guardar("etapas", { id: nuevoId(), nombre, orden: i, probabilidad });
        continue;
      }
      await db().actualizar("etapas", id, { nombre, orden: i, probabilidad });
      // Si cambió el % de la etapa, los prospectos abiertos que siguen a la
      // etapa (no ajustados a mano) toman el nuevo.
      if (antes.get(id)?.probabilidad !== probabilidad) {
        for (const p of await db().donde("prospectos", "etapaId", id)) {
          if (p.estatus !== "abierto" || p.detalles.probabilidadManual) continue;
          await db().actualizar("prospectos", p.id, { detalles: { ...p.detalles, probabilidad } });
        }
      }
    }
    refrescar();
    return { ok: "Etapas guardadas." };
  } catch (e) {
    return { error: (e as Error).message };
  }
}

export async function borrarEtapa(f: FormData): Promise<void> {
  await requerirAdmin();
  const id = texto(f, "id");
  const todas = await etapas();
  const destino = todas.find((e) => e.id !== id);
  if (!destino) return; // siempre queda al menos una etapa
  for (const p of await db().donde("prospectos", "etapaId", id)) {
    await db().actualizar("prospectos", p.id, { etapaId: destino.id });
  }
  await db().borrar("etapas", id);
  refrescar();
}

// --- Prospectos ---------------------------------------------------------------

function detallesDeForm(f: FormData, base?: DetallesComerciales): DetallesComerciales {
  const recurrencia = texto(f, "recurrencia");
  const probabilidad = Math.min(100, Math.max(0, Math.round(numero(f, "probabilidad"))));
  return {
    valor: numero(f, "valor"),
    moneda: texto(f, "moneda") === "USD" ? "USD" : "MXN",
    recurrencia: recurrencia === "mensual" || recurrencia === "anual" ? recurrencia : "unico",
    probabilidad,
    // Si la cambiaron en el formulario queda como ajustada a mano.
    probabilidadManual: Boolean(base?.probabilidadManual) || (base !== undefined && probabilidad !== base.probabilidad),
    cierreEstimado: texto(f, "cierreEstimado"),
    fuente: texto(f, "fuente"),
    industria: texto(f, "industria"),
    plazas: texto(f, "plazas"),
    formatos: texto(f, "formatos"),
    periodoVenta: texto(f, "periodoVenta"),
    condicionesPago: texto(f, "condicionesPago"),
    notas: f.has("notas") ? texto(f, "notas") : (base?.notas ?? ""),
  };
}

export async function crearProspecto(_: Resultado, f: FormData): Promise<Resultado> {
  const usuario = await requerirUsuario();
  const empresa = texto(f, "empresa");
  if (!empresa) return { error: "El nombre de la empresa es obligatorio." };
  const todas = await etapas();
  const etapa = todas.find((e) => e.id === texto(f, "etapaId")) ?? todas[0]!;
  const enEtapa = await db().donde("prospectos", "etapaId", etapa.id);
  const id = nuevoId();
  const detalles = detallesDeForm(f);
  if (!f.get("probabilidad")) detalles.probabilidad = etapa.probabilidad;
  const p: Prospecto = {
    id,
    empresa,
    contacto: texto(f, "contacto"),
    correo: texto(f, "correo"),
    telefono: texto(f, "telefono"),
    sitioWeb: texto(f, "sitioWeb"),
    ciudad: texto(f, "ciudad"),
    etapaId: etapa.id,
    orden: enEtapa.length,
    estatus: "abierto",
    motivoPerdida: "",
    responsableId: texto(f, "responsableId") || usuario.id,
    colaboradores: [],
    etiquetas: texto(f, "etiquetas").split(",").map((t) => t.trim()).filter(Boolean),
    contactos: [],
    detalles,
    creadoPor: usuario.id,
    creado: ahora(),
    actualizado: ahora(),
    cerrado: null,
  };
  await db().guardar("prospectos", p);
  await anotarSistema(id, usuario.id, `Creó el prospecto en la etapa «${etapa.nombre}».`);
  refrescar();
  redirect(`/crm/prospectos/${id}`);
}

export async function actualizarProspecto(_: Resultado, f: FormData): Promise<Resultado> {
  try {
    const { p } = await prospectoEditable(texto(f, "id"));
    await db().actualizar("prospectos", p.id, {
      empresa: texto(f, "empresa") || p.empresa,
      contacto: texto(f, "contacto"),
      correo: texto(f, "correo"),
      telefono: texto(f, "telefono"),
      sitioWeb: texto(f, "sitioWeb"),
      ciudad: texto(f, "ciudad"),
      etiquetas: texto(f, "etiquetas").split(",").map((t) => t.trim()).filter(Boolean),
      detalles: detallesDeForm(f, p.detalles),
      actualizado: ahora(),
    });
    refrescar(p.id);
    return { ok: "Guardado." };
  } catch (e) {
    return { error: (e as Error).message };
  }
}

/**
 * Edición rápida desde el encabezado de la ficha: valor, probabilidad ajustada
 * a mano, o volver a la probabilidad de la etapa. Cada cambio queda en la bitácora.
 */
export async function editarCifra(
  id: string,
  campo: "valor" | "probabilidad" | "probabilidadEtapa",
  entrada = "",
): Promise<{ error?: string }> {
  try {
    const { usuario, p } = await prospectoEditable(id);
    const d = p.detalles;
    if (campo === "valor") {
      const valor = Number(entrada.replace(/[$,\s]/g, ""));
      if (!Number.isFinite(valor) || valor < 0) return { error: "Escribe una cantidad válida." };
      if (valor === d.valor) return {};
      await db().actualizar("prospectos", id, { detalles: { ...d, valor }, actualizado: ahora() });
      await anotarSistema(id, usuario.id, `Cambió el valor de ${dinero(d.valor, d.moneda)} a ${dinero(valor, d.moneda)}.`);
    } else if (campo === "probabilidad") {
      const probabilidad = Math.round(Number(entrada.replace("%", "")));
      if (!Number.isFinite(probabilidad) || probabilidad < 0 || probabilidad > 100) return { error: "Entre 0 y 100." };
      await db().actualizar("prospectos", id, {
        detalles: { ...d, probabilidad, probabilidadManual: true },
        actualizado: ahora(),
      });
      if (probabilidad !== d.probabilidad)
        await anotarSistema(id, usuario.id, `Ajustó la probabilidad de ${d.probabilidad}% a ${probabilidad}%.`);
    } else {
      const etapa = (await etapas()).find((e) => e.id === p.etapaId);
      if (!etapa) return {};
      await db().actualizar("prospectos", id, {
        detalles: { ...d, probabilidad: etapa.probabilidad, probabilidadManual: false },
        actualizado: ahora(),
      });
      await anotarSistema(id, usuario.id, `Volvió a la probabilidad de la etapa «${etapa.nombre}» (${etapa.probabilidad}%).`);
    }
    refrescar(id);
    return {};
  } catch (e) {
    return { error: (e as Error).message };
  }
}

/** Mover en el tablero: cambia de etapa y reordena la columna destino. */
export async function moverProspecto(id: string, etapaId: string, indice: number): Promise<void> {
  const { usuario, p } = await prospectoEditable(id);
  const todas = await etapas();
  const destino = todas.find((e) => e.id === etapaId);
  if (!destino) return;
  const columna = (await db().donde("prospectos", "etapaId", etapaId))
    .filter((x) => x.id !== id && x.estatus === "abierto")
    .sort((a, b) => a.orden - b.orden);
  columna.splice(Math.max(0, Math.min(indice, columna.length)), 0, p);
  for (const [i, x] of columna.entries()) {
    if (x.id === id) continue;
    if (x.orden !== i) await db().actualizar("prospectos", x.id, { orden: i });
  }
  const cambiaEtapa = p.etapaId !== etapaId;
  await db().actualizar("prospectos", id, {
    etapaId,
    orden: columna.findIndex((x) => x.id === id),
    actualizado: ahora(),
    // La probabilidad sigue a la etapa salvo que alguien la haya ajustado a mano.
    ...(cambiaEtapa && !p.detalles.probabilidadManual
      ? { detalles: { ...p.detalles, probabilidad: destino.probabilidad } }
      : {}),
  });
  if (cambiaEtapa) {
    const origen = todas.find((e) => e.id === p.etapaId);
    await anotarSistema(id, usuario.id, `Movió de «${origen?.nombre ?? "—"}» a «${destino.nombre}».`);
  }
  refrescar(id);
}

export async function cambiarEstatus(f: FormData): Promise<void> {
  const { usuario, p } = await prospectoEditable(texto(f, "id"));
  const estatus = texto(f, "estatus") as Estatus;
  if (!["abierto", "ganado", "perdido"].includes(estatus)) return;
  const motivo = texto(f, "motivo");
  await db().actualizar("prospectos", p.id, {
    estatus,
    motivoPerdida: estatus === "perdido" ? motivo : "",
    cerrado: estatus === "abierto" ? null : ahora(),
    actualizado: ahora(),
    detalles: {
      ...p.detalles,
      probabilidad:
        estatus === "ganado"
          ? 100
          : estatus === "perdido"
            ? 0
            : // Al reabrir vuelve a la de su etapa, salvo que estuviera ajustada a mano.
              p.detalles.probabilidadManual
              ? p.detalles.probabilidad
              : ((await etapas()).find((e) => e.id === p.etapaId)?.probabilidad ?? p.detalles.probabilidad),
    },
  });
  const texto_ =
    estatus === "abierto"
      ? "Reabrió el prospecto."
      : `Marcó el prospecto como ${ETIQUETA_ESTATUS[estatus].toLowerCase()}${motivo ? `: ${motivo}` : "."}`;
  await anotarSistema(p.id, usuario.id, texto_);
  refrescar(p.id);
}

export async function asignarEquipo(f: FormData): Promise<void> {
  const { usuario, p } = await prospectoEditable(texto(f, "id"));
  const responsableId = texto(f, "responsableId") || p.responsableId;
  const colaboradores = lista(f, "colaboradores").filter((c) => c !== responsableId);
  await db().actualizar("prospectos", p.id, { responsableId, colaboradores, actualizado: ahora() });
  const nombres = new Map((await db().listar("usuarios")).map((u) => [u.id, u.nombre]));
  if (responsableId !== p.responsableId) {
    await anotarSistema(p.id, usuario.id, `Asignó como responsable a ${nombres.get(responsableId) ?? "—"}.`);
  }
  const nuevos = colaboradores.filter((c) => !p.colaboradores.includes(c));
  if (nuevos.length) {
    await anotarSistema(p.id, usuario.id, `Sumó como colaborador(es) a ${nuevos.map((c) => nombres.get(c)).join(", ")}.`);
  }
  refrescar(p.id);
}

/**
 * Archivar, no borrar: el prospecto sale del pipeline, del calendario y de los
 * reportes, pero sus actividades, bitácora, reuniones y adjuntos se conservan.
 * Es además lo que evita que un prospecto que vino de la presentación vuelva a
 * entrar: el documento sigue ahí.
 */
export async function archivarProspecto(f: FormData): Promise<void> {
  const usuario = await requerirAdmin();
  const id = texto(f, "id");
  if (!(await db().obtener("prospectos", id))) return;
  await db().actualizar("prospectos", id, { archivado: true, actualizado: ahora() });
  await anotarSistema(id, usuario.id, "Archivó el prospecto.");
  refrescar(id);
}

export async function restaurarProspecto(f: FormData): Promise<void> {
  const usuario = await requerirAdmin();
  const id = texto(f, "id");
  if (!(await db().obtener("prospectos", id))) return;
  await db().actualizar("prospectos", id, { archivado: false, actualizado: ahora() });
  await anotarSistema(id, usuario.id, "Restauró el prospecto archivado.");
  refrescar(id);
}

export async function guardarContacto(f: FormData): Promise<void> {
  const { p } = await prospectoEditable(texto(f, "prospectoId"));
  const id = texto(f, "contactoId") || nuevoId();
  const contacto = {
    id,
    nombre: texto(f, "nombre"),
    puesto: texto(f, "puesto"),
    correo: texto(f, "correo"),
    telefono: texto(f, "telefono"),
  };
  if (!contacto.nombre) return;
  const contactos = p.contactos.some((c) => c.id === id)
    ? p.contactos.map((c) => (c.id === id ? contacto : c))
    : [...p.contactos, contacto];
  await db().actualizar("prospectos", p.id, { contactos, actualizado: ahora() });
  refrescar(p.id);
}

export async function borrarContacto(f: FormData): Promise<void> {
  const { p } = await prospectoEditable(texto(f, "prospectoId"));
  await db().actualizar("prospectos", p.id, { contactos: p.contactos.filter((c) => c.id !== texto(f, "contactoId")) });
  refrescar(p.id);
}

// --- Actividades --------------------------------------------------------------

export async function crearActividad(f: FormData): Promise<void> {
  const { usuario, p } = await prospectoEditable(texto(f, "prospectoId"));
  const titulo = texto(f, "titulo");
  if (!titulo) return;
  const vence = texto(f, "vence");
  const prioridad = texto(f, "prioridad");
  const actividad: Actividad = {
    id: nuevoId(),
    prospectoId: p.id,
    tipo: (texto(f, "tipo") || "tarea") as TipoActividad,
    titulo,
    descripcion: texto(f, "descripcion"),
    asignadoId: texto(f, "asignadoId") || usuario.id,
    vence: vence ? new Date(vence).toISOString() : null,
    prioridad: prioridad === "alta" || prioridad === "baja" ? prioridad : "media",
    completada: false,
    completadaEn: null,
    creadoPor: usuario.id,
    creado: ahora(),
  };
  await db().guardar("actividades", actividad);
  // Espejo en Asana (si está configurado). Si falla, queda pendiente; la
  // actividad ya está guardada en el CRM.
  const asignado = await db().obtener("usuarios", actividad.asignadoId);
  const espejo = await crearEnAsana(actividad, p, asignado?.correo ?? "");
  if (espejo) await db().actualizar("actividades", actividad.id, espejo);
  refrescar(p.id);
}

/**
 * Edita una actividad. Pueden hacerlo quienes editan el prospecto y la persona
 * a la que está asignada. Si tiene tarea en Asana, la actualiza; si nunca llegó
 * a Asana, aprovecha para crearla.
 */
export async function editarActividad(_: Resultado, f: FormData): Promise<Resultado> {
  const usuario = await requerirUsuario();
  const a = await db().obtener("actividades", texto(f, "id"));
  if (!a) return { error: "La actividad ya no existe." };
  const p = await db().obtener("prospectos", a.prospectoId);
  if (!p) return { error: "El prospecto ya no existe." };
  if (!puedeEditar(p, usuario) && a.asignadoId !== usuario.id) return { error: "No puedes editar esta actividad." };
  const titulo = texto(f, "titulo");
  if (!titulo) return { error: "Escribe el título." };
  const vence = texto(f, "vence");
  const prioridad = texto(f, "prioridad");
  const cambios: Partial<Actividad> = {
    titulo,
    tipo: (texto(f, "tipo") || a.tipo) as TipoActividad,
    descripcion: texto(f, "descripcion"),
    asignadoId: texto(f, "asignadoId") || a.asignadoId,
    vence: vence ? new Date(vence).toISOString() : null,
    prioridad: prioridad === "alta" || prioridad === "baja" ? prioridad : "media",
  };
  const nueva = { ...a, ...cambios };
  await db().actualizar("actividades", a.id, cambios);
  const asignado = await db().obtener("usuarios", nueva.asignadoId);
  if (nueva.asana) {
    const pendiente = await editarEnAsana(nueva, p, asignado?.correo ?? "");
    if (pendiente !== Boolean(a.asanaPendiente)) await db().actualizar("actividades", a.id, { asanaPendiente: pendiente });
  } else if (a.asanaPendiente) {
    const espejo = await crearEnAsana(nueva, p, asignado?.correo ?? "");
    if (espejo) await db().actualizar("actividades", a.id, espejo);
  }
  refrescar(p.id);
  return { ok: "Actividad guardada." };
}

export async function alternarActividad(id: string): Promise<void> {
  const usuario = await requerirUsuario();
  const a = await db().obtener("actividades", id);
  if (!a) return;
  const completada = !a.completada;
  await db().actualizar("actividades", id, { completada, completadaEn: completada ? ahora() : null });
  if (a.asana) {
    const pendiente = await completarEnAsana({ ...a, completada });
    if (pendiente !== Boolean(a.asanaPendiente)) await db().actualizar("actividades", id, { asanaPendiente: pendiente });
  }
  if (completada) await anotarSistema(a.prospectoId, usuario.id, `Completó la actividad «${a.titulo}».`);
  refrescar(a.prospectoId);
}

export async function borrarActividad(f: FormData): Promise<void> {
  const a = await db().obtener("actividades", texto(f, "id"));
  if (!a) return;
  const { usuario } = await prospectoEditable(a.prospectoId);
  await db().borrar("actividades", a.id);
  // En Asana no se borra nada: sólo se deja constancia en la tarea.
  await avisarCancelacionEnAsana(a, usuario.nombre);
  refrescar(a.prospectoId);
}

// --- Bitácora -----------------------------------------------------------------

export async function crearNota(f: FormData): Promise<void> {
  const usuario = await requerirUsuario();
  const prospectoId = texto(f, "prospectoId");
  const contenido = texto(f, "texto");
  if (!contenido || !(await db().obtener("prospectos", prospectoId))) return;
  const tipo = texto(f, "tipo") as TipoNota;
  const nota: Nota = {
    id: nuevoId(),
    prospectoId,
    tipo: tipo === "llamada" || tipo === "visita" ? tipo : "nota",
    texto: contenido,
    autorId: usuario.id,
    creado: ahora(),
  };
  await db().guardar("notas", nota);
  await db().actualizar("prospectos", prospectoId, { actualizado: ahora() });
  refrescar(prospectoId);
}

export async function borrarNota(f: FormData): Promise<void> {
  const usuario = await requerirUsuario();
  const nota = await db().obtener("notas", texto(f, "id"));
  if (!nota || nota.tipo === "sistema") return;
  if (nota.autorId !== usuario.id && usuario.rol !== "admin") return;
  await db().borrar("notas", nota.id);
  refrescar(nota.prospectoId);
}

// --- Adjuntos -----------------------------------------------------------------

export async function borrarAdjunto(f: FormData): Promise<void> {
  const a = await db().obtener("adjuntos", texto(f, "id"));
  if (!a) return;
  const { usuario } = await prospectoEditable(a.prospectoId);
  await archivos().borrar(a.ruta);
  await db().borrar("adjuntos", a.id);
  await anotarSistema(a.prospectoId, usuario.id, `Eliminó el adjunto «${a.nombre}».`);
  refrescar(a.prospectoId);
}

// --- Reuniones ----------------------------------------------------------------

export async function guardarReunion(_: Resultado, f: FormData): Promise<Resultado> {
  try {
    const { usuario, p } = await prospectoEditable(texto(f, "prospectoId"));
    const inicio = texto(f, "inicio");
    const fin = texto(f, "fin");
    if (!inicio || !fin) return { error: "Indica inicio y fin." };
    if (new Date(fin) <= new Date(inicio)) return { error: "El fin debe ser posterior al inicio." };
    const modalidad = texto(f, "modalidad") === "presencial" ? "presencial" : "virtual";
    const id = texto(f, "reunionId");
    const existente = id ? await db().obtener("reuniones", id) : null;
    const reunion: Reunion = {
      id: existente?.id ?? nuevoId(),
      prospectoId: p.id,
      titulo: texto(f, "titulo") || `Reunión con ${p.empresa}`,
      modalidad,
      inicio: new Date(inicio).toISOString(),
      fin: new Date(fin).toISOString(),
      enlace: modalidad === "virtual" ? texto(f, "enlace") : "",
      plataforma: modalidad === "virtual" ? texto(f, "plataforma") : "",
      lugar: modalidad === "presencial" ? texto(f, "lugar") : "",
      descripcion: texto(f, "descripcion"),
      organizadorId: existente?.organizadorId ?? usuario.id,
      participantes: [...new Set([usuario.id, ...lista(f, "participantes")])],
      invitados: texto(f, "invitados").split(/[,\s;]+/).filter(correoValido),
      estado: existente?.estado ?? "programada",
      creado: existente?.creado ?? ahora(),
    };
    await db().guardar("reuniones", reunion);
    if (!existente) {
      await anotarSistema(
        p.id,
        usuario.id,
        `Agendó reunión ${modalidad} «${reunion.titulo}» para el ${fecha(reunion.inicio, true)}.`,
      );
    }
    refrescar(p.id);
    return { ok: existente ? "Reunión actualizada." : "Reunión agendada." };
  } catch (e) {
    return { error: (e as Error).message };
  }
}

export async function estadoReunion(f: FormData): Promise<void> {
  const r = await db().obtener("reuniones", texto(f, "id"));
  if (!r) return;
  const { usuario } = await prospectoEditable(r.prospectoId);
  const estado = texto(f, "estado");
  if (estado !== "realizada" && estado !== "cancelada" && estado !== "programada") return;
  await db().actualizar("reuniones", r.id, { estado });
  await anotarSistema(r.prospectoId, usuario.id, `Marcó la reunión «${r.titulo}» como ${estado}.`);
  refrescar(r.prospectoId);
}

// --- Asana ---------------------------------------------------------------------

/** Elige el proyecto de Asana donde se crean las tareas (sólo admin). */
export async function guardarProyectoAsana(_: Resultado, f: FormData): Promise<Resultado> {
  const usuario = await requerirUsuario();
  if (usuario.rol !== "admin") return { error: "Sólo un administrador puede cambiar esto." };
  const gid = texto(f, "proyecto");
  if (!gid) {
    // Se guarda vacío (no se borra) para que no vuelva al proyecto predeterminado.
    await db().guardar("ajustes", {
      id: "asana",
      proyectoGid: "",
      proyectoNombre: "",
      workspaceGid: "",
      actualizadoPor: usuario.id,
      actualizado: ahora(),
    });
    refrescar();
    return { ok: "Sincronización con Asana desactivada." };
  }
  let proyecto;
  try {
    proyecto = (await proyectosAsana()).find((x) => x.gid === gid);
  } catch {
    return { error: "No se pudo consultar Asana. Revisa el token." };
  }
  if (!proyecto) return { error: "Ese proyecto ya no está disponible en Asana." };
  await db().guardar("ajustes", {
    id: "asana",
    proyectoGid: proyecto.gid,
    proyectoNombre: proyecto.nombre,
    workspaceGid: proyecto.workspaceGid,
    actualizadoPor: usuario.id,
    actualizado: ahora(),
  });
  refrescar();
  return { ok: `Las actividades nuevas se crearán en «${proyecto.nombre}».` };
}

/**
 * Reintenta lo que no llegó a Asana: crea las tareas que faltan y vuelve a
 * mandar el estado de completada. Sólo actividades marcadas como pendientes.
 */
export async function reintentarAsana(_: Resultado): Promise<Resultado> {
  const usuario = await requerirUsuario();
  if (usuario.rol !== "admin") return { error: "Sólo un administrador puede hacer esto." };
  if (!(await ajusteAsana())) return { error: "Primero elige un proyecto de Asana." };
  const pendientes = await db().donde("actividades", "asanaPendiente", true);
  let listas = 0;
  for (const a of pendientes) {
    if (a.asana) {
      // Manda todo de nuevo (título, fecha, responsable y completada).
      const pr = await db().obtener("prospectos", a.prospectoId);
      const asig = await db().obtener("usuarios", a.asignadoId);
      const sigue = pr ? await editarEnAsana(a, pr, asig?.correo ?? "") : await completarEnAsana(a);
      if (!sigue) {
        await db().actualizar("actividades", a.id, { asanaPendiente: false });
        listas++;
      }
      continue;
    }
    const p = await db().obtener("prospectos", a.prospectoId);
    if (!p) continue;
    const asignado = await db().obtener("usuarios", a.asignadoId);
    const espejo = await crearEnAsana(a, p, asignado?.correo ?? "");
    if (espejo) await db().actualizar("actividades", a.id, espejo);
    if (espejo && !espejo.asanaPendiente) listas++;
  }
  refrescar();
  if (pendientes.length === 0) return { ok: "No hay nada pendiente." };
  return listas === pendientes.length
    ? { ok: `Listo: ${listas} sincronizada${listas === 1 ? "" : "s"}.` }
    : { error: `Se sincronizaron ${listas} de ${pendientes.length}. Revisa el token o el proyecto.` };
}
