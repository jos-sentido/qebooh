# CRM comercial de QEB

Seguimiento de prospección y ventas del equipo de QEB: pipeline por etapas,
ficha de cada prospecto con actividades, bitácora, adjuntos, reuniones y
detalles comerciales, y un calendario con las citas de todo el equipo.

Es una herramienta **interna** de QEB (capa de app, no núcleo): no forma parte
de la plataforma ni se vende a clientes.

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
pnpm --filter @qebooh/crm dev   # http://localhost:3002
```

Sin variables de entorno guarda todo en `apps/crm/.datos/` (ignorado por git).
La primera visita lleva a `/registro` para crear el primer administrador.

## Producción

Proyecto de Vercel aparte con Root Directory `apps/crm` (p. ej. `crm.qeb.mx`).
Variables (ver `.env.example`):

- `CRM_SECRETO` — firma de las cookies de sesión. Obligatoria.
- `FIREBASE_SERVICE_ACCOUNT` — Firestore del proyecto `qeb-ooh-e4d1f`; las
  colecciones llevan prefijo `crm_`.
- `FIREBASE_STORAGE_BUCKET` — Cloud Storage para adjuntos (carpeta `crm/`).

Límite de adjuntos: 4 MB por archivo (el cuerpo de una función de Vercel
admite ~4.5 MB).
