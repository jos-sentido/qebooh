import { CambiarClave, EditorEtapas } from "@/components/crm/equipo";
import { etapas as leerEtapas } from "@/lib/crm/crm";
import { persistente } from "@/lib/crm/datos";
import { etapaDeEntrada } from "@/lib/crm/presentacion";
import { requerirUsuario } from "@/lib/crm/sesion";

export const metadata = { title: "Ajustes" };

export default async function PaginaAjustes() {
  const usuario = await requerirUsuario();
  const etapas = await leerEtapas();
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
