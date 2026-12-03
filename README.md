# EDULAB — University Library Management System

JavaScript full-stack project:

- Frontend: React, Vite, Tailwind CSS
- Backend: Node.js, Express
- Database: MySQL with Prisma ORM
- Email: Brevo SMTP
- Deployment targets: Netlify (frontend), Railway (API and MySQL)

## Local development

Requirements: Node.js 22+, npm, and a MySQL database.

1. Create a local database named `edulab`.
2. In `server`, copy `.env.example` to `.env` and set `DATABASE_URL`, `JWT_SECRET`, `OTP_SECRET`, `FRONTEND_URL`, and the Brevo sender/SMTP values.
3. In `client`, copy `.env.example` to `.env`. Its default API URL is `http://localhost:5000/api`. Local Vite development and local builds use this URL; production builds on CI require an explicit HTTPS `VITE_API_URL` ending in `/api`.
4. Install dependencies and generate Prisma Client:

   ```sh
   cd server
   npm ci
   npm run prisma:generate
   npx prisma db push
   npm test
   npm run dev
   ```

   Use `db push` only with a new or disposable local development database.
   Never use it to synchronize a production database.

   In another terminal:

   ```sh
   cd client
   npm ci
   npm run dev
   ```

Never commit `.env` files or put credentials in this document.

## Book requests, student dashboard and admin panel

**Login is required to borrow.** Clicking *Request this book* while logged out
opens the login window; the request form opens right after a successful login.
The API enforces this too: `POST /api/borrow-requests` returns 401 without a login.

**The request form** asks for a *borrow date* (today up to 14 days ahead) and a
*return date* (1 to 30 days after the borrow date). Both are validated again on
the server. Books with no available copy cannot be requested.

**Student dashboard** (`/dashboard`, also in the profile menu): the student's
own profile information, request statistics and every request with its status
(pending, approved, returned, overdue, rejected, cancelled). A pending request
can be cancelled.

**Admin panel** (`/admin`, only for accounts with the `ADMIN` role):

- *Overview*: number of users, pending requests, books on loan, overdue loans.
- *Requests*: **Accept** or **Reject** every request. Accepting reduces the
  book's stock, records the loan and sends the student a **confirmation email**
  automatically. Rejecting can include a reason (also emailed). **Mark returned**
  puts the copy back on the shelf.
- *Users*: everyone who registered, searchable, with student ID, phone, semester
  and number of requests.

If the email cannot be sent (for example the Brevo settings are wrong) the
approval is still saved and the admin sees a warning.

### Creating the admin account

Set `ADMIN_EMAIL`, `ADMIN_PASSWORD` (and optionally `ADMIN_NAME`) in `server/.env`.
The account is created automatically when the server starts. Or run once:

```sh
cd server
npm run create-admin -- admin@your-university.edu "StrongPassword123" "Library Admin"
```

If the email already belongs to a registered user, that user becomes an admin.

### Updating an existing database

This version adds one column, `borrowing_requests.borrow_date`. On a development
database run `npx prisma db push` in `server`, or run
`prisma/migrations/20261202000000_borrow_date/migration.sql` yourself.
Requests made before the update simply show no borrow date.

The sample books live in `server/src/config/catalog.js`; the client sends only
an ISBN and the server creates the matching `books` row from that catalogue.

### Smooth scrolling

`client/src/components/home/SmoothScroll.jsx` runs the Lenis smooth-scroll
engine for the whole site. It is switched off automatically for visitors who
prefer reduced motion.

## Netlify frontend

The root `netlify.toml` sets the client directory as the site base, builds with
`npm ci && npm run build`, publishes `dist`, and rewrites client-side routes to
the SPA entry point.

In the Netlify site dashboard, configure the environment variable
`VITE_API_URL` to the public HTTPS API base URL ending in `/api`, for example
`https://<your-railway-domain>/api`. The production build fails if this
variable is missing, is not HTTPS, or does not end in `/api`.

## Railway API and database

Create a Railway service from this repository and set its root directory to
`/server`. The service uses `server/railway.json` to generate Prisma Client,
start the API, check `/api/health`, and restart on failure.

Configure these variables in the Railway service settings (do not put actual
values in source control):

- `DATABASE_URL`: reference the MySQL service's `MYSQL_URL` variable, for
  example `${{MySQL.MYSQL_URL}}` when the database service is named `MySQL`
- `JWT_SECRET`: long, random secret
- `FRONTEND_URL`: exact public Netlify site origin, using HTTPS
- `NODE_ENV`: `production`
- `BREVO_SMTP_HOST`, `BREVO_SMTP_PORT`, `BREVO_SMTP_USER`, `BREVO_SMTP_PASS`
- `EMAIL_FROM_ADDRESS` and optionally `EMAIL_FROM_NAME`
- `PORT`: normally supplied by Railway

The API fails at startup if production `FRONTEND_URL` is missing or not HTTPS,
or if `JWT_SECRET` is shorter than 32 bytes.
Credentialed CORS and email action URLs both use this origin. Configure
`VITE_API_URL` in Netlify to point to this API.

Profile photo uploads require the Cloudinary credentials listed in
`server/.env.example`; the current implementation does not store photos on the
local filesystem. Configure Cloudinary before testing registration with a photo
or profile photo updates.

## Prisma migration safety

Production deployment does not automatically run migrations. The tracked
`prisma/migrations/0_init/migration.sql` is empty, while `server/init.sql` is an
untracked SQL file. `prisma/initial-schema.migration-draft.sql` is a
schema-derived review draft outside Prisma's executable migrations directory.
Do not execute the draft or apply migrations to a production database until its
schema and `_prisma_migrations` history have been checked and a backup exists.
The `npm run prisma:deploy` command applies pending migrations; run it only after
the migration has been reviewed and the database owner has approved the change.
Do not use `prisma migrate reset` against any persistent database.

## Implemented scope and known gaps

The frontend provides a library landing page, student authentication screens,
a student dashboard and an admin panel. The API implements student registration, email verification/resend,
login/session/logout, password reset, profile-field updates, and profile photo
upload, borrowing requests, the student dashboard and the admin panel (request
approval with email, user list). Book catalogue editing (adding or removing
books) and analytics are not implemented.
