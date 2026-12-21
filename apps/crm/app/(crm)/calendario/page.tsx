import { Calendario } from "@/components/calendario";
import { puedeEditar, usuarios as leerUsuarios } from "@/lib/crm";
import { db } from "@/lib/datos";
import { requerirUsuario } from "@/lib/sesion";

export const metadata = { title: "Calendario" };

export default async function PaginaCalendario() {
  const usuario = await requerirUsuario();
  const [reuniones, usuarios, prospectos] = await Promise.all([
    db().listar("reuniones"),
    leerUsuarios(),
    db().listar("prospectos"),
  ]);
  return (
    <main className="px-4 py-6 md:px-8">
      <h1 className="text-2xl font-bold text-titulo">Calendario</h1>
      <p className="mb-6 text-sm text-texto-tenue">Reuniones de todo el equipo. El color es el de quien organiza.</p>
      <Calendario
        reuniones={reuniones}
        usuarios={usuarios}
        prospectos={prospectos
          .map((p) => ({ id: p.id, empresa: p.empresa, correo: p.correo }))
          .sort((a, b) => a.empresa.localeCompare(b.empresa))}
        usuarioId={usuario.id}
        editables={prospectos.filter((p) => puedeEditar(p, usuario)).map((p) => p.id)}
      />
    </main>
  );
}
