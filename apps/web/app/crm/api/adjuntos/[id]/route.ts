import { archivos, db } from "@/lib/crm/datos";
import { usuarioActual } from "@/lib/crm/sesion";

/** Descarga (o vista en línea) de un adjunto; requiere sesión. */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await usuarioActual())) return new Response("Sesión expirada.", { status: 401 });
  const { id } = await params;
  const adjunto = await db().obtener("adjuntos", id);
  if (!adjunto) return new Response("No encontrado.", { status: 404 });
  const contenido = await archivos().leer(adjunto.ruta);
  if (!contenido) return new Response("El archivo ya no está en el almacén.", { status: 404 });
  const enLinea = new URL(req.url).searchParams.has("ver");
  return new Response(new Uint8Array(contenido), {
    headers: {
      "Content-Type": adjunto.tipoMime,
      "Content-Disposition": `${enLinea ? "inline" : "attachment"}; filename*=UTF-8''${encodeURIComponent(adjunto.nombre)}`,
      "Cache-Control": "private, no-store",
    },
  });
}
