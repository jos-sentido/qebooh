"use client";

import { useEffect, useRef, type ReactNode } from "react";
import type React from "react";
import { useFormStatus } from "react-dom";
import { cn } from "@qebooh/ui";
import { iniciales } from "@/lib/crm/formato";
import type { UsuarioPublico } from "@/lib/crm/tipos";

export function Avatar({ usuario, tamano = "md" }: { usuario?: UsuarioPublico; tamano?: "sm" | "md" }) {
  if (!usuario) return null;
  return (
    <span
      title={usuario.nombre}
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-full font-semibold text-fondo ring-2 ring-superficie",
        tamano === "sm" ? "size-6 text-[10px]" : "size-8 text-xs",
      )}
      style={{ backgroundColor: usuario.color }}
    >
      {iniciales(usuario.nombre)}
    </span>
  );
}

export function Insignia({ children, color }: { children: ReactNode; color?: string }) {
  return (
    <span
      className="inline-flex items-center rounded-full border border-borde px-2 py-0.5 text-[11px] font-medium"
      style={color ? { color, borderColor: `${color}55`, backgroundColor: `${color}14` } : undefined}
    >
      {children}
    </span>
  );
}

/** Círculo que gira mientras algo se guarda o se carga. */
export function Girando({ className }: { className?: string }) {
  return <span aria-hidden className={cn("girando", className)} />;
}

export function Enviar({ children, className, secundario }: { children: ReactNode; className?: string; secundario?: boolean }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} aria-busy={pending} className={cn(secundario ? "boton-sec" : "boton", className)}>
      {pending ? (
        <>
          <Girando /> Guardando…
        </>
      ) : (
        children
      )}
    </button>
  );
}

/**
 * Botón de un formulario de acción: mientras el servidor responde se
 * deshabilita y muestra que está trabajando, para que no se le vuelva a dar
 * clic pensando que no hizo nada. `confirmar` pide confirmación antes.
 */
export function BotonForm({
  children,
  className,
  confirmar,
  ...resto
}: { children: ReactNode; className?: string; confirmar?: string } & Omit<
  React.ButtonHTMLAttributes<HTMLButtonElement>,
  "children" | "className"
>) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      {...resto}
      disabled={pending || resto.disabled}
      aria-busy={pending}
      className={cn(className, pending && "cursor-wait")}
      onClick={(e) => {
        if (confirmar && !confirm(confirmar)) e.preventDefault();
        resto.onClick?.(e);
      }}
    >
      {pending ? (
        <>
          <Girando /> <span className="opacity-70">{children}</span>
        </>
      ) : (
        children
      )}
    </button>
  );
}

export function Mensaje({ estado }: { estado?: { error?: string; ok?: string } }) {
  if (!estado?.error && !estado?.ok) return null;
  return (
    <p className={cn("text-sm", estado.error ? "text-red-400" : "text-emerald-400")} role="status">
      {estado.error ?? estado.ok}
    </p>
  );
}

/**
 * Modal sobre <dialog> nativo: foco atrapado, Esc y fondo vienen del
 * navegador. Se controla con `abierto`.
 */
export function Modal({
  abierto,
  alCerrar,
  titulo,
  children,
  ancho = "max-w-lg",
}: {
  abierto: boolean;
  alCerrar: () => void;
  titulo: string;
  children: ReactNode;
  ancho?: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (abierto && !d.open) d.showModal();
    if (!abierto && d.open) d.close();
  }, [abierto]);
  return (
    <dialog
      ref={ref}
      onClose={alCerrar}
      className={cn("m-auto w-[calc(100%-2rem)] rounded-2xl border border-borde bg-superficie p-0 text-texto", ancho)}
    >
      <div className="flex items-center justify-between border-b border-borde px-5 py-3">
        <h2 className="font-semibold text-titulo">{titulo}</h2>
        <button type="button" onClick={alCerrar} className="boton-chico" aria-label="Cerrar">
          ✕
        </button>
      </div>
      <div className="max-h-[75dvh] overflow-y-auto p-5">{abierto && children}</div>
    </dialog>
  );
}

/** Vacío explicativo: dice qué hacer, no sólo que no hay nada. */
export function Vacio({ children }: { children: ReactNode }) {
  return <p className="rounded-lg border border-dashed border-borde px-4 py-6 text-center text-sm text-texto-tenue">{children}</p>;
}

/** Botón de envío que pide confirmación antes de mandar el formulario. */
export function BotonConfirmar({ pregunta, className, children }: { pregunta: string; className?: string; children: ReactNode }) {
  return (
    <BotonForm confirmar={pregunta} className={className}>
      {children}
    </BotonForm>
  );
}
