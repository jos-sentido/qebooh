"use client";

import Link from "next/link";
import { useState, useTransition, type ReactNode } from "react";
import { cambiarEstatus, editarCifra, moverProspecto } from "@/lib/crm/acciones";
import { ETIQUETA_ESTATUS, dinero } from "@/lib/crm/formato";
import type { Etapa, Prospecto } from "@/lib/crm/tipos";
import { BotonForm, Enviar, Insignia, Modal } from "../ui";

const COLOR = {
  abierto: "#5accea",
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
  const etapaActual = etapas[indice];
  const datos: { k: string; v: ReactNode; pie?: ReactNode }[] = [
    {
      k: "Valor",
      v: (
        <Cifra
          editable={editable}
          inicial={p.detalles.valor ? String(p.detalles.valor) : ""}
          placeholder="Ej. 450000"
          guardar={(v) => editarCifra(p.id, "valor", v)}
        >
          <span className="font-mono">
            {dinero(p.detalles.valor, p.detalles.moneda)}
            {p.detalles.recurrencia !== "unico" && (
              <span className="text-texto-tenue"> /{p.detalles.recurrencia === "mensual" ? "mes" : "año"}</span>
            )}
          </span>
        </Cifra>
      ),
    },
    {
      k: "Probabilidad",
      v: (
        <Cifra
          editable={editable && p.estatus === "abierto"}
          inicial={String(p.detalles.probabilidad)}
          placeholder="0–100"
          guardar={(v) => editarCifra(p.id, "probabilidad", v)}
        >
          <span className="font-mono">{p.detalles.probabilidad}%</span>
          <span className="text-[11px] text-texto-tenue">
            {" "}
            · {p.estatus !== "abierto" ? "cerrado" : p.detalles.probabilidadManual ? "ajustada" : "según etapa"}
          </span>
        </Cifra>
      ),
      pie:
        editable && p.estatus === "abierto" && p.detalles.probabilidadManual && etapaActual ? (
          <button
            type="button"
            disabled={pendiente}
            onClick={() => iniciar(async () => void (await editarCifra(p.id, "probabilidadEtapa")))}
            className="text-[11px] text-texto-tenue underline-offset-2 hover:text-texto hover:underline"
          >
            Usar la de la etapa ({etapaActual.probabilidad}%)
          </button>
        ) : null,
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
      {pendiente && <div className="barra-carga" />}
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
            {d.pie}
          </div>
        ))}
      </dl>

      {/* Barra de etapas: clic para mover, como el pipeline de un CRM de ventas. */}
      <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-3">
        <ol aria-busy={pendiente} className={"sin-barra flex min-w-0 flex-1 overflow-x-auto rounded-lg border border-borde text-xs" + (pendiente ? " cursor-wait opacity-60" : "")}>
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
                  <BotonForm className="boton w-full bg-emerald-600 hover:bg-emerald-500">Ganado</BotonForm>
                </form>
                <button className="boton bg-red-600/80 hover:bg-red-500" onClick={() => setPerder(true)}>
                  Perdido
                </button>
              </>
            ) : (
              <form action={cambiarEstatus}>
                <input type="hidden" name="id" value={p.id} />
                <input type="hidden" name="estatus" value="abierto" />
                <BotonForm className="boton-sec">Reabrir</BotonForm>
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

/**
 * Cifra del encabezado que se edita en su lugar: clic, escribir, Enter guarda,
 * Esc cancela. El cambio queda en la bitácora (editarCifra).
 */
function Cifra({
  editable,
  inicial,
  placeholder,
  guardar,
  children,
}: {
  editable: boolean;
  inicial: string;
  placeholder: string;
  guardar: (valor: string) => Promise<{ error?: string }>;
  children: ReactNode;
}) {
  const [editando, setEditando] = useState(false);
  const [error, setError] = useState("");
  const [pendiente, iniciar] = useTransition();
  if (!editable) return <>{children}</>;
  if (!editando)
    return (
      <button
        type="button"
        onClick={() => setEditando(true)}
        title="Clic para editar"
        className="-mx-1 max-w-full truncate rounded px-1 text-left hover:bg-superficie-alta"
      >
        {children} <span aria-hidden className="text-[11px] text-texto-tenue">✎</span>
      </button>
    );
  return (
    <form
      className="flex items-center gap-1"
      onSubmit={(e) => {
        e.preventDefault();
        const valor = String(new FormData(e.currentTarget).get("v") ?? "");
        iniciar(async () => {
          const r = await guardar(valor);
          if (r.error) setError(r.error);
          else {
            setError("");
            setEditando(false);
          }
        });
      }}
    >
      <input
        name="v"
        autoFocus
        inputMode="decimal"
        defaultValue={inicial}
        placeholder={placeholder}
        onKeyDown={(e) => e.key === "Escape" && setEditando(false)}
        aria-invalid={Boolean(error)}
        className="campo h-7 min-w-0 flex-1 px-2 py-0 font-mono text-sm"
      />
      <button disabled={pendiente} className="boton-chico">
        {pendiente ? "…" : "OK"}
      </button>
      {error && <span className="text-[11px] text-red-300">{error}</span>}
    </form>
  );
}
