# Chat App - Group Chat with Anonymous Mode

This project implements a simple group chat UI with anonymous mode, backed by Node.js, Socket.IO, and MySQL.

## Quick start (with Docker)

1. Ensure Docker & Docker Compose are installed.
2. Run:

```bash
docker-compose up --build
```

3. Wait for services to start. Then import `db.sql` into the MySQL server (or let the app create DB if you run it once with proper env).
4. Visit http://localhost:3000

## Run locally without Docker

1. Create a MySQL database and import `db.sql`.
2. Update DB creds in `server.js` or via environment variables.
3. Install dependencies and run:

```bash
npm install
npm start
```

## Notes
- This is a demo app; for production, secure environment variables, enable TLS, and add authentication.
