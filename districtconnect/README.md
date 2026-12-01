# DistrictConnect

Integrated District Dashboard and Administrative Workflow Management System,
prepared for the Office of the District Magistrate, Khagaria, Bihar.
Built with MongoDB, Express, React and Node.js (MERN).

> All data shipped with this project is fictional sample data for demonstration.

## Features

| Module | What it does |
|---|---|
| District overview | Overdue works, files and actions in one list; department progress; budget utilisation |
| Works and programmes | Register works and schemes; budget, timeline, progress updates with photos, inspections |
| Administrative files | Open files, forward or return them with notes, record decisions, attach documents, full movement history |
| Actions and follow-up | Assign tasks with priority and deadline, track overdue items, resolve with evidence |
| Departmental assets | Asset register, condition, inspection schedule, maintenance history |
| Public feedback | Citizens report issues on public works and track them by ticket number; staff acknowledge, assign and resolve |
| Reports | Department performance, pending actions by officer, delayed works, overdue files (CSV and print) |
| Administration | Users and roles, departments, activity log |

## Requirements

- Node.js 18 or newer (check with `node -v`)
- One of these databases:
  - MongoDB installed locally (Community Server 6 or 7), or
  - A free MongoDB Atlas cluster, or
  - Docker (`docker compose up -d` starts MongoDB), or
  - Nothing at all, using demo mode (step 3, option B)

## How to run

### 1. Unzip and open the project folder

```bash
cd districtconnect
```

### 2. Install everything

```bash
npm run setup
```

This installs the root, server and client packages and creates `server/.env`
with a random secret key.

### 3. Choose a database

**Option A: MongoDB (recommended)**

Make sure MongoDB is running. The default setting in `server/.env` is:

```
MONGO_URI=mongodb://127.0.0.1:27017/districtconnect
```

For Atlas, replace that line with your connection string. Then load the sample data:

```bash
npm run seed
```

**Option B: no MongoDB installed (demo mode)**

```bash
npm run setup:demo
```

This uses a temporary in-memory database and loads sample data each time the
server starts. The first start downloads about 100 MB. All data is lost when
you stop the server. (No need to run `npm run seed` in this mode.)

### 4. Start the app

```bash
npm run dev
```

- Web app: http://localhost:5173
- API health check: http://localhost:5000/api/health

### 5. Sign in

| Role | Email | Password |
|---|---|---|
| District administrator | admin@districtconnect.local | Admin@123 |
| Department officer (RWD) | officer.rwd@districtconnect.local | Officer@123 |
| Field staff (RWD) | field.rwd@districtconnect.local | Field@123 |

Other officers follow the same pattern: officer.phed, officer.bcd, officer.edu,
officer.health, officer.rdd, officer.rev (password `Officer@123`), and
field.phed, field.rdd (password `Field@123`). The login page also lists the
three main accounts; click one to fill it in.

Public feedback page (no sign-in needed): http://localhost:5173/public/feedback

## Deploying on Vercel

See [DEPLOY-VERCEL.md](DEPLOY-VERCEL.md).

## Running as a single server (for a demo or deployment)

```bash
npm start
```

This builds the React app and serves everything from http://localhost:5000.

## Scripts

| Command | Purpose |
|---|---|
| `npm run setup` | Install all packages and create `server/.env` |
| `npm run setup:demo` | Switch to the in-memory demo database |
| `npm run dev` | Run API and web app with live reload |
| `npm run seed` | Erase the database and reload sample data |
| `npm run build` | Build the React app into `client/dist` |
| `npm start` | Build, then serve the app and API on port 5000 |

## Environment variables (`server/.env`)

| Variable | Meaning |
|---|---|
| PORT | API port (default 5000) |
| MONGO_URI | MongoDB connection string, or `memory` for demo mode |
| JWT_SECRET | Secret for signing login tokens; keep it long and private |
| JWT_EXPIRES_IN | How long a sign-in lasts (default 8h) |
| CLIENT_URL | Allowed web origin for CORS (default http://localhost:5173) |
| UPLOAD_DIR | Folder for uploaded photos and PDFs (default uploads) |

## Project structure

```
districtconnect/
├── package.json            root scripts (setup, dev, seed, start)
├── docker-compose.yml      optional MongoDB in Docker
├── scripts/setup-env.js    creates server/.env
├── server/
│   └── src/
│       ├── index.js        starts the API; hourly "delayed" check
│       ├── app.js          middleware and routes
│       ├── seed.js         sample data
│       ├── config/db.js
│       ├── models/         User, Department, Project, AdminFile, Asset,
│       │                   Action, Feedback, ActivityLog
│       ├── middleware/     auth (JWT + roles), upload, error handling
│       ├── routes/         one file per module
│       └── utils/
└── client/
    └── src/
        ├── pages/          Dashboard, Projects, Files, Actions, Assets,
        │                   Feedback, Reports, PublicFeedback, admin/*
        ├── components/     Layout, forms, UI kit, attachments
        ├── context/        AuthContext
        └── lib/            API client, formatting, data hooks
```

## Roles and permissions

| | Admin | Officer | Field staff | Public |
|---|---|---|---|---|
| See records | All departments | Own department | Own department | Public works list |
| Register works, files, assets | Yes | Own department | No | No |
| Progress updates, inspections | Yes | Yes | Yes | No |
| Forward and resolve files | Yes | Files they hold or in own department | Files they hold | No |
| Assign actions | Yes | Yes | No | No |
| Resolve actions | Yes | Yes | Actions assigned to them | No |
| Manage feedback | Yes | Own department | No | Submit and track |
| Reports | Yes | Own department | No | No |
| Users, departments, activity log | Yes | No | No | No |

## Main API endpoints

| Method | Endpoint | Purpose |
|---|---|---|
| POST | /api/auth/login | Sign in |
| GET | /api/dashboard/summary | Dashboard figures and overdue list |
| GET | /api/dashboard/notifications | Items needing the user's attention |
| GET, POST | /api/projects | List and register works |
| POST | /api/projects/:id/updates | Progress update with photos |
| POST | /api/projects/:id/inspections | Inspection, optionally creating an action |
| GET, POST | /api/files | List and open files |
| POST | /api/files/:id/forward | Forward or return a file |
| POST | /api/files/:id/status | Change status or record a decision |
| GET, POST | /api/actions | List and assign actions |
| POST | /api/actions/:id/resolve | Resolve with evidence |
| GET, POST | /api/assets | Asset register |
| POST | /api/assets/:id/inspections | Record an asset inspection |
| GET | /api/feedback | Feedback for staff |
| POST | /api/feedback/:id/status | Acknowledge, assign, resolve or reject |
| POST | /api/public/feedback | Citizen submission (no sign-in) |
| GET | /api/public/feedback/:ticket?phone= | Citizen tracking |
| GET | /api/reports/... | department-performance, pending-actions, delayed-projects, overdue-files |

## Security measures

- Passwords are hashed with bcrypt, and sign-in uses JWT tokens that expire.
- Every route checks the user's role and department on the server.
- Uploaded files get random names, are limited to JPG, PNG, WEBP and PDF up to
  10 MB, and are only served to signed-in users.
- Sign-in and public submissions are rate-limited.
- Security headers are set with Helmet.
- Every sign-in and change is recorded in the activity log.
- Citizens can only track a ticket if they also enter the mobile number used.

Before any real deployment: set a strong JWT_SECRET, use HTTPS, change all demo
passwords, and move uploads to secure cloud storage.

## Troubleshooting

| Problem | Fix |
|---|---|
| "Could not connect to MongoDB" | Start MongoDB (Windows: Services → MongoDB → Start), or use `npm run setup:demo` |
| "JWT_SECRET is missing" | Run `npm run setup` again |
| Port 5000 or 5173 already in use | Change PORT in `server/.env`, and the proxy target in `client/vite.config.js` |
| Login says email or password is incorrect | Run `npm run seed` to reload the demo accounts |
| Blank page after `npm start` | Check that `npm run build` finished without errors |
