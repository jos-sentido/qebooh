"use client";

import Link from "next/link";
import { useActionState, useEffect, useOptimistic, useRef, useState, useTransition } from "react";
import { cn } from "@qebooh/ui";
import { alternarActividad, borrarActividad, crearActividad, editarActividad } from "@/lib/crm/acciones";
import { TIPOS_ACTIVIDAD, fecha } from "@/lib/crm/formato";
import type { Actividad, UsuarioPublico } from "@/lib/crm/tipos";
import { Avatar, BotonForm, Enviar, Mensaje, Modal, Vacio } from "./ui";

const COLOR_PRIORIDAD = { alta: "text-red-300", media: "text-ambar", baja: "text-texto-tenue" } as const;

function estadoVencimiento(a: Actividad): "vencida" | "hoy" | null {
  if (!a.vence || a.completada) return null;
  const v = new Date(a.vence);
  const hoy = new Date();
  if (v.toDateString() === hoy.toDateString()) return "hoy";
  return v < hoy ? "vencida" : null;
}

/** ISO → valor de <input type="datetime-local"> en la zona del navegador. */
function aLocal(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  const dos = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${dos(d.getMonth() + 1)}-${dos(d.getDate())}T${dos(d.getHours())}:${dos(d.getMinutes())}`;
}

/** Ventana para abrir una actividad y cambiar sus datos. */
function EditarActividad({ a, usuarios, alCerrar }: { a: Actividad; usuarios: UsuarioPublico[]; alCerrar: () => void }) {
  const [estado, guardar] = useActionState(async (prev: Parameters<typeof editarActividad>[0], f: FormData) => {
    // datetime-local no trae zona: se convierte aquí, en la zona del navegador.
    const vence = String(f.get("venceLocal") ?? "");
    f.set("vence", vence ? new Date(vence).toISOString() : "");
    return editarActividad(prev, f);
  }, undefined);
  useEffect(() => {
    if (estado?.ok) alCerrar();
  }, [estado, alCerrar]);
  return (
    <form action={guardar} className="grid gap-3 sm:grid-cols-2">
      <input type="hidden" name="id" value={a.id} />
      <div className="sm:col-span-2">
        <label className="etiqueta" htmlFor={`t-${a.id}`}>Actividad</label>
        <input id={`t-${a.id}`} name="titulo" required defaultValue={a.titulo} className="campo" />
      </div>
      <div className="sm:col-span-2">
        <label className="etiqueta" htmlFor={`d-${a.id}`}>Detalle</label>
        <textarea id={`d-${a.id}`} name="descripcion" rows={3} defaultValue={a.descripcion} className="campo" />
      </div>
      <div>
        <label className="etiqueta" htmlFor={`ti-${a.id}`}>Tipo</label>
        <select id={`ti-${a.id}`} name="tipo" defaultValue={a.tipo} className="campo">
          {Object.entries(TIPOS_ACTIVIDAD).map(([v, t]) => (
            <option key={v} value={v}>{t}</option>
          ))}
        </select>
      </div>
      <div>
        <label className="etiqueta" htmlFor={`v-${a.id}`}>Vence</label>
        <input id={`v-${a.id}`} name="venceLocal" type="datetime-local" defaultValue={aLocal(a.vence)} className="campo" />
      </div>
      <div>
        <label className="etiqueta" htmlFor={`p-${a.id}`}>Prioridad</label>
        <select id={`p-${a.id}`} name="prioridad" defaultValue={a.prioridad} className="campo">
          <option value="alta">Alta</option>
          <option value="media">Media</option>
          <option value="baja">Baja</option>
        </select>
      </div>
      <div>
        <label className="etiqueta" htmlFor={`a-${a.id}`}>Asignada a</label>
        <select id={`a-${a.id}`} name="asignadoId" defaultValue={a.asignadoId} className="campo">
          {usuarios
            .filter((u) => u.activo || u.id === a.asignadoId)
            .map((u) => (
              <option key={u.id} value={u.id}>{u.nombre}</option>
            ))}
        </select>
      </div>
      <div className="flex items-center justify-between gap-3 sm:col-span-2">
        <p className="text-xs text-texto-tenue">
          {a.asana ? "Los cambios también se aplican a la tarea de Asana." : a.asanaPendiente ? "Al guardar se vuelve a intentar crearla en Asana." : ""}
        </p>
        <Enviar>Guardar</Enviar>
      </div>
      <div className="sm:col-span-2">
        <Mensaje estado={estado} />
      </div>
    </form>
  );
}

/** Fila de actividad con casilla, estilo lista de tareas. Clic en el título para abrirla. */
export function FilaActividad({
  a,
  usuarios,
  prospecto,
  borrable,
  editable,
}: {
  a: Actividad;
  usuarios: Map<string, UsuarioPublico>;
  prospecto?: { id: string; empresa: string };
  borrable?: boolean;
  /** Si se puede abrir para editar (el servidor vuelve a comprobar permisos). */
  editable?: boolean;
}) {
  const [, iniciar] = useTransition();
  const [abierta, setAbierta] = useState(false);
  const [completada, marcar] = useOptimistic(a.completada, (_: boolean, v: boolean) => v);
  const estado = estadoVencimiento(a);
  return (
    <li className="group flex items-start gap-3 px-3 py-2.5 hover:bg-superficie-alta/40">
      <button
        aria-label={completada ? "Marcar como pendiente" : "Marcar como completada"}
        onClick={() => iniciar(async () => { marcar(!completada); await alternarActividad(a.id); })}
        className={cn(
          "mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full border text-[11px] transition-colors",
          completada ? "border-emerald-400 bg-emerald-500 text-fondo" : "border-texto-tenue hover:border-emerald-400",
        )}
      >
        {completada && "✓"}
      </button>
      <div className="min-w-0 flex-1">
        <p className={cn("text-sm", completada && "text-texto-tenue line-through")}>
          {editable ? (
            <button type="button" onClick={() => setAbierta(true)} className="text-left hover:text-titulo hover:underline" title="Abrir para editar">
              {a.titulo}
            </button>
          ) : (
            a.titulo
          )}
          <span className={cn("ml-2 text-[11px]", COLOR_PRIORIDAD[a.prioridad])}>{a.prioridad !== "media" && `● ${a.prioridad}`}</span>
        </p>
        {a.descripcion && <p className="text-xs text-texto-tenue">{a.descripcion}</p>}
        <p className="mt-0.5 flex flex-wrap gap-x-3 text-xs text-texto-tenue">
          <span>{TIPOS_ACTIVIDAD[a.tipo]}</span>
          {prospecto && (
            <Link href={`/crm/prospectos/${prospecto.id}`} className="text-titulo hover:underline">{prospecto.empresa}</Link>
          )}
          {a.vence && (
            <span className={cn(estado === "vencida" && "text-red-300", estado === "hoy" && "text-ambar")}>
              {estado === "vencida" ? "Venció " : "Vence "}
              {fecha(a.vence, true)}
            </span>
          )}
          {a.asana && (
            <a href={a.asana.url} target="_blank" rel="noreferrer" className="hover:text-texto hover:underline">
              Asana ↗
            </a>
          )}
          {a.asanaPendiente && <span className="text-ambar" title="Se reintenta desde Ajustes">Sin sincronizar con Asana</span>}
        </p>
      </div>
      <Avatar usuario={usuarios.get(a.asignadoId)} tamano="sm" />
      {editable && (
        <button type="button" onClick={() => setAbierta(true)} className="boton-chico" aria-label="Editar actividad">
          Editar
        </button>
      )}
      {editable && (
        <Modal abierto={abierta} alCerrar={() => setAbierta(false)} titulo="Editar actividad">
          {abierta && <EditarActividad a={a} usuarios={[...usuarios.values()]} alCerrar={() => setAbierta(false)} />}
        </Modal>
      )}
      {borrable && (
        <form action={borrarActividad} className="opacity-0 group-hover:opacity-100">
          <input type="hidden" name="id" value={a.id} />
          <BotonForm className="boton-chico" aria-label="Borrar actividad">✕</BotonForm>
        </form>
      )}
    </li>
  );
}

export function ActividadesProspecto({
  prospectoId,
  actividades,
  usuarios,
  usuarioId,
  editable,
}: {
  prospectoId: string;
  actividades: Actividad[];
  usuarios: UsuarioPublico[];
  usuarioId: string;
  editable: boolean;
}) {
  const porId = new Map(usuarios.map((u) => [u.id, u]));
  const form = useRef<HTMLFormElement>(null);
  const [verCompletadas, setVer] = useState(false);
  const pendientes = actividades.filter((a) => !a.completada);
  const hechas = actividades.filter((a) => a.completada);

  return (
    <div className="space-y-4">
      {editable && (
        <form
          ref={form}
          action={async (f) => {
            // datetime-local no trae zona: se convierte aquí, en la zona del navegador.
            const vence = String(f.get("venceLocal") ?? "");
            if (vence) f.set("vence", new Date(vence).toISOString());
            await crearActividad(f);
            form.current?.reset();
          }}
          className="tarjeta grid gap-3 p-3 sm:grid-cols-6"
        >
          <input type="hidden" name="prospectoId" value={prospectoId} />
          <input name="titulo" required placeholder="Nueva actividad: enviar propuesta, llamar a…" className="campo sm:col-span-6" />
          <select name="tipo" className="campo sm:col-span-2">
            {Object.entries(TIPOS_ACTIVIDAD).map(([v, t]) => (
              <option key={v} value={v}>{t}</option>
            ))}
          </select>
          <input name="venceLocal" type="datetime-local" className="campo sm:col-span-2" aria-label="Vence" />
          <select name="prioridad" defaultValue="media" className="campo sm:col-span-2">
            <option value="alta">Prioridad alta</option>
            <option value="media">Prioridad media</option>
            <option value="baja">Prioridad baja</option>
          </select>
          <select name="asignadoId" defaultValue={usuarioId} className="campo sm:col-span-3">
            {usuarios.filter((u) => u.activo).map((u) => (
              <option key={u.id} value={u.id}>Asignar a {u.nombre}</option>
            ))}
          </select>
          <input name="descripcion" placeholder="Detalle (opcional)" className="campo sm:col-span-2" />
          <Enviar className="sm:col-span-1">Agregar</Enviar>
        </form>
      )}

      {pendientes.length === 0 ? (
        <Vacio>Sin actividades pendientes. Agenda la siguiente acción para que el prospecto no se enfríe.</Vacio>
      ) : (
        <ul className="tarjeta divide-y divide-borde/60">
          {pendientes.map((a) => (
            <FilaActividad key={a.id} a={a} usuarios={porId} borrable={editable} editable={editable || a.asignadoId === usuarioId} />
          ))}
        </ul>
      )}
      {hechas.length > 0 && (
        <div>
          <button className="boton-chico" onClick={() => setVer((v) => !v)}>
            {verCompletadas ? "Ocultar" : "Ver"} completadas ({hechas.length})
          </button>
          {verCompletadas && (
            <ul className="tarjeta mt-2 divide-y divide-borde/60">
              {hechas.map((a) => (
                <FilaActividad key={a.id} a={a} usuarios={porId} borrable={editable} editable={editable || a.asignadoId === usuarioId} />
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
