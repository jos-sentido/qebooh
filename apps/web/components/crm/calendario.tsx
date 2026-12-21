"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { cn } from "@qebooh/ui";
import type { Reunion, UsuarioPublico } from "@/lib/crm/tipos";
import { FormReunion, TarjetaReunion } from "./reuniones";
import { Avatar, Modal } from "./ui";

type Vista = "mes" | "semana" | "agenda";
const DIAS = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"];

function inicioDia(d: Date): Date {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}
/** Semanas que empiezan en lunes. */
function inicioSemana(d: Date): Date {
  const x = inicioDia(d);
  x.setDate(x.getDate() - ((x.getDay() + 6) % 7));
  return x;
}
function sumarDias(d: Date, n: number): Date {
  const x = new Date(d);
  x.setDate(x.getDate() + n);
  return x;
}
const mismoDia = (a: Date, b: Date) => a.toDateString() === b.toDateString();
const horaCorta = (iso: string) => new Date(iso).toLocaleTimeString("es-MX", { hour: "2-digit", minute: "2-digit" });

/**
 * Calendario del equipo: todas las reuniones de todos, con filtro por persona.
 * Corre en el navegador para mostrar cada cita en la zona horaria de quien mira.
 */
export function Calendario({
  reuniones,
  usuarios,
  prospectos,
  usuarioId,
  editables,
}: {
  reuniones: Reunion[];
  usuarios: UsuarioPublico[];
  prospectos: { id: string; empresa: string; correo: string }[];
  usuarioId: string;
  editables: string[];
}) {
  const [vista, setVista] = useState<Vista>("mes");
  const [ancla, setAncla] = useState(() => new Date());
  const [ocultos, setOcultos] = useState<Set<string>>(new Set());
  const [modalidad, setModalidad] = useState<"todas" | "virtual" | "presencial">("todas");
  const [verCanceladas, setVerCanceladas] = useState(false);
  const [detalle, setDetalle] = useState<Reunion | null>(null);
  const [nueva, setNueva] = useState(false);
  const [prospectoNuevo, setProspectoNuevo] = useState("");

  const porUsuario = new Map(usuarios.map((u) => [u.id, u]));
  const porProspecto = new Map(prospectos.map((p) => [p.id, p]));
  const hoy = new Date();

  const visibles = useMemo(
    () =>
      reuniones
        .filter(
          (r) =>
            (verCanceladas || r.estado !== "cancelada") &&
            (modalidad === "todas" || r.modalidad === modalidad) &&
            r.participantes.some((p) => !ocultos.has(p)),
        )
        .sort((a, b) => a.inicio.localeCompare(b.inicio)),
    [reuniones, ocultos, modalidad, verCanceladas],
  );
  const delDia = (d: Date) => visibles.filter((r) => mismoDia(new Date(r.inicio), d));
  const color = (r: Reunion) => porUsuario.get(r.organizadorId)?.color ?? "#9c60f0";

  function mover(n: number) {
    const d = new Date(ancla);
    if (vista === "mes") d.setMonth(d.getMonth() + n);
    else d.setDate(d.getDate() + n * 7);
    setAncla(d);
  }

  const titulo =
    vista === "mes"
      ? ancla.toLocaleDateString("es-MX", { month: "long", year: "numeric" })
      : vista === "semana"
        ? `Semana del ${inicioSemana(ancla).toLocaleDateString("es-MX", { day: "numeric", month: "long" })}`
        : "Próximas reuniones";

  function Evento({ r, compacto }: { r: Reunion; compacto?: boolean }) {
    return (
      <button
        onClick={() => setDetalle(r)}
        className={cn(
          "w-full truncate rounded px-1.5 py-0.5 text-left text-[11px] leading-tight transition hover:brightness-125",
          r.estado === "cancelada" && "line-through opacity-50",
        )}
        style={{ backgroundColor: `${color(r)}26`, color: color(r), borderLeft: `3px solid ${color(r)}` }}
        title={`${r.titulo} · ${porProspecto.get(r.prospectoId)?.empresa ?? ""}`}
      >
        {horaCorta(r.inicio)} {r.modalidad === "virtual" ? "◉" : "📍"} {compacto ? porProspecto.get(r.prospectoId)?.empresa ?? r.titulo : r.titulo}
      </button>
    );
  }

  return (
    <div>
      <div className="flex flex-wrap items-center gap-2">
        <button className="boton-sec" onClick={() => setAncla(new Date())}>Hoy</button>
        <button className="boton-sec px-2.5" onClick={() => mover(-1)} aria-label="Anterior">‹</button>
        <button className="boton-sec px-2.5" onClick={() => mover(1)} aria-label="Siguiente">›</button>
        <h2 className="ml-2 text-lg font-semibold first-letter:uppercase">{titulo}</h2>
        <div className="ml-auto flex rounded-lg border border-borde p-0.5 text-sm">
          {(["mes", "semana", "agenda"] as const).map((v) => (
            <button
              key={v}
              onClick={() => setVista(v)}
              className={cn("rounded-md px-3 py-1 capitalize", vista === v ? "bg-marca-500 text-white" : "text-texto-tenue")}
            >
              {v}
            </button>
          ))}
        </div>
        <button className="boton" onClick={() => setNueva(true)}>+ Reunión</button>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2 text-sm">
        {usuarios.filter((u) => u.activo).map((u) => {
          const activo = !ocultos.has(u.id);
          return (
            <button
              key={u.id}
              onClick={() =>
                setOcultos((s) => {
                  const n = new Set(s);
                  if (n.has(u.id)) n.delete(u.id);
                  else n.add(u.id);
                  return n;
                })
              }
              className={cn("flex items-center gap-2 rounded-full border py-0.5 pr-3 pl-0.5 transition", activo ? "border-borde" : "border-transparent opacity-40")}
            >
              <Avatar usuario={u} tamano="sm" />
              {u.nombre}
            </button>
          );
        })}
        <select value={modalidad} onChange={(e) => setModalidad(e.target.value as typeof modalidad)} className="campo ml-auto w-auto">
          <option value="todas">Virtuales y presenciales</option>
          <option value="virtual">Sólo virtuales</option>
          <option value="presencial">Sólo presenciales</option>
        </select>
        <label className="flex items-center gap-1.5 text-xs text-texto-tenue">
          <input type="checkbox" checked={verCanceladas} onChange={(e) => setVerCanceladas(e.target.checked)} className="accent-marca-500" />
          Canceladas
        </label>
      </div>

      <div className="mt-4">
        {vista === "mes" && (() => {
          const primero = new Date(ancla.getFullYear(), ancla.getMonth(), 1);
          const inicio = inicioSemana(primero);
          const dias = Array.from({ length: 42 }, (_, i) => sumarDias(inicio, i));
          return (
            <div className="tarjeta overflow-hidden">
              <div className="grid grid-cols-7 border-b border-borde text-center text-xs text-texto-tenue">
                {DIAS.map((d) => <div key={d} className="py-2">{d}</div>)}
              </div>
              <div className="grid grid-cols-7">
                {dias.map((d) => {
                  const eventos = delDia(d);
                  const fuera = d.getMonth() !== ancla.getMonth();
                  return (
                    <div key={d.toISOString()} className={cn("min-h-24 border-r border-b border-borde/60 p-1 md:min-h-28", fuera && "bg-fondo/40")}>
                      <span
                        className={cn(
                          "mb-1 inline-flex size-6 items-center justify-center rounded-full text-xs",
                          mismoDia(d, hoy) ? "bg-marca-500 font-semibold text-white" : fuera ? "text-texto-tenue/50" : "text-texto-tenue",
                        )}
                      >
                        {d.getDate()}
                      </span>
                      <div className="space-y-0.5">
                        {eventos.slice(0, 3).map((r) => <Evento key={r.id} r={r} compacto />)}
                        {eventos.length > 3 && (
                          <button className="px-1 text-[11px] text-texto-tenue" onClick={() => { setAncla(d); setVista("semana"); }}>
                            +{eventos.length - 3} más
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })()}

        {vista === "semana" && (() => {
          const inicio = inicioSemana(ancla);
          const dias = Array.from({ length: 7 }, (_, i) => sumarDias(inicio, i));
          const horas = Array.from({ length: 14 }, (_, i) => i + 7); // 7:00 a 20:00
          const ALTO = 48;
          return (
            <div className="tarjeta overflow-x-auto">
              <div className="grid min-w-[760px] grid-cols-[56px_repeat(7,1fr)]">
                <div />
                {dias.map((d) => (
                  <div key={d.toISOString()} className={cn("border-b border-l border-borde py-2 text-center text-xs", mismoDia(d, hoy) ? "text-titulo" : "text-texto-tenue")}>
                    {DIAS[(d.getDay() + 6) % 7]} <span className="text-base font-semibold">{d.getDate()}</span>
                  </div>
                ))}
                <div>
                  {horas.map((h) => (
                    <div key={h} style={{ height: ALTO }} className="pr-2 text-right text-[11px] text-texto-tenue">{h}:00</div>
                  ))}
                </div>
                {dias.map((d) => (
                  <div key={d.toISOString()} className="relative border-l border-borde" style={{ height: ALTO * horas.length }}>
                    {horas.map((h) => <div key={h} style={{ height: ALTO }} className="border-b border-borde/40" />)}
                    {delDia(d).map((r) => {
                      const i = new Date(r.inicio);
                      const f = new Date(r.fin);
                      const top = Math.max(0, (i.getHours() + i.getMinutes() / 60 - 7) * ALTO);
                      const alto = Math.max(22, ((f.getTime() - i.getTime()) / 3600000) * ALTO - 2);
                      return (
                        <button
                          key={r.id}
                          onClick={() => setDetalle(r)}
                          className={cn("absolute inset-x-1 overflow-hidden rounded-md px-1.5 py-1 text-left text-[11px] leading-tight hover:brightness-125", r.estado === "cancelada" && "line-through opacity-50")}
                          style={{ top, height: alto, backgroundColor: `${color(r)}30`, color: color(r), borderLeft: `3px solid ${color(r)}` }}
                        >
                          <p className="font-semibold">{horaCorta(r.inicio)} {r.modalidad === "virtual" ? "◉" : "📍"}</p>
                          <p className="truncate">{porProspecto.get(r.prospectoId)?.empresa}</p>
                          <p className="truncate opacity-80">{r.titulo}</p>
                        </button>
                      );
                    })}
                  </div>
                ))}
              </div>
            </div>
          );
        })()}

        {vista === "agenda" && (() => {
          const futuras = visibles.filter((r) => new Date(r.fin) >= inicioDia(hoy));
          if (futuras.length === 0) return <p className="text-sm text-texto-tenue">Sin reuniones próximas.</p>;
          const grupos = new Map<string, Reunion[]>();
          for (const r of futuras) {
            const k = inicioDia(new Date(r.inicio)).toISOString();
            grupos.set(k, [...(grupos.get(k) ?? []), r]);
          }
          return (
            <div className="space-y-5">
              {[...grupos].map(([dia, lista]) => (
                <section key={dia}>
                  <h3 className="mb-2 text-sm font-semibold text-texto-tenue first-letter:uppercase">
                    {new Date(dia).toLocaleDateString("es-MX", { weekday: "long", day: "numeric", month: "long" })}
                  </h3>
                  <ul className="tarjeta divide-y divide-borde/60">
                    {lista.map((r) => (
                      <li key={r.id}>
                        <button onClick={() => setDetalle(r)} className="flex w-full items-center gap-4 px-4 py-3 text-left hover:bg-superficie-alta/40">
                          <span className="w-24 shrink-0 font-mono text-sm">{horaCorta(r.inicio)}–{horaCorta(r.fin)}</span>
                          <span className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: color(r) }} />
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-sm">{r.titulo}</span>
                            <span className="block truncate text-xs text-texto-tenue">
                              {porProspecto.get(r.prospectoId)?.empresa} · {r.modalidad === "virtual" ? r.plataforma || "Virtual" : r.lugar || "Presencial"}
                            </span>
                          </span>
                          <span className="flex -space-x-1.5">
                            {r.participantes.map((p) => <Avatar key={p} usuario={porUsuario.get(p)} tamano="sm" />)}
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                </section>
              ))}
            </div>
          );
        })()}
      </div>

      <Modal abierto={!!detalle} alCerrar={() => setDetalle(null)} titulo={detalle ? porProspecto.get(detalle.prospectoId)?.empresa ?? "Reunión" : ""}>
        {detalle && (
          <div className="space-y-3">
            <ul>
              <TarjetaReunion r={detalle} usuarios={usuarios} editable={editables.includes(detalle.prospectoId)} />
            </ul>
            <Link href={`/crm/prospectos/${detalle.prospectoId}`} className="boton-sec w-full">Abrir prospecto</Link>
          </div>
        )}
      </Modal>

      <Modal abierto={nueva} alCerrar={() => { setNueva(false); setProspectoNuevo(""); }} titulo="Nueva reunión" ancho="max-w-2xl">
        <div className="mb-4">
          <label className="etiqueta">Prospecto</label>
          <select value={prospectoNuevo} onChange={(e) => setProspectoNuevo(e.target.value)} className="campo">
            <option value="">Elige un prospecto…</option>
            {prospectos.filter((p) => editables.includes(p.id)).map((p) => (
              <option key={p.id} value={p.id}>{p.empresa}</option>
            ))}
          </select>
        </div>
        {prospectoNuevo && (
          <FormReunion
            key={prospectoNuevo}
            prospectoId={prospectoNuevo}
            empresa={porProspecto.get(prospectoNuevo)?.empresa ?? ""}
            correoProspecto={porProspecto.get(prospectoNuevo)?.correo}
            usuarios={usuarios}
            usuarioId={usuarioId}
            alTerminar={() => {
              setNueva(false);
              setProspectoNuevo("");
            }}
          />
        )}
      </Modal>
    </div>
  );
}
