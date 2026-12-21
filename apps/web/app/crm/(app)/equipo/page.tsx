import { EditarUsuario, NuevoUsuario } from "@/components/crm/equipo";
import { Avatar, Insignia } from "@/components/crm/ui";
import { prospectosVigentes, usuarios as leerUsuarios } from "@/lib/crm/crm";
import { db } from "@/lib/crm/datos";
import { dinero } from "@/lib/crm/formato";
import { requerirUsuario } from "@/lib/crm/sesion";

export const metadata = { title: "Equipo" };

export default async function PaginaEquipo() {
  const yo = await requerirUsuario();
  const [usuarios, prospectos, actividades, reuniones] = await Promise.all([
    leerUsuarios(),
    prospectosVigentes(),
    db().listar("actividades"),
    db().listar("reuniones"),
  ]);
  const ahora = new Date();
  // Las cuentas de cada persona ignoran lo que cuelga de prospectos archivados.
  const vigentes = new Set(prospectos.map((p) => p.id));
  const actividadesVigentes = actividades.filter((a) => vigentes.has(a.prospectoId));
  const reunionesVigentes = reuniones.filter((r) => vigentes.has(r.prospectoId));

  return (
    <main className="mx-auto max-w-5xl px-4 py-6 md:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-titulo">Equipo</h1>
          <p className="text-sm text-texto-tenue">Quién lleva qué. Sólo los administradores agregan usuarios.</p>
        </div>
        {yo.rol === "admin" && <NuevoUsuario />}
      </div>
      <div className="tarjeta mt-6 overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="border-b border-borde text-left text-xs text-texto-tenue">
            <tr>
              <th className="px-4 py-2.5 font-medium">Persona</th>
              <th className="px-4 py-2.5 text-right font-medium">Abiertos</th>
              <th className="px-4 py-2.5 text-right font-medium">Pipeline</th>
              <th className="px-4 py-2.5 text-right font-medium">Ganado</th>
              <th className="px-4 py-2.5 text-right font-medium">Pendientes</th>
              <th className="px-4 py-2.5 text-right font-medium">Próx. reuniones</th>
              <th className="px-4 py-2.5" />
            </tr>
          </thead>
          <tbody>
            {usuarios.map((u) => {
              const suyos = prospectos.filter((p) => p.responsableId === u.id);
              const abiertos = suyos.filter((p) => p.estatus === "abierto");
              const ganados = suyos.filter((p) => p.estatus === "ganado");
              return (
                <tr key={u.id} className={u.activo ? "border-b border-borde/60 last:border-0" : "border-b border-borde/60 opacity-50 last:border-0"}>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      <Avatar usuario={u} />
                      <div>
                        <p className="font-medium">
                          {u.nombre} {u.rol === "admin" && <Insignia color="var(--color-titulo)">admin</Insignia>}{" "}
                          {!u.activo && <Insignia>desactivado</Insignia>}
                        </p>
                        <p className="text-xs text-texto-tenue">{u.correo}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-right font-mono">{abiertos.length}</td>
                  <td className="px-4 py-3 text-right font-mono">{dinero(abiertos.reduce((s, p) => s + p.detalles.valor, 0))}</td>
                  <td className="px-4 py-3 text-right font-mono text-emerald-300">{dinero(ganados.reduce((s, p) => s + p.detalles.valor, 0))}</td>
                  <td className="px-4 py-3 text-right font-mono">{actividadesVigentes.filter((a) => a.asignadoId === u.id && !a.completada).length}</td>
                  <td className="px-4 py-3 text-right font-mono">
                    {reunionesVigentes.filter((r) => r.participantes.includes(u.id) && r.estado === "programada" && new Date(r.inicio) > ahora).length}
                  </td>
                  <td className="px-4 py-3 text-right">{yo.rol === "admin" && <EditarUsuario u={u} esYo={u.id === yo.id} />}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </main>
  );
}
