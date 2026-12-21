import type { ReactNode } from "react";
import { Logo } from "@qebooh/ui";

export function PantallaAcceso({ titulo, nota, children }: { titulo: string; nota?: ReactNode; children: ReactNode }) {
  return (
    <main className="flex min-h-dvh items-center justify-center p-4">
      <div className="w-full max-w-sm">
        <div aria-hidden className="mb-8 h-1 w-16 rounded-full bg-gradient-to-r from-marca-500 to-magenta" />
        <Logo className="text-2xl" />
        <p className="mt-1 text-sm text-texto-tenue">CRM comercial</p>
        <div className="tarjeta mt-8 p-6">
          <h1 className="mb-5 text-lg font-semibold text-titulo">{titulo}</h1>
          {children}
        </div>
        {nota && <p className="mt-4 text-center text-xs text-texto-tenue">{nota}</p>}
      </div>
    </main>
  );
}
