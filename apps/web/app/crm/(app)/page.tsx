import Link from "next/link";
import { cn } from "@qebooh/ui";
import { NuevoProspecto } from "@/components/crm/nuevo-prospecto";
import { Tablero } from "@/components/crm/tablero";
import { Avatar, Insignia, Vacio } from "@/components/crm/ui";
import { etapas as leerEtapas, ponderado, usuarios as leerUsuarios } from "@/lib/crm/crm";
import { db } from "@/lib/crm/datos";
import { leerRegistros, moverNotasComerciales, sincronizarPresentacion } from "@/lib/crm/presentacion";
import { ETIQUETA_ESTATUS, dinero, fecha } from "@/lib/crm/formato";
import { requerirUsuario } from "@/lib/crm/sesion";
import type { Estatus } from "@/lib/crm/tipos";

export const metadata = { title: "Pipeline" };

type Filtros = { vista?: string; q?: string; resp?: string; estatus?: string };

const COLOR_ESTATUS: Record<Estatus, string> = { abierto: "#5accea", ganado: "#34d399", perdido: "#f87171" };

export default async function Pipeline({ searchParams }: { searchParams: Promise<Filtros> }) {
  const usuario = await requerirUsuario();
  const filtros = await searchParams;
  // Todo se lee en paralelo; luego los prospectos registrados desde la
  // presentación entran aquí (y sólo si entró alguno se vuelve a leer la lista).
  const [etapas, usuarios, leidos, actividades, registros] = await Promise.all([
    leerEtapas(),
    leerUsuarios(),
    db().listar("prospectos"),
    db().listar("actividades"),
    leerRegistros(),
  ]);
  const nuevos = await sincronizarPresentacion(registros, leidos);
  const guardados = nuevos > 0 ? await db().listar("prospectos") : leidos;
  await moverNotasComerciales(guardados);
  const archivados = guardados.filter((p) => p.archivado);
  const todos = guardados.filter((p) => !p.archivado);
  const porUsuario = new Map(usuarios.map((u) => [u.id, u]));
  const porEtapa = new Map(etapas.map((e) => [e.id, e]));

  const estatus = (filtros.estatus ?? "abierto") as Estatus | "todos" | "archivados";
  // El tablero sólo tiene sentido con prospectos abiertos; ganados y perdidos se ven en lista.
  const vista = filtros.vista === "lista" || estatus !== "abierto" ? "lista" : "tablero";
  const q = (filtros.q ?? "").toLowerCase();
  const resp = filtros.resp === "yo" ? usuario.id : filtros.resp;

  const prospectos = (estatus === "archivados" ? archivados : todos).filter(
    (p) =>
      (estatus === "todos" || estatus === "archivados" || p.estatus === estatus) &&
      (!resp || p.responsableId === resp || p.colaboradores.includes(resp)) &&
      (!q || [p.empresa, p.contacto, p.correo, p.ciudad, ...p.etiquetas].join(" ").toLowerCase().includes(q)),
  );

  const pendientes: Record<string, number> = {};
  for (const a of actividades) if (!a.completada) pendientes[a.prospectoId] = (pendientes[a.prospectoId] ?? 0) + 1;

  // Indicadores: el pipeline abierto se reporta aparte de lo ganado (sólo lo ganado es venta).
  const abiertos = todos.filter((p) => p.estatus === "abierto");
  const inicioMes = new Date();
  inicioMes.setDate(1);
  inicioMes.setHours(0, 0, 0, 0);
  const ganadosMes = todos.filter((p) => p.estatus === "ganado" && p.cerrado && new Date(p.cerrado) >= inicioMes);
  const cerrados = todos.filter((p) => p.estatus !== "abierto");
  const tasa = cerrados.length ? Math.round((cerrados.filter((p) => p.estatus === "ganado").length / cerrados.length) * 100) : null;

  const enlace = (cambios: Filtros) => {
    const params = new URLSearchParams(
      Object.entries({ ...filtros, ...cambios }).filter(([, v]) => v) as [string, string][],
    );
    const s = params.toString();
    return s ? `/crm?${s}` : "/crm";
  };

  return (
    <main className="px-4 py-6 md:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-titulo">Pipeline</h1>
          <p className="text-sm text-texto-tenue">Prospección y seguimiento comercial</p>
        </div>
        <NuevoProspecto etapas={etapas} usuarios={usuarios} usuarioId={usuario.id} />
      </div>

      <dl className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          ["Pipeline abierto", dinero(abiertos.reduce((s, p) => s + p.detalles.valor, 0)), `${abiertos.length} prospectos`],
          ["Pronóstico ponderado", dinero(abiertos.reduce((s, p) => s + ponderado(p), 0)), "valor × probabilidad"],
          ["Ganado este mes", dinero(ganadosMes.reduce((s, p) => s + p.detalles.valor, 0)), `${ganadosMes.length} cierres`],
          ["Tasa de cierre", tasa === null ? "—" : `${tasa}%`, `${cerrados.length} cerrados en total`],
        ].map(([titulo, valor, nota]) => (
          <div key={titulo} className="tarjeta p-4">
            <dt className="text-xs text-texto-tenue">{titulo}</dt>
            <dd className="mt-1 font-mono text-xl font-semibold">{valor}</dd>
            <dd className="text-xs text-texto-tenue">{nota}</dd>
          </div>
        ))}
      </dl>

      <form className="mt-6 flex flex-wrap items-center gap-2" action="/crm">
        {filtros.vista && <input type="hidden" name="vista" value={filtros.vista} />}
        <input name="q" defaultValue={filtros.q} placeholder="Buscar empresa, contacto, etiqueta…" className="campo max-w-xs" />
        <select name="resp" defaultValue={filtros.resp ?? ""} className="campo w-auto">
          <option value="">Todo el equipo</option>
          <option value="yo">Míos</option>
          {usuarios.map((u) => (
            <option key={u.id} value={u.id}>{u.nombre}</option>
          ))}
        </select>
        <select name="estatus" defaultValue={estatus} className="campo w-auto">
          <option value="abierto">Abiertos</option>
          <option value="ganado">Ganados</option>
          <option value="perdido">Perdidos</option>
          <option value="todos">Todos</option>
          {archivados.length > 0 && <option value="archivados">Archivados ({archivados.length})</option>}
        </select>
        <button className="boton-sec">Filtrar</button>
        <div className="ml-auto flex rounded-lg border border-borde p-0.5 text-sm">
          {(["tablero", "lista"] as const).map((v) => (
            <Link
              key={v}
              href={enlace({ vista: v === "tablero" ? undefined : v, estatus: v === "tablero" ? undefined : filtros.estatus })}
              className={cn("rounded-md px-3 py-1 capitalize", vista === v ? "bg-marca-500 text-white" : "text-texto-tenue hover:text-texto")}
            >
              {v}
            </Link>
          ))}
        </div>
      </form>

      <div className="mt-5">
        {vista === "tablero" ? (
          <Tablero etapas={etapas} prospectos={prospectos} usuarios={usuarios} pendientesPorProspecto={pendientes} />
        ) : prospectos.length === 0 ? (
          <Vacio>No hay prospectos con estos filtros.</Vacio>
        ) : (
          <div className="tarjeta overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="border-b border-borde text-left text-xs text-texto-tenue">
                <tr>
                  <th className="px-4 py-2.5 font-medium">Empresa</th>
                  <th className="px-4 py-2.5 font-medium">Etapa</th>
                  <th className="px-4 py-2.5 font-medium">Estatus</th>
                  <th className="px-4 py-2.5 text-right font-medium">Valor</th>
                  <th className="px-4 py-2.5 font-medium">Cierre estimado</th>
                  <th className="px-4 py-2.5 font-medium">Responsable</th>
                  <th className="px-4 py-2.5 font-medium">Pendientes</th>
                </tr>
              </thead>
              <tbody>
                {prospectos
                  .sort((a, b) => b.actualizado.localeCompare(a.actualizado))
                  .map((p) => (
                    <tr key={p.id} className="border-b border-borde/60 last:border-0 hover:bg-superficie-alta/50">
                      <td className="px-4 py-2.5">
                        <Link href={`/crm/prospectos/${p.id}`} className="font-medium hover:text-titulo">{p.empresa}</Link>
                        <p className="text-xs text-texto-tenue">{p.contacto}</p>
                      </td>
                      <td className="px-4 py-2.5 text-texto-tenue">{porEtapa.get(p.etapaId)?.nombre ?? "—"}</td>
                      <td className="px-4 py-2.5">
                        <Insignia color={COLOR_ESTATUS[p.estatus]}>{ETIQUETA_ESTATUS[p.estatus]}</Insignia>
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono">{dinero(p.detalles.valor, p.detalles.moneda)}</td>
                      <td className="px-4 py-2.5 text-texto-tenue">{p.detalles.cierreEstimado ? fecha(`${p.detalles.cierreEstimado}T12:00:00`) : "—"}</td>
                      <td className="px-4 py-2.5">
                        <span className="flex items-center gap-2">
                          <Avatar usuario={porUsuario.get(p.responsableId)} tamano="sm" />
                          <span className="text-texto-tenue">{porUsuario.get(p.responsableId)?.nombre}</span>
                        </span>
                      </td>
                      <td className="px-4 py-2.5 text-texto-tenue">{pendientes[p.id] ?? 0}</td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </main>
  );
}
