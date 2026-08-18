# ServiceFlow

Multi-tenant B2B service operations demo with SLA, RBAC and organization isolation.

Portfolio demonstration. Organizations, users and tickets are synthetic. This is not a real SaaS business.

![Dispatcher dashboard](docs/screenshots/dashboard.png)

## Engineering highlights

- Organization isolation is enforced in the application layer, not in the UI
- Ticket workflow with a role-aware status machine
- SLA deadlines computed from priority (first response + resolution)
- RBAC: client, dispatcher, technician, admin
- Audit log, public vs internal comments, file upload checks

## Stack

Next.js · TypeScript · Prisma · PostgreSQL · Vitest · Docker Compose (Postgres)

## Run locally

Node.js 20+ and Docker.

`.env.example` sets `DEMO_MODE=true` for one-click demo login. The application default without that variable is **false**.

```bash
cp .env.example .env
npm install
npm run db:up
npm run db:setup
npm run dev
```

Open http://localhost:3002/demo

| Role | Persona | Organization |
| --- | --- | --- |
| Client | Maria Smirnova | Nord Office Group |
| Dispatcher | Elena Orlova | — |
| Technician | Alexander Morozov | — |
| Admin | Demo Admin | — |

Central ticket: `SF-1024`. Seed password for credentials login: `serviceflow-demo` (local demo only).

## Screenshots

![Ticket list](docs/screenshots/tickets.png)

![Ticket detail](docs/screenshots/ticket-detail.png)

![Admin audit](docs/screenshots/admin-audit.png)

## Architecture

```
Browser → Next.js App Router / REST
       → tickets, comments, work, admin
       → RBAC, tenant scope, status machine, SLA
       → Prisma → PostgreSQL
```

## Tests

```bash
npm test
npm run lint
npm run typecheck
npm run build
```

Coverage includes SLA, status transitions, RBAC, demo auth, tenant isolation, internal notes and audit.

## Production notes

Set `DEMO_MODE=false`, replace `AUTH_SECRET`, and do not publish seed passwords. Local object storage is not S3.

## Public demo

Live URL: https://efm1k-serviceflow.vercel.app/demo

`DEMO_MODE=true` on this host only. Code default remains `false`. Data is synthetic. Visitors share one seeded database; ticket mutations are allowed. There is no public “delete everything” control. Reset is `npx prisma db seed` against the demo database (wipes operational rows and restores 34 tickets including SF-1024). Uploads use ephemeral local disk on the host.

Part of a larger engineering portfolio. Other demo applications are published separately.
