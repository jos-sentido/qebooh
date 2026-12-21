import "server-only";
import { createHmac, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "./datos";
import type { Usuario, UsuarioPublico } from "./tipos";

/**
 * Sesiones con usuario y contraseña propios del CRM.
 *
 * La cookie lleva `{usuario, versión, expira}` firmado con HMAC. No hay tabla
 * de sesiones: para cerrar todas las sesiones de alguien basta con subir su
 * `versionSesion` (se hace al cambiar la clave o desactivarlo).
 */

const COOKIE = "crm_sesion";
const DURACION_MS = 1000 * 60 * 60 * 24 * 14;
const scryptAsync = promisify(scrypt) as (clave: string, sal: Buffer, largo: number) => Promise<Buffer>;

/**
 * Secreto con el que se firman las sesiones. Si no hay `CRM_SECRETO`, se usa la
 * clave del índice de propuestas, que ya existe en el proyecto: así el CRM
 * funciona sin variables nuevas. Consecuencia: rotar esa clave cierra también
 * las sesiones del CRM (nadie pierde datos, sólo vuelve a entrar).
 */
function secreto(): string {
  for (const valor of [process.env.CRM_SECRETO, process.env.QEB_CLAVE_PROPUESTAS]) {
    if (valor && valor.length >= 8) return `crm:${valor}`;
  }
  if (process.env.NODE_ENV === "production") {
    throw new Error("Falta CRM_SECRETO o QEB_CLAVE_PROPUESTAS para firmar las sesiones del CRM.");
  }
  return "solo-desarrollo-local-no-usar-en-produccion";
}

function firmar(datos: string): string {
  return createHmac("sha256", secreto()).update(datos).digest("base64url");
}

export async function hashearClave(clave: string): Promise<string> {
  const sal = randomBytes(16);
  const hash = await scryptAsync(clave, sal, 64);
  return `${sal.toString("hex")}:${hash.toString("hex")}`;
}

export async function claveCorrecta(clave: string, guardado: string): Promise<boolean> {
  const [salHex, hashHex] = guardado.split(":");
  if (!salHex || !hashHex) return false;
  const esperado = Buffer.from(hashHex, "hex");
  const calculado = await scryptAsync(clave, Buffer.from(salHex, "hex"), esperado.length);
  return timingSafeEqual(esperado, calculado);
}

export async function abrirSesion(usuario: Usuario): Promise<void> {
  const carga = Buffer.from(
    JSON.stringify({ u: usuario.id, v: usuario.versionSesion, e: Date.now() + DURACION_MS }),
  ).toString("base64url");
  (await cookies()).set(COOKIE, `${carga}.${firmar(carga)}`, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/crm",
    maxAge: DURACION_MS / 1000,
  });
}

export async function cerrarSesion(): Promise<void> {
  (await cookies()).delete({ name: COOKIE, path: "/crm" });
}

// cache(): layout, página y metadatos la piden en la misma petición; así es una
// sola lectura a la base en vez de tres.
export const usuarioActual = cache(async function usuarioActual(): Promise<Usuario | null> {
  const valor = (await cookies()).get(COOKIE)?.value;
  if (!valor) return null;
  const [carga, firma] = valor.split(".");
  if (!carga || !firma) return null;
  const esperada = Buffer.from(firmar(carga));
  const recibida = Buffer.from(firma);
  if (esperada.length !== recibida.length || !timingSafeEqual(esperada, recibida)) return null;

  let datos: { u: string; v: number; e: number };
  try {
    datos = JSON.parse(Buffer.from(carga, "base64url").toString("utf8")) as typeof datos;
  } catch {
    return null;
  }
  if (datos.e < Date.now()) return null;

  const usuario = await db().obtener("usuarios", datos.u);
  if (!usuario || !usuario.activo || usuario.versionSesion !== datos.v) return null;
  return usuario;
});

/** Para páginas y acciones: sin sesión, a la pantalla de entrada. */
export async function requerirUsuario(): Promise<Usuario> {
  const usuario = await usuarioActual();
  if (!usuario) redirect("/crm/entrar");
  return usuario;
}

export async function requerirAdmin(): Promise<Usuario> {
  const usuario = await requerirUsuario();
  if (usuario.rol !== "admin") redirect("/crm");
  return usuario;
}

export function publico(u: Usuario): UsuarioPublico {
  return { id: u.id, nombre: u.nombre, correo: u.correo, rol: u.rol, color: u.color, activo: u.activo };
}
