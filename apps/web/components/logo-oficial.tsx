import Image from "next/image";
import { cn } from "@qebooh/ui";

/**
 * Logotipo oficial QEB (versión blanca para fondo oscuro), tal cual viene del
 * manual 2024: no se recolorea ni se deforma. Trae el descriptor "OOH
 * Management" en menor tamaño; en texto corrido la marca es QEB a secas.
 * Es el mismo archivo que usa qeb.mx (apps/sitio/public/marca).
 */
export function LogoOficial({ className, prioridad = false }: { className?: string; prioridad?: boolean }) {
  return (
    <Image
      src="/marca/logo-qeb-blanco.png"
      alt="QEB"
      width={438}
      height={187}
      priority={prioridad}
      className={cn("h-8 w-auto", className)}
    />
  );
}
