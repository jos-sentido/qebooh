import type { ReactNode } from "react";
import { LogoOficial } from "@/components/logo-oficial";

export function PantallaAcceso({ titulo, nota, children }: { titulo: string; nota?: ReactNode; children: ReactNode }) {
  return (
    <main className="fondo-marca flex min-h-dvh items-center justify-center p-4">
      <div className="w-full max-w-sm">
        <div aria-hidden className="barra-marca mb-8 h-1 w-16 rounded-full" />
        <LogoOficial className="h-11" prioridad />
        <p className="mt-3 font-mono text-[11px] uppercase tracking-[0.2em] text-texto-tenue">CRM comercial</p>
        <div className="tarjeta mt-8 p-6">
          <h1 className="mb-5 text-lg text-titulo">{titulo}</h1>
          {children}
        </div>
        {nota && <p className="mt-4 text-center text-xs text-texto-tenue">{nota}</p>}
      </div>
    </main>
  );
}
