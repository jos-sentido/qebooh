"use client";

import { useRef } from "react";
import { cn } from "@qebooh/ui";
import { borrarNota, crearNota } from "@/lib/crm/acciones";
import { fecha, haceCuanto } from "@/lib/crm/formato";
import type { Nota, UsuarioPublico } from "@/lib/crm/tipos";
import { Avatar, Enviar, Vacio } from "../ui";

const ETIQUETA = { nota: "Nota", llamada: "Llamada", visita: "Visita", sistema: "Sistema" } as const;

export function Bitacora({
  prospectoId,
  notas,
  usuarios,
  usuarioId,
  esAdmin,
}: {
  prospectoId: string;
  notas: Nota[];
  usuarios: UsuarioPublico[];
  usuarioId: string;
  esAdmin: boolean;
}) {
  const porId = new Map(usuarios.map((u) => [u.id, u]));
  const form = useRef<HTMLFormElement>(null);

  return (
    <div className="space-y-5">
      <form
        ref={form}
        action={async (f) => {
          await crearNota(f);
          form.current?.reset();
        }}
        className="tarjeta p-3"
      >
        <input type="hidden" name="prospectoId" value={prospectoId} />
        <textarea
          name="texto"
          rows={3}
          required
          placeholder="Escribe una nota, el resumen de una llamada o de una visita…"
          className="campo resize-y border-0 bg-transparent px-1 focus:ring-0"
        />
        <div className="mt-2 flex items-center justify-between gap-2 border-t border-borde pt-2">
          <select name="tipo" className="campo w-auto">
            <option value="nota">Nota</option>
            <option value="llamada">Llamada</option>
            <option value="visita">Visita</option>
          </select>
          <Enviar>Agregar a la bitácora</Enviar>
        </div>
      </form>

      {notas.length === 0 ? (
        <Vacio>La bitácora registra notas del equipo y cada cambio del prospecto.</Vacio>
      ) : (
        <ol className="relative space-y-4 border-l border-borde pl-5">
          {notas.map((n) => {
            const autor = porId.get(n.autorId);
            const sistema = n.tipo === "sistema";
            return (
              <li key={n.id} className="relative">
                <span
                  aria-hidden
                  className={cn(
                    "absolute top-1.5 -left-[25px] size-2.5 rounded-full ring-4 ring-fondo",
                    sistema ? "bg-borde" : "bg-marca-400",
                  )}
                />
                {sistema ? (
                  <p className="text-sm text-texto-tenue">
                    <span className="text-texto">{autor?.nombre ?? "Alguien"}</span> {n.texto.charAt(0).toLowerCase() + n.texto.slice(1)}
                    <span className="ml-2 text-xs" title={fecha(n.creado, true)}>{haceCuanto(n.creado)}</span>
                  </p>
                ) : (
                  <div className="tarjeta p-3">
                    <div className="mb-1.5 flex items-center gap-2 text-xs text-texto-tenue">
                      <Avatar usuario={autor} tamano="sm" />
                      <span className="text-texto">{autor?.nombre}</span>
                      <span className="rounded bg-superficie-alta px-1.5">{ETIQUETA[n.tipo]}</span>
                      <span title={fecha(n.creado, true)}>{haceCuanto(n.creado)}</span>
                      {(n.autorId === usuarioId || esAdmin) && (
                        <form action={borrarNota} className="ml-auto">
                          <input type="hidden" name="id" value={n.id} />
                          <button className="boton-chico" onClick={(e) => !confirm("¿Borrar esta nota?") && e.preventDefault()}>
                            Borrar
                          </button>
                        </form>
                      )}
                    </div>
                    <p className="text-sm whitespace-pre-wrap">{n.texto}</p>
                  </div>
                )}
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}
