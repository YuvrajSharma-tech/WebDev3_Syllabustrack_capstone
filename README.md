# SyllabusTrack - Syllabus Coverage Tracker

MERN capstone for Web Development III (topic 18). Students see how much of each subject's syllabus has been covered and plan their revision. The HOD builds the syllabus with planned dates, teachers mark topics as covered, and the app flags subjects that are **behind schedule** by comparing planned and actual dates.

**Live app:** https://syllabstrack.netlify.app
**API health check:** https://webdev3-syllabustrack-capstone.onrender.com/api/health

> The backend runs on Render's free plan, which sleeps when idle. The first request after a break can take about 50 seconds.

**Try it:** open the live app and click the **Student**, **Teacher** or **HOD** button on the login page to sign in with a demo account.

**Stack:** React 18 + Vite, React Router, Context API, Fetch API, plain CSS | Node.js, Express, Mongoose, bcrypt, jsonwebtoken | MongoDB Atlas

## Screenshots

| Login | Student dashboard |
| --- | --- |
| ![Login](docs/screenshots/01-login.png) | ![Student dashboard](docs/screenshots/02-student-dashboard.png) |

| Student subject page | Teacher marks topics covered |
| --- | --- |
| ![Student subject](docs/screenshots/03-student-subject.png) | ![Teacher](docs/screenshots/04-teacher-subject.png) |

| HOD creates a subject | Mobile |
| --- | --- |
| ![HOD form](docs/screenshots/05-hod-new-subject.png) | ![Mobile](docs/screenshots/06-mobile.png) |

## Features

### User roles

| Role | Can do |
| --- | --- |
| **Student** | See coverage % and revision % for every subject, see which subjects are behind schedule, tick covered topics as revised |
| **Teacher** | See the subjects assigned to them, mark topics as covered with a date, undo a mistake |
| **HOD** | Create, edit and delete subjects, units and topics with planned dates, assign teachers, see every subject's progress |

Teachers and HODs need an **invite code** (set on the server) to register, so nobody can make themselves HOD. Students register freely.

### Unique twists

- **Behind-schedule detection.** A topic is *overdue* if its planned date has passed and it is not covered. It is *covered late* if the teacher's covered date is after the planned date. A subject is flagged *behind schedule* when it has at least one overdue topic. This is calculated with a MongoDB aggregation pipeline.
- **Revision progress bar in plain CSS.** The bars are two `div`s with no chart library. The white marker on each bar shows the planned pace: the share of topics that should be done by today.

### Requirements checklist

| Requirement | Where |
| --- | --- |
| Register and login with bcrypt and JWT access + refresh tokens | `controllers/authController.js`, `utils/tokens.js`, `models/User.js` |
| Role-based access control (student, teacher, HOD) | `middleware/auth.js` (`protect`, `authorize`) and `routes/` |
| Protected routes and role-based routes | every API route except auth needs a token; HOD, teacher and student routes use `authorize(...)` |
| MVC backend | `config/`, `models/`, `controllers/`, `routes/`, `middleware/` |
| Mongoose schemas with validation and relationships | `User`, `Subject`, `Topic`, `Progress` |
| Aggregation pipeline and indexes | 2 pipelines and 8 indexes, see [docs/database-schema.md](docs/database-schema.md) |
| Central error-handling middleware | `middleware/errorHandler.js` |
| Secrets in `.env`, never committed | `.env.example` files and `.gitignore` |
| REST API tested with Postman | [postman/SyllabusTrack.postman_collection.json](postman/SyllabusTrack.postman_collection.json) |
| React routing, controlled forms, Context API, protected pages | `App.jsx`, `AuthContext`, `ToastContext`, `ProtectedRoute` |

## Folder structure

```
syllabustrack/
  backend/
    config/         database connection, role constants
    models/         User, Subject, Topic, Progress
    controllers/    auth, user, subject, topic
    routes/         auth, user, subject, topic
    middleware/     auth (protect + authorize), errorHandler
    utils/          AppError, asyncHandler, tokens, date helpers
    tests/          integration tests
    app.js  server.js  seed.js
  frontend/
    src/api/        fetch client with automatic token refresh
    src/context/    AuthContext, ToastContext
    src/components/ Navbar, ProtectedRoute, ProgressBar, TopicRow, ...
    src/pages/      Login, Register, Dashboard, SubjectDetail, SubjectForm
  postman/          Postman collection
  docs/             ER diagram and schema, screenshots
```

## Run locally

Needs Node.js 18+ and MongoDB (local or a free Atlas cluster).

**Backend**

```bash
cd backend
npm install
cp .env.example .env     # Windows: copy .env.example .env
# edit .env: set MONGO_URI and the two JWT secrets
npm run seed             # optional: demo data (clears the users, subjects, topics and progress collections)
npm run dev              # http://localhost:5000
```

**Frontend**

```bash
cd frontend
npm install
cp .env.example .env     # VITE_API_URL=http://localhost:5000/api
npm run dev              # http://localhost:5173
```

**Tests** (needs MongoDB running, uses a separate test database)

```bash
cd backend
npm test
```

## Environment variables

**backend/.env**

| Name | Meaning |
| --- | --- |
| `PORT` | API port, default `5000` |
| `NODE_ENV` | `development` or `production` |
| `MONGO_URI` | MongoDB connection string |
| `JWT_ACCESS_SECRET` | secret for access tokens (long random string) |
| `JWT_REFRESH_SECRET` | secret for refresh tokens (another long random string) |
| `ACCESS_TOKEN_EXPIRES` | access token lifetime, default `15m` |
| `REFRESH_TOKEN_EXPIRES` | refresh token lifetime, default `7d` |
| `CLIENT_URL` | frontend origin allowed by CORS, no trailing slash |
| `TEACHER_INVITE_CODE` | code needed to register as a teacher |
| `HOD_INVITE_CODE` | code needed to register as HOD |

**frontend/.env**

| Name | Meaning |
| --- | --- |
| `VITE_API_URL` | backend URL, must end with `/api` |
| `VITE_DEMO_LOGINS` | set to `false` to hide the demo buttons on the login page |

## API documentation

Base URL: `https://webdev3-syllabustrack-capstone.onrender.com/api` (locally `http://localhost:5000/api`).
Protected routes need the header `Authorization: Bearer <accessToken>`.
Errors always look like `{ "success": false, "message": "..." }`.

### Auth

| Method | Endpoint | Access | Notes |
| --- | --- | --- | --- |
| POST | `/auth/register` | public | `name, email, password, role?, department?, semester?, inviteCode?` |
| POST | `/auth/login` | public | `email, password`, returns `user, accessToken, refreshToken` |
| POST | `/auth/refresh` | public | `refreshToken`, rotates the refresh token |
| POST | `/auth/logout` | public | `refreshToken`, invalidates it |
| GET | `/auth/me` | any logged-in user | current user |

### Users

| Method | Endpoint | Access | Notes |
| --- | --- | --- | --- |
| GET | `/users/teachers` | HOD | teachers for the "assign teacher" dropdown |

### Subjects

| Method | Endpoint | Access | Notes |
| --- | --- | --- | --- |
| GET | `/subjects?q=&semester=&department=&status=behind` | all roles | teacher sees only their own. Each subject includes `stats` (coverage %, overdue topics, `behind`, planned pace, and revision % for students) |
| GET | `/subjects/:id` | all roles (teacher: own) | subject, units, topics with status, stats |
| POST | `/subjects` | HOD | `code, name, department, semester, teacher, units: [{ title, topics: [{ title, plannedDate }] }]` |
| PUT | `/subjects/:id` | HOD | edit subject details |
| DELETE | `/subjects/:id` | HOD | also deletes its topics and progress |
| POST | `/subjects/:id/units` | HOD | `{ title }` |
| PUT | `/subjects/:id/units/:unitId` | HOD | rename a unit |
| DELETE | `/subjects/:id/units/:unitId` | HOD | also deletes the unit's topics |
| POST | `/subjects/:id/topics` | HOD | `{ unitId, title, plannedDate }` |

### Topics

| Method | Endpoint | Access | Notes |
| --- | --- | --- | --- |
| PUT | `/topics/:id` | HOD | `title?, plannedDate?` |
| DELETE | `/topics/:id` | HOD | |
| PATCH | `/topics/:id/cover` | teacher (own subject), HOD | `coveredOn?` as `YYYY-MM-DD`, defaults to today, future dates rejected |
| PATCH | `/topics/:id/uncover` | teacher (own subject), HOD | also clears students' revised ticks |
| PATCH | `/topics/:id/revise` | student | `revised: true/false`, only covered topics |

**Status codes:** `200` ok, `201` created, `400` validation error or bad id, `401` missing or expired token, `403` wrong role or not your subject, `404` not found, `409` duplicate (email or subject code), `500` server error.

### Postman

Import `postman/SyllabusTrack.postman_collection.json` and run the collection from top to bottom. Tokens and ids are saved automatically by the test scripts. Set the `baseUrl` collection variable to the live API URL above, or to `http://localhost:5000/api` for local testing.

## Database design

The ER diagram, relationships, indexes and aggregation pipelines are documented in [docs/database-schema.md](docs/database-schema.md).

## Deployment

| Part | Service |
| --- | --- |
| Database | MongoDB Atlas (free M0 cluster, network access `0.0.0.0/0`) |
| Backend | Render web service, root directory `backend`, build `npm install`, start `npm start` |
| Frontend | Netlify, base directory `frontend`, build `npm run build`, publish `dist`, env var `VITE_API_URL` |

`CLIENT_URL` on Render must exactly match the Netlify URL (no trailing slash), otherwise the browser blocks requests with a CORS error.

## Security notes

- Passwords are hashed with bcrypt and never returned by the API.
- Refresh tokens are stored only as SHA-256 hashes, rotated on every refresh and removed on logout.
- Teacher and HOD registration requires an invite code kept in the server's environment variables.
- A teacher can only change topics in subjects assigned to them. The check runs on the server.
- Request bodies are limited to 100 kb and CORS only allows the configured frontend origin.