/** Esqueleto de la ficha del prospecto mientras carga. */
export default function CargandoProspecto() {
  return (
    <main aria-busy="true" aria-label="Cargando prospecto">
      <div className="barra-carga" />
      <div className="border-b border-borde bg-superficie/50 px-4 py-4 md:px-8">
        <div className="h-3 w-16 animate-pulse rounded bg-superficie-alta" />
        <div className="mt-3 h-7 w-56 animate-pulse rounded-lg bg-superficie-alta" />
        <div className="mt-4 h-14 animate-pulse rounded-xl bg-superficie" />
        <div className="mt-3 h-9 animate-pulse rounded-lg bg-superficie" />
      </div>
      <div className="grid gap-6 px-4 py-5 md:px-8 lg:grid-cols-[minmax(0,1fr)_290px] xl:grid-cols-[minmax(0,1fr)_320px]">
        <div className="space-y-3">
          <div className="h-9 w-72 animate-pulse rounded bg-superficie" />
          <div className="h-28 animate-pulse rounded-2xl bg-superficie" />
          <div className="h-16 animate-pulse rounded-2xl bg-superficie" />
          <div className="h-16 animate-pulse rounded-2xl bg-superficie" />
        </div>
        <div className="space-y-4">
          <div className="h-44 animate-pulse rounded-2xl bg-superficie" />
          <div className="h-32 animate-pulse rounded-2xl bg-superficie" />
        </div>
      </div>
    </main>
  );
}
