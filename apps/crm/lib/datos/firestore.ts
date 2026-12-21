import { cert, getApps, initializeApp, type App } from "firebase-admin/app";
import { getFirestore, type Firestore } from "firebase-admin/firestore";
import { getStorage } from "firebase-admin/storage";
import type { Colecciones, NombreColeccion } from "../tipos";
import type { Almacen, Archivos } from "./tipos";

/**
 * Adaptador de producción: Firestore para los datos y Cloud Storage para los
 * adjuntos, con el SDK de administración desde el servidor (mismo criterio que
 * apps/web: el navegador nunca toca la base y las reglas niegan todo).
 *
 * Las colecciones llevan el prefijo `crm_` para convivir en el proyecto
 * `qeb-ooh-e4d1f` con el estado de las publicaciones sin mezclarse.
 */

const PREFIJO = "crm_";

/** JSON tal cual o en base64, como en apps/web/lib/almacen/firestore.ts. */
function credenciales() {
  const bruto = process.env.FIREBASE_SERVICE_ACCOUNT;
  if (!bruto) return null;
  const texto = bruto.trimStart().startsWith("{") ? bruto : Buffer.from(bruto, "base64").toString("utf8");
  const datos = JSON.parse(texto) as Record<string, string>;
  return {
    projectId: datos["project_id"] ?? "",
    clientEmail: datos["client_email"] ?? "",
    privateKey: (datos["private_key"] ?? "").replace(/\\n/g, "\n"),
  };
}

export function firebaseConfigurado(): boolean {
  return (
    Boolean(process.env.FIREBASE_SERVICE_ACCOUNT) ||
    (Boolean(process.env.FIRESTORE_EMULATOR_HOST) && Boolean(process.env.FIREBASE_PROJECT_ID))
  );
}

function appAdmin(): App {
  const existente = getApps()[0];
  if (existente) return existente;
  const bucket = process.env.FIREBASE_STORAGE_BUCKET;
  if (process.env.FIRESTORE_EMULATOR_HOST) {
    return initializeApp({ projectId: process.env.FIREBASE_PROJECT_ID, storageBucket: bucket });
  }
  const c = credenciales();
  if (!c) throw new Error("Falta FIREBASE_SERVICE_ACCOUNT para conectar a Firestore.");
  return initializeApp({ credential: cert(c), projectId: c.projectId, storageBucket: bucket });
}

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

export class ArchivosStorage implements Archivos {
  private bucket() {
    return getStorage(appAdmin()).bucket();
  }

  async guardar(ruta: string, contenido: Buffer, tipoMime: string): Promise<void> {
    await this.bucket().file(`crm/${ruta}`).save(contenido, { contentType: tipoMime, resumable: false });
  }

  async leer(ruta: string): Promise<Buffer | null> {
    const archivo = this.bucket().file(`crm/${ruta}`);
    const [existe] = await archivo.exists();
    if (!existe) return null;
    const [contenido] = await archivo.download();
    return contenido;
  }

  async borrar(ruta: string): Promise<void> {
    await this.bucket().file(`crm/${ruta}`).delete({ ignoreNotFound: true });
  }
}
