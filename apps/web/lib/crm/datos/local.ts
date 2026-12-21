import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { dirname, join, normalize } from "node:path";
import type { Colecciones, NombreColeccion } from "../tipos";
import type { Almacen, Archivos } from "./tipos";

/**
 * Almacén en disco para desarrollo: un JSON en `.datos/crm.json` y los
 * adjuntos en `.datos/adjuntos/`. Sobrevive a reinicios de `pnpm dev`, a
 * diferencia de uno en memoria.
 *
 * NO sirve en Vercel: el disco de una función serverless no persiste.
 */

const RAIZ = join(process.cwd(), ".datos");
const ARCHIVO = join(RAIZ, "crm.json");

type Base = { [C in NombreColeccion]: Record<string, Colecciones[C]> };

function vacia(): Base {
  return {
    usuarios: {},
    etapas: {},
    prospectos: {},
    actividades: {},
    notas: {},
    adjuntos: {},
    reuniones: {},
    ajustes: {},
  };
}

export class AlmacenLocal implements Almacen {
  readonly nombre = "local";

  private base: Base | null = null;
  /** Serializa las escrituras para no intercalar dos `writeFile`. */
  private cola: Promise<void> = Promise.resolve();

  private async cargar(): Promise<Base> {
    if (this.base) return this.base;
    try {
      this.base = { ...vacia(), ...(JSON.parse(await readFile(ARCHIVO, "utf8")) as Partial<Base>) };
    } catch {
      this.base = vacia();
    }
    return this.base;
  }

  private persistir(): Promise<void> {
    this.cola = this.cola.then(async () => {
      await mkdir(RAIZ, { recursive: true });
      await writeFile(ARCHIVO, JSON.stringify(this.base, null, 2));
    });
    return this.cola;
  }

  async listar<C extends NombreColeccion>(coleccion: C): Promise<Colecciones[C][]> {
    const base = await this.cargar();
    return Object.values(base[coleccion]) as Colecciones[C][];
  }

  async donde<C extends NombreColeccion, K extends keyof Colecciones[C]>(
    coleccion: C,
    campo: K,
    valor: Colecciones[C][K],
  ): Promise<Colecciones[C][]> {
    return (await this.listar(coleccion)).filter((doc) => doc[campo] === valor);
  }

  async obtener<C extends NombreColeccion>(coleccion: C, id: string): Promise<Colecciones[C] | null> {
    const base = await this.cargar();
    return (base[coleccion][id] as Colecciones[C] | undefined) ?? null;
  }

  async guardar<C extends NombreColeccion>(coleccion: C, doc: Colecciones[C]): Promise<void> {
    const base = await this.cargar();
    (base[coleccion] as Record<string, Colecciones[C]>)[doc.id] = doc;
    await this.persistir();
  }

  async actualizar<C extends NombreColeccion>(
    coleccion: C,
    id: string,
    cambios: Partial<Colecciones[C]>,
  ): Promise<void> {
    const base = await this.cargar();
    const actual = base[coleccion][id];
    if (!actual) return;
    (base[coleccion] as Record<string, Colecciones[C]>)[id] = { ...actual, ...cambios } as Colecciones[C];
    await this.persistir();
  }

  async borrar(coleccion: NombreColeccion, id: string): Promise<void> {
    const base = await this.cargar();
    delete base[coleccion][id];
    await this.persistir();
  }
}

export class ArchivosLocales implements Archivos {
  private ruta(relativa: string): string {
    // `normalize` + prefijo: una ruta con `..` no puede salir de la carpeta.
    const completa = normalize(join(RAIZ, "adjuntos", relativa));
    if (!completa.startsWith(join(RAIZ, "adjuntos"))) throw new Error("Ruta inválida");
    return completa;
  }

  async guardar(ruta: string, contenido: Buffer): Promise<void> {
    const destino = this.ruta(ruta);
    await mkdir(dirname(destino), { recursive: true });
    await writeFile(destino, contenido);
  }

  async leer(ruta: string): Promise<Buffer | null> {
    try {
      return await readFile(this.ruta(ruta));
    } catch {
      return null;
    }
  }

  async borrar(ruta: string): Promise<void> {
    await rm(this.ruta(ruta), { force: true });
  }
}
