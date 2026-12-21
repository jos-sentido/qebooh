"use client";

import { useActionState, useEffect, useState } from "react";
import { cn } from "@qebooh/ui";
import { estadoReunion, guardarReunion } from "@/lib/crm/acciones";
import type { Reunion, UsuarioPublico } from "@/lib/crm/tipos";
import { Avatar, Enviar, Insignia, Mensaje, Vacio } from "./ui";

const PLATAFORMAS = ["Google Meet", "Zoom", "Microsoft Teams", "Jitsi Meet", "Otra"];

/** `datetime-local` espera hora local sin zona: `2026-11-06T10:30`. */
function aLocal(iso: string): string {
  const d = new Date(iso);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}

function siguienteHora(): Date {
  const d = new Date();
  d.setHours(d.getHours() + 1, 0, 0, 0);
  return d;
}

/** Enlace para agregar el evento a Google Calendar sin integración ni API. */
export function enlaceGoogle(r: Reunion, correos: string[]): string {
  const f = (iso: string) => iso.replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: r.titulo,
    dates: `${f(r.inicio)}/${f(r.fin)}`,
    details: [r.descripcion, r.enlace && `Enlace: ${r.enlace}`].filter(Boolean).join("\n\n"),
    location: r.modalidad === "virtual" ? r.enlace : r.lugar,
    add: correos.join(","),
  });
  return `https://calendar.google.com/calendar/render?${params}`;
}

export function horario(r: Reunion): string {
  const i = new Date(r.inicio);
  const dia = i.toLocaleDateString("es-MX", { weekday: "short", day: "numeric", month: "short" });
  const h = (d: Date) => d.toLocaleTimeString("es-MX", { hour: "2-digit", minute: "2-digit" });
  return `${dia} · ${h(i)}–${h(new Date(r.fin))}`;
}

export function FormReunion({
  prospectoId,
  empresa,
  usuarios,
  usuarioId,
  correoProspecto,
  reunion,
  alTerminar,
}: {
  prospectoId: string;
  empresa: string;
  usuarios: UsuarioPublico[];
  usuarioId: string;
  correoProspecto?: string;
  reunion?: Reunion;
  alTerminar?: () => void;
}) {
  const [estado, accion] = useActionState(guardarReunion, undefined);
  const [modalidad, setModalidad] = useState(reunion?.modalidad ?? "virtual");
  const [plataforma, setPlataforma] = useState(reunion?.plataforma || "Google Meet");
  const [enlace, setEnlace] = useState(reunion?.enlace ?? "");
  const [lugar, setLugar] = useState(reunion?.lugar ?? "");
  const inicio0 = reunion ? new Date(reunion.inicio) : siguienteHora();
  const [inicio, setInicio] = useState(aLocal(inicio0.toISOString()));
  const [fin, setFin] = useState(aLocal(reunion?.fin ?? new Date(inicio0.getTime() + 3600000).toISOString()));

  // Al guardar bien, quien abrió el formulario lo cierra.
  useEffect(() => {
    if (estado?.ok) alTerminar?.();
  }, [estado, alTerminar]);

  return (
    <form
      action={async (f) => {
        // Se manda en ISO con la zona del navegador: el servidor corre en UTC.
        f.set("inicio", new Date(inicio).toISOString());
        f.set("fin", new Date(fin).toISOString());
        accion(f);
      }}
      className="grid gap-4 sm:grid-cols-2"
    >
      <input type="hidden" name="prospectoId" value={prospectoId} />
      {reunion && <input type="hidden" name="reunionId" value={reunion.id} />}
      <input type="hidden" name="modalidad" value={modalidad} />
      <div className="sm:col-span-2">
        <label className="etiqueta">Título</label>
        <input name="titulo" defaultValue={reunion?.titulo ?? `Reunión con ${empresa}`} className="campo" />
      </div>
      <div className="flex rounded-lg border border-borde p-0.5 text-sm sm:col-span-2">
        {(["virtual", "presencial"] as const).map((m) => (
          <button
            key={m}
            type="button"
            onClick={() => setModalidad(m)}
            className={cn("flex-1 rounded-md py-1.5 capitalize", modalidad === m ? "bg-marca-500 text-white" : "text-texto-tenue")}
          >
            {m === "virtual" ? "Virtual" : "Presencial"}
          </button>
        ))}
      </div>
      <div>
        <label className="etiqueta">Inicio</label>
        <input
          type="datetime-local"
          required
          value={inicio}
          onChange={(e) => {
            const dur = new Date(fin).getTime() - new Date(inicio).getTime();
            setInicio(e.target.value);
            if (e.target.value) setFin(aLocal(new Date(new Date(e.target.value).getTime() + Math.max(dur, 1800000)).toISOString()));
          }}
          className="campo"
        />
      </div>
      <div>
        <label className="etiqueta">Fin</label>
        <input type="datetime-local" required value={fin} onChange={(e) => setFin(e.target.value)} className="campo" />
      </div>

      {modalidad === "virtual" ? (
        <>
          <div>
            <label className="etiqueta">Plataforma</label>
            <select name="plataforma" value={plataforma} onChange={(e) => setPlataforma(e.target.value)} className="campo">
              {PLATAFORMAS.map((p) => (
                <option key={p}>{p}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="etiqueta">Enlace de la videollamada</label>
            <input name="enlace" type="url" value={enlace} onChange={(e) => setEnlace(e.target.value)} placeholder="https://…" className="campo" />
          </div>
          <p className="-mt-2 flex flex-wrap gap-3 text-xs text-texto-tenue sm:col-span-2">
            {plataforma === "Google Meet" && (
              <a href="https://meet.google.com/new" target="_blank" rel="noreferrer" className="text-titulo underline">
                Crear sala de Meet ↗
              </a>
            )}
            {plataforma === "Zoom" && (
              <a href="https://zoom.us/meeting/schedule" target="_blank" rel="noreferrer" className="text-titulo underline">
                Programar en Zoom ↗
              </a>
            )}
            <button
              type="button"
              className="text-titulo underline"
              onClick={() => {
                setPlataforma("Jitsi Meet");
                setEnlace(`https://meet.jit.si/QEB-${empresa.replace(/[^a-z0-9]/gi, "").slice(0, 20)}-${crypto.randomUUID().slice(0, 8)}`);
              }}
            >
              Generar enlace Jitsi al instante
            </button>
          </p>
        </>
      ) : (
        <div className="sm:col-span-2">
          <label className="etiqueta">Dirección</label>
          <input name="lugar" value={lugar} onChange={(e) => setLugar(e.target.value)} placeholder="Calle, número, colonia, ciudad" className="campo" />
          {lugar && (
            <a
              href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(lugar)}`}
              target="_blank"
              rel="noreferrer"
              className="mt-1 inline-block text-xs text-titulo underline"
            >
              Ver en Google Maps ↗
            </a>
          )}
        </div>
      )}

      <fieldset className="sm:col-span-2">
        <legend className="etiqueta">Participantes del equipo</legend>
        <div className="flex flex-wrap gap-2">
          {usuarios.filter((u) => u.activo).map((u) => (
            <label key={u.id} className="flex cursor-pointer items-center gap-2 rounded-full border border-borde py-1 pr-3 pl-1 text-sm has-checked:border-marca-400 has-checked:bg-marca-500/15">
              <input
                type="checkbox"
                name="participantes"
                value={u.id}
                defaultChecked={reunion ? reunion.participantes.includes(u.id) : u.id === usuarioId}
                className="sr-only"
              />
              <Avatar usuario={u} tamano="sm" />
              {u.nombre}
            </label>
          ))}
        </div>
      </fieldset>
      <div className="sm:col-span-2">
        <label className="etiqueta">Invitados externos (correos)</label>
        <input
          name="invitados"
          defaultValue={reunion ? reunion.invitados.join(", ") : (correoProspecto ?? "")}
          placeholder="contacto@empresa.com, otro@empresa.com"
          className="campo"
        />
      </div>
      <div className="sm:col-span-2">
        <label className="etiqueta">Agenda / notas</label>
        <textarea name="descripcion" rows={2} defaultValue={reunion?.descripcion} className="campo" />
      </div>
      <div className="flex items-center justify-between gap-3 sm:col-span-2">
        <Mensaje estado={estado} />
        <Enviar className="ml-auto">{reunion ? "Guardar cambios" : "Agendar reunión"}</Enviar>
      </div>
    </form>
  );
}

const COLOR_ESTADO = { programada: "#22d3ee", realizada: "#34d399", cancelada: "#9a9ab5" } as const;

export function TarjetaReunion({
  r,
  usuarios,
  editable,
  alEditar,
}: {
  r: Reunion;
  usuarios: UsuarioPublico[];
  editable: boolean;
  alEditar?: () => void;
}) {
  const participantes = usuarios.filter((u) => r.participantes.includes(u.id));
  const futura = new Date(r.fin) > new Date();
  return (
    <li className="tarjeta p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="font-medium">{r.titulo}</p>
          <p className="text-sm text-texto-tenue">{horario(r)}</p>
        </div>
        <div className="flex gap-1.5">
          <Insignia>{r.modalidad === "virtual" ? `Virtual · ${r.plataforma || "videollamada"}` : "Presencial"}</Insignia>
          <Insignia color={COLOR_ESTADO[r.estado]}>{r.estado}</Insignia>
        </div>
      </div>
      {r.modalidad === "virtual" && r.enlace && (
        <a href={r.enlace} target="_blank" rel="noreferrer" className="boton mt-3 h-8 text-xs">
          Unirse a la videollamada ↗
        </a>
      )}
      {r.modalidad === "presencial" && r.lugar && (
        <a
          href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(r.lugar)}`}
          target="_blank"
          rel="noreferrer"
          className="mt-2 block text-sm text-titulo hover:underline"
        >
          📍 {r.lugar}
        </a>
      )}
      {r.descripcion && <p className="mt-2 text-sm whitespace-pre-wrap text-texto-tenue">{r.descripcion}</p>}
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <span className="flex -space-x-1.5">
          {participantes.map((u) => (
            <Avatar key={u.id} usuario={u} tamano="sm" />
          ))}
        </span>
        {r.invitados.length > 0 && <span className="text-xs text-texto-tenue">+ {r.invitados.join(", ")}</span>}
      </div>
      <div className="mt-3 flex flex-wrap gap-1 border-t border-borde pt-2">
        <a href={enlaceGoogle(r, [...participantes.map((u) => u.correo), ...r.invitados])} target="_blank" rel="noreferrer" className="boton-chico">
          + Google Calendar
        </a>
        <a href={`/crm/api/reuniones/${r.id}`} className="boton-chico">Descargar .ics</a>
        {editable && r.estado === "programada" && (
          <>
            {alEditar && <button className="boton-chico" onClick={alEditar}>Editar</button>}
            {!futura && (
              <form action={estadoReunion}>
                <input type="hidden" name="id" value={r.id} />
                <input type="hidden" name="estado" value="realizada" />
                <button className="boton-chico">Marcar realizada</button>
              </form>
            )}
            <form action={estadoReunion}>
              <input type="hidden" name="id" value={r.id} />
              <input type="hidden" name="estado" value="cancelada" />
              <button className="boton-chico" onClick={(e) => !confirm("¿Cancelar la reunión?") && e.preventDefault()}>
                Cancelar
              </button>
            </form>
          </>
        )}
      </div>
    </li>
  );
}

export function ReunionesProspecto(props: {
  prospectoId: string;
  empresa: string;
  correoProspecto: string;
  reuniones: Reunion[];
  usuarios: UsuarioPublico[];
  usuarioId: string;
  editable: boolean;
}) {
  const [editando, setEditando] = useState<Reunion | null>(null);
  const [nueva, setNueva] = useState(false);
  const proximas = props.reuniones.filter((r) => new Date(r.fin) >= new Date()).sort((a, b) => a.inicio.localeCompare(b.inicio));
  const pasadas = props.reuniones.filter((r) => new Date(r.fin) < new Date()).sort((a, b) => b.inicio.localeCompare(a.inicio));

  return (
    <div className="space-y-5">
      {props.editable && !nueva && !editando && (
        <button className="boton" onClick={() => setNueva(true)}>+ Agendar reunión</button>
      )}
      {(nueva || editando) && (
        <div className="tarjeta p-4">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="font-semibold text-titulo">{editando ? "Editar reunión" : "Nueva reunión"}</h3>
            <button className="boton-chico" onClick={() => { setNueva(false); setEditando(null); }}>Cerrar</button>
          </div>
          <FormReunion
            key={editando?.id ?? "nueva"}
            {...props}
            reunion={editando ?? undefined}
            alTerminar={() => {
              setEditando(null);
              setNueva(false);
            }}
          />
        </div>
      )}
      <section>
        <h3 className="mb-2 text-sm font-semibold text-texto-tenue">Próximas</h3>
        {proximas.length === 0 ? (
          <Vacio>Sin reuniones próximas.</Vacio>
        ) : (
          <ul className="space-y-3">
            {proximas.map((r) => (
              <TarjetaReunion key={r.id} r={r} usuarios={props.usuarios} editable={props.editable} alEditar={() => setEditando(r)} />
            ))}
          </ul>
        )}
      </section>
      {pasadas.length > 0 && (
        <section>
          <h3 className="mb-2 text-sm font-semibold text-texto-tenue">Anteriores</h3>
          <ul className="space-y-3">
            {pasadas.map((r) => (
              <TarjetaReunion key={r.id} r={r} usuarios={props.usuarios} editable={props.editable} />
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
