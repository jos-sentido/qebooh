import Link from "next/link";
import { cn } from "@qebooh/ui";
import { FilaActividad } from "@/components/crm/actividades";
import { Vacio } from "@/components/crm/ui";
import { prospectosVigentes, usuarios as leerUsuarios } from "@/lib/crm/crm";
import { db } from "@/lib/crm/datos";
import { requerirUsuario } from "@/lib/crm/sesion";
import type { Actividad } from "@/lib/crm/tipos";

export const metadata = { title: "Mis actividades" };

/**
 * Bandeja de tareas estilo gestor de proyectos: lo de todos los prospectos en
 * un solo lugar, agrupado por urgencia.
 */
export default async function PaginaActividades({ searchParams }: { searchParams: Promise<{ de?: string }> }) {
  const usuario = await requerirUsuario();
  const { de } = await searchParams;
  const [actividades, usuarios, prospectos] = await Promise.all([
    db().listar("actividades"),
    leerUsuarios(),
    prospectosVigentes(),
  ]);
  const quien = de === "todos" ? null : de || usuario.id;
  const porUsuario = new Map(usuarios.map((u) => [u.id, u]));
  const porProspecto = new Map(prospectos.map((p) => [p.id, { id: p.id, empresa: p.empresa }]));

  // Las actividades de prospectos archivados salen de la bandeja.
  const mias = actividades.filter(
    (a) => !a.completada && porProspecto.has(a.prospectoId) && (!quien || a.asignadoId === quien),
  );
  const hoy = new Date();
  const finHoy = new Date(hoy);
  finHoy.setHours(23, 59, 59, 999);
  const inicioHoy = new Date(hoy);
  inicioHoy.setHours(0, 0, 0, 0);
  const finSemana = new Date(finHoy);
  finSemana.setDate(finSemana.getDate() + 7);

  const grupos: [string, Actividad[], string][] = [
    ["Vencidas", mias.filter((a) => a.vence && new Date(a.vence) < inicioHoy), "text-red-300"],
    ["Hoy", mias.filter((a) => a.vence && new Date(a.vence) >= inicioHoy && new Date(a.vence) <= finHoy), "text-ambar"],
    ["Próximos 7 días", mias.filter((a) => a.vence && new Date(a.vence) > finHoy && new Date(a.vence) <= finSemana), "text-texto"],
    ["Más adelante", mias.filter((a) => a.vence && new Date(a.vence) > finSemana), "text-texto-tenue"],
    ["Sin fecha", mias.filter((a) => !a.vence), "text-texto-tenue"],
  ];
  for (const [, lista] of grupos) lista.sort((a, b) => (a.vence ?? "").localeCompare(b.vence ?? ""));

  const recientes = actividades
    .filter((a) => a.completada && (!quien || a.asignadoId === quien))
    .sort((a, b) => (b.completadaEn ?? "").localeCompare(a.completadaEn ?? ""))
    .slice(0, 10);

  return (
    <main className="mx-auto max-w-4xl px-4 py-6 md:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-titulo">Actividades</h1>
          <p className="text-sm text-texto-tenue">{mias.length} pendientes</p>
        </div>
        <div className="flex flex-wrap gap-1 text-sm">
          {[{ id: "", nombre: "Mías" }, { id: "todos", nombre: "Todo el equipo" }, ...usuarios.filter((u) => u.id !== usuario.id)].map((u) => (
            <Link
              key={u.id || "yo"}
              href={u.id ? `/crm/actividades?de=${u.id}` : "/crm/actividades"}
              className={cn(
                "rounded-full border px-3 py-1",
                (de ?? "") === u.id ? "border-marca-400 bg-marca-500/20 text-titulo" : "border-borde text-texto-tenue hover:text-texto",
              )}
            >
              {u.nombre}
            </Link>
          ))}
        </div>
      </div>

      <div className="mt-6 space-y-6">
        {mias.length === 0 && <Vacio>Nada pendiente. Las actividades se crean desde la ficha de cada prospecto.</Vacio>}
        {grupos.map(([titulo, lista, color]) =>
          lista.length === 0 ? null : (
            <section key={titulo}>
              <h2 className={cn("mb-2 text-sm font-semibold", color)}>
                {titulo} <span className="text-texto-tenue">· {lista.length}</span>
              </h2>
              <ul className="tarjeta divide-y divide-borde/60">
                {lista.map((a) => (
                  <FilaActividad key={a.id} a={a} usuarios={porUsuario} prospecto={porProspecto.get(a.prospectoId)} editable />
                ))}
              </ul>
            </section>
          ),
        )}
        {recientes.length > 0 && (
          <section>
            <h2 className="mb-2 text-sm font-semibold text-texto-tenue">Completadas recientemente</h2>
            <ul className="tarjeta divide-y divide-borde/60">
              {recientes.map((a) => (
                <FilaActividad key={a.id} a={a} usuarios={porUsuario} prospecto={porProspecto.get(a.prospectoId)} editable />
              ))}
            </ul>
          </section>
        )}
      </div>
    </main>
  );
}
