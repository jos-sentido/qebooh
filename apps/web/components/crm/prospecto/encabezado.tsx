"use client";

import Link from "next/link";
import { useState, useTransition, type ReactNode } from "react";
import { cambiarEstatus, moverProspecto } from "@/lib/crm/acciones";
import { ETIQUETA_ESTATUS, dinero } from "@/lib/crm/formato";
import type { Etapa, Prospecto } from "@/lib/crm/tipos";
import { Enviar, Insignia, Modal } from "../ui";

const COLOR = {
  abierto: "#22d3ee",
  ganado: "#34d399",
  perdido: "#f87171",
} as const;

export function Encabezado({
  p,
  etapas,
  editable,
  responsable,
  siguiente,
}: {
  p: Prospecto;
  etapas: Etapa[];
  editable: boolean;
  responsable?: string;
  /** Lo próximo que toca: la actividad pendiente o la reunión más cercana. */
  siguiente?: { texto: string; cuando: string; vencido?: boolean };
}) {
  const [pendiente, iniciar] = useTransition();
  const [perder, setPerder] = useState(false);
  const indice = etapas.findIndex((e) => e.id === p.etapaId);
  const datos: { k: string; v: ReactNode }[] = [
    {
      k: "Valor",
      v: (
        <span className="font-mono">
          {dinero(p.detalles.valor, p.detalles.moneda)}
          {p.detalles.recurrencia !== "unico" && (
            <span className="text-texto-tenue"> /{p.detalles.recurrencia === "mensual" ? "mes" : "año"}</span>
          )}
        </span>
      ),
    },
    {
      k: "Probabilidad",
      v: <span className="font-mono">{p.detalles.probabilidad}%</span>,
    },
    { k: "Responsable", v: responsable ?? "—" },
    {
      k: "Siguiente paso",
      v: siguiente ? (
        <span className={siguiente.vencido ? "text-red-300" : undefined}>
          {siguiente.texto} <span className="text-texto-tenue">· {siguiente.cuando}</span>
        </span>
      ) : (
        <span className="text-texto-tenue">Nada agendado</span>
      ),
    },
  ];

  return (
    <header className="border-b border-borde bg-superficie/50 px-4 pt-4 pb-4 md:px-8">
      <Link href="/crm" className="text-xs text-texto-tenue hover:text-texto">
        ← Pipeline
      </Link>
      <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1">
        <h1 className="text-xl font-bold text-titulo sm:text-2xl">{p.empresa}</h1>
        <Insignia color={COLOR[p.estatus]}>{ETIQUETA_ESTATUS[p.estatus]}</Insignia>
      </div>
      <p className="mt-0.5 text-sm text-texto-tenue">
        {[p.contacto, p.ciudad].filter(Boolean).join(" · ") || "Sin contacto principal"}
      </p>
      {p.estatus === "perdido" && p.motivoPerdida && <p className="mt-1 text-sm text-red-300">Motivo: {p.motivoPerdida}</p>}

      <dl className="mt-4 grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-borde bg-borde text-sm lg:grid-cols-4">
        {datos.map((d) => (
          <div key={d.k} className="min-w-0 bg-superficie px-3 py-2">
            <dt className="text-[11px] text-texto-tenue">{d.k}</dt>
            <dd className="truncate">{d.v}</dd>
          </div>
        ))}
      </dl>

      {/* Barra de etapas: clic para mover, como el pipeline de un CRM de ventas. */}
      <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-3">
        <ol className="sin-barra flex min-w-0 flex-1 overflow-x-auto rounded-lg border border-borde text-xs">
          {etapas.map((e, i) => (
            <li key={e.id} className="min-w-24 flex-1">
              <button
                disabled={!editable || pendiente || p.estatus !== "abierto"}
                onClick={() => iniciar(() => moverProspecto(p.id, e.id, 0))}
                className={
                  "h-9 w-full border-r border-borde px-2 transition-colors last:border-0 disabled:cursor-default " +
                  (i < indice
                    ? "bg-marca-700/60 text-texto"
                    : i === indice
                      ? "bg-marca-500 font-semibold text-white"
                      : "text-texto-tenue hover:bg-superficie-alta")
                }
              >
                {e.nombre}
              </button>
            </li>
          ))}
        </ol>
        {editable && (
          <div className="flex gap-2 [&>*]:flex-1 sm:[&>*]:flex-none">
            {p.estatus === "abierto" ? (
              <>
                <form action={cambiarEstatus}>
                  <input type="hidden" name="id" value={p.id} />
                  <input type="hidden" name="estatus" value="ganado" />
                  <button className="boton w-full bg-emerald-600 hover:bg-emerald-500">Ganado</button>
                </form>
                <button className="boton bg-red-600/80 hover:bg-red-500" onClick={() => setPerder(true)}>
                  Perdido
                </button>
              </>
            ) : (
              <form action={cambiarEstatus}>
                <input type="hidden" name="id" value={p.id} />
                <input type="hidden" name="estatus" value="abierto" />
                <button className="boton-sec">Reabrir</button>
              </form>
            )}
          </div>
        )}
      </div>

      <Modal abierto={perder} alCerrar={() => setPerder(false)} titulo="Marcar como perdido">
        <form
          action={async (f) => {
            await cambiarEstatus(f);
            setPerder(false);
          }}
          className="space-y-4"
        >
          <input type="hidden" name="id" value={p.id} />
          <input type="hidden" name="estatus" value="perdido" />
          <div>
            <label className="etiqueta">Motivo</label>
            <select name="motivo" className="campo">
              <option>Precio</option>
              <option>Eligió a la competencia</option>
              <option>Sin presupuesto</option>
              <option>Sin respuesta</option>
              <option>Desarrollo propio</option>
              <option>No era el momento</option>
              <option>Otro</option>
            </select>
          </div>
          <p className="text-xs text-texto-tenue">Queda registrado en la bitácora y puedes reabrirlo después.</p>
          <div className="flex justify-end">
            <Enviar>Confirmar</Enviar>
          </div>
        </form>
      </Modal>
    </header>
  );
}
