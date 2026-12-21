import type { Prospecto as Registro } from "@/lib/prospectos";
import { fecha } from "@/lib/crm/formato";

/**
 * Lo que se llenó en la junta desde la presentación comercial: se lee el
 * registro vivo, no una copia. El diagnóstico (afinidad y dolores) va siempre a
 * la vista; los demás datos de la junta, plegados. Las notas de la junta viven
 * en la bitácora (lib/crm/presentacion.ts).
 */
export function RegistroPresentacion({ r }: { r: Registro }) {
  const filas: [string, string][] = [
    ["Contacto", [r.contacto, r.cargo].filter(Boolean).join(" · ")],
    ["Plazas", r.plazas],
    // Texto libre: sólo se agrega "caras" cuando es un número suelto ("800").
    ["Inventario", /^\d[\d.,\s]*$/.test(r.inventario.trim()) ? `${r.inventario.trim()} caras` : r.inventario],
    ["Formatos", [...r.formatos, r.otrosFormatos].filter(Boolean).join(", ")],
    ["Usuarios", r.usuarios],
    ["Licencia", r.licencia],
    ["Asesor", r.asesor],
  ].filter((f): f is [string, string] => Boolean(f[1]));
  const g = r.diagnostico;
  const conDiagnostico = Boolean(g && g.marcados.length > 0);

  return (
    <section className="tarjeta p-4">
      <h3 className="text-sm font-semibold text-titulo">Presentación comercial</h3>
      <p className="mt-0.5 text-xs text-texto-tenue">
        {r.presentacion ? `«${r.presentacion}»` : "Registro de la junta"} · actualizado el {fecha(r.actualizado)}
      </p>

      {conDiagnostico && g ? (
        <div className="mt-3 rounded-xl bg-superficie-alta/60 p-3">
          <div className="flex items-baseline gap-2">
            <span className="font-mono text-2xl font-semibold text-titulo">{g.afinidad}%</span>
            <span className="text-sm">{g.nivel || "Afinidad"}</span>
          </div>
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-borde">
            <div className="h-full rounded-full bg-gradient-to-r from-marca-500 to-magenta" style={{ width: `${g.afinidad}%` }} />
          </div>
          {g.areas.length > 0 && <p className="mt-2 text-xs text-texto-tenue">Áreas: {g.areas.join(", ")}</p>}
          <ul className="mt-2 space-y-1 text-xs">
            {g.dolores.map((d) => (
              <li key={d} className="flex gap-2">
                <span aria-hidden className="text-marca-400">
                  •
                </span>
                <span>{d}</span>
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <p className="mt-3 rounded-xl bg-superficie-alta/60 p-3 text-xs text-texto-tenue">
          Sin diagnóstico guardado. Marca los dolores en «¿Qué estás buscando?» de la presentación y vuelve a guardar el
          prospecto: la afinidad aparece aquí.
        </p>
      )}

      {filas.length > 0 && (
        <details className="group mt-3">
          <summary className="cursor-pointer list-none text-xs text-texto-tenue hover:text-texto">
            <span className="group-open:hidden">Ver lo que se llenó en la junta</span>
            <span className="hidden group-open:inline">Ocultar</span>
          </summary>
          <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1.5 text-sm">
            {filas.map(([k, v]) => (
              <div key={k} className="contents">
                <dt className="text-xs leading-5 text-texto-tenue">{k}</dt>
                <dd className="min-w-0 break-words">{v}</dd>
              </div>
            ))}
          </dl>
        </details>
      )}
    </section>
  );
}
