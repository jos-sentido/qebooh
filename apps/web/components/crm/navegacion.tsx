"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { cn } from "@qebooh/ui";
import { LogoOficial } from "@/components/logo-oficial";
import { salir } from "@/lib/crm/acciones";
import type { UsuarioPublico } from "@/lib/crm/tipos";
import { Avatar, BotonForm } from "./ui";

const ENLACES = [
  { href: "/crm", texto: "Pipeline", icono: "▦" },
  { href: "/crm/actividades", texto: "Mis actividades", icono: "✓" },
  { href: "/crm/calendario", texto: "Calendario", icono: "◷" },
  { href: "/crm/equipo", texto: "Equipo", icono: "◎" },
  { href: "/crm/ajustes", texto: "Ajustes", icono: "⚙" },
];

export function Navegacion({ usuario, pendientes }: { usuario: UsuarioPublico; pendientes: number }) {
  const ruta = usePathname();
  const [abierto, setAbierto] = useState(false);
  const activo = (href: string) => (href === "/crm" ? ruta === "/crm" || ruta.startsWith("/crm/prospectos") : ruta.startsWith(href));

  return (
    <>
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-borde bg-fondo/90 px-4 backdrop-blur md:hidden">
        <LogoOficial className="h-7" />
        <button className="boton-sec" onClick={() => setAbierto((a) => !a)} aria-expanded={abierto}>
          Menú
        </button>
      </header>
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-40 flex w-60 flex-col border-r border-borde bg-superficie transition-transform md:translate-x-0",
          abierto ? "translate-x-0" : "-translate-x-full",
        )}
      >
        <div aria-hidden className="barra-marca h-1" />
        <div className="px-5 py-5">
          <LogoOficial className="h-9" prioridad />
          <p className="mt-2 font-mono text-[11px] uppercase tracking-[0.2em] text-texto-tenue">CRM comercial</p>
        </div>
        <nav className="flex-1 space-y-0.5 px-3">
          {ENLACES.map((e) => (
            <Link
              key={e.href}
              href={e.href}
              onClick={() => setAbierto(false)}
              className={cn(
                "flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors",
                activo(e.href) ? "bg-marca-500/20 text-titulo" : "text-texto-tenue hover:bg-superficie-alta hover:text-texto",
              )}
            >
              <span aria-hidden className="w-4 text-center">{e.icono}</span>
              {e.texto}
              {e.href === "/crm/actividades" && pendientes > 0 && (
                <span className="ml-auto rounded-full bg-ambar px-1.5 text-[11px] font-semibold text-fondo">{pendientes}</span>
              )}
            </Link>
          ))}
        </nav>
        <div className="flex items-center gap-3 border-t border-borde p-4">
          <Avatar usuario={usuario} />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm">{usuario.nombre}</p>
            <p className="text-xs text-texto-tenue">{usuario.rol === "admin" ? "Administrador" : "Vendedor"}</p>
          </div>
          <form action={salir}>
            <BotonForm className="boton-chico" title="Salir">Salir</BotonForm>
          </form>
        </div>
      </aside>
      {abierto && <div className="fixed inset-0 z-30 bg-black/50 md:hidden" onClick={() => setAbierto(false)} />}
    </>
  );
}
