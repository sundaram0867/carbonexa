# React + Vite

This template provides a minimal setup to get React working in Vite with HMR and some ESLint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the ESLint configuration

If you are developing a production application, we recommend using TypeScript with type-aware lint rules enabled. Check out the [TS template](https://github.com/vitejs/vite/tree/main/packages/create-vite/template-react-ts) for information on how to integrate TypeScript and [`typescript-eslint`](https://typescript-eslint.io) in your project.

## Project workspace and dashboard data

Create and manage mining project profiles in **Projects**. Profiles include project ID, mine and commodity details, location, operating company, reserves, production target, estimated cost, and dates. The project directory supports search, filters, sorting, grid/table views, pagination, archive/restore, CSV export, and CSV/XLSX import. Select **View** to open a project workspace whose modules are filtered by role: engineers manage production plans and tasks, geologists manage geology and GIS records, and operations managers manage production, safety, environment, and finance.

The Projects summary cards and Dashboard portfolio indicators are calculated from non-archived project profiles. Dashboard targets and cost estimates summarize project profiles. Engineering, geology, operations, and compliance each have a distinct role workspace and report register; cross-site analytics and dispatch monitoring belong to Operations. GIS exploration belongs to the role-specific **Geology & GIS** workspace. Illustrative data is labeled and is not connected to live mine systems or operational sensors.

### Role-specific workspaces

- **Mining Engineer:** mine design assumptions, project readiness, saved production schedules, tasks, milestones, and Engineering Reports.
- **Geologist:** borehole and strata records, geological interpretation, GIS layers, and Geology Reports.
- **Operational Manager:** production and fleet indicators, operational reviews, shift handover, and Operations Reports.
- **Technical & Compliance Officer:** obligations, inspections, environmental evidence, corrective actions, audit readiness, and Compliance Reports. Compliance is a separate review and evidence workflow; it is not part of the engineer workspace.

## Mining intelligence and role previews

The role-aware **Geology & GIS** workspace owns the geological map, natural-language GIS queries, borehole/strata exploration, and spatial presets. Switch between **Open-Cast Ore Block A** and **Multi-Seam Block B** to explore synthetic GeoJSON sector polygons and sample production and environmental telemetry. Gemini interprets GIS prompts into validated filters; uncertain prompts return refinement suggestions, and provider errors are shown without applying guessed filters. Filtered sectors are highlighted and the full map focuses on matching bounds. Only the query text is sent for interpretation; Gemini does not receive or analyze the sample mine records.

The Operations Manager also has a **Shift Handover** page at `/shift-handover`. It records shift leads, production and dispatch totals, equipment condition, completed and pending work, safety observations, and incoming-shift acknowledgment. The log is scoped to the selected project and saved in this browser; it can be filtered and exported as CSV. It is a prototype workflow and does not synchronize between devices or connect to a mine control system.

Geology & GIS includes local layer toggles, searchable borehole selection, map highlighting, and a detail panel using the fields present in the selected sample dataset. These sample records have no separate mine-boundary geometry or linked source-document references. The selected project's existing geology and GIS records can also be explored through the project resource services when those records are available.

**Intelligence** is the Geologist's GIS workbench and the Operations Manager's threshold/what-if view. Compliance monitoring and evidence checks stay in the dedicated **Compliance Workspace** and Compliance Reports; formal report creation, review, and export are scoped to each role's report register. Validation warnings, sample-record provenance, confidence/verification labels, reviewer state, and the report audit trail are included in CSV, JSON, and printable/PDF previews. Compliance reviewers can mark each evidence item reviewed before recording a demo sign-off. Report, review, export, and sign-off events are recorded in browser-local audit history; they are not immutable or shared audit records.

GIS queries can be saved as categorized browser-local presets, edited, rerun, and exported with their matching sector/borehole results and provenance. Environmental alert thresholds are configurable in **Settings → Intelligence**; alerts and resolution history are derived from synthetic sample telemetry and stored in this browser. Scenario sliders immediately recalculate output, dispatch, estimated emissions, and a sample risk index; users can edit baseline and simulated comparison values, then name, load, rename, delete, and compare up to two scenario snapshots from browser storage. Edits and snapshots are browser-local and are not shared across accounts or devices. Permanent shared scenario storage requires a backend persistence service with authenticated, role-appropriate access; no such endpoint is currently connected. None of these features writes to a live mine system or changes the source dataset.

The header role switcher previews Mining Engineer, Geologist, Operational Manager, and Technical & Compliance Officer experiences. The demo onboarding form accepts the bundled demo account credentials and stores its selected role and organization in the browser. Existing `engineer_geologist` demo sessions are mapped to Geologist. `api/schema.sql` defines the intended SQLite user shape (`role` and `organization_name`); the included PHP authentication is a fixed-account demo using PHP sessions, not database-backed account provisioning. UI restrictions and demo permissions are not a substitute for production authorization. Replace the demo account, connect the users schema to a managed identity/database, and enforce every business permission server-side before deployment.

### Project data modes

- Default `VITE_DATA_MODE=mock`: projects are stored in this browser's local storage. Project module records use a separate mock-data namespace per project. These records are not shared between users or devices. Document uploads in mock mode store file metadata only; they do not save file contents.
- `VITE_DATA_MODE=php`: project and module services call the API at `VITE_API_BASE_URL` (defaults to `/api`). Set these variables in the frontend environment before starting Vite. The PHP router includes demo session login/profile/role endpoints, AI chat, and a deterministic GIS parsing endpoint. The Geology & GIS workspace uses the server-side Gemini chat endpoint to interpret GIS prompts, then validates and applies returned filters to the local illustrative dataset. Project APIs, database-backed user provisioning, production authentication/authorization, and file storage remain backend integration work before using PHP mode for real organizations.

### PHP project API contract

All JSON responses for collection and single-record reads/writes use `{ "data": ... }`. Project records use a stable API `id` for resource URLs and a human-readable `projectId` such as `CNX-2026-0001` for the directory. A list response is `{ "data": [project, ...] }`; create/update/archive responses are `{ "data": project }`. Errors should use `{ "error": "Readable error message" }` and an appropriate HTTP status. Project create/update request bodies are the project record fields as JSON.

| Method | Expected endpoint | Purpose |
| --- | --- | --- |
| GET, POST | `/api/projects` | List or create project profiles |
| PUT, DELETE | `/api/projects/{id}` | Update or delete a profile |
| PATCH | `/api/projects/{id}/archive` | Set `{ "archived": true|false }` |
| GET, POST | `/api/projects/{id}/geology` | Boreholes, strata and resource records |
| GET, POST | `/api/projects/{id}/gis` | Map layer and location references |
| GET, POST | `/api/projects/{id}/production` | Targets, actuals and dispatch records |
| GET, POST | `/api/projects/{id}/documents` | Document metadata and file upload |
| GET, POST | `/api/projects/{id}/environmental` | Environmental/forest clearances and monitoring |
| GET, POST | `/api/projects/{id}/safety` | Incidents, inspections and corrective actions |
| GET, POST | `/api/projects/{id}/finance` | Project cost records |
| GET, POST | `/api/projects/{id}/tasks` | Project task records |
| GET, POST | `/api/projects/{id}/milestones` | Project milestone records |
| GET, POST | `/api/projects/{id}/team` | Team contacts and project roles |

Each resource also expects `PUT /api/projects/{id}/{resource}/{recordId}` and `DELETE /api/projects/{id}/{resource}/{recordId}` for record updates/deletion. Resource creates/updates send JSON and should return `{ "data": record }`. Document create sends `multipart/form-data` with a `file` field plus metadata (`category`, `version`, `status`, and upload metadata), then returns `{ "data": document }`; document responses may include `downloadUrl` and `previewUrl` when the backend supports them. Deleting a project should cascade-delete its project-scoped records and stored files; the mock adapter also clears that project's local module data.

Example project request:

```json
{
  "projectId": "CNX-2026-0001",
  "name": "North Ridge Expansion",
  "projectType": "Expansion",
  "mineType": "Opencast",
  "commodity": "Coal",
  "coalfield": "Jharia Coalfield",
  "miningBlock": "Jharia Block I",
  "latitude": 23.8,
  "longitude": 86.4,
  "leaseAreaHa": 1200,
  "geologicalReservesMt": 45,
  "operator": "Coal India subsidiary",
  "status": "Under Development",
  "productionTarget": 2.5,
  "estimatedCost": 850,
  "archived": false
}
```

Services are separated under `src/services/`; API configuration and endpoint paths are in `src/config/api.js`; mock browser storage is isolated in `src/mocks/mockStore.js`; project-resource loading and CRUD state is handled by `src/hooks/useProjectResource.js`. Backend responses should preserve the field names used by the forms and stable record IDs.

### Compliance workspace

The Technical & Compliance Officer has a dedicated **Compliance Workspace** at `/compliance`; formal creation, review and export use the separate **Compliance Reports** page at `/reports/compliance`. The compliance workspace manages project requirements, due dates and submissions, environmental records, inspections and audits, corrective tasks, and evidence references. It reads the existing project resource services for `environmental`, `safety`, `tasks`, `milestones`, and `documents`; mock-mode changes are stored in this browser. The view does not use synthetic analysis telemetry as project monitoring data. The current environmental project form stores record type, reference, validity date, status, and notes, so measurement and threshold cells remain empty unless a saved project record actually contains those values. The reader accepts existing named measurement fields or a parameterized `measurements` array with saved `parameter`, `value`/`reading`, `unit`, `threshold`, and optional compliance status/direction. Threshold deviations are identified only from an explicit saved compliance state or saved maximum/minimum threshold direction; the UI does not infer limits from a sample dataset or environmental parameter name.

PHP mode requires authenticated collection and record CRUD handling for the existing `/api/projects/{id}/{resource}` contracts listed above; the PHP router in this repository does not implement those project-resource routes. Compliance document links are stored on the existing record as `evidenceDocumentIds`; requirement and inspection owners use the optional `responsiblePerson` field; corrective tasks include `sourceFindingId` and `actionType: "Corrective action"`. The backend must preserve these fields if those assignments and links should survive reloads in PHP mode. Document expiry is displayed only when an existing project document has an expiry date field. No new route, endpoint, or server-side compliance logic is added by this workspace.

## Global workspace tools

The existing header search supports `Ctrl+K`/`Cmd+K`, keyboard result navigation, recent searches, and categorized matches for projects/mines, documents, reports, and archives. In mock mode it searches saved project profiles and browser-stored document, report, and archive metadata. Recent searches and recent activity are stored in this browser only. Quick actions open the existing project, upload, report-generation, and analysis forms; this does not create backend records.

In PHP mode, global search calls `GET /api/search?q={encodedQuery}`. Return `{ "data": [{ "id": "stable-id", "type": "Project|Mine|Document|Report|Archive", "title": "Result title", "description": "Short metadata", "path": "/documents?search=..." }] }`. All five fields are required strings. The backend must apply the signed-in user's access permissions before returning matches. This endpoint is an integration contract; it is not implemented by the PHP server currently included in this repository.

The notification center supports read/unread state, history, alerts, and category filters. Mock notification state and recent activity are browser-local and must be replaced with authenticated backend services for shared users, delivery, and audit history.

## Documents module

The Documents page retains its existing folder directory, table, search, sort, category, and starred controls. Document metadata, approval history, versions, and comments are stored in the mock browser library. Uploaded file bytes are held only in memory for the current browser session; refreshing or leaving the session removes access to those bytes. The sample library contains metadata-only files, so they cannot be previewed or downloaded as real originals.

The upload dialog visualizes file selection, format/size validation, and document-library registration. AI extraction is explicitly marked as not connected; this frontend does not simulate extraction results.

The frontend provides session-local multi-file upload with a 25 MB per-file limit, PDF/image/CSV/XLSX preview (first worksheet for XLSX, when browser decompression support is available), document details, version metadata and restore, approval states, review comments, bulk download/archive/restore/delete, and metadata search. Word, legacy XLS, and ZIP previews are not available without an installed renderer; those formats remain downloadable when file bytes or a backend URL are available. XLSX parsing is dependency-free and limited to the workbook's first worksheet.

The document service is `src/services/documentService.js`. In PHP mode it expects `{ "data": ... }` for successful JSON responses and `{ "error": "Readable error" }` for failures. The collection contract is:

| Method | Endpoint | Purpose |
| --- | --- | --- |
| GET, POST | `/api/documents` | List documents or upload a file with multipart metadata |
| GET, PUT, DELETE | `/api/documents/{id}` | Read, update metadata/file version, or delete |
| PATCH | `/api/documents/{id}/archive` | Set `{ "archived": true|false }` |
| GET | `/api/documents/{id}/versions` | List version metadata |
| POST | `/api/documents/{id}/versions/{version}/restore` | Restore a version as the current version |
| GET | `/api/documents/{id}/download` | Download the current file |
| GET | `/api/documents/{id}/versions/{version}/download` | Download a historical version |
| GET | `/api/documents/{id}/preview` | Provide a safe preview URL or stream |
| PATCH | `/api/documents/{id}/approval` | Set `Pending Review`, `Approved`, or `Rejected` with a comment |
| POST | `/api/documents/{id}/comments` | Add a reviewer comment |

Upload requests use `multipart/form-data` (`file` plus title, folder, category, project, type, description, tags, and version description). Document records should include stable `id`, `name`, `folder`, `category`, `project`, `type`, `description`, `uploadedBy`, `uploadedAt`, `modifiedAt`, `size`, `version`, `approvalStatus`, `approvalHistory`, `comments`, `versions`, `archived`, and optional safe `previewUrl`/`downloadUrl`. Approval state changes and bulk operations are currently mock-driven; authenticated server-side roles, permissions, immutable audit records, retention policy, and permanent file storage must be implemented by the backend.

The Projects directory summarizes saved, non-archived project profiles; production figures are targets and costs are estimates, not actuals. Detailed spatial exploration is in Geology & GIS. Detailed operational analytics and monitoring are in the Operations workspace. Sample data in those workspaces is not connected to live mine systems or operational sensors. Replace it with verified readings before making operational decisions. A production deployment also needs server-side persistence and access controls for project data.

Dashboard overview panels can be hidden and reordered with drag handles or keyboard-accessible move buttons; the layout is saved in this browser and can be restored with **Reset**. The hero carousel and dashboard counters honor reduced-motion preferences. The floating Carbonexa launcher links to the existing assistant; it does not generate responses itself.

## Mine operations map

The role-specific **Geology & GIS** workspace uses an OpenStreetMap tile map with selectable geological-sector polygons and borehole markers. It includes query-based highlighting and spatial tools. Overlays use the synthetic GeoJSON coordinates in `src/data/miningIntelligenceData.js`; replace those with verified survey data before field use. Visible OpenStreetMap attribution is included, and an internet connection is required to load map tiles.

Use **Settings → Intelligence** to choose the default sample block, starter GIS query, and whether geological boundaries and borehole markers are shown in the Geology & GIS workspace. These preferences are stored in the browser. The GIS workbench, scenario panel, and regulatory export panel support the same light/dark theme.

Use the [OpenStreetMap tile usage policy](https://operations.osmfoundation.org/policies/tiles/) responsibly. Sector boundaries and telemetry are illustrative examples, not verified mine locations or operational records.

The Geology & GIS workspace can also explore the selected project's saved geology and GIS records. It reads them through `geologicalService` and `gisService` using the existing `/projects/{projectId}/geology` and `/projects/{projectId}/gis` resource contracts. In mock mode those records are browser-local. The PHP router currently does not implement either project resource route; PHP mode needs authenticated list endpoints returning `{ "data": [...] }` before project records can load. Geological records can be mapped when their saved `coordinates` value is a latitude/longitude pair; GIS records need numeric `latitude` and `longitude`. The current project record schema has no boundary geometry or direct document relation, so this workspace maps points only and links to Documents for unlinked references. No backend API or business logic is added here.

## Gemini for the AI Assistant

The React app sends assistant chat requests and GIS prompt interpretation requests to `/api/chat`. Vite proxies `/api` to the PHP router at `http://127.0.0.1:8000`; the PHP backend calls Gemini using cURL. The API key remains on the PHP server. GIS requests send only the user's query text and apply validated filter criteria to the illustrative browser dataset; raw mine records are not sent to Gemini. Saved-file searches and workspace navigation continue to run locally in the browser.

1. Create a Gemini API key in [Google AI Studio](https://aistudio.google.com/app/apikey).
2. Add `GEMINI_API_KEY` and, optionally, `GEMINI_MODEL=gemini-3.8-flash` to `carbonexa-frontend/.env.local`. Do not prefix the Gemini key with `VITE_`.
3. If PHP is listening on a different origin, set `PHP_API_ORIGIN` in `.env.local` (the default is `http://127.0.0.1:8000`).
4. Start the PHP API in one terminal:

   ```sh
   cd carbonexa-frontend
   npm start
   ```

5. Start Vite in another terminal:

   ```sh
   cd carbonexa-frontend
   npm run dev
   ```

Open the URL Vite prints. If port 5173 is occupied, Vite selects an available port. The PHP server requires PHP 8.0 or later with the cURL extension enabled. It loads server variables from the process environment first and then `carbonexa-frontend/.env.local`.

The PHP API exposes `GET /api/health`, demo session routes under `/api/auth`, `POST /api/gis-query`, and `POST /api/chat`. GIS query and chat requests use the server-side session role, not the role value supplied in the request body. Chat accepts `{ "message": "...", "history": [] }`; successful responses contain `{ "text": "..." }`. Chat history is transient React state and is not stored in a database. The bundled PHP login and user schema are demo scaffolding and must be replaced with database-backed identity, account provisioning, and production security controls.

See Google's [Gemini API reference](https://ai.google.dev/api) and [API key safety guide](https://ai.google.dev/gemini-api/docs/api-key).

## Reports module

The Reports page preserves the current activity/status charts, report templates, report list, KPI cards, and recent exports. It adds a three-step report builder, editable/reorderable sections, preview, report review workflow, comments/history, version snapshots, report comparison, schedules, and PDF/Excel/CSV downloads. Report records and schedules use browser-local storage in mock mode; they are not shared across browsers or users. Schedules are configuration only: this frontend does not run background jobs. PDF and Excel files are generated in the browser from the report metadata and entered text. No live production, environmental, or geological metrics are implied by an empty data section. The AI assistant controls show clearly marked example guidance and do not call an AI model.

The Regulatory & ESG panel in **Reports** generates sample MCDR/IBM-style, Star Rating readiness, and environmental/emissions report previews. These examples do not assert regulatory compliance, replace current IBM/MCDR guidance, or constitute filings.

The report service is `src/services/reportService.js`; report examples and built-in templates are in `src/data/reportMockData.js`. To enable PHP mode, the backend should implement these routes. All JSON responses use `{ "data": ... }`; errors use `{ "error": "Readable error" }` and an appropriate HTTP status.

| Method | Expected endpoint | Purpose |
| --- | --- | --- |
| GET, POST | `/api/reports` | List reports or create a draft report |
| GET, PUT, DELETE | `/api/reports/{id}` | Read, update/version, or delete a report |
| GET | `/api/reports/{id}/versions` | List immutable report version snapshots |
| POST | `/api/reports/{id}/versions/{versionId}/restore` | Restore a prior version as a new current version |
| POST | `/api/reports/{id}/submit` | Submit a draft with `{ "reviewer": "..." }` |
| POST | `/api/reports/{id}/review` | Start review with `{ "reviewer": "..." }` |
| POST | `/api/reports/{id}/approve` | Approve with `{ "reviewer": "...", "comment": "..." }` |
| POST | `/api/reports/{id}/reject` | Reject with `{ "reviewer": "...", "comment": "..." }` |
| POST | `/api/reports/{id}/comments` | Add `{ "reviewer": "...", "comment": "..." }` |
| POST | `/api/reports/compare` | Compare `{ "reportIds": ["...", "..."] }` |
| GET, POST | `/api/reports/schedules` | List or create schedule configurations |
| PATCH | `/api/reports/schedules/{id}` | Activate/deactivate a schedule |
| DELETE | `/api/reports/schedules/{id}` | Remove a schedule configuration |
| GET, POST | `/api/reports/templates` | List or save custom templates |
| POST | `/api/reports/export` | Create export with `{ "reportIds": ["..."], "format": "pdf|excel|csv" }`; return `{ "data": { "downloadUrl": "...", "filename": "..." } }` |
| GET | `/api/reports/exports` | List recent export metadata |

Report records should retain stable IDs and include `name`, `reportType`, `category`, `project`, `periodStart`, `periodEnd`, `preparedBy`, `department`, `desc`, `sections`, `charts`, `observations`, `recommendations`, `status`, `reviewer`, `reviewHistory`, `comments`, `versions`, `createdAt`, and `updatedAt`. Valid statuses are `Draft`, `Pending Review`, `In Review`, `Approved`, and `Rejected`. The backend must enforce reviewer permissions, preserve an audit trail, implement actual scheduled execution and report generation, and provide verified project data before production use. Switching `VITE_DATA_MODE=php` requires these endpoints; the PHP router currently in this repository does not implement report routes.
