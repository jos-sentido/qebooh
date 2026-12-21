import { notFound } from "next/navigation";
import { ActividadesProspecto } from "@/components/crm/actividades";
import { Adjuntos } from "@/components/crm/prospecto/adjuntos";
import { Bitacora } from "@/components/crm/prospecto/bitacora";
import { Encabezado } from "@/components/crm/prospecto/encabezado";
import { Contactos, DetallesComerciales, Equipo } from "@/components/crm/prospecto/ficha";
import { Pestanas } from "@/components/crm/prospecto/pestanas";
import { RegistroPresentacion } from "@/components/crm/prospecto/registro";
import { ReunionesProspecto } from "@/components/crm/reuniones";
import { BotonConfirmar } from "@/components/crm/ui";
import { archivarProspecto, restaurarProspecto } from "@/lib/crm/acciones";
import { etapas as leerEtapas, puedeEditar, usuarios as leerUsuarios } from "@/lib/crm/crm";
import { db } from "@/lib/crm/datos";
import { fecha } from "@/lib/crm/formato";
import { registroDe } from "@/lib/crm/presentacion";
import { requerirUsuario } from "@/lib/crm/sesion";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const p = await db().obtener("prospectos", (await params).id);
  return { title: p?.empresa ?? "Prospecto" };
}

export default async function PaginaProspecto({ params }: { params: Promise<{ id: string }> }) {
  const usuario = await requerirUsuario();
  const { id } = await params;
  const p = await db().obtener("prospectos", id);
  if (!p) notFound();

  const [etapas, usuarios, actividades, notas, adjuntos, reuniones, registro] = await Promise.all([
    leerEtapas(),
    leerUsuarios(),
    db().donde("actividades", "prospectoId", id),
    db().donde("notas", "prospectoId", id),
    db().donde("adjuntos", "prospectoId", id),
    db().donde("reuniones", "prospectoId", id),
    registroDe(p),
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
      {p.archivado && (
        <div className="flex flex-wrap items-center gap-3 border-b border-borde bg-ambar/10 px-4 py-2 text-sm md:px-8">
          <span className="text-ambar">Archivado: no aparece en el pipeline ni en el calendario.</span>
          {usuario.rol === "admin" && (
            <form action={restaurarProspecto}>
              <input type="hidden" name="id" value={id} />
              <button className="boton-chico text-texto">Restaurar</button>
            </form>
          )}
        </div>
      )}
      {!editable && (
        <p className="border-b border-borde bg-superficie px-4 py-2 text-xs text-texto-tenue md:px-8">
          Sólo lectura: pide al responsable que te sume como colaborador para editar.
        </p>
      )}
      <div className="grid gap-6 px-4 py-6 md:px-8 xl:grid-cols-[1fr_380px]">
        {/* La ficha abre en la bitácora: es donde el equipo anota el seguimiento. */}
        <Pestanas
          pestanas={[
            {
              id: "bitacora",
              titulo: "Bitácora",
              cuenta: notas.filter((n) => n.tipo !== "sistema").length,
              contenido: (
                <Bitacora prospectoId={id} notas={notas} usuarios={usuarios} usuarioId={usuario.id} esAdmin={usuario.rol === "admin"} />
              ),
            },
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
          {registro && <RegistroPresentacion r={registro} />}
          <p className="text-xs text-texto-tenue">
            Creado el {fecha(p.creado)} por {creador?.nombre ?? "—"}
            {p.cerrado && ` · cerrado el ${fecha(p.cerrado)}`}
          </p>
          {usuario.rol === "admin" && !p.archivado && (
            <form action={archivarProspecto}>
              <input type="hidden" name="id" value={id} />
              <BotonConfirmar pregunta={`¿Archivar ${p.empresa}? Sale del pipeline y del calendario; su historial se conserva y se puede restaurar.`} className="text-xs text-texto-tenue hover:text-texto hover:underline">
                Archivar prospecto
              </BotonConfirmar>
            </form>
          )}
        </aside>
      </div>
    </main>
  );
}
