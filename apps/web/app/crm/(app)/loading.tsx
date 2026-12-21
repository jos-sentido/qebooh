/**
 * Lo que se ve al instante al cambiar de pantalla en el CRM mientras el
 * servidor responde: la barra de arriba y un esqueleto, para que el clic se
 * note aunque la página tarde.
 */
export default function Cargando() {
  return (
    <main aria-busy="true" aria-label="Cargando" className="px-4 py-6 md:px-8">
      <div className="barra-carga" />
      <div className="h-7 w-48 animate-pulse rounded-lg bg-superficie-alta" />
      <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="h-48 animate-pulse rounded-2xl bg-superficie" />
        ))}
      </div>
    </main>
  );
}
