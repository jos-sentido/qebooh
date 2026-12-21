"use client";

import { usePathname, useSelectedLayoutSegment } from "next/navigation";

/**
 * Encabezado y pie del sitio, salvo en el CRM, que trae su propia navegación.
 *
 * Se decide en el cliente con la ruta del navegador para no leer cabeceras en
 * el layout raíz: eso volvería dinámicas todas las páginas, incluidas las
 * publicaciones. `/crm` es igual en el navegador y en el router (el middleware
 * no le antepone la sección), así que la comprobación vale en cualquier host.
 */
/**
 * Secciones que usan el sistema visual oficial de QEB (manual 2024,
 * presentaciones y UI 2026, el mismo de qeb.mx): sus tokens se aplican con
 * `data-tema="qeb"` (app/globals.css). Las demás conservan el tema anterior
 * hasta que se decida migrarlas.
 */
const CON_TEMA_OFICIAL = new Set(["propuestas", "crm"]);

export function Marco({
  encabezado,
  pie,
  children,
}: {
  encabezado: React.ReactNode;
  pie: React.ReactNode;
  children: React.ReactNode;
}) {
  const ruta = usePathname();
  // El segmento sale del árbol del router, que ya trae la sección que el
  // middleware antepuso: en propuestas.qeb.mx/ vale "propuestas".
  const segmento = useSelectedLayoutSegment();
  const tema = segmento && CON_TEMA_OFICIAL.has(segmento) ? "qeb" : undefined;
  if (ruta === "/crm" || ruta.startsWith("/crm/"))
    return (
      <div data-tema="qeb" className="tema-raiz">
        {children}
      </div>
    );
  return (
    <div data-tema={tema} className="tema-raiz flex flex-1 flex-col">
      {encabezado}
      <main className="flex-1">{children}</main>
      {pie}
    </div>
  );
}
