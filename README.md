# RentEase

A full-stack rental platform prototype (React + Express + MongoDB).

- `back/`: modular REST API (Express, Mongoose, JWT)
- `front/frontend/`: React app (Vite)

## Backend

One Express application, split into routes, middleware, validation schemas and models. It handles:

- signup and login, with bcrypt-hashed passwords and JWT authentication
- rental listings: public list, search and details; hosts create, edit and delete their own
- reviews on listings
- visit requests on listings
- contact messages to hosts

The API is stateless: there are no server sessions, and each private request carries its own token.
The only state kept in memory is the rate limit counters.

### Endpoints

Private routes expect the header `Authorization: Bearer <token>`. The token is returned by signup and login.

| Method | Path | Auth | Role or rule |
| --- | --- | --- | --- |
| GET | `/` | No | Basic status |
| GET | `/health` | No | 200 if MongoDB is connected, otherwise 503 |
| POST | `/api/users/signup` | No | Rate limited |
| POST | `/api/users/login` | No | Rate limited |
| GET | `/api/listings` | No | Filters: `location`, `city`, `minPrice`, `maxPrice`, `type`, `checkIn`, `checkOut` (50 results max) |
| GET | `/api/listings/:id` | No | |
| POST | `/api/listings` | Yes | Host |
| PATCH | `/api/listings/:id` | Yes | Host, owner of the listing |
| DELETE | `/api/listings/:id` | Yes | Host, owner of the listing |
| GET | `/api/listings/:listingId/reviews` | No | |
| POST | `/api/listings/:listingId/reviews` | Yes | Any user |
| GET | `/api/listings/:listingId/visits` | Yes | Owner of the listing |
| POST | `/api/listings/:listingId/visits` | Yes | Any user |
| GET | `/api/visits` | Yes | Requests the user sent, or received on their listings. Filters: `listingId`, `status`, `hostName`, `email`, `page`, `limit` (100 max) |
| GET | `/api/visits/:id` | Yes | Requester, or owner of the listing |
| PATCH | `/api/visits/:id/status` | Yes | Owner of the listing |
| DELETE | `/api/visits/:id` | Yes | Requester |
| POST | `/api/messages` | Yes | Any user |
| GET | `/api/messages` | Yes | Messages the user sent, or received on their listings |
| GET | `/api/messages/listing/:listingId` | Yes | Owner of the listing |
| GET | `/api/messages/host/:hostEmail` | Yes | Only the user's own email |
| PATCH | `/api/messages/:id/status` | Yes | Owner of the listing |

Errors are returned as `{ "message": "..." }`: 400 invalid input, 401 missing, invalid or expired token,
403 not allowed, 404 not found, 429 too many attempts. Validation errors also include an `errors` array.

### Environment variables

Copy `back/.env.example` to `back/.env`. Never commit `.env`.

| Variable | Required | Default | Purpose |
| --- | --- | --- | --- |
| `MONGODB_URI` | Yes | | MongoDB connection string (set by Docker Compose when you use it) |
| `JWT_SECRET` | Yes | | Key that signs the tokens. The API refuses to start with the placeholder |
| `JWT_EXPIRES_IN` | No | `1h` | Token lifetime, always with a unit (`15m`, `1h`) |
| `PORT` | No | `5000` | API port |
| `FRONTEND_URL` | No | `http://localhost:5173` | Origin(s) allowed by CORS, comma-separated |
| `AUTH_RATE_LIMIT_MAX` | No | `20` | Signup and login attempts per IP per 15 minutes, for each route |
| `TRUST_PROXY` | No | `0` | Number of reverse proxies in front of the API |

Generate a secret:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

### Run without Docker

You need Node.js 20.19 or later and a MongoDB server (local or Atlas).

```powershell
Copy-Item back/.env.example back/.env   # then set JWT_SECRET
npm install
npm run install:all
npm run dev
```

- API: http://localhost:5000
- App: http://localhost:5173

Optional demo listings: `npm run seed --prefix back`. **This deletes every existing listing first.**

### Run with Docker

```powershell
Copy-Item back/.env.example back/.env   # then set JWT_SECRET
docker compose up --build
```

This starts MongoDB, the API (http://localhost:5000) and the frontend (http://localhost:5173). MongoDB data is
kept in the `mongo-data` volume and its port is not published. `docker compose down` stops everything;
adding `-v` also deletes the data.

### Tests

```bash
cd back
npm install
npm test
```

The tests use Jest, Supertest and an in-memory MongoDB, so no database is needed. The first run downloads a
MongoDB binary and takes longer. GitHub Actions runs the tests and builds the API image on every push and pull request.

### Known limits

- No refresh tokens and no server-side logout: a token stays valid until it expires, then the user signs in again.
- No email verification, password reset or profile editing.
- The role (Tenant or Host) is chosen at signup and cannot be changed. There is no admin role.
- Rate limit counters are in memory: they reset on restart and are not shared between instances. In the Docker
  setup, logins made through the frontend container all count as one IP address.
- Demo listings have no owner, so nobody can edit them or read the messages sent about them. Visit requests and
  messages created before authentication was added are not linked to a sender.
- Deleting a listing does not delete its reviews, visit requests or messages.
- No online payment, and no check that a reviewer actually stayed in the place.

## Branch workflow (GitHub Flow)
1. Update local main: `git checkout main && git pull`
2. Create a feature branch: `git checkout -b feature/scope`
3. Commit small, atomic changes
4. Keep branch in sync: `git fetch && git rebase origin/main`
5. Push branch: `git push -u origin feature/scope`
6. Open a Pull Request → review → merge (squash or merge)

## Troubleshooting

- The API exits at startup: check `MONGODB_URI` and `JWT_SECRET` in `back/.env`
- 401 on every action: the token has expired, sign out and sign in again
- CORS error: `FRONTEND_URL` must match the address shown in the browser, including the port
- The frontend shows demo ads: the API is not running on port 5000, or the database has no listings
