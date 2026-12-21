import { redirect } from "next/navigation";
import { FormRegistro } from "@/components/acceso";
import { PantallaAcceso } from "@/components/pantalla-acceso";
import { hayUsuarios } from "@/lib/crm";

export const metadata = { title: "Configuración inicial" };
export const dynamic = "force-dynamic";

/** Sólo disponible mientras el CRM está vacío; después, los usuarios los crea un admin. */
export default async function Registro() {
  if (await hayUsuarios()) redirect("/entrar");
  return (
    <PantallaAcceso titulo="Configuración inicial" nota="Después podrás invitar al equipo desde Equipo.">
      <FormRegistro />
    </PantallaAcceso>
  );
}
