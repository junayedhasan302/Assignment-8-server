# Pashe Daran — Backend API

Express.js + MongoDB + Better Auth backend for the **Pashe Daran** Social Development Events Platform.

## Features

- Better Auth authentication with MongoDB adapter and JWT plugin (`/api/auth/*`)
- JWKS-based JWT verification middleware (`middlewares/verifyToken.js`)
- Public upcoming events endpoints (`GET /events`, `GET /events/:id`) with Bangladesh (`Asia/Dhaka`) date filtering and ascending date sorting
- Protected event CRUD and join/leave endpoints (`POST /events`, `GET /my-events`, `PUT /events/:id`, `DELETE /events/:id`, `POST /events/:id/join`, `DELETE /events/:id/join`, `GET /joined-events`)

## Setup

```bash
npm install
cp .env.example .env
# Configure MONGODB_URI, BETTER_AUTH_SECRET, BETTER_AUTH_URL, CLIENT_URL
npm run dev
```
