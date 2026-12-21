import type { Colecciones, NombreColeccion } from "../tipos";

/**
 * Almacén de documentos. Dos adaptadores: Firestore (producción) y un archivo
 * JSON local (desarrollo). El dominio sólo conoce esta interfaz.
 *
 * Es deliberadamente pequeña: un equipo comercial maneja cientos de
 * prospectos, no millones, así que filtrar en memoria después de `listar` es
 * más simple que mantener índices compuestos y no cuesta nada medible.
 */
export interface Almacen {
  readonly nombre: string;
  listar<C extends NombreColeccion>(coleccion: C): Promise<Colecciones[C][]>;
  donde<C extends NombreColeccion, K extends keyof Colecciones[C]>(
    coleccion: C,
    campo: K,
    valor: Colecciones[C][K],
  ): Promise<Colecciones[C][]>;
  obtener<C extends NombreColeccion>(coleccion: C, id: string): Promise<Colecciones[C] | null>;
  guardar<C extends NombreColeccion>(coleccion: C, doc: Colecciones[C]): Promise<void>;
  actualizar<C extends NombreColeccion>(
    coleccion: C,
    id: string,
    cambios: Partial<Colecciones[C]>,
  ): Promise<void>;
  borrar(coleccion: NombreColeccion, id: string): Promise<void>;
}

/** Archivos adjuntos. */
export interface Archivos {
  guardar(ruta: string, contenido: Buffer, tipoMime: string): Promise<void>;
  leer(ruta: string): Promise<Buffer | null>;
  borrar(ruta: string): Promise<void>;
}
