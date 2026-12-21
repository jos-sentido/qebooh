# CRM comercial de QEB

Seguimiento de prospección y ventas del equipo de QEB: pipeline por etapas,
ficha de cada prospecto con actividades, bitácora, adjuntos, reuniones y
detalles comerciales, y un calendario con las citas de todo el equipo.

Es una herramienta **interna** de QEB (capa de app, no núcleo): no forma parte
de la plataforma ni se vende a clientes.

Vive dentro de `apps/web` y se sirve en **`propuestas.qeb.mx/crm`**, en el mismo
proyecto de Vercel y la misma base que el índice de propuestas:

| Pieza | Dónde |
| --- | --- |
| Páginas | `apps/web/app/crm/` (`/crm` es igual en el navegador y en el router: el middleware no le antepone la sección) |
| Componentes | `apps/web/components/crm/` |
| Datos, sesión y acciones | `apps/web/lib/crm/` |

## Prospectos de la presentación

El botón "Registrar prospecto" de la presentación comercial guarda en
`prospectos_propuestas` (`apps/web/lib/prospectos.ts`). Al abrir el pipeline,
`lib/crm/presentacion.ts` trae cada registro nuevo como prospecto en la primera
etapa, con id `pres-{id}`, la etiqueta "presentación" y, como responsable, el
usuario cuyo nombre coincide con el asesor (si no hay coincidencia, el primer
administrador).

- El CRM **sólo lee** ese registro: nunca escribe ni borra en
  `prospectos_propuestas`. La lista del índice y la descarga para Excel siguen
  igual.
- Cada registro entra una vez. Lo que se edite después en la presentación se ve
  en la tarjeta "Registro de la presentación" de la ficha, que lee el registro
  vivo.
- Hace falta al menos un administrador en el CRM para que entren.

## Nada se borra

Eliminar un prospecto lo **archiva**: sale del pipeline, del calendario, de las
bandejas y de los reportes, pero conserva actividades, bitácora, reuniones y
adjuntos, y un admin lo restaura desde la ficha (filtro "Archivados" en la vista
lista). Archivar es también lo que evita que un prospecto de la presentación
vuelva a entrar.

## Qué hace

| Pantalla          | Para qué                                                                                   |
| ----------------- | ------------------------------------------------------------------------------------------ |
| Pipeline          | Tablero kanban (arrastrar entre etapas; soltar en Ganado/Perdido para cerrar) y vista lista |
| Ficha de prospecto| Actividades (tareas con fecha, prioridad y responsable), bitácora, reuniones, adjuntos, contactos, detalles comerciales, equipo |
| Mis actividades   | Bandeja de tareas de todos los prospectos: vencidas, hoy, próximos 7 días                   |
| Calendario        | Reuniones de todos (mes, semana, agenda), filtro por persona y modalidad                     |
| Equipo            | Usuarios, roles y carga de cada quien                                                       |
| Ajustes           | Etapas del pipeline y contraseña                                                            |

Reglas de diseño:

- **Ganado y perdido no son etapas**, son el estatus de cierre. Sólo lo ganado
  cuenta como venta; el pipeline abierto se reporta aparte.
- **Permisos**: todos ven todo; editan el responsable, sus colaboradores y los
  administradores. Los usuarios los crea un admin.
- **Bitácora automática**: cada cambio de etapa, estatus, equipo, adjunto o
  reunión queda anotado en la bitácora del prospecto.
- **Reuniones virtuales** guardan plataforma y enlace (se puede generar uno de
  Jitsi al instante o abrir Meet/Zoom); las **presenciales**, dirección con
  enlace a Google Maps. Cada reunión se agrega a Google Calendar con un clic
  o se descarga como `.ics` (Outlook, Apple).

## Desarrollo

```bash
pnpm dev   # http://localhost:3000/crm
```

Sin Firebase guarda todo en `apps/web/.datos/` (ignorado por git); nunca toca
la base real. La primera visita lleva a `/crm/registro` para crear el primer
administrador.

## Producción

No necesita proyecto propio: es el mismo despliegue de `apps/web`. Variables:

- `FIREBASE_SERVICE_ACCOUNT` — la que ya existe. Colecciones con prefijo `crm_`
  en `qeb-ooh-e4d1f`.
- `FIREBASE_STORAGE_BUCKET` — opcional. Sin ella los adjuntos van al bucket por
  defecto del proyecto (`{proyecto}.firebasestorage.app` o `.appspot.com`, el
  que exista), carpeta `crm/`. Si Storage no está activado en Firebase, todo
  funciona salvo subir adjuntos, y la pantalla lo dice.
- `CRM_SECRETO` — opcional. Sin ella las sesiones se firman con
  `QEB_CLAVE_PROPUESTAS`, así que rotar esa clave cierra también las sesiones
  del CRM.

Acceso: cuentas propias del CRM (correo y contraseña), independientes de la clave
del índice, porque el CRM necesita saber quién es quién (responsables,
colaboradores, agenda).

Límite de adjuntos: 4 MB por archivo (el cuerpo de una función de Vercel
admite ~4.5 MB).
