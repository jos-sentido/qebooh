"use client";

import { useActionState } from "react";
import { guardarProyectoAsana, reintentarAsana } from "@/lib/crm/acciones";
import { BotonForm, Enviar, Mensaje } from "./ui";

type Proyecto = { gid: string; nombre: string; workspace: string };

/** Elegir el proyecto de Asana donde se crean las tareas, y reintentar pendientes. */
export function AjustesAsana({
  proyectos,
  actual,
  pendientes,
}: {
  proyectos: Proyecto[];
  actual: string | null;
  pendientes: number;
}) {
  const [estado, guardar] = useActionState(guardarProyectoAsana, undefined);
  const [estadoReintento, reintentar] = useActionState(reintentarAsana, undefined);
  const variosEspacios = new Set(proyectos.map((p) => p.workspace)).size > 1;
  return (
    <div className="space-y-4">
      <form action={guardar} className="flex flex-col gap-2 sm:flex-row sm:items-end">
        <div className="min-w-0 flex-1">
          <label className="etiqueta" htmlFor="asana-proyecto">
            Proyecto donde se crean las tareas
          </label>
          <select id="asana-proyecto" name="proyecto" defaultValue={actual ?? ""} className="campo">
            <option value="">— No sincronizar —</option>
            {proyectos.map((p) => (
              <option key={p.gid} value={p.gid}>
                {variosEspacios ? `${p.nombre} · ${p.workspace}` : p.nombre}
              </option>
            ))}
          </select>
        </div>
        <Enviar>Guardar</Enviar>
      </form>
      <Mensaje estado={estado} />
      {pendientes > 0 && (
        <form action={reintentar} className="flex flex-wrap items-center gap-3 rounded-lg border border-ambar/40 bg-ambar/10 px-3 py-2 text-sm">
          <span className="flex-1">
            {pendientes} actividad{pendientes === 1 ? "" : "es"} no llegaron a Asana.
          </span>
          <BotonForm className="boton-sec">Reintentar</BotonForm>
        </form>
      )}
      <Mensaje estado={estadoReintento} />
    </div>
  );
}
