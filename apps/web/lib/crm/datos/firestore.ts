import { getFirestore, type Firestore } from "firebase-admin/firestore";
import { getStorage } from "firebase-admin/storage";
import { appAdmin } from "../../almacen/firestore";
import type { Colecciones, NombreColeccion } from "../tipos";
import type { Almacen, Archivos } from "./tipos";

/**
 * Adaptador de producción: Firestore para los datos y Cloud Storage para los
 * adjuntos, con el SDK de administración desde el servidor. Comparte la app de
 * firebase-admin con el estado de las publicaciones (lib/almacen/firestore.ts):
 * el navegador nunca toca la base y las reglas niegan todo.
 *
 * Las colecciones llevan el prefijo `crm_` para convivir en el proyecto
 * `qeb-ooh-e4d1f` con el estado de las publicaciones sin mezclarse.
 */

const PREFIJO = "crm_";

/** Firestore rechaza `undefined`; se limpia antes de escribir. */
function limpio<T extends object>(doc: T): T {
  return JSON.parse(JSON.stringify(doc)) as T;
}

export class AlmacenFirestore implements Almacen {
  readonly nombre = "firestore";
  private db: Firestore;

  constructor() {
    this.db = getFirestore(appAdmin());
  }

  private col(coleccion: NombreColeccion) {
    return this.db.collection(PREFIJO + coleccion);
  }

  async listar<C extends NombreColeccion>(coleccion: C): Promise<Colecciones[C][]> {
    const snap = await this.col(coleccion).get();
    return snap.docs.map((d) => d.data() as Colecciones[C]);
  }

  async donde<C extends NombreColeccion, K extends keyof Colecciones[C]>(
    coleccion: C,
    campo: K,
    valor: Colecciones[C][K],
  ): Promise<Colecciones[C][]> {
    const snap = await this.col(coleccion).where(String(campo), "==", valor).get();
    return snap.docs.map((d) => d.data() as Colecciones[C]);
  }

  async obtener<C extends NombreColeccion>(coleccion: C, id: string): Promise<Colecciones[C] | null> {
    const doc = await this.col(coleccion).doc(id).get();
    return doc.exists ? (doc.data() as Colecciones[C]) : null;
  }

  async guardar<C extends NombreColeccion>(coleccion: C, doc: Colecciones[C]): Promise<void> {
    await this.col(coleccion).doc(doc.id).set(limpio(doc));
  }

  async actualizar<C extends NombreColeccion>(
    coleccion: C,
    id: string,
    cambios: Partial<Colecciones[C]>,
  ): Promise<void> {
    await this.col(coleccion).doc(id).set(limpio(cambios), { merge: true });
  }

  async borrar(coleccion: NombreColeccion, id: string): Promise<void> {
    await this.col(coleccion).doc(id).delete();
  }
}

/**
 * Bucket de los adjuntos: el de `FIREBASE_STORAGE_BUCKET` o, si no está
 * definido, el bucket por defecto del proyecto. Firebase lo nombra
 * `{proyecto}.firebasestorage.app` en proyectos nuevos y `{proyecto}.appspot.com`
 * en los anteriores a 2024; se usa el primero que exista.
 */
let bucketResuelto: Promise<string> | null = null;

function nombreBucket(): Promise<string> {
  const definido = process.env.FIREBASE_STORAGE_BUCKET;
  if (definido) return Promise.resolve(definido);
  bucketResuelto ??= (async () => {
    const app = appAdmin();
    const proyecto = app.options.projectId ?? "";
    for (const nombre of [`${proyecto}.firebasestorage.app`, `${proyecto}.appspot.com`]) {
      try {
        const [existe] = await getStorage(app).bucket(nombre).exists();
        if (existe) return nombre;
      } catch (error) {
        console.error(`[crm] No se pudo revisar el bucket ${nombre}:`, error);
      }
    }
    bucketResuelto = null; // reintentar en la siguiente petición
    throw new Error(
      "No hay bucket de Cloud Storage para los adjuntos: activar Storage en Firebase o definir FIREBASE_STORAGE_BUCKET.",
    );
  })();
  return bucketResuelto;
}

export class ArchivosStorage implements Archivos {
  private async bucket() {
    // El nombre va explícito: la app de firebase-admin es la misma que usa el
    // resto del sitio y se inicializa sin bucket.
    return getStorage(appAdmin()).bucket(await nombreBucket());
  }

  async guardar(ruta: string, contenido: Buffer, tipoMime: string): Promise<void> {
    await (await this.bucket()).file(`crm/${ruta}`).save(contenido, { contentType: tipoMime, resumable: false });
  }

  async leer(ruta: string): Promise<Buffer | null> {
    const archivo = (await this.bucket()).file(`crm/${ruta}`);
    const [existe] = await archivo.exists();
    if (!existe) return null;
    const [contenido] = await archivo.download();
    return contenido;
  }

  async borrar(ruta: string): Promise<void> {
    await (await this.bucket()).file(`crm/${ruta}`).delete({ ignoreNotFound: true });
  }
}
