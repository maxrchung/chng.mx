# chng.mx

Minimal URL shortener with an Angular frontend and a Go + PostgreSQL backend.

https://chng.mx

<img width="1920" height="1032" alt="image" src="https://github.com/user-attachments/assets/2227c64c-3602-4f2e-a10f-10d101d978de" />

## Structure

- `frontend/` — Angular app (`ng serve` on `http://localhost:4200`)
- `backend/` — Go HTTP API (`http://localhost:8080`) and Postgres `compose.yaml`
- `Dockerfile` — Multi-stage production build combining `frontend/` and `backend/` into a single server on port `8080`

## Local Development

### 1. Database

```powershell
cd backend
docker compose up -d
```

Inspect tables/rows with `psql`:

```powershell
docker compose exec db psql -U chngmx -d chngmx
```

Common `psql` commands: `\dt` (list tables), `\d links` (describe table), `SELECT * FROM links;`, `\q` (quit).

To wipe and reset the database:

```powershell
docker compose down -v
docker compose up -d
```

### 2. Backend

```powershell
cd backend
go run .
```

The backend listens on `http://localhost:8080` and creates the `links` table automatically on startup.

### 3. Frontend

```powershell
cd frontend
npm install
npm start
```

The frontend dev server runs on `http://localhost:4200` and posts to `http://localhost:8080/shorten` in dev mode.

## Environment Variables (Backend)

| Variable | Description | Default (dev) |
| --- | --- | --- |
| `ENV` | Set to `production` in prod to generate `https://` short URLs, restrict CORS to `chng.mx` / `www.chng.mx`, and require `DATABASE_URL`. | unset (dev mode) |
| `DATABASE_URL` | PostgreSQL connection string. Required when `ENV=production`. | `postgres://chngmx:dev@localhost:5432/chngmx?sslmode=disable` |
