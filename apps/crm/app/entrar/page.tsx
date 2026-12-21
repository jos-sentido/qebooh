import Link from "next/link";
import { redirect } from "next/navigation";
import { FormEntrar } from "@/components/acceso";
import { PantallaAcceso } from "@/components/pantalla-acceso";
import { hayUsuarios } from "@/lib/crm";
import { usuarioActual } from "@/lib/sesion";

export const metadata = { title: "Entrar" };

export default async function Entrar() {
  if (await usuarioActual()) redirect("/");
  const configurado = await hayUsuarios();
  return (
    <PantallaAcceso
      titulo="Entrar"
      nota={
        configurado ? (
          "¿Sin cuenta? Pídela a un administrador del CRM."
        ) : (
          <Link href="/registro" className="text-titulo underline">El CRM no tiene usuarios: crea el primer administrador</Link>
        )
      }
    >
      <FormEntrar />
    </PantallaAcceso>
  );
}
