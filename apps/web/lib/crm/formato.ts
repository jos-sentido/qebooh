/**
 * Formatos compartidos por servidor y navegador. Las fechas del servidor se
 * muestran en hora del centro de México para que no dependan de la zona del
 * servidor (Vercel corre en UTC).
 */

export const ZONA = "America/Mexico_City";

export function nuevoId(): string {
  return crypto.randomUUID().replace(/-/g, "").slice(0, 20);
}

export function ahora(): string {
  return new Date().toISOString();
}

export function dinero(valor: number, moneda = "MXN"): string {
  return new Intl.NumberFormat("es-MX", {
    style: "currency",
    currency: moneda,
    maximumFractionDigits: 0,
  }).format(valor || 0);
}

export function dineroCorto(valor: number): string {
  if (valor >= 1_000_000) return `$${(valor / 1_000_000).toFixed(1).replace(/\.0$/, "")} M`;
  if (valor >= 1_000) return `$${Math.round(valor / 1_000)} k`;
  return `$${Math.round(valor)}`;
}

export function fecha(iso: string | null | undefined, conHora = false): string {
  if (!iso) return "—";
  return new Intl.DateTimeFormat("es-MX", {
    timeZone: ZONA,
    day: "numeric",
    month: "short",
    year: "numeric",
    ...(conHora ? { hour: "2-digit", minute: "2-digit" } : {}),
  }).format(new Date(iso));
}

export function hora(iso: string): string {
  return new Intl.DateTimeFormat("es-MX", { timeZone: ZONA, hour: "2-digit", minute: "2-digit" }).format(
    new Date(iso),
  );
}

export function haceCuanto(iso: string): string {
  const seg = Math.round((Date.now() - new Date(iso).getTime()) / 1000);
  const rtf = new Intl.RelativeTimeFormat("es-MX", { numeric: "auto" });
  if (Math.abs(seg) < 60) return "justo ahora";
  if (Math.abs(seg) < 3600) return rtf.format(-Math.round(seg / 60), "minute");
  if (Math.abs(seg) < 86400) return rtf.format(-Math.round(seg / 3600), "hour");
  if (Math.abs(seg) < 86400 * 30) return rtf.format(-Math.round(seg / 86400), "day");
  return fecha(iso);
}

export function iniciales(nombre: string): string {
  return nombre
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join("");
}

export function tamanoArchivo(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

/** Colores para usuarios: legibles sobre el fondo oscuro y distintos entre sí. */
export const COLORES_USUARIO = [
  "#9c60f0",
  "#5accea",
  "#f5a524",
  "#dc9cf6",
  "#34d399",
  "#f87171",
  "#60a5fa",
  "#facc15",
];

export const TIPOS_ACTIVIDAD = {
  tarea: "Tarea",
  llamada: "Llamada",
  correo: "Correo",
  whatsapp: "WhatsApp",
  seguimiento: "Seguimiento",
} as const;

export const ETIQUETA_ESTATUS = { abierto: "Abierto", ganado: "Ganado", perdido: "Perdido" } as const;
