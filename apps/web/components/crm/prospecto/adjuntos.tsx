"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { cn } from "@qebooh/ui";
import { borrarAdjunto } from "@/lib/crm/acciones";
import { fecha, tamanoArchivo } from "@/lib/crm/formato";
import type { Adjunto, UsuarioPublico } from "@/lib/crm/tipos";
import { Avatar, BotonForm, Vacio } from "../ui";

const VISIBLES = /^(image\/|application\/pdf|text\/)/;

export function Adjuntos({
  prospectoId,
  adjuntos,
  usuarios,
  editable,
}: {
  prospectoId: string;
  adjuntos: Adjunto[];
  usuarios: UsuarioPublico[];
  editable: boolean;
}) {
  const router = useRouter();
  const porId = new Map(usuarios.map((u) => [u.id, u]));
  const [subiendo, setSubiendo] = useState(false);
  const [encima, setEncima] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function subir(archivos: FileList | null) {
    if (!archivos?.length) return;
    setSubiendo(true);
    setError(null);
    const datos = new FormData();
    datos.set("prospectoId", prospectoId);
    for (const a of Array.from(archivos)) datos.append("archivo", a);
    const res = await fetch("/crm/api/adjuntos", { method: "POST", body: datos });
    if (!res.ok) setError(((await res.json().catch(() => ({}))) as { error?: string }).error ?? "No se pudo subir.");
    setSubiendo(false);
    router.refresh();
  }

  return (
    <div className="space-y-4">
      {editable && (
        <label
          onDragOver={(e) => {
            e.preventDefault();
            setEncima(true);
          }}
          onDragLeave={() => setEncima(false)}
          onDrop={(e) => {
            e.preventDefault();
            setEncima(false);
            void subir(e.dataTransfer.files);
          }}
          className={cn(
            "flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-borde px-4 py-8 text-center text-sm text-texto-tenue transition-colors hover:border-marca-500",
            encima && "border-marca-400 bg-marca-500/10",
          )}
        >
          <input type="file" multiple className="sr-only" onChange={(e) => void subir(e.target.files)} />
          {subiendo ? "Subiendo…" : (
            <>
              <span className="text-texto">Arrastra archivos o haz clic para elegir</span>
              <span className="text-xs">Propuestas, contratos, presentaciones · hasta 4 MB cada uno</span>
            </>
          )}
        </label>
      )}
      {error && <p className="text-sm text-red-400">{error}</p>}
      {adjuntos.length === 0 ? (
        <Vacio>Sin adjuntos todavía.</Vacio>
      ) : (
        <ul className="tarjeta divide-y divide-borde/60">
          {adjuntos.map((a) => (
            <li key={a.id} className="flex items-center gap-3 px-3 py-2.5">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-superficie-alta font-mono text-[10px] uppercase text-titulo">
                {a.nombre.split(".").pop()?.slice(0, 4)}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm">{a.nombre}</p>
                <p className="text-xs text-texto-tenue">
                  {tamanoArchivo(a.tamano)} · {fecha(a.creado)}
                </p>
              </div>
              <Avatar usuario={porId.get(a.subidoPor)} tamano="sm" />
              {VISIBLES.test(a.tipoMime) && (
                <a href={`/crm/api/adjuntos/${a.id}?ver`} target="_blank" rel="noreferrer" className="boton-chico">Ver</a>
              )}
              <a href={`/crm/api/adjuntos/${a.id}`} className="boton-chico">Descargar</a>
              {editable && (
                <form action={borrarAdjunto}>
                  <input type="hidden" name="id" value={a.id} />
                  <BotonForm className="boton-chico" confirmar={`¿Eliminar «${a.nombre}»?`} aria-label="Eliminar adjunto">
                    ✕
                  </BotonForm>
                </form>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
