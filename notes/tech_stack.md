# Schedule Planner App – Tech Stack

## Frontend
- React (Vite)
- Tailwind CSS
- ShadCN UI
- React Router DOM
- React Hook Form + Zod

## Backend
- Node.js + Express
- Prisma (ORM)
- Zod (validation)

## Database
- MySQL

## Realtime (Later Phase)
- Socket.io

## Authentication (Initial)
- JWT (JSON Web Tokens)

## Dev / Deployment
- Docker + Docker Compose
- Local hosting on mini PC (development phase)
- Later: GCP
  - Cloud Run (backend)
  - Cloud SQL (MySQL)

---

## Architecture Summary

Frontend (React + ShadCN)  
→ Backend (Express + Prisma)  
→ Database (MySQL)  
→ Deployment (Docker)

---

## Key Decisions

- Use tools already familiar to reduce friction
- Prisma for managing complex relationships cleanly
- ShadCN for flexible, customizable UI components
- Keep scheduling logic in a service layer (not in routes or UI)
- Delay realtime features and advanced auth until core features are stable

---

## Development Focus

1. Backend (database + API)
2. Desktop scheduler UI
3. Assignment logic
4. Then expand to mobile + realtime features
