import type { Metadata } from "next";

/**
 * CRM comercial, servido en `propuestas.qeb.mx/crm`. Vive en este proyecto para
 * compartir base de datos con el índice de propuestas: los prospectos que se
 * registran desde la presentación entran a su pipeline (ver lib/crm/presentacion.ts).
 *
 * El encabezado y el pie del sitio no se pintan aquí (components/marco.tsx): el
 * CRM tiene su propia barra lateral.
 */
export const metadata: Metadata = {
  title: { default: "CRM", template: "%s · CRM QEB" },
  description: "Seguimiento de prospección y ventas de QEB.",
  robots: { index: false, follow: false },
};

export default function LayoutCrm({ children }: { children: React.ReactNode }) {
  return children;
}
