import { cache } from "react";
import { notFound } from "next/navigation";
import { ActividadesProspecto } from "@/components/crm/actividades";
import { Adjuntos } from "@/components/crm/prospecto/adjuntos";
import { Bitacora } from "@/components/crm/prospecto/bitacora";
import { Encabezado } from "@/components/crm/prospecto/encabezado";
import { Contactos, Equipo } from "@/components/crm/prospecto/ficha";
import { Pestanas } from "@/components/crm/prospecto/pestanas";
import { RegistroPresentacion } from "@/components/crm/prospecto/registro";
import { Resumen } from "@/components/crm/prospecto/resumen";
import { ReunionesProspecto } from "@/components/crm/reuniones";
import { BotonConfirmar, BotonForm } from "@/components/crm/ui";
import { archivarProspecto, restaurarProspecto } from "@/lib/crm/acciones";
import { etapas as leerEtapas, puedeEditar, usuarios as leerUsuarios } from "@/lib/crm/crm";
import { db } from "@/lib/crm/datos";
import { fecha } from "@/lib/crm/formato";
import { moverNotasComerciales, registroDe, repararNotasJunta } from "@/lib/crm/presentacion";
import { requerirUsuario } from "@/lib/crm/sesion";

// Metadatos y página leen el mismo prospecto: una sola lectura por petición.
const leerProspecto = cache((id: string) => db().obtener("prospectos", id));

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const p = await leerProspecto((await params).id);
  return { title: p?.empresa ?? "Prospecto" };
}

export default async function PaginaProspecto({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  // Todo lo que sólo necesita el id se lee a la vez; la bitácora va al final
  // porque los arreglos de notas de abajo pueden escribir en ella.
  const [usuario, p, etapas, usuarios, actividades, adjuntos, reuniones] = await Promise.all([
    requerirUsuario(),
    leerProspecto(id),
    leerEtapas(),
    leerUsuarios(),
    db().donde("actividades", "prospectoId", id),
    db().donde("adjuntos", "prospectoId", id),
    db().donde("reuniones", "prospectoId", id),
  ]);
  if (!p) notFound();
  // Antes de leer la bitácora: lo que quedara en "Notas comerciales" pasa a ella.
  const [, registro] = await Promise.all([moverNotasComerciales([p]), registroDe(p)]);
  // Notas de la junta que entraron en un solo bloque: una nota por fecha.
  await repararNotasJunta(p, registro);
  const notas = await db().donde("notas", "prospectoId", id);
  const editable = puedeEditar(p, usuario);
  const creador = usuarios.find((u) => u.id === p.creadoPor);

  actividades.sort((a, b) => (a.vence ?? "9999").localeCompare(b.vence ?? "9999"));
  notas.sort((a, b) => b.creado.localeCompare(a.creado));
  adjuntos.sort((a, b) => b.creado.localeCompare(a.creado));
  const reunionesVigentes = reuniones.filter((r) => r.estado !== "cancelada");

  // Siguiente paso para el encabezado: lo que ocurra primero entre la próxima
  // actividad pendiente con fecha y la próxima reunión.
  const ahoraMs = Date.now();
  const candidatos = [
    ...actividades
      .filter((a) => !a.completada && a.vence)
      .map((a) => ({
        texto: a.titulo,
        iso: a.vence as string,
        vencido: new Date(a.vence as string).getTime() < ahoraMs,
      })),
    ...reunionesVigentes
      .filter((r) => new Date(r.fin).getTime() >= ahoraMs)
      .map((r) => ({ texto: r.titulo, iso: r.inicio, vencido: false })),
  ].sort((a, b) => a.iso.localeCompare(b.iso));
  const proximo = candidatos[0];
  const siguiente = proximo
    ? {
        texto: proximo.texto,
        cuando: fecha(proximo.iso, true),
        vencido: proximo.vencido,
      }
    : undefined;
  const responsable = usuarios.find((u) => u.id === p.responsableId)?.nombre;

  return (
    <main>
      <Encabezado p={p} etapas={etapas} editable={editable} responsable={responsable} siguiente={siguiente} />
      {p.archivado && (
        <div className="flex flex-wrap items-center gap-3 border-b border-borde bg-ambar/10 px-4 py-2 text-sm md:px-8">
          <span className="text-ambar">Archivado: no aparece en el pipeline ni en el calendario.</span>
          {usuario.rol === "admin" && (
            <form action={restaurarProspecto}>
              <input type="hidden" name="id" value={id} />
              <BotonForm className="boton-chico text-texto">Restaurar</BotonForm>
            </form>
          )}
        </div>
      )}
      {!editable && (
        <p className="border-b border-borde bg-superficie px-4 py-2 text-xs text-texto-tenue md:px-8">
          Sólo lectura: pide al responsable que te sume como colaborador para editar.
        </p>
      )}
      {/* Dos columnas desde lg: el trabajo (bitácora y pestañas) a la izquierda y
          un resumen corto a la derecha que se queda a la vista al bajar. En
          móvil va todo en una columna, primero el trabajo. */}
      <div className="grid gap-6 px-4 py-5 md:px-8 lg:grid-cols-[minmax(0,1fr)_290px] xl:grid-cols-[minmax(0,1fr)_320px] 2xl:grid-cols-[minmax(0,1fr)_360px]">
        {/* La ficha abre en la bitácora: es donde el equipo anota el seguimiento. */}
        <div className="min-w-0">
          <Pestanas
            pestanas={[
              {
                id: "bitacora",
                titulo: "Bitácora",
                cuenta: notas.filter((n) => n.tipo !== "sistema").length,
                contenido: (
                  <Bitacora
                    prospectoId={id}
                    notas={notas}
                    usuarios={usuarios}
                    usuarioId={usuario.id}
                    esAdmin={usuario.rol === "admin"}
                  />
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
        </div>
        <aside className="space-y-4 lg:sticky lg:top-4 lg:max-h-[calc(100dvh-2rem)] lg:self-start lg:overflow-y-auto lg:pr-1 sin-barra">
          {registro && <RegistroPresentacion r={registro} />}
          <Resumen p={p} editable={editable} />
          <Equipo p={p} usuarios={usuarios} editable={editable} />
          <Contactos p={p} editable={editable} />
          <p className="text-xs text-texto-tenue">
            Creado el {fecha(p.creado)} por {creador?.nombre ?? "—"}
            {p.cerrado && ` · cerrado el ${fecha(p.cerrado)}`}
          </p>
          {usuario.rol === "admin" && !p.archivado && (
            <form action={archivarProspecto}>
              <input type="hidden" name="id" value={id} />
              <BotonConfirmar
                pregunta={`¿Archivar ${p.empresa}? Sale del pipeline y del calendario; su historial se conserva y se puede restaurar.`}
                className="text-xs text-texto-tenue hover:text-texto hover:underline"
              >
                Archivar prospecto
              </BotonConfirmar>
            </form>
          )}
        </aside>
      </div>
    </main>
  );
}
