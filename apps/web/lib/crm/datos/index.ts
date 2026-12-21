import { firebaseConfigurado } from "../../almacen/firestore";
import { AlmacenFirestore, ArchivosStorage } from "./firestore";
import { AlmacenLocal, ArchivosLocales } from "./local";
import type { Almacen, Archivos } from "./tipos";

export type { Almacen, Archivos } from "./tipos";

/**
 * Anclado a `globalThis` por la misma razón que en apps/web: Next puede cargar
 * este módulo dos veces en un proceso (acciones y páginas), y con el almacén
 * local cada copia tendría su propio caché del JSON.
 */
const global = globalThis as typeof globalThis & {
  __crmAlmacen?: Almacen;
  __crmArchivos?: Archivos;
};

export function db(): Almacen {
  if (!global.__crmAlmacen) {
    global.__crmAlmacen = firebaseConfigurado() ? new AlmacenFirestore() : new AlmacenLocal();
  }
  return global.__crmAlmacen;
}

export function archivos(): Archivos {
  if (!global.__crmArchivos) {
    global.__crmArchivos =
      firebaseConfigurado() && process.env.FIREBASE_STORAGE_BUCKET
        ? new ArchivosStorage()
        : new ArchivosLocales();
  }
  return global.__crmArchivos;
}

export function persistente(): boolean {
  return firebaseConfigurado();
}
