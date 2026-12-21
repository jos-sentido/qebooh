import { db } from "@/lib/crm/datos";
import { usuarioActual } from "@/lib/crm/sesion";

/**
 * Archivo .ics de la reunión: al abrirlo, Google Calendar, Outlook o el
 * calendario de Apple la agregan con su enlace o dirección.
 */
const ics = (iso: string) => iso.replace(/[-:]/g, "").replace(/\.\d{3}/, "");
const escapar = (t: string) => t.replace(/\\/g, "\\\\").replace(/\n/g, "\\n").replace(/([,;])/g, "\\$1");

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await usuarioActual())) return new Response("Sesión expirada.", { status: 401 });
  const { id } = await params;
  const r = await db().obtener("reuniones", id);
  if (!r) return new Response("No encontrada.", { status: 404 });
  const usuarios = await db().listar("usuarios");
  const asistentes = [
    ...usuarios.filter((u) => r.participantes.includes(u.id)).map((u) => u.correo),
    ...r.invitados,
  ];
  const descripcion = [r.descripcion, r.enlace && `Enlace: ${r.enlace}`].filter(Boolean).join("\n\n");
  const lineas = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//QEB//CRM//ES",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:${r.id}@crm.qeb.mx`,
    `DTSTAMP:${ics(new Date().toISOString())}`,
    `DTSTART:${ics(r.inicio)}`,
    `DTEND:${ics(r.fin)}`,
    `SUMMARY:${escapar(r.titulo)}`,
    `DESCRIPTION:${escapar(descripcion)}`,
    `LOCATION:${escapar(r.modalidad === "virtual" ? r.enlace : r.lugar)}`,
    ...(r.enlace ? [`URL:${r.enlace}`] : []),
    ...asistentes.map((c) => `ATTENDEE;RSVP=TRUE:mailto:${c}`),
    `STATUS:${r.estado === "cancelada" ? "CANCELLED" : "CONFIRMED"}`,
    "END:VEVENT",
    "END:VCALENDAR",
  ];
  return new Response(lineas.join("\r\n"), {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": `attachment; filename="reunion-${r.id}.ics"`,
    },
  });
}
