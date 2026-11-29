# SyllabusTrack - Syllabus Coverage Tracker

MERN capstone (Web Development III, topic 18). Students see how much of each subject's syllabus is covered and
plan their revision before exams. HODs build the syllabus with planned dates, teachers mark topics as covered, and the
app flags subjects that are **behind schedule** by comparing planned and actual dates.

- **Frontend:** React 18 + Vite, React Router, Context API, Fetch API, plain CSS (no UI library)
- **Backend:** Node.js, Express, Mongoose, bcrypt, jsonwebtoken, dotenv
- **Database:** MongoDB (local or Atlas)

**Live demo:** `<add your Netlify link here>`  |  **API:** `<add your Render link here>/api/health`

## Screenshots

| Login | Student dashboard |
| --- | --- |
| ![Login](docs/screenshots/01-login.png) | ![Student dashboard](docs/screenshots/02-student-dashboard.png) |

| Student subject page | Teacher marks topics covered |
| --- | --- |
| ![Student subject](docs/screenshots/03-student-subject.png) | ![Teacher](docs/screenshots/04-teacher-subject.png) |

| HOD creates a subject | Mobile and light theme |
| --- | --- |
| ![HOD form](docs/screenshots/05-hod-new-subject.png) | ![Mobile](docs/screenshots/06-mobile.png) |

## Features

| Requirement from the topic sheet | Where it is |
| --- | --- |
| Register and login, JWT access + refresh tokens, bcrypt passwords | `controllers/authController.js`, `utils/tokens.js`, `models/User.js` |
| Roles: student, teacher, HOD with RBAC middleware on teacher and HOD routes | `middleware/auth.js` (`protect`, `authorize`), `routes/*.js` |
| HOD creates subjects with units, topics and planned dates | `POST /api/subjects`, page `/subjects/new` |
| Teacher marks topics as covered with a date | `PATCH /api/topics/:id/cover` (only for the teacher's own subjects) |
| Student sees % covered per subject and ticks topics as revised | `GET /api/subjects`, `PATCH /api/topics/:id/revise` |
| **Unique twist:** "behind schedule" from planned vs actual dates | aggregation in `subjectController.getStatsFor` |
| **Unique twist:** revision progress bar drawn with plain CSS | `components/ProgressBar.jsx` + `.bar` styles in `index.css` (two `div`s, no library) |

Mandatory requirements:

| Requirement | Done |
| --- | --- |
| MVC backend (models, controllers, routes, middleware, config) | yes, see folder structure below |
| `.env` for secrets, never committed | yes, `.env.example` provided, `.gitignore` excludes `.env` |
| bcrypt + JWT access and refresh tokens | access token 15 min, refresh token 7 days, stored hashed and rotated on every refresh |
| Protected route and role-based route | every `/api` route except auth is protected; HOD / teacher / student routes use `authorize(...)` |
| Mongoose schemas with validation and a relationship | `User`, `Subject`, `Topic`, `Progress` with `ref`s and validators |
| Aggregation pipeline and index | 2 pipelines and 8 indexes, see [docs/database-schema.md](docs/database-schema.md) |
| Central error-handling middleware with HTTP status codes | `middleware/errorHandler.js` (400, 401, 403, 404, 409, 500) |
| REST API tested with Postman | [postman/SyllabusTrack.postman_collection.json](postman/SyllabusTrack.postman_collection.json) |
| React: routing, controlled forms, Context API, protected pages | `App.jsx`, `AuthContext`, `ToastContext`, `ProtectedRoute` |

### User roles

| Role | Can do |
| --- | --- |
| **Student** | See coverage % and revision % for every subject, see which subjects are behind schedule, tick covered topics as revised |
| **Teacher** | See the subjects assigned to them, mark topics as covered with a date, undo a mistake |
| **HOD** | Create, edit and delete subjects, units and topics (with planned dates), assign teachers, see every subject's progress |

Teachers and HODs need an **invite code** (set in the backend `.env`) when registering, so nobody can make
themselves HOD. Students register freely.

### How "behind schedule" works

- A topic is **overdue** if its planned date is before today and the teacher has not marked it covered.
- A topic is **covered late** if the teacher's covered date is after the planned date.
- A subject is **behind schedule** if it has at least one overdue topic.
- The white marker on every progress bar shows the **planned pace**: the share of topics that should be done by today.

## Folder structure

```
syllabustrack/
  backend/
    config/         db connection, role constants
    models/         User, Subject, Topic, Progress
    controllers/    authController, userController, subjectController, topicController
    routes/         authRoutes, userRoutes, subjectRoutes, topicRoutes
    middleware/     auth (protect + authorize), errorHandler
    utils/          AppError, asyncHandler, tokens, date helpers
    tests/          integration tests (node:test)
    app.js          express app          server.js  entry point          seed.js  demo data
  frontend/
    src/api/        fetch client with automatic token refresh
    src/context/    AuthContext, ToastContext
    src/components/ Navbar, ProtectedRoute, ProgressBar, TopicRow, ...
    src/pages/      Login, Register, Dashboard, SubjectDetail, SubjectForm, NotFound
  postman/          Postman collection
  docs/             ER diagram and schema, screenshots
```

## Run it locally

**Needs:** Node.js 18+ and MongoDB (local install or a free Atlas cluster).

### 1. Backend

```bash
cd backend
npm install
cp .env.example .env        # Windows: copy .env.example .env
# open .env and set MONGO_URI, JWT_ACCESS_SECRET, JWT_REFRESH_SECRET
npm run seed                # optional: demo users, subjects and topics (clears those collections!)
npm run dev                 # API on http://localhost:5000
```

### 2. Frontend

```bash
cd frontend
npm install
cp .env.example .env        # VITE_API_URL=http://localhost:5000/api
npm run dev                 # app on http://localhost:5173
```

### Demo accounts (after `npm run seed`)

All use the password `Password@123`.

| Role | Email |
| --- | --- |
| HOD | hod@syllabustrack.dev |
| Teacher | teacher1@syllabustrack.dev, teacher2@syllabustrack.dev |
| Student | student1@syllabustrack.dev, student2@syllabustrack.dev |

### Run the tests

```bash
cd backend
npm test        # needs MongoDB running; uses a separate "syllabustrack_test" database and wipes it
```

## Environment variables

### backend/.env

| Name | Example | Meaning |
| --- | --- | --- |
| `PORT` | `5000` | API port (Render sets this itself) |
| `NODE_ENV` | `development` | use `production` when deployed |
| `MONGO_URI` | `mongodb://127.0.0.1:27017/syllabustrack` | MongoDB connection string |
| `JWT_ACCESS_SECRET` | long random string | signs access tokens |
| `JWT_REFRESH_SECRET` | another long random string | signs refresh tokens |
| `ACCESS_TOKEN_EXPIRES` | `15m` | access token lifetime |
| `REFRESH_TOKEN_EXPIRES` | `7d` | refresh token lifetime |
| `CLIENT_URL` | `http://localhost:5173` | frontend origin allowed by CORS (comma separated for several) |
| `TEACHER_INVITE_CODE` | `TEACH-2026` | code needed to register as a teacher |
| `HOD_INVITE_CODE` | `HOD-2026` | code needed to register as HOD |

Generate a secret: `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`

### frontend/.env

| Name | Example | Meaning |
| --- | --- | --- |
| `VITE_API_URL` | `http://localhost:5000/api` | backend URL, must end with `/api` |
| `VITE_DEMO_LOGINS` | `true` | set `false` to hide the demo-account buttons on the login page |

## API documentation

Base URL: `http://localhost:5000/api`. Protected routes need the header `Authorization: Bearer <accessToken>`.
Errors always look like `{ "success": false, "message": "...", "errors": [...] }`.

### Auth

| Method | Endpoint | Access | Body | Notes |
| --- | --- | --- | --- | --- |
| POST | `/auth/register` | public | `name, email, password, role?, department?, semester?, inviteCode?` | teacher/hod need `inviteCode`. Returns `user, accessToken, refreshToken` |
| POST | `/auth/login` | public | `email, password` | returns `user, accessToken, refreshToken` |
| POST | `/auth/refresh` | public | `refreshToken` | rotates: the old refresh token stops working |
| POST | `/auth/logout` | public | `refreshToken` | invalidates that refresh token |
| GET | `/auth/me` | any logged-in user | - | current user |

### Users

| Method | Endpoint | Access | Notes |
| --- | --- | --- | --- |
| GET | `/users/teachers` | HOD | teachers list for the "assign teacher" dropdown |

### Subjects

| Method | Endpoint | Access | Notes |
| --- | --- | --- | --- |
| GET | `/subjects?q=&semester=&department=&status=behind` | all roles | teacher sees only own subjects. Each subject has `stats` (coverage %, overdue, `behind`, planned pace; students also get revision %) |
| GET | `/subjects/:id` | all roles (teacher: own) | subject, units with topics, status of every topic, stats |
| POST | `/subjects` | HOD | `code, name, department, semester, teacher, units: [{ title, topics: [{ title, plannedDate }] }]` |
| PUT | `/subjects/:id` | HOD | change code, name, department, semester, teacher |
| DELETE | `/subjects/:id` | HOD | also deletes its topics and progress |
| POST | `/subjects/:id/units` | HOD | `{ title }` |
| PUT | `/subjects/:id/units/:unitId` | HOD | rename unit |
| DELETE | `/subjects/:id/units/:unitId` | HOD | also deletes the unit's topics |
| POST | `/subjects/:id/topics` | HOD | `{ unitId, title, plannedDate }` |

### Topics

| Method | Endpoint | Access | Body | Notes |
| --- | --- | --- | --- | --- |
| PUT | `/topics/:id` | HOD | `title?, plannedDate?` | |
| DELETE | `/topics/:id` | HOD | - | |
| PATCH | `/topics/:id/cover` | teacher (own subject), HOD | `coveredOn?` (`YYYY-MM-DD`, default today) | future dates rejected |
| PATCH | `/topics/:id/uncover` | teacher (own subject), HOD | - | also clears students' revised ticks |
| PATCH | `/topics/:id/revise` | student | `revised: true / false` | only covered topics can be revised |

### Status codes used

`200` ok, `201` created, `400` validation / bad id / bad date, `401` missing, invalid or expired token,
`403` wrong role or not your subject, `404` not found, `409` duplicate (email, subject code), `500` server error.
An expired access token returns `401` with `"code": "TOKEN_EXPIRED"`; the frontend then calls `/auth/refresh` once and retries.

### Postman

Import `postman/SyllabusTrack.postman_collection.json`, run `npm run seed` first, then run the collection
top to bottom (or use the Collection Runner). Tokens and ids are saved automatically by the test scripts.

## Deployment

You need three free accounts: MongoDB Atlas (database), Render (backend) and Netlify (frontend).
Push the project to GitHub first (see the section below).

### 1. Database - MongoDB Atlas

1. Create a free **M0** cluster.
2. *Database Access*: add a user with a password.
3. *Network Access*: add `0.0.0.0/0` (allow from anywhere), because Render's IP changes.
4. *Connect > Drivers*: copy the connection string and put your database name in it, for example
   `mongodb+srv://USER:PASSWORD@cluster0.xxxxx.mongodb.net/syllabustrack?retryWrites=true&w=majority`.

### 2. Backend - Render

1. *New > Web Service*, connect your GitHub repo.
2. **Root Directory:** `backend` | **Build Command:** `npm install` | **Start Command:** `npm start`
3. Add the environment variables from the table above. Set `NODE_ENV=production`, `MONGO_URI` to your Atlas string,
   and `CLIENT_URL` to your Netlify URL **without a trailing slash** (add it after step 3 if you do not have it yet).
4. Deploy and open `https://YOUR-API.onrender.com/api/health`. You should see `{"success":true,...}`.
5. (Optional) put demo data in the cloud database from your own computer:
   set `MONGO_URI` in `backend/.env` to the Atlas string and run `npm run seed`. This wipes those collections.

The free Render plan sleeps after inactivity, so the first request can take about 50 seconds.

### 3. Frontend - Netlify

1. *Add new site > Import from Git*, pick the repo.
2. **Base directory:** `frontend` | **Build command:** `npm run build` | **Publish directory:** `frontend/dist`
3. *Site settings > Environment variables*: `VITE_API_URL` = `https://YOUR-API.onrender.com/api`
4. Deploy. `frontend/public/_redirects` already makes page refreshes work with React Router.
5. Go back to Render and set `CLIENT_URL` to the Netlify URL, then redeploy the backend.

### Troubleshooting

| Problem | Fix |
| --- | --- |
| "Cannot reach the server" in the browser | `VITE_API_URL` is wrong, or `CLIENT_URL` on the backend does not exactly match the frontend URL (no trailing slash) |
| Netlify says it cannot find the publish directory | change *Publish directory* to `dist` (some Netlify versions are relative to the base directory) |
| Netlify shows "Page not found" on refresh | `public/_redirects` is missing from the build |
| Backend exits with "Missing environment variables" | create `backend/.env` from `.env.example` |
| `bcrypt` fails to install | use Node 18 or 20 LTS; delete `node_modules` and run `npm install` again |
| Cannot register as teacher/HOD | use the invite codes from `backend/.env` |

## Push to GitHub

```bash
git init
git add .
git commit -m "feat: initial SyllabusTrack project"
git branch -M main
git remote add origin https://github.com/<your-username>/syllabustrack.git
git push -u origin main
```

Check `git status` before the first commit: `.env` files and `node_modules` must not appear (the `.gitignore` handles this).

## Database design

See [docs/database-schema.md](docs/database-schema.md) for the ER diagram, relationships, indexes and the aggregation pipelines.

## Security notes

- Passwords are hashed with bcrypt (cost 10); the hash is never returned by the API (`select: false`).
- Refresh tokens are stored only as SHA-256 hashes, rotated on use, and removed on logout.
- Teacher and HOD registration needs an invite code from the server's `.env`.
- A teacher can only change topics in subjects assigned to them; the check runs on the server, not just in the UI.
- Request bodies are limited to 100 kb and CORS only allows the configured frontend origins.
