"use client";

import { useActionState, useState } from "react";
import { actualizarUsuario, cambiarMiClave, crearUsuario, guardarEtapas, borrarEtapa, restablecerClave } from "@/lib/crm/acciones";
import { COLORES_USUARIO } from "@/lib/crm/formato";
import type { Etapa, UsuarioPublico } from "@/lib/crm/tipos";
import { Enviar, Mensaje, Modal } from "./ui";

export function NuevoUsuario() {
  const [abierto, setAbierto] = useState(false);
  const [estado, accion] = useActionState(crearUsuario, undefined);
  return (
    <>
      <button className="boton" onClick={() => setAbierto(true)}>+ Agregar usuario</button>
      <Modal abierto={abierto} alCerrar={() => setAbierto(false)} titulo="Agregar usuario">
        <form action={accion} className="space-y-4">
          <div>
            <label className="etiqueta">Nombre</label>
            <input name="nombre" required className="campo" />
          </div>
          <div>
            <label className="etiqueta">Correo (con el que entra)</label>
            <input name="correo" type="email" required className="campo" />
          </div>
          <div>
            <label className="etiqueta">Contraseña temporal</label>
            <input name="clave" minLength={8} required className="campo font-mono" />
            <p className="mt-1 text-xs text-texto-tenue">La persona puede cambiarla en Ajustes.</p>
          </div>
          <div>
            <label className="etiqueta">Rol</label>
            <select name="rol" className="campo">
              <option value="vendedor">Vendedor — ve todo, edita sus prospectos</option>
              <option value="admin">Administrador — edita todo y gestiona el equipo</option>
            </select>
          </div>
          <Mensaje estado={estado} />
          <Enviar className="w-full">Crear usuario</Enviar>
        </form>
      </Modal>
    </>
  );
}

export function EditarUsuario({ u, esYo }: { u: UsuarioPublico; esYo: boolean }) {
  const [abierto, setAbierto] = useState(false);
  const [estado, accion] = useActionState(restablecerClave, undefined);
  return (
    <>
      <button className="boton-chico" onClick={() => setAbierto(true)}>Editar</button>
      <Modal abierto={abierto} alCerrar={() => setAbierto(false)} titulo={u.nombre}>
        <form action={async (f) => { await actualizarUsuario(f); setAbierto(false); }} className="space-y-4">
          <input type="hidden" name="id" value={u.id} />
          <div>
            <label className="etiqueta">Rol</label>
            <select name="rol" defaultValue={u.rol} disabled={esYo} className="campo">
              <option value="vendedor">Vendedor</option>
              <option value="admin">Administrador</option>
            </select>
            {esYo && <input type="hidden" name="rol" value="admin" />}
          </div>
          <div>
            <label className="etiqueta">Acceso</label>
            <select name="activo" defaultValue={u.activo ? "si" : "no"} disabled={esYo} className="campo">
              <option value="si">Activo</option>
              <option value="no">Desactivado (no puede entrar)</option>
            </select>
            {esYo && <input type="hidden" name="activo" value="si" />}
          </div>
          <fieldset>
            <legend className="etiqueta">Color en el calendario</legend>
            <div className="flex gap-2">
              {COLORES_USUARIO.map((c) => (
                <label key={c} className="cursor-pointer">
                  <input type="radio" name="color" value={c} defaultChecked={u.color === c} className="peer sr-only" />
                  <span className="block size-7 rounded-full ring-offset-2 ring-offset-superficie peer-checked:ring-2 peer-checked:ring-white" style={{ backgroundColor: c }} />
                </label>
              ))}
            </div>
          </fieldset>
          <Enviar>Guardar</Enviar>
        </form>
        <form action={accion} className="mt-6 space-y-2 border-t border-borde pt-4">
          <input type="hidden" name="id" value={u.id} />
          <label className="etiqueta">Restablecer contraseña</label>
          <div className="flex gap-2">
            <input name="clave" minLength={8} required placeholder="Nueva contraseña temporal" className="campo font-mono" />
            <Enviar secundario>Restablecer</Enviar>
          </div>
          <Mensaje estado={estado} />
        </form>
      </Modal>
    </>
  );
}

export function EditorEtapas({ etapas }: { etapas: Etapa[] }) {
  // `clave` estable por fila: con el índice, React mezclaba los campos al
  // reordenar. Cuando llegan etapas guardadas distintas (después de guardar o
  // borrar), las filas se toman de nuevo de ahí: sin esto el formulario se
  // quedaba con los valores viejos y parecía que no se había guardado.
  const firma = etapas.map((e) => `${e.id}:${e.nombre}:${e.probabilidad}`).join("|");
  const desde = () => etapas.map((e) => ({ ...e, clave: e.id }));
  const [filas, setFilas] = useState(desde);
  const [firmaVista, setFirmaVista] = useState(firma);
  if (firma !== firmaVista) {
    setFirmaVista(firma);
    setFilas(desde());
  }
  const [estado, accion] = useActionState(guardarEtapas, undefined);
  const mover = (i: number, d: number) =>
    setFilas((f) => {
      const n = [...f];
      const [x] = n.splice(i, 1);
      n.splice(i + d, 0, x!);
      return n;
    });
  const cambiar = (i: number, campo: "nombre" | "probabilidad", valor: string) =>
    setFilas((f) => f.map((x, k) => (k === i ? { ...x, [campo]: campo === "nombre" ? valor : Number(valor) } : x)));
  return (
    <div className="space-y-3">
      <form action={accion} className="space-y-2">
        {filas.map((e, i) => (
          <div key={e.clave} className="flex items-center gap-2">
            <input type="hidden" name="id" value={e.id} />
            <div className="flex flex-col">
              <button type="button" disabled={i === 0} onClick={() => mover(i, -1)} className="boton-chico h-4 disabled:opacity-20" aria-label="Subir">▲</button>
              <button type="button" disabled={i === filas.length - 1} onClick={() => mover(i, 1)} className="boton-chico h-4 disabled:opacity-20" aria-label="Bajar">▼</button>
            </div>
            <input name="nombre" value={e.nombre} onChange={(ev) => cambiar(i, "nombre", ev.target.value)} required={e.id !== "nueva"} placeholder="Nombre de la etapa" className="campo" />
            <input name="probabilidad" type="number" min={0} max={100} value={e.probabilidad} onChange={(ev) => cambiar(i, "probabilidad", ev.target.value)} className="campo w-24" aria-label="Probabilidad" />
            <span className="text-xs text-texto-tenue">%</span>
          </div>
        ))}
        <div className="flex flex-wrap items-center gap-2 pt-2">
          <button
            type="button"
            className="boton-sec"
            onClick={() => setFilas((f) => [...f, { id: "nueva", clave: `nueva-${f.length}-${Date.now()}`, nombre: "", orden: f.length, probabilidad: 50 }])}
          >
            + Etapa
          </button>
          <Enviar>Guardar etapas</Enviar>
          <Mensaje estado={estado} />
        </div>
        <p className="text-xs text-texto-tenue">
          Al cambiar el % de una etapa, sus prospectos abiertos toman el nuevo, salvo los que tienen la probabilidad ajustada a mano.
        </p>
      </form>
      {etapas.length > 1 && (
        <div className="border-t border-borde pt-3">
          <p className="etiqueta">Eliminar una etapa (sus prospectos pasan a la primera que quede)</p>
          <div className="flex flex-wrap gap-2">
            {etapas.map((e) => (
              <form key={e.id} action={borrarEtapa}>
                <input type="hidden" name="id" value={e.id} />
                <button
                  className="boton-chico border border-borde"
                  onClick={(ev) => !confirm(`¿Eliminar la etapa «${e.nombre}»?`) && ev.preventDefault()}
                >
                  ✕ {e.nombre}
                </button>
              </form>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export function CambiarClave() {
  const [estado, accion] = useActionState(cambiarMiClave, undefined);
  return (
    <form action={accion} className="space-y-3">
      <div>
        <label className="etiqueta">Contraseña actual</label>
        <input name="actual" type="password" required autoComplete="current-password" className="campo" />
      </div>
      <div>
        <label className="etiqueta">Nueva contraseña</label>
        <input name="nueva" type="password" minLength={8} required autoComplete="new-password" className="campo" />
      </div>
      <Mensaje estado={estado} />
      <Enviar>Cambiar contraseña</Enviar>
    </form>
  );
}

