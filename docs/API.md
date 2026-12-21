# CivicOS API

Base URL: `http://localhost:3000/api/v1`

## Conventions

- JSON endpoints return the envelope `{ "status": <http-code>, "message": "...", "data": { ... } }`.
- Two endpoints stream instead of returning the envelope:
  - `POST /assistant/chat` → `text/event-stream` (SSE)
  - `POST /ml/upload` → `application/x-ndjson` (one JSON object per line)
- Auth is a NextAuth session cookie: `next-auth.session-token=<token>`. Get it from DevTools → Application → Cookies after signing in.
- Roles: `CITIZEN`, `AUTHORITY` (department or MLA, distinguished by `authorityBody`).

## Enums

**ReportCategory**
`POTHOLES` `GARBAGE` `WATER_LEAKAGE` `DRAINAGE_SEWAGE` `STREETLIGHT` `ROAD_DAMAGE` `ILLEGAL_DUMPING` `STRAY_ANIMALS` `TRAFFIC_SIGNAL` `ENCROACHMENT` `BUILDING` `FLOODING` `OTHER`

**ReportStatus**
`REPORTED` `ASSIGNED` `IN_PROGRESS` `RESOLVED_PENDING_VERIFICATION` `CONFIRMED_FIXED` `REOPENED` `REJECTED`

## Authentication

NextAuth handles sign-in at `/api/auth/*` (`signin`, `callback`, `session`, `signout`). Citizens sign in with Google; authorities log in at `/authorities`.

## Reports

### `GET /reports` - public

List all reports.

**Response 200**
```json
{ "status": 200, "message": "Reports fetched", "data": { "reports": [ { "id": "...", "title": "...", "category": "POTHOLES", "status": "ASSIGNED", "areaName": "Banjara Hills" } ] } }
```

### `POST /reports` - citizen

Create a report. `multipart/form-data`.

**Fields**
- `title` (required), `areaName` (required), `description` (required), `category` (required)
- `latitude`, `longitude` (optional)

**Response 201**
```json
{ "status": 201, "message": "Report created", "data": { "report": { "id": "...", "status": "REPORTED" }, "whatsapp": { "sent": true } } }
```

### `GET /reports/:id` - public

Report detail with timeline and comments. Send the session cookie to also get `userUpvoted`.

**Response 200**
```json
{ "status": 200, "message": "Report fetched", "data": { "report": { "id": "...", "timeline": [], "comments": [] }, "userUpvoted": false } }
```

### `GET /reports/:id/comments` - public

**Response 200**
```json
{ "status": 200, "message": "Comments fetched", "data": { "comments": [ { "id": "...", "content": "..." } ] } }
```

### `POST /reports/:id/comments` - citizen

**Body** `{ "content": "..." }`

**Response 201**
```json
{ "status": 201, "message": "Comment added", "data": { "comment": { "id": "...", "content": "..." } } }
```

### `POST /reports/:id/upvote` - citizen

Toggle upvote. No body.

**Response 200**
```json
{ "status": 200, "message": "Upvoted", "data": { "upvoted": true, "upvoteCount": 5 } }
```

### `POST /reports/:id/dispute` - citizen

Dispute a rejection. No body.

**Response 200**
```json
{ "status": 200, "message": "Dispute submitted", "data": { "report": { "id": "...", "status": "REOPENED" } } }
```

### `POST /reports/:id/verify` - citizen

Citizen confirms whether the fix worked.

**Body** `{ "verified": true }` or `{ "verified": false }`

**Response 200**
```json
{ "status": 200, "message": "Verification updated", "data": { "report": { "id": "...", "status": "CONFIRMED_FIXED" } } }
```

### `PATCH /reports/:id/status` - department

Update report status.

**Body**
- `status` (required) - one of `ReportStatus`
- `note`, `fixPhotoUrl`, `rejectionReason`, `workPhotoUrls[]` (optional)

**Response 200**
```json
{ "status": 200, "message": "Status updated", "data": { "report": { "id": "...", "status": "IN_PROGRESS" } } }
```

### `POST /reports/:id/department-actions` - department

Department workflow.

**Body**
- `action` (required): `NOTE` `START_WORK` `UPLOAD_FIX_PHOTO` `MARK_FIXED` `REJECT`
- `note`, `photoUrl` (data URL), `rejectionReason`, `workPhotoUrls[]` (optional)

**Response 200**
```json
{ "status": 200, "message": "Department action completed", "data": { "report": { "id": "...", "status": "IN_PROGRESS" } } }
```

### `POST /reports/:id/mla-actions` - MLA only

MLA workflow.

**Body**
- `action` (required): `ACKNOWLEDGE` `FORWARD` `FOLLOW_UP`
- `note`, `evidenceUrl`, `photoUrls[]` (optional)

**Response 200**
```json
{ "status": 200, "message": "MLA action completed", "data": { "report": { "id": "..." }, "firstAcknowledgment": true } }
```

## Rewards

### `GET /rewards` - citizen

**Response 200**
```json
{ "status": 200, "message": "Rewards loaded", "data": { "profile": { "id": "...", "name": "...", "civicPoints": 120, "confirmedReports": 3, "rank": 4, "level": "SILVER" }, "badges": [], "recentActivity": [], "leaderboard": [] } }
```

## Dashboard & Civic Intelligence

### `GET /dashboard/charts` - public

Aggregated chart data.

**Response 200**
```json
{ "status": 200, "message": "Charts loaded", "data": { "byCategory": [], "byStatus": [], "byArea": [], "timeline": [] } }
```

### `GET /civic-intelligence` - public

Hotspots and recent reports.

**Response 200**
```json
{ "status": 200, "message": "Civic intelligence generated", "data": { "hotspots": [], "recentReports": [] } }
```

### `GET /civic-intelligence/nearby?lat&lng&radius` - public

Nearby civic places from OpenStreetMap. `radius` in meters, 500–5000, default 3000.

**Example** `GET /civic-intelligence/nearby?lat=17.385&lng=78.4868&radius=3000`

**Response 200**
```json
{ "status": 200, "message": "Nearby places fetched", "data": { "radiusMeters": 3000, "count": 12, "places": [ { "id": "node-1", "name": "...", "category": "MOSQUE", "latitude": 17.38, "longitude": 78.48 } ], "source": "OpenStreetMap", "attribution": "© OpenStreetMap contributors", "generatedAt": "..." } }
```

## Directory

### `GET /mlas` - public

**Response 200** - `data` is an array
```json
{ "status": 200, "message": "MLAs fetched", "data": [ { "id": "...", "name": "...", "constituency": "...", "party": "..." } ] }
```

## AI & ML

### `POST /assistant/chat` - citizen

AI assistant. Streams SSE.

**Body** `{ "message": "How many of my reports are still pending?", "history": [] }`

**Response** `text/event-stream`
```
data: {"type":"token","content":"You have "}
data: {"type":"token","content":"3 pending reports."}
data: {"type":"done"}
```

### `POST /ml/upload` - citizen

ML image report pipeline. `multipart/form-data`, streams NDJSON.

**Fields**
- `image` (required, file)
- `latitude`, `longitude` (optional)
- `locationSource`: `GPS` `EXIF` `MANUAL` (optional)
- `accuracyMeters` (optional)

**Response** `application/x-ndjson` - one JSON object per line
```
{"step":"resize","status":"running","message":"Processing your photo..."}
{"step":"location","status":"done","message":"Location verified",...}
{"step":"complete","status":"done","data":{"success":true,"reportId":"...","report":{...}}}
```

## Smart Route

### `POST /smart-route/analyze` - public

Flag open complaints near a route.

**Body** `{ "routePoints": [[lat, lng], [lat, lng], ...] }

**Response 200**
```json
{ "status": 200, "message": "Route analyzed", "data": { "flaggedComplaints": [ { "id": "...", "title": "...", "category": "POTHOLES", "status": "ASSIGNED", "areaName": "...", "lat": 17.386, "lng": 78.487, "distanceFromRoute": 42 } ] } }
```

### `POST /smart-route/directions` - public

Calculate a driving route (geocoding + OSRM).

**Body** `{ "source": "Banjara Hills, Hyderabad", "destination": "Gachibowli, Hyderabad" }`

**Response 200**
```json
{ "status": 200, "message": "Route calculated", "data": { "distance": 12500, "duration": 1500, "geometry": {}, "routes": [ { "distance": 12500, "duration": 1500 } ], "sourceCoords": { "lat": 17.385, "lng": 78.4868 }, "destCoords": { "lat": 17.44, "lng": 78.349 } } }
```

### `POST /smart-route/summarize` - public

AI route safety summary.

**Body**
```json
{
  "source": "Banjara Hills",
  "destination": "Gachibowli",
  "flaggedComplaints": [ { "title": "Pothole", "category": "POTHOLES", "distanceFromRoute": 42, "status": "ASSIGNED", "areaName": "Banjara Hills" } ],
  "totalDistance": 12500,
  "totalDuration": 1500
}
```

**Response 200**
```json
{ "status": 200, "message": "Summary generated", "data": { "summary": "Your route passes near 1 open civic issue..." } }
```

## Errors

All JSON endpoints return the same envelope on failure:

- `401` - missing/invalid session or insufficient role
- `400` - validation error (missing/invalid fields)
- `404` - resource not found

```json
{ "status": 401, "message": "Unauthorized", "data": null }
```
