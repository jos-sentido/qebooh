import "server-only";
import { cache } from "react";
import { db } from "./datos";
import { ahora, nuevoId } from "./formato";
import { publico } from "./sesion";
import type { Etapa, Nota, Prospecto, UsuarioPublico } from "./tipos";

/** Etapas con las que arranca un CRM vacío. Se editan desde Ajustes. */
const ETAPAS_INICIALES: Omit<Etapa, "id">[] = [
  { nombre: "Nuevo", orden: 0, probabilidad: 10 },
  { nombre: "Contactado", orden: 1, probabilidad: 20 },
  { nombre: "Demo agendada", orden: 2, probabilidad: 40 },
  { nombre: "Propuesta enviada", orden: 3, probabilidad: 60 },
  { nombre: "Negociación", orden: 4, probabilidad: 80 },
];

// cache() sólo aplica al renderizar (una lectura por petición aunque varias
// partes de la página las pidan); en acciones del servidor no guarda nada.
export const etapas = cache(async function etapas(): Promise<Etapa[]> {
  let lista = await db().listar("etapas");
  if (lista.length === 0) {
    lista = ETAPAS_INICIALES.map((e) => ({ ...e, id: nuevoId() }));
    for (const e of lista) await db().guardar("etapas", e);
  }
  return lista.sort((a, b) => a.orden - b.orden);
});

/** Prospectos que no están archivados: los que cuentan en pipeline, calendario y reportes. */
export async function prospectosVigentes(): Promise<Prospecto[]> {
  return (await db().listar("prospectos")).filter((p) => !p.archivado);
}

export const usuarios = cache(async function usuarios(): Promise<UsuarioPublico[]> {
  return (await db().listar("usuarios")).map(publico).sort((a, b) => a.nombre.localeCompare(b.nombre));
});

export async function hayUsuarios(): Promise<boolean> {
  return (await db().listar("usuarios")).length > 0;
}

/** Valor del prospecto ponderado por su probabilidad de cierre. */
export function ponderado(p: Prospecto): number {
  return (p.detalles.valor * p.detalles.probabilidad) / 100;
}

/** Entrada automática en la bitácora del prospecto. */
export async function anotarSistema(prospectoId: string, autorId: string, texto: string): Promise<void> {
  const nota: Nota = { id: nuevoId(), prospectoId, tipo: "sistema", texto, autorId, creado: ahora() };
  await db().guardar("notas", nota);
}

/**
 * Quién puede tocar un prospecto: su responsable, sus colaboradores y los
 * administradores. Todos los vendedores pueden verlo (es un equipo chico y la
 * visibilidad ayuda a no duplicar prospectos), pero no editarlo.
 */
export function puedeEditar(p: Prospecto, usuario: { id: string; rol: string }): boolean {
  return usuario.rol === "admin" || p.responsableId === usuario.id || p.colaboradores.includes(usuario.id);
}
