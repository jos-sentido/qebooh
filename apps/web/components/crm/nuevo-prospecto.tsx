"use client";

import { useActionState, useState } from "react";
import { crearProspecto } from "@/lib/crm/acciones";
import type { Etapa, UsuarioPublico } from "@/lib/crm/tipos";
import { Enviar, Mensaje, Modal } from "./ui";

export function NuevoProspecto({
  etapas,
  usuarios,
  usuarioId,
}: {
  etapas: Etapa[];
  usuarios: UsuarioPublico[];
  usuarioId: string;
}) {
  const [abierto, setAbierto] = useState(false);
  const [estado, accion] = useActionState(crearProspecto, undefined);
  return (
    <>
      <button className="boton" onClick={() => setAbierto(true)}>+ Nuevo prospecto</button>
      <Modal abierto={abierto} alCerrar={() => setAbierto(false)} titulo="Nuevo prospecto">
        <form action={accion} className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className="etiqueta">Empresa *</label>
            <input name="empresa" required autoFocus className="campo" />
          </div>
          <div>
            <label className="etiqueta">Contacto principal</label>
            <input name="contacto" className="campo" />
          </div>
          <div>
            <label className="etiqueta">Ciudad / plaza</label>
            <input name="ciudad" className="campo" />
          </div>
          <div>
            <label className="etiqueta">Correo</label>
            <input name="correo" type="email" className="campo" />
          </div>
          <div>
            <label className="etiqueta">Teléfono</label>
            <input name="telefono" type="tel" className="campo" />
          </div>
          <div>
            <label className="etiqueta">Valor estimado</label>
            <input name="valor" inputMode="decimal" placeholder="0" className="campo" />
          </div>
          <div>
            <label className="etiqueta">Moneda</label>
            <select name="moneda" className="campo">
              <option>MXN</option>
              <option>USD</option>
            </select>
          </div>
          <div>
            <label className="etiqueta">Etapa</label>
            <select name="etapaId" className="campo">
              {etapas.map((e) => (
                <option key={e.id} value={e.id}>{e.nombre}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="etiqueta">Responsable</label>
            <select name="responsableId" defaultValue={usuarioId} className="campo">
              {usuarios.filter((u) => u.activo).map((u) => (
                <option key={u.id} value={u.id}>{u.nombre}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="etiqueta">Fuente</label>
            <input name="fuente" placeholder="Referido, sitio web, evento…" className="campo" />
          </div>
          <div>
            <label className="etiqueta">Etiquetas (separadas por coma)</label>
            <input name="etiquetas" placeholder="operador, CDMX" className="campo" />
          </div>
          <div className="flex items-center justify-between gap-3 sm:col-span-2">
            <Mensaje estado={estado} />
            <Enviar className="ml-auto">Crear prospecto</Enviar>
          </div>
        </form>
      </Modal>
    </>
  );
}
