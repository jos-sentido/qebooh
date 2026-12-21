"use client";

import { useActionState, useState } from "react";
import { actualizarProspecto, asignarEquipo, borrarContacto, guardarContacto } from "@/lib/crm/acciones";
import type { Prospecto, UsuarioPublico } from "@/lib/crm/tipos";
import { Avatar, BotonForm, Enviar, Mensaje } from "../ui";

function Campo({ etiqueta, children, ancho }: { etiqueta: string; children: React.ReactNode; ancho?: boolean }) {
  return (
    <div className={ancho ? "sm:col-span-2" : undefined}>
      <label className="etiqueta">{etiqueta}</label>
      {children}
    </div>
  );
}

/** Datos generales y detalles comerciales en un solo formulario (va dentro del modal de "Editar datos"). */
export function DetallesComerciales({ p, editable }: { p: Prospecto; editable: boolean }) {
  const [estado, accion] = useActionState(actualizarProspecto, undefined);
  const d = p.detalles;
  return (
    <form action={accion}>
      <input type="hidden" name="id" value={p.id} />
      <fieldset disabled={!editable} className="space-y-5">
        <div>
          <h3 className="mb-3 text-sm font-semibold text-titulo">Datos de la empresa</h3>
          <div className="grid gap-3 sm:grid-cols-2">
            <Campo etiqueta="Empresa" ancho>
              <input name="empresa" defaultValue={p.empresa} className="campo" />
            </Campo>
            <Campo etiqueta="Contacto principal">
              <input name="contacto" defaultValue={p.contacto} className="campo" />
            </Campo>
            <Campo etiqueta="Ciudad / plaza">
              <input name="ciudad" defaultValue={p.ciudad} className="campo" />
            </Campo>
            <Campo etiqueta="Correo">
              <input name="correo" type="email" defaultValue={p.correo} className="campo" />
            </Campo>
            <Campo etiqueta="Teléfono">
              <input name="telefono" defaultValue={p.telefono} className="campo" />
            </Campo>
            <Campo etiqueta="Sitio web" ancho>
              <input name="sitioWeb" defaultValue={p.sitioWeb} className="campo" />
            </Campo>
            <Campo etiqueta="Etiquetas (coma)" ancho>
              <input name="etiquetas" defaultValue={p.etiquetas.join(", ")} className="campo" />
            </Campo>
          </div>
        </div>
        <div>
          <h3 className="mb-3 text-sm font-semibold text-titulo">Detalles comerciales</h3>
          <div className="grid gap-3 sm:grid-cols-2">
            <Campo etiqueta="Valor">
              <input name="valor" inputMode="decimal" defaultValue={d.valor || ""} className="campo font-mono" />
            </Campo>
            <Campo etiqueta="Moneda">
              <select name="moneda" defaultValue={d.moneda} className="campo">
                <option>MXN</option>
                <option>USD</option>
              </select>
            </Campo>
            <Campo etiqueta="Recurrencia">
              <select name="recurrencia" defaultValue={d.recurrencia} className="campo">
                <option value="unico">Pago único</option>
                <option value="mensual">Mensual</option>
                <option value="anual">Anual</option>
              </select>
            </Campo>
            <Campo etiqueta="Probabilidad (%)">
              <input name="probabilidad" type="number" min={0} max={100} defaultValue={d.probabilidad} className="campo" />
            </Campo>
            <Campo etiqueta="Cierre estimado">
              <input name="cierreEstimado" type="date" defaultValue={d.cierreEstimado} className="campo" />
            </Campo>
            <Campo etiqueta="Fuente">
              <input name="fuente" defaultValue={d.fuente} className="campo" />
            </Campo>
            <Campo etiqueta="Industria / giro" ancho>
              <input
                name="industria"
                defaultValue={d.industria}
                placeholder="Operador OOH, agencia, anunciante…"
                className="campo"
              />
            </Campo>
            <Campo etiqueta="Plazas" ancho>
              <input name="plazas" defaultValue={d.plazas} placeholder="CDMX, GDL, MTY…" className="campo" />
            </Campo>
            <Campo etiqueta="Formatos / inventario" ancho>
              <input
                name="formatos"
                defaultValue={d.formatos}
                placeholder="Parabuses, espectaculares, digital…"
                className="campo"
              />
            </Campo>
            <Campo etiqueta="Periodo de venta" ancho>
              <input
                name="periodoVenta"
                defaultValue={d.periodoVenta}
                placeholder="Mensual, catorcenal, por spot…"
                className="campo"
              />
            </Campo>
            <Campo etiqueta="Condiciones de pago" ancho>
              <input name="condicionesPago" defaultValue={d.condicionesPago} className="campo" />
            </Campo>
            {/* Sin notas libres aquí: el texto del seguimiento va en la bitácora. */}
          </div>
        </div>
        {editable && (
          <div className="sticky -bottom-5 -mx-5 -mb-5 flex items-center justify-between gap-3 border-t border-borde bg-superficie px-5 py-3">
            <Mensaje estado={estado} />
            <Enviar className="ml-auto">Guardar</Enviar>
          </div>
        )}
      </fieldset>
    </form>
  );
}

export function Equipo({ p, usuarios, editable }: { p: Prospecto; usuarios: UsuarioPublico[]; editable: boolean }) {
  const [editando, setEditando] = useState(false);
  const porId = new Map(usuarios.map((u) => [u.id, u]));
  const responsable = porId.get(p.responsableId);
  return (
    <section className="tarjeta p-4">
      <div className="mb-3 flex items-center justify-between">
        <h3 className="text-sm font-semibold text-titulo">Equipo</h3>
        {editable && (
          <button className="boton-chico" onClick={() => setEditando((e) => !e)}>
            {editando ? "Cerrar" : "Editar"}
          </button>
        )}
      </div>
      {editando ? (
        <form
          action={async (f) => {
            await asignarEquipo(f);
            setEditando(false);
          }}
          className="space-y-3"
        >
          <input type="hidden" name="id" value={p.id} />
          <div>
            <label className="etiqueta">Responsable</label>
            <select name="responsableId" defaultValue={p.responsableId} className="campo">
              {usuarios
                .filter((u) => u.activo)
                .map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.nombre}
                  </option>
                ))}
            </select>
          </div>
          <fieldset>
            <legend className="etiqueta">Colaboradores</legend>
            <div className="space-y-1">
              {usuarios
                .filter((u) => u.activo)
                .map((u) => (
                  <label key={u.id} className="flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      name="colaboradores"
                      value={u.id}
                      defaultChecked={p.colaboradores.includes(u.id)}
                      className="accent-marca-500"
                    />
                    {u.nombre}
                  </label>
                ))}
            </div>
          </fieldset>
          <Enviar>Guardar equipo</Enviar>
        </form>
      ) : (
        <ul className="space-y-2 text-sm">
          <li className="flex items-center gap-2">
            <Avatar usuario={responsable} tamano="sm" />
            {responsable?.nombre}
            <span className="ml-auto text-xs text-texto-tenue">Responsable</span>
          </li>
          {p.colaboradores.map((id) => (
            <li key={id} className="flex items-center gap-2">
              <Avatar usuario={porId.get(id)} tamano="sm" />
              {porId.get(id)?.nombre}
              <span className="ml-auto text-xs text-texto-tenue">Colaborador</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export function Contactos({ p, editable }: { p: Prospecto; editable: boolean }) {
  const [nuevo, setNuevo] = useState(false);
  return (
    <section className="tarjeta p-4">
      <div className="mb-3 flex items-center justify-between">
        <h3 className="text-sm font-semibold text-titulo">Contactos</h3>
        {editable && (
          <button className="boton-chico" onClick={() => setNuevo((n) => !n)}>
            {nuevo ? "Cerrar" : "+ Agregar"}
          </button>
        )}
      </div>
      {nuevo && (
        <form
          action={async (f) => {
            await guardarContacto(f);
            setNuevo(false);
          }}
          className="mb-3 grid grid-cols-2 gap-2"
        >
          <input type="hidden" name="prospectoId" value={p.id} />
          <input name="nombre" required placeholder="Nombre" className="campo" />
          <input name="puesto" placeholder="Puesto" className="campo" />
          <input name="correo" type="email" placeholder="Correo" className="campo" />
          <input name="telefono" placeholder="Teléfono" className="campo" />
          <Enviar className="col-span-2">Guardar contacto</Enviar>
        </form>
      )}
      {p.contactos.length === 0 && !nuevo ? (
        <p className="text-sm text-texto-tenue">Agrega a las personas que intervienen en la decisión.</p>
      ) : (
        <ul className="space-y-3">
          {p.contactos.map((c) => (
            <li key={c.id} className="group text-sm">
              <div className="flex items-center justify-between">
                <p className="font-medium">{c.nombre}</p>
                {editable && (
                  <form action={borrarContacto} className="opacity-0 group-hover:opacity-100">
                    <input type="hidden" name="prospectoId" value={p.id} />
                    <input type="hidden" name="contactoId" value={c.id} />
                    <BotonForm className="boton-chico" aria-label="Quitar contacto">✕</BotonForm>
                  </form>
                )}
              </div>
              {c.puesto && <p className="text-xs text-texto-tenue">{c.puesto}</p>}
              <p className="flex flex-wrap gap-x-3 text-xs">
                {c.correo && (
                  <a href={`mailto:${c.correo}`} className="text-titulo hover:underline">
                    {c.correo}
                  </a>
                )}
                {c.telefono && (
                  <a href={`tel:${c.telefono}`} className="text-titulo hover:underline">
                    {c.telefono}
                  </a>
                )}
              </p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
