import type { Publicacion } from "../tipos";

/**
 * Propuesta de inventario digital programático (slots y reels, desde la
 * reserva hasta el gestor de artes y los cierres) y activación formal de QEBI
 * con la renovación del contrato. Incluye el envío de la orden de montaje a
 * Doohmain para programar ahí el inventario digital. Servida como documento HTML autocontenido.
 *
 * El contenido y los simuladores son los de la propuesta original de Jos; sólo
 * se adaptó la identidad visual al sistema de qeb.mx (tipografías y logo
 * embebidos, mismos tokens que el reporte de tiempos de operación). No hace
 * llamadas de red.
 *
 * Lleva montos: el desarrollo digital ($120,000 de pago único más $12,000 de
 * iguala adicional mensual), la iguala adicional de QEBI ($24,000 mensuales) y
 * el paquete de los dos ($25,000 mensuales en total, 30.6% de descuento). Las igualas se fijan en
 * el nuevo contrato y se cobran hasta que cada sistema esté aprobado y en
 * función. El enlace es abierto, así que sólo se comparte con el cliente.
 */
export const propuestaInventarioDigital: Publicacion = {
  slug: "inventario-digital",
  seccion: "propuestas",
  titulo: "Inventario digital programático y QEBI",
  resumen:
    "Gestión de pantallas digitales por slot y por reel, de la reserva en " +
    "propuestas a la campaña, los artes y los cierres, y activación formal " +
    "de QEBI con la renovación del contrato.",
  cliente: "IMU",
  fecha: "2026-11-27",
  periodo: "Noviembre 2026",
  estado: "enviada",
  etiquetas: ["inventario digital", "programático", "QEBI"],
  contacto: {
    nombre: "Jos Alvarez",
    email: "jos@sentido.mx",
  },
  contenido: {
    tipo: "documento",
    archivo: "propuesta-inventario-digital.html",
  },
};
