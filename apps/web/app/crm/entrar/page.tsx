import Link from "next/link";
import { redirect } from "next/navigation";
import { FormEntrar } from "@/components/crm/acceso";
import { PantallaAcceso } from "@/components/crm/pantalla-acceso";
import { hayUsuarios } from "@/lib/crm/crm";
import { usuarioActual } from "@/lib/crm/sesion";

export const metadata = { title: "Entrar" };

export default async function Entrar() {
  if (await usuarioActual()) redirect("/crm");
  const configurado = await hayUsuarios();
  return (
    <PantallaAcceso
      titulo="Entrar"
      nota={
        configurado ? (
          "¿Sin cuenta? Pídela a un administrador del CRM."
        ) : (
          <Link href="/crm/registro" className="text-titulo underline">El CRM no tiene usuarios: crea el primer administrador</Link>
        )
      }
    >
      <FormEntrar />
    </PantallaAcceso>
  );
}
