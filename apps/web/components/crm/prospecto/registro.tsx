import type { Prospecto as Registro } from "@/lib/prospectos";
import { fecha } from "@/lib/crm/formato";

/**
 * Lo que se llenó en la junta desde la presentación comercial. Sólo lectura: se
 * edita desde la presentación, y aquí se lee el registro vivo, no una copia.
 */
export function RegistroPresentacion({ r }: { r: Registro }) {
  const filas: [string, string][] = [
    ["Contacto", [r.contacto, r.cargo].filter(Boolean).join(" · ")],
    ["Plazas", r.plazas],
    ["Inventario", r.inventario && `${r.inventario} caras`],
    ["Formatos", [...r.formatos, r.otrosFormatos].filter(Boolean).join(", ")],
    ["Usuarios", r.usuarios],
    ["Licencia de interés", r.licencia],
    ["Asesor", r.asesor],
  ].filter((f): f is [string, string] => Boolean(f[1]));

  return (
    <section className="tarjeta p-4">
      <h2 className="text-sm font-semibold text-titulo">Registro de la presentación</h2>
      <p className="mt-1 text-xs text-texto-tenue">
        Se llenó en la junta{r.presentacion && ` con «${r.presentacion}»`}. Actualizado el {fecha(r.actualizado)}.
      </p>
      <dl className="mt-3 space-y-2 text-sm">
        {filas.map(([k, v]) => (
          <div key={k}>
            <dt className="text-xs text-texto-tenue">{k}</dt>
            <dd>{v}</dd>
          </div>
        ))}
      </dl>
      {r.diagnostico && (
        <div className="mt-3 border-t border-borde pt-3 text-sm">
          <p>
            Afinidad <span className="font-mono text-titulo">{r.diagnostico.afinidad}%</span>
            {r.diagnostico.nivel && <span className="text-texto-tenue"> · {r.diagnostico.nivel}</span>}
          </p>
          {r.diagnostico.dolores.length > 0 && (
            <ul className="mt-2 list-disc space-y-1 pl-4 text-xs text-texto-tenue">
              {r.diagnostico.dolores.map((d) => (
                <li key={d}>{d}</li>
              ))}
            </ul>
          )}
        </div>
      )}
      {r.notas && <p className="mt-3 whitespace-pre-wrap border-t border-borde pt-3 text-xs text-texto-tenue">{r.notas}</p>}
    </section>
  );
}
