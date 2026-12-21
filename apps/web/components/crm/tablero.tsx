"use client";

import Link from "next/link";
import { useOptimistic, useState, useTransition } from "react";
import { cn } from "@qebooh/ui";
import { cambiarEstatus, moverProspecto } from "@/lib/crm/acciones";
import { dinero, dineroCorto, haceCuanto } from "@/lib/crm/formato";
import type { Etapa, Prospecto, UsuarioPublico } from "@/lib/crm/tipos";
import { Avatar } from "./ui";

type Movimiento = { id: string; etapaId: string; indice: number } | { id: string; fuera: true };

/**
 * Tablero tipo kanban con arrastrar y soltar nativo (HTML5). El cambio se ve
 * al instante (useOptimistic) y la acción del servidor lo confirma; si falla,
 * el tablero vuelve solo al estado real al revalidar.
 */
export function Tablero({
  etapas,
  prospectos,
  usuarios,
  pendientesPorProspecto,
}: {
  etapas: Etapa[];
  prospectos: Prospecto[];
  usuarios: UsuarioPublico[];
  pendientesPorProspecto: Record<string, number>;
}) {
  const porId = new Map(usuarios.map((u) => [u.id, u]));
  const [, iniciar] = useTransition();
  const [arrastrando, setArrastrando] = useState<string | null>(null);
  const [sobre, setSobre] = useState<{ etapaId: string; indice: number } | string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [lista, aplicar] = useOptimistic(prospectos, (actual: Prospecto[], m: Movimiento) => {
    if ("fuera" in m) return actual.filter((p) => p.id !== m.id);
    const movido = actual.find((p) => p.id === m.id);
    if (!movido) return actual;
    const resto = actual.filter((p) => p.id !== m.id);
    const columna = resto.filter((p) => p.etapaId === m.etapaId).sort((a, b) => a.orden - b.orden);
    columna.splice(m.indice, 0, { ...movido, etapaId: m.etapaId });
    const reordenada = columna.map((p, i) => ({ ...p, orden: i }));
    return [...resto.filter((p) => p.etapaId !== m.etapaId), ...reordenada];
  });

  function soltar(etapaId: string, indice: number) {
    const id = arrastrando;
    setArrastrando(null);
    setSobre(null);
    if (!id) return;
    iniciar(async () => {
      aplicar({ id, etapaId, indice });
      try {
        await moverProspecto(id, etapaId, indice);
      } catch (e) {
        setError((e as Error).message);
      }
    });
  }

  function cerrar(estatus: "ganado" | "perdido") {
    const id = arrastrando;
    setArrastrando(null);
    setSobre(null);
    if (!id) return;
    let motivo = "";
    if (estatus === "perdido") {
      const respuesta = window.prompt("¿Por qué se perdió? (precio, competencia, sin presupuesto…)");
      if (respuesta === null) return;
      motivo = respuesta;
    }
    const f = new FormData();
    f.set("id", id);
    f.set("estatus", estatus);
    f.set("motivo", motivo);
    iniciar(async () => {
      aplicar({ id, fuera: true });
      try {
        await cambiarEstatus(f);
      } catch (e) {
        setError((e as Error).message);
      }
    });
  }

  return (
    <div className="relative">
      {error && (
        <p className="mb-3 rounded-lg bg-red-500/15 px-3 py-2 text-sm text-red-300">
          {error} <button className="underline" onClick={() => setError(null)}>Cerrar</button>
        </p>
      )}
      <div className="flex gap-4 overflow-x-auto pb-24">
        {etapas.map((etapa) => {
          const columna = lista.filter((p) => p.etapaId === etapa.id).sort((a, b) => a.orden - b.orden);
          const total = columna.reduce((s, p) => s + p.detalles.valor, 0);
          return (
            <section
              key={etapa.id}
              className={cn(
                "flex w-72 shrink-0 flex-col rounded-xl border border-borde bg-superficie/60",
                arrastrando && "border-marca-500/40",
              )}
              onDragOver={(e) => {
                e.preventDefault();
                if (typeof sobre !== "object" || sobre?.etapaId !== etapa.id) setSobre({ etapaId: etapa.id, indice: columna.length });
              }}
              onDrop={(e) => {
                e.preventDefault();
                const indice = typeof sobre === "object" && sobre?.etapaId === etapa.id ? sobre.indice : columna.length;
                soltar(etapa.id, indice);
              }}
            >
              <header className="border-b border-borde px-3 py-2.5">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold">{etapa.nombre}</h3>
                  <span className="rounded-full bg-superficie-alta px-2 text-xs text-texto-tenue">{columna.length}</span>
                </div>
                <p className="mt-0.5 font-mono text-xs text-texto-tenue">
                  {dineroCorto(total)} · {etapa.probabilidad}%
                </p>
              </header>
              <ol className="flex min-h-24 flex-1 flex-col gap-2 p-2">
                {columna.map((p, i) => {
                  const responsable = porId.get(p.responsableId);
                  const pendientes = pendientesPorProspecto[p.id] ?? 0;
                  const marcador = typeof sobre === "object" && sobre?.etapaId === etapa.id && sobre.indice === i;
                  return (
                    <li
                      key={p.id}
                      draggable
                      onDragStart={(e) => {
                        e.dataTransfer.effectAllowed = "move";
                        setArrastrando(p.id);
                      }}
                      onDragEnd={() => {
                        setArrastrando(null);
                        setSobre(null);
                      }}
                      onDragOver={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        const caja = e.currentTarget.getBoundingClientRect();
                        const indice = e.clientY < caja.top + caja.height / 2 ? i : i + 1;
                        setSobre({ etapaId: etapa.id, indice });
                      }}
                      className={cn(
                        "group cursor-grab rounded-lg border border-borde bg-fondo p-3 transition active:cursor-grabbing",
                        "hover:border-marca-500/60",
                        arrastrando === p.id && "opacity-40",
                        marcador && "border-t-2 border-t-marca-400",
                      )}
                    >
                      <Link href={`/crm/prospectos/${p.id}`} className="block" draggable={false}>
                        <p className="font-medium leading-snug group-hover:text-titulo">{p.empresa}</p>
                        {p.contacto && <p className="truncate text-xs text-texto-tenue">{p.contacto}</p>}
                        <p className="mt-2 font-mono text-sm">{dinero(p.detalles.valor, p.detalles.moneda)}</p>
                        {p.etiquetas.length > 0 && (
                          <div className="mt-2 flex flex-wrap gap-1">
                            {p.etiquetas.slice(0, 3).map((t) => (
                              <span key={t} className="rounded bg-superficie-alta px-1.5 py-0.5 text-[10px] text-texto-tenue">{t}</span>
                            ))}
                          </div>
                        )}
                        <div className="mt-3 flex items-center justify-between text-[11px] text-texto-tenue">
                          <span className="flex items-center gap-1.5">
                            <Avatar usuario={responsable} tamano="sm" />
                            {p.colaboradores.length > 0 && <span>+{p.colaboradores.length}</span>}
                          </span>
                          <span className="flex items-center gap-2">
                            {pendientes > 0 && <span className="text-ambar" title="Actividades pendientes">✓ {pendientes}</span>}
                            <span>{haceCuanto(p.actualizado)}</span>
                          </span>
                        </div>
                      </Link>
                    </li>
                  );
                })}
                {columna.length === 0 && !arrastrando && (
                  <li className="rounded-lg border border-dashed border-borde p-3 text-center text-xs text-texto-tenue">
                    Arrastra un prospecto aquí
                  </li>
                )}
              </ol>
            </section>
          );
        })}
      </div>

      {/* Zonas de cierre: aparecen al arrastrar, como en los CRMs de ventas. */}
      <div
        className={cn(
          "pointer-events-none fixed inset-x-0 bottom-0 z-20 flex justify-center gap-4 p-4 transition-all md:pl-64",
          arrastrando ? "translate-y-0 opacity-100" : "translate-y-full opacity-0",
        )}
      >
        {(["ganado", "perdido"] as const).map((estatus) => (
          <div
            key={estatus}
            onDragOver={(e) => {
              e.preventDefault();
              setSobre(estatus);
            }}
            onDragLeave={() => setSobre(null)}
            onDrop={(e) => {
              e.preventDefault();
              cerrar(estatus);
            }}
            className={cn(
              "pointer-events-auto flex h-20 w-56 items-center justify-center rounded-xl border-2 border-dashed text-sm font-semibold backdrop-blur",
              estatus === "ganado" ? "border-emerald-400/60 bg-emerald-500/15 text-emerald-300" : "border-red-400/60 bg-red-500/15 text-red-300",
              sobre === estatus && "scale-105",
            )}
          >
            {estatus === "ganado" ? "Soltar para ganar" : "Soltar para perder"}
          </div>
        ))}
      </div>
    </div>
  );
}
