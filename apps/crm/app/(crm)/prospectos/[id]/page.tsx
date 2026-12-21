import { notFound } from "next/navigation";
import { ActividadesProspecto } from "@/components/actividades";
import { Adjuntos } from "@/components/prospecto/adjuntos";
import { Bitacora } from "@/components/prospecto/bitacora";
import { Encabezado } from "@/components/prospecto/encabezado";
import { Contactos, DetallesComerciales, Equipo } from "@/components/prospecto/ficha";
import { Pestanas } from "@/components/prospecto/pestanas";
import { ReunionesProspecto } from "@/components/reuniones";
import { BotonConfirmar } from "@/components/ui";
import { borrarProspecto } from "@/lib/acciones";
import { etapas as leerEtapas, puedeEditar, usuarios as leerUsuarios } from "@/lib/crm";
import { db } from "@/lib/datos";
import { fecha } from "@/lib/formato";
import { requerirUsuario } from "@/lib/sesion";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const p = await db().obtener("prospectos", (await params).id);
  return { title: p?.empresa ?? "Prospecto" };
}

export default async function PaginaProspecto({ params }: { params: Promise<{ id: string }> }) {
  const usuario = await requerirUsuario();
  const { id } = await params;
  const p = await db().obtener("prospectos", id);
  if (!p) notFound();

  const [etapas, usuarios, actividades, notas, adjuntos, reuniones] = await Promise.all([
    leerEtapas(),
    leerUsuarios(),
    db().donde("actividades", "prospectoId", id),
    db().donde("notas", "prospectoId", id),
    db().donde("adjuntos", "prospectoId", id),
    db().donde("reuniones", "prospectoId", id),
  ]);
  const editable = puedeEditar(p, usuario);
  const creador = usuarios.find((u) => u.id === p.creadoPor);

  actividades.sort((a, b) => (a.vence ?? "9999").localeCompare(b.vence ?? "9999"));
  notas.sort((a, b) => b.creado.localeCompare(a.creado));
  adjuntos.sort((a, b) => b.creado.localeCompare(a.creado));
  const reunionesVigentes = reuniones.filter((r) => r.estado !== "cancelada");

  return (
    <main>
      <Encabezado p={p} etapas={etapas} editable={editable} />
      {!editable && (
        <p className="border-b border-borde bg-superficie px-4 py-2 text-xs text-texto-tenue md:px-8">
          Sólo lectura: pide al responsable que te sume como colaborador para editar.
        </p>
      )}
      <div className="grid gap-6 px-4 py-6 md:px-8 xl:grid-cols-[1fr_380px]">
        <Pestanas
          pestanas={[
            {
              id: "actividades",
              titulo: "Actividades",
              cuenta: actividades.filter((a) => !a.completada).length,
              contenido: (
                <ActividadesProspecto
                  prospectoId={id}
                  actividades={actividades}
                  usuarios={usuarios}
                  usuarioId={usuario.id}
                  editable={editable}
                />
              ),
            },
            {
              id: "bitacora",
              titulo: "Bitácora",
              cuenta: notas.filter((n) => n.tipo !== "sistema").length,
              contenido: (
                <Bitacora prospectoId={id} notas={notas} usuarios={usuarios} usuarioId={usuario.id} esAdmin={usuario.rol === "admin"} />
              ),
            },
            {
              id: "reuniones",
              titulo: "Reuniones",
              cuenta: reunionesVigentes.filter((r) => new Date(r.fin) >= new Date()).length,
              contenido: (
                <ReunionesProspecto
                  prospectoId={id}
                  empresa={p.empresa}
                  correoProspecto={p.correo}
                  reuniones={reuniones}
                  usuarios={usuarios}
                  usuarioId={usuario.id}
                  editable={editable}
                />
              ),
            },
            {
              id: "adjuntos",
              titulo: "Adjuntos",
              cuenta: adjuntos.length,
              contenido: <Adjuntos prospectoId={id} adjuntos={adjuntos} usuarios={usuarios} editable={editable} />,
            },
          ]}
        />
        <aside className="space-y-4">
          <Equipo p={p} usuarios={usuarios} editable={editable} />
          <Contactos p={p} editable={editable} />
          <DetallesComerciales p={p} editable={editable} />
          <p className="text-xs text-texto-tenue">
            Creado el {fecha(p.creado)} por {creador?.nombre ?? "—"}
            {p.cerrado && ` · cerrado el ${fecha(p.cerrado)}`}
          </p>
          {usuario.rol === "admin" && (
            <form action={borrarProspecto}>
              <input type="hidden" name="id" value={id} />
              <BotonConfirmar pregunta={`¿Eliminar ${p.empresa} con sus actividades, bitácora, reuniones y adjuntos? No se puede deshacer.`} className="text-xs text-red-400 hover:underline">
                Eliminar prospecto y todo su historial
              </BotonConfirmar>
            </form>
          )}
        </aside>
      </div>
    </main>
  );
}
