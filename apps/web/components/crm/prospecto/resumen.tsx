"use client";

import { useState } from "react";
import { fecha } from "@/lib/crm/formato";
import type { Prospecto } from "@/lib/crm/tipos";
import { Modal } from "../ui";
import { DetallesComerciales } from "./ficha";

const RECURRENCIA = {
  unico: "Pago único",
  mensual: "Mensual",
  anual: "Anual",
} as const;

/**
 * Resumen de la ficha: sólo lectura y corto, para que la columna lateral no se
 * vuelva un formulario largo. La edición completa abre en un modal.
 */
export function Resumen({ p, editable }: { p: Prospecto; editable: boolean }) {
  const [editando, setEditando] = useState(false);
  const d = p.detalles;
  const filas: [string, string][] = (
    [
      ["Industria", d.industria],
      ["Plazas", d.plazas || p.ciudad],
      ["Formatos", d.formatos],
      ["Periodo de venta", d.periodoVenta],
      ["Recurrencia", d.recurrencia !== "unico" ? RECURRENCIA[d.recurrencia] : ""],
      ["Condiciones de pago", d.condicionesPago],
      ["Cierre estimado", d.cierreEstimado ? fecha(d.cierreEstimado) : ""],
      ["Fuente", d.fuente],
    ] as [string, string][]
  ).filter(([, v]) => Boolean(v));
  const enlaces = [
    p.correo && { href: `mailto:${p.correo}`, texto: p.correo },
    p.telefono && { href: `tel:${p.telefono}`, texto: p.telefono },
    p.sitioWeb && {
      href: p.sitioWeb.startsWith("http") ? p.sitioWeb : `https://${p.sitioWeb}`,
      texto: p.sitioWeb.replace(/^https?:\/\//, "").replace(/\/$/, ""),
    },
  ].filter((x): x is { href: string; texto: string } => Boolean(x));

  return (
    <section className="tarjeta p-4">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h3 className="text-sm font-semibold text-titulo">Datos del prospecto</h3>
        <button className="boton-chico" onClick={() => setEditando(true)}>
          {editable ? "Editar" : "Ver todo"}
        </button>
      </div>

      {enlaces.length > 0 && (
        <ul className="mb-3 space-y-1 text-sm">
          {enlaces.map((e) => (
            <li key={e.href} className="truncate">
              <a
                href={e.href}
                target={e.href.startsWith("http") ? "_blank" : undefined}
                rel="noreferrer"
                className="text-titulo hover:underline"
              >
                {e.texto}
              </a>
            </li>
          ))}
        </ul>
      )}

      {filas.length > 0 ? (
        <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1.5 text-sm">
          {filas.map(([k, v]) => (
            <div key={k} className="contents">
              <dt className="text-xs leading-5 text-texto-tenue">{k}</dt>
              <dd className="min-w-0 break-words">{v}</dd>
            </div>
          ))}
        </dl>
      ) : (
        <p className="text-sm text-texto-tenue">Sin detalles comerciales todavía.</p>
      )}

      {p.etiquetas.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-1">
          {p.etiquetas.map((e) => (
            <span key={e} className="rounded-full bg-superficie-alta px-2 py-0.5 text-[11px] text-texto-tenue">
              {e}
            </span>
          ))}
        </div>
      )}

      <Modal abierto={editando} alCerrar={() => setEditando(false)} titulo={`Datos de ${p.empresa}`} ancho="max-w-2xl">
        <DetallesComerciales p={p} editable={editable} />
      </Modal>
    </section>
  );
}
