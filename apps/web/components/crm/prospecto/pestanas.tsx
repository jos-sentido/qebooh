"use client";

import { useState, type ReactNode } from "react";
import { cn } from "@qebooh/ui";

/** Pestañas sencillas; todo el contenido ya viene renderizado del servidor. */
export function Pestanas({ pestanas }: { pestanas: { id: string; titulo: string; cuenta?: number; contenido: ReactNode }[] }) {
  const [activa, setActiva] = useState(pestanas[0]?.id);
  return (
    <div>
      <div role="tablist" className="sin-barra mb-4 flex gap-1 overflow-x-auto border-b border-borde">
        {pestanas.map((p) => (
          <button
            key={p.id}
            role="tab"
            aria-selected={activa === p.id}
            onClick={() => setActiva(p.id)}
            className={cn(
              "-mb-px border-b-2 px-2.5 py-2 text-sm whitespace-nowrap transition-colors",
              activa === p.id ? "border-marca-400 text-titulo" : "border-transparent text-texto-tenue hover:text-texto",
            )}
          >
            {p.titulo}
            {p.cuenta !== undefined && p.cuenta > 0 && (
              <span className="ml-1.5 rounded-full bg-superficie-alta px-1.5 text-[11px]">{p.cuenta}</span>
            )}
          </button>
        ))}
      </div>
      {pestanas.map((p) => (
        <div key={p.id} role="tabpanel" hidden={activa !== p.id}>
          {p.contenido}
        </div>
      ))}
    </div>
  );
}
