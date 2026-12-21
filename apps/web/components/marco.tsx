"use client";

import { usePathname } from "next/navigation";

/**
 * Encabezado y pie del sitio, salvo en el CRM, que trae su propia navegación.
 *
 * Se decide en el cliente con la ruta del navegador para no leer cabeceras en
 * el layout raíz: eso volvería dinámicas todas las páginas, incluidas las
 * publicaciones. `/crm` es igual en el navegador y en el router (el middleware
 * no le antepone la sección), así que la comprobación vale en cualquier host.
 */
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
  if (ruta === "/crm" || ruta.startsWith("/crm/")) return <>{children}</>;
  return (
    <>
      {encabezado}
      <main className="flex-1">{children}</main>
      {pie}
    </>
  );
}
