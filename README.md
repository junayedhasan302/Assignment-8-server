# Pashe Daran — Social Development Events Platform (Server)

Express.js 5 + MongoDB + Better Auth backend API for **Pashe Daran** (*একসাথে, মানুষের পাশে। | Stand Together*).

- **Server Repository:** https://github.com/junayedhasan302/Assignment-8-server
- **Client Repository:** https://github.com/junayedhasan302/Assignment-8-client

---

## Key Features

- **Better Auth + MongoDB Adapter:** Email/password authentication, Google OAuth social login (enabled via environment variables), and session management mounted at `/api/auth/*splat`.
- **JWKS JWT Verification:** Protected APIs validate `Authorization: Bearer <token>` signatures, issuer, and audience against Better Auth's JWKS endpoint using `jose`.
- **Ownership & Authorization Enforcement:** User identity is extracted exclusively from the verified JWT payload (`req.user.email`). Client-supplied creator/owner fields are ignored.
- **Timezone-Safe Date Handling (`Asia/Dhaka`):** Upcoming events exclude past dates, sort chronologically ascending, and support `.limit(6)` directly in MongoDB for the Home Page.
- **Join & Leave Rules:** Prevents creators from joining or leaving their own events, prevents duplicate joins (`409`), and prevents leaving unjoined events (`404`).
- **Newsletter Persistence:** Validates and stores unique subscriber emails in MongoDB.

---

## Tech Stack

- **Runtime & Framework:** Node.js, Express.js 5 (JavaScript, ES Modules)
- **Database:** MongoDB (`mongodb` official driver)
- **Authentication:** Better Auth (`better-auth`, `@better-auth/mongo-adapter`, `jwt` plugin)
- **Security:** `jose` (`createRemoteJWKSet`, `jwtVerify`), `cors`

---

## Project Structure

```text
server-side/
├── middlewares/
│   └── verifyToken.js     # JWKS JWT signature, issuer & audience verification
├── auth.js                # Better Auth config (MongoDB adapter, Google OAuth, JWT)
├── db.js                  # MongoClient & database connection
├── index.js               # Express app, routes, validation & MongoDB indexes
├── .env.example           # Required environment variable template
└── package.json
```

---

## API Endpoints

### Authentication (Better Auth)
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `ALL` | `/api/auth/*splat` | Public | Better Auth endpoints (sign-up, sign-in, Google OAuth, session, `/token`, `/jwks`) |

### Events & Newsletter
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/` | Public | Server health check |
| `GET` | `/events` | Public | List upcoming events (`date >= today` in `Asia/Dhaka`), sorted ascending; supports `?limit=` and `?category=` |
| `GET` | `/events/:id` | Public | Get single event details (validates `ObjectId`) |
| `POST` | `/events` | Protected (JWT) | Create a new event (validates fields & future date) |
| `GET` | `/my-events` | Protected (JWT) | List all events (past & upcoming) created by the authenticated user |
| `PUT` | `/events/:id` | Protected (JWT) | Update an event (owner only) |
| `DELETE` | `/events/:id` | Protected (JWT) | Delete an event (owner only) |
| `POST` | `/events/:id/join` | Protected (JWT) | Join another user's event (`$addToSet`, blocks self-join & duplicate join) |
| `DELETE` | `/events/:id/join` | Protected (JWT) | Leave a joined event (`$pull`, blocks creator & unjoined events) |
| `GET` | `/joined-events` | Protected (JWT) | List events joined by the authenticated user, sorted ascending |
| `POST` | `/newsletter/subscribe` | Public | Validate and save unique newsletter subscriber email |

---

## Database Collections & Indexes

- **`events`:**
  - `{ date: 1 }`
  - `{ creatorEmail: 1, date: 1 }`
  - `{ joinedUsers: 1, date: 1 }`
- **`newsletter_subscribers`:**
  - `{ email: 1 }` (`unique: true`)
- **Better Auth collections:** `user`, `session`, `account`, `verification`, `jwks`

---

## Environment Variables

Create `server-side/.env` using `server-side/.env.example`:

```env
PORT=5000
MONGODB_URI=mongodb+srv://<username>:<password>@<cluster>.mongodb.net/?retryWrites=true&w=majority
BETTER_AUTH_SECRET=<generate-a-long-random-secret>
BETTER_AUTH_URL=http://localhost:5000
CLIENT_URL=http://localhost:3000

# Optional: Google OAuth credentials
GOOGLE_CLIENT_ID=<your-google-client-id>
GOOGLE_CLIENT_SECRET=<your-google-client-secret>
```

---

## Installation & Running Locally

```bash
cd server-side
npm install
cp .env.example .env
# Fill in your MongoDB URI, Better Auth secret, and optional Google OAuth credentials
npm run dev
```

Server runs at `http://localhost:5000`.
