# HarborLead — Mini CRM for Business Leads

A full-stack, mobile-responsive mini CRM for discovering, reviewing, and managing restaurant, café, and hotel leads sourced from OpenStreetMap via the Overpass API. React talks **only** to the Spring Boot REST API; Spring Boot is the single gateway to Supabase (managed PostgreSQL), so edits to status, review state, follow-up dates, notes, and contact details persist across refreshes and appear automatically in exported CSV files.

## Submission Deliverables

| Deliverable | Location |
| --- | --- |
| **Project Repository** | [https://github.com/gmmichael05-lang/Mini_Crm](https://github.com/gmmichael05-lang/Mini_Crm) |
| **Collection Script & Query** | [`scripts/collect_leads.py`](scripts/collect_leads.py) & [`data/overpass_query.overpassql`](data/overpass_query.overpassql) (raw proof: [`data/raw/cebu_city.json`](data/raw/cebu_city.json)) |
| **Final CSV Dataset** | [`data/leads.csv`](data/leads.csv) (210 unique locations across Restaurant, Cafe, and Hotel) |
| **Setup & Run Guide** | [`README.md`](README.md) (this file) |

## Architecture

```text
Overpass API -> scripts/collect_leads.py -> data/leads.csv
      |                                          |
      v (Lead Generator tab)                     v (Import Preview / POST /api/leads/import)
React (Vite) <--- HTTP / JSON ---> Spring Boot REST API <--- JDBC ---> Supabase Postgres
```

- **Frontend (`frontend/`)**: React 18, Vite 5, React Router 6 — light coastal-cobalt editorial workspace (**HarborLead**), underline tab navigation (`Saved leads` / `Lead Generator`), 4 interactive quick-filter stat tiles, category icons, slide-over business details & new lead drawers, pre-import CSV validation preview modal, and responsive mobile phone card layout.
- **Backend (`backend/`)**: Java 17, Spring Boot 3.5, Spring Data JPA, Jakarta Validation, PostgreSQL driver, Apache Commons CSV.
- **Database (`db/schema.sql`)**: Supabase managed PostgreSQL (`leads` table with `reviewed`, `follow_up_date`, and `note_history` tracking).
- **Data Collection (`scripts/collect_leads.py` & `data/overpass_query.overpassql`)**: Fetches, normalizes, caches, and de-duplicates business leads from OpenStreetMap.

## Repository Layout

```text
Mini_Crm/
  backend/                            Spring Boot REST API (+ Maven Wrapper)
  frontend/                           React (Vite) responsive web app
  scripts/collect_leads.py            Overpass API collection script
  data/
    overpass_query.overpassql         Saved Overpass QL query for Cebu City
    leads.csv                         Final cleaned dataset (210 unique rows)
    raw/cebu_city.json                Cached raw Overpass API response
  db/
    schema.sql                        Supabase Postgres table definition
    migration_002_prototype_features.sql  Safe ALTER migration for existing DBs
  .env.example                        Environment variable template (no secrets)
  frontend/.env.example               Public frontend API URL template
  .gitignore                          Excludes .env files, secrets, node_modules, target/
  README.md
```

## Security & Sensitive Information

- **Never commit `.env` files or real credentials.** Root `.env`, `frontend/.env`, `.env.*`, `*.pem`, `*.key`, and `application-local.*` are excluded by `.gitignore`.
- **Database credentials live strictly on the backend.** React only reads `VITE_API_URL` (default `/api`, proxied by Vite during dev) and never connects to Supabase or receives database secrets.
- **Error responses hide internals.** Spring Boot disables stack traces, whitelabel error pages, and exception messages in API responses (`server.error.include-stacktrace: never`, `include-message: never`, `include-exception: false`).
- **Read-only audit trail.** `source_url` and `osm_id` cannot be overwritten via `PATCH /api/leads/{id}`.

## Prerequisites

- **Java 17+**
- **Node.js 18+** (with npm)
- **Python 3.10+** (uses stdlib `urllib` fallback; `pip install requests` is optional)
- A **Supabase** project (free tier works)

## Setup & Run Guide (Step-by-Step from a Clean Clone)

### 0. Clone the Repository

```bash
git clone https://github.com/gmmichael05-lang/Mini_Crm.git
cd Mini_Crm
```

### 1. Database Setup (Supabase Postgres)

1. Sign in to [supabase.com/dashboard](https://supabase.com/dashboard) and click **New project**.
2. Save the **Database Password** you choose (letters and numbers are safest).
3. In the left sidebar, open **SQL Editor → + New query**, paste the full contents of [`db/schema.sql`](db/schema.sql), and click **Run** (`Success. No rows returned`).
   - *(If you already created `leads` with an earlier schema version, run [`db/migration_002_prototype_features.sql`](db/migration_002_prototype_features.sql) instead.)*
4. Click **Connect** in the top project bar, switch Method to **Session pooler** (do not use Direct connection or Transaction pooler), and click **View parameters** to copy your **Host** and **User**.

### 2. Environment Configuration

Copy the template in the repository root and fill in your real Supabase values (**without quotes**):

```bash
cp .env.example .env
```

On Windows PowerShell:

```powershell
Copy-Item .env.example .env
```

Edit `.env` so it matches this exact format (make sure `:5432/postgres?sslmode=require` stays at the end of `SUPABASE_DB_URL`):

| Variable | Exact Format / Example |
| --- | --- |
| `SUPABASE_DB_URL` | `jdbc:postgresql://aws-0-<region>.pooler.supabase.com:5432/postgres?sslmode=require` |
| `SUPABASE_DB_USER` | `postgres.<project-ref>` |
| `SUPABASE_DB_PASSWORD` | Your Supabase database password |
| `SERVER_PORT` | `8080` (optional) |
| `CORS_ORIGINS` | `http://localhost:5173` (optional comma-separated origins) |

> **Frontend env (optional):** Copy `frontend/.env.example` to `frontend/.env` only if deploying or pointing to a non-proxied API URL (`VITE_API_URL=https://your-api.example.com/api`). Never put database secrets in `frontend/.env`.

### 3. Data Collection (Optional — `data/leads.csv` is already included)

```bash
pip install requests   # optional; script falls back to Python urllib if omitted
python scripts/collect_leads.py
```

### 4. Run the Spring Boot Backend (Terminal 1)

On macOS / Linux:

```bash
cd backend
./mvnw spring-boot:run
```

On Windows PowerShell (ensure Java 17+ is active):

```powershell
cd backend
$env:JAVA_HOME = "C:\Program Files\Java\jdk-17"   # adjust path if JDK 17 is elsewhere
.\mvnw.cmd spring-boot:run
```

Wait for `Started CrmApplication in ... seconds`. The REST API is now live at `http://localhost:8080/api`.

To run the automated backend integration tests (uses in-memory H2, no Supabase required):

```bash
cd backend
./mvnw test      # or .\mvnw.cmd test on Windows
```

### 5. Run the React Frontend (Terminal 2)

```bash
cd frontend
npm install
npm run dev
```

Open **`http://localhost:5173`** in your browser.
*(To preview on a mobile phone over local Wi-Fi, run `npm run dev -- --host` and open the printed `Network:` URL on your phone.)*

### 6. Load `data/leads.csv` into Supabase

Choose either option once both backend and frontend are running:

- **Option A (Web UI):** Open `http://localhost:5173` → click **Import businesses** → select `data/leads.csv` → review the preview (`210 ready`) → click **Import 210 valid rows**.
- **Option B (CLI):** Run from the repository root (`Mini_Crm/`):

  ```bash
  curl -F "file=@data/leads.csv" http://localhost:8080/api/leads/import
  ```
  *(On Windows PowerShell, use `curl.exe -F "file=@data/leads.csv" http://localhost:8080/api/leads/import`.)*

Optional SQL integrity check in Supabase **SQL Editor**:

```sql
select count(*) as total,
       count(distinct osm_id) as unique_ids,
       count(*) filter (where category = 'Restaurant') as restaurants,
       count(*) filter (where category = 'Cafe') as cafes,
       count(*) filter (where category = 'Hotel') as hotels,
       count(*) filter (where reviewed = false) as pending_review
from leads;
```

## Mobile Phone Web Responsiveness

- **Responsive table-to-card layout**: Shows a sortable data table on tablet/desktop (`>= 768px`) and touch-friendly stacked business cards on mobile (`< 768px`).
- **2×2 quick-filter stat grid & wrapped controls**: Stat tiles, search/filter dropdowns, and action buttons adapt cleanly with zero horizontal overflow.
- **Native-feeling drawers**: `Business details` and `New lead` open as right slide-overs on desktop and bottom sheets with sticky safe-area-aware footers on mobile phones.
- **No iOS auto-zoom**: Form inputs use `16px` font size on mobile screens.

## REST API Summary

| Method | Endpoint | Purpose |
| --- | --- | --- |
| `GET` | `/api/leads` | Paginated, searchable, filterable, sortable list (`search`, `city`, `category`, `status`, `reviewed`, `followUpDue`, `page`, `size`, `sort`) |
| `GET` | `/api/leads/{id}` | Retrieve a single lead (including `noteHistory`) |
| `PATCH` | `/api/leads/{id}` | Partially update details, `status`, `reviewed`, `followUpDate`, and `appendNote` (`sourceUrl` & `osmId` are read-only) |
| `GET` | `/api/leads/export` | Download filtered leads as RFC 4180 CSV reflecting database edits |
| `POST` | `/api/leads/import/preview` | Validate a CSV file (`Ready`, `Duplicate`, `Missing city`, `Invalid`) before committing |
| `POST` | `/api/leads/import` | Multipart CSV upload (`file`), upserts by `osm_id` |
| `POST` | `/api/leads/bulk` | Bulk-save selected leads from `Lead Generator` with duplicate prevention |
| `GET` | `/api/discovery` | Discover OpenStreetMap leads from local cache/dataset or optional live Overpass query |
| `GET` | `/api/leads/filters` | Distinct cities, categories, and statuses |
| `GET` | `/api/stats` | Pipeline counts including `pendingReview`, `followUpsDue`, status, category, and city |
| `POST` | `/api/leads` | Create a lead manually |
| `DELETE` | `/api/leads/{id}` | Remove a lead |

## Dataset Summary

- **Total unique leads**: `210` (`210` unique `osm_id`s, `0` missing required fields)
- **By category**: `70` Restaurants, `70` Cafes, `70` Hotels
- **By city**: `210` Cebu City (variant OSM tags normalized; raw JSON preserved in `data/raw/cebu_city.json`)
- **Published optional fields**: `51` with phone, `17` with email, `26` with website (blank where not published)

## Demo Walkthrough

1. Open `data/leads.csv`, pick a lead, and open its `source_url` to verify the real OpenStreetMap listing.
2. In **Saved leads** (`Business Directory`), filter by city/category or click a quick-filter stat card to locate the lead.
3. Tap/click the lead, update **Lead status** to `Contacted`, check **Mark as reviewed**, set a **Follow-up date**, add a note, and click **Save changes**.
4. Refresh the browser — the URL query params keep your view and open drawer, and the saved changes reload from Supabase.
5. Click **Export CSV** and confirm `leads-export.csv` contains the updated status, review state, follow-up date, and note.
6. Switch to **Lead Generator** to discover OpenStreetMap leads, check `New` vs `Already saved` status, and save new selections in bulk.

## Data Source & Attribution

Business location data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), available under the [Open Database License (ODbL)](https://opendatacommons.org/licenses/odbl/). Retrieved via the public Overpass API using [`data/overpass_query.overpassql`](data/overpass_query.overpassql).
