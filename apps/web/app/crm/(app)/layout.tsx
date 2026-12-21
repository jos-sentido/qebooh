import { Navegacion } from "@/components/crm/navegacion";
import { db, persistente } from "@/lib/crm/datos";
import { publico, requerirUsuario } from "@/lib/crm/sesion";

export default async function LayoutCrm({ children }: { children: React.ReactNode }) {
  const usuario = await requerirUsuario();
  const fin = new Date();
  fin.setHours(23, 59, 59, 999);
  // Pendientes para el contador del menú: vencidas o que vencen hoy.
  // Sólo se leen los archivados (pocos) para descontarlos, no todo el pipeline.
  const [mias, archivados] = await Promise.all([
    db().donde("actividades", "asignadoId", usuario.id),
    db().donde("prospectos", "archivado", true),
  ]);
  const fuera = new Set(archivados.map((p) => p.id));
  const pendientes = mias.filter(
    (a) => !a.completada && a.vence && new Date(a.vence) <= fin && !fuera.has(a.prospectoId),
  ).length;

  return (
    <div className="min-h-dvh">
      <Navegacion usuario={publico(usuario)} pendientes={pendientes} />
      <div className="md:pl-60">
        {!persistente() && process.env.NODE_ENV === "production" && (
          <p className="bg-ambar px-4 py-2 text-center text-sm text-fondo">
            Sin Firestore configurado: los datos no persisten entre despliegues.
          </p>
        )}
        {children}
      </div>
    </div>
  );
}
