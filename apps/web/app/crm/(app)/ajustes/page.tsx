import { AjustesAsana } from "@/components/crm/asana-ajustes";
import { CambiarClave, EditorEtapas } from "@/components/crm/equipo";
import { ajusteAsana, asanaConfigurado, cuentaAsana, proyectosAsana } from "@/lib/crm/asana";
import { db } from "@/lib/crm/datos";
import { etapas as leerEtapas } from "@/lib/crm/crm";
import { persistente } from "@/lib/crm/datos";
import { etapaDeEntrada } from "@/lib/crm/presentacion";
import { requerirUsuario } from "@/lib/crm/sesion";

export const metadata = { title: "Ajustes" };

export default async function PaginaAjustes() {
  const usuario = await requerirUsuario();
  const etapas = await leerEtapas();
  const asana = usuario.rol === "admin" ? await estadoAsana() : null;
  return (
    <main className="mx-auto max-w-3xl space-y-6 px-4 py-6 md:px-8">
      <h1 className="text-2xl font-bold text-titulo">Ajustes</h1>
      {usuario.rol === "admin" && (
        <section className="tarjeta p-5">
          <h2 className="font-semibold">Etapas del pipeline</h2>
          <p className="mb-4 text-sm text-texto-tenue">
            Columnas del tablero y la probabilidad de cierre que se asigna al entrar a cada una. Ganado y perdido no son etapas: son el cierre.
          </p>
          <EditorEtapas etapas={etapas} />
          <p className="mt-4 border-t border-borde pt-3 text-xs text-texto-tenue">
            Los prospectos registrados desde la presentación comercial entran en{" "}
            <span className="text-texto">«{etapaDeEntrada(etapas)?.nombre ?? "—"}»</span>: la etapa llamada «Presentación
            realizada» o, si no existe, la primera.
          </p>
        </section>
      )}
      {asana && (
        <section className="tarjeta p-5">
          <h2 className="font-semibold">Asana</h2>
          <p className="mb-4 text-sm text-texto-tenue">
            Cada actividad nueva del CRM crea una tarea en Asana con su responsable (por correo), fecha y un enlace al
            prospecto. Completarla aquí la completa allá; borrarla aquí sólo deja un comentario en Asana. Lo que se
            cambie en Asana no regresa al CRM.
          </p>
          {asana.estado === "sin-token" && (
            <p className="text-sm text-ambar">Falta la variable ASANA_TOKEN en Vercel.</p>
          )}
          {asana.estado === "error" && (
            <p className="text-sm text-ambar">No se pudo conectar con Asana: revisa que el token sea válido.</p>
          )}
          {asana.estado === "ok" && (
            <>
              <p className="mb-4 text-xs text-texto-tenue">
                Conectado como <span className="text-texto">{asana.cuenta}</span>: las tareas aparecen creadas por esa
                cuenta.
              </p>
              <AjustesAsana proyectos={asana.proyectos} actual={asana.actual} pendientes={asana.pendientes} />
            </>
          )}
        </section>
      )}
      <section className="tarjeta p-5">
        <h2 className="mb-4 font-semibold">Mi contraseña</h2>
        <CambiarClave />
      </section>
      <p className="text-xs text-texto-tenue">
        Almacén: {persistente() ? "Firestore" : "local (sólo desarrollo, en apps/web/.datos)"}
      </p>
    </main>
  );
}

type EstadoAsana =
  | { estado: "sin-token" }
  | { estado: "error" }
  | {
      estado: "ok";
      cuenta: string;
      proyectos: { gid: string; nombre: string; workspace: string }[];
      actual: string | null;
      pendientes: number;
    };

async function estadoAsana(): Promise<EstadoAsana> {
  if (!asanaConfigurado()) return { estado: "sin-token" };
  try {
    const [cuenta, proyectos, ajuste, pendientes] = await Promise.all([
      cuentaAsana(),
      proyectosAsana(),
      ajusteAsana(),
      db().donde("actividades", "asanaPendiente", true),
    ]);
    return {
      estado: "ok",
      cuenta: cuenta ? `${cuenta.nombre} (${cuenta.correo})` : "—",
      proyectos: proyectos.map(({ gid, nombre, workspace }) => ({ gid, nombre, workspace })),
      actual: ajuste?.proyectoGid ?? null,
      pendientes: pendientes.length,
    };
  } catch (error) {
    console.error("[crm] Asana no respondió en Ajustes:", error);
    return { estado: "error" };
  }
}
