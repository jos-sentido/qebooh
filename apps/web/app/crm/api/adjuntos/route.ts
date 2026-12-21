import { NextResponse } from "next/server";
import { anotarSistema, puedeEditar } from "@/lib/crm/crm";
import { archivos, db } from "@/lib/crm/datos";
import { ahora, nuevoId } from "@/lib/crm/formato";
import { usuarioActual } from "@/lib/crm/sesion";
import type { Adjunto } from "@/lib/crm/tipos";

/**
 * Subida de adjuntos. Va por route handler y no por Server Action porque las
 * acciones limitan el cuerpo a 1 MB. En Vercel el límite real del cuerpo de
 * una función es ~4.5 MB; se valida aquí para devolver un mensaje claro.
 */
const MAXIMO = 4 * 1024 * 1024;

export async function POST(req: Request) {
  const usuario = await usuarioActual();
  if (!usuario) return NextResponse.json({ error: "Sesión expirada." }, { status: 401 });

  const datos = await req.formData();
  const prospectoId = String(datos.get("prospectoId") ?? "");
  const p = await db().obtener("prospectos", prospectoId);
  if (!p) return NextResponse.json({ error: "Prospecto no encontrado." }, { status: 404 });
  if (!puedeEditar(p, usuario)) return NextResponse.json({ error: "Sin permiso para editar." }, { status: 403 });

  const subidos: string[] = [];
  for (const valor of datos.getAll("archivo")) {
    if (!(valor instanceof File) || valor.size === 0) continue;
    if (valor.size > MAXIMO) {
      return NextResponse.json({ error: `«${valor.name}» pesa más de 4 MB.` }, { status: 413 });
    }
    const id = nuevoId();
    const nombre = valor.name.replace(/[/\\]/g, "_");
    const ruta = `${prospectoId}/${id}`;
    try {
      await archivos().guardar(ruta, Buffer.from(await valor.arrayBuffer()), valor.type || "application/octet-stream");
    } catch (error) {
      console.error("[crm] No se pudo guardar el adjunto:", error);
      return NextResponse.json(
        { error: "No se pudo guardar el archivo: el almacenamiento de adjuntos no está disponible." },
        { status: 503 },
      );
    }
    const adjunto: Adjunto = {
      id,
      prospectoId,
      nombre,
      tipoMime: valor.type || "application/octet-stream",
      tamano: valor.size,
      ruta,
      subidoPor: usuario.id,
      creado: ahora(),
    };
    await db().guardar("adjuntos", adjunto);
    subidos.push(nombre);
  }
  if (subidos.length) await anotarSistema(prospectoId, usuario.id, `Adjuntó ${subidos.map((n) => `«${n}»`).join(", ")}.`);
  return NextResponse.json({ ok: true, subidos });
}
