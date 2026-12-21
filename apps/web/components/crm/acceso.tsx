"use client";

import { useActionState } from "react";
import { entrar, registrarPrimerAdmin } from "@/lib/crm/acciones";
import { Enviar, Mensaje } from "./ui";

export function FormEntrar() {
  const [estado, accion] = useActionState(entrar, undefined);
  return (
    <form action={accion} className="space-y-4">
      <div>
        <label className="etiqueta" htmlFor="correo">Correo</label>
        <input id="correo" name="correo" type="email" required autoComplete="email" className="campo" />
      </div>
      <div>
        <label className="etiqueta" htmlFor="clave">Contraseña</label>
        <input id="clave" name="clave" type="password" required autoComplete="current-password" className="campo" />
      </div>
      <Mensaje estado={estado} />
      <Enviar className="w-full">Entrar</Enviar>
    </form>
  );
}

export function FormRegistro() {
  const [estado, accion] = useActionState(registrarPrimerAdmin, undefined);
  return (
    <form action={accion} className="space-y-4">
      <div>
        <label className="etiqueta" htmlFor="nombre">Nombre</label>
        <input id="nombre" name="nombre" required autoComplete="name" className="campo" />
      </div>
      <div>
        <label className="etiqueta" htmlFor="correo">Correo</label>
        <input id="correo" name="correo" type="email" required autoComplete="email" className="campo" />
      </div>
      <div>
        <label className="etiqueta" htmlFor="clave">Contraseña (mínimo 8)</label>
        <input id="clave" name="clave" type="password" minLength={8} required autoComplete="new-password" className="campo" />
      </div>
      <Mensaje estado={estado} />
      <Enviar className="w-full">Crear cuenta de administrador</Enviar>
    </form>
  );
}
