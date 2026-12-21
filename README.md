<div align="center">

  <h1>CivicOS - India's Autonomous Civic Intelligence Engine </h1>

  <p>
    <strong>Every issue deserves attention. Every authority deserves accountability.</strong>
  </p>

  <p>
    Turning civic complaints into actionable intelligence through machine learning,
    computer vision, and automated governance workflows.
  </p>

  <br/>

  <img src="https://img.shields.io/badge/AI-Machine%20Learning-7C3AED?style=for-the-badge&logo=googlecolab&logoColor=white" />
  <img src="https://img.shields.io/badge/Computer%20Vision-YOLO-2563EB?style=for-the-badge&logo=roboflow&logoColor=white" />
  <img src="https://img.shields.io/badge/LLM-Groq-EC4899?style=for-the-badge" />
  <img src="https://img.shields.io/badge/Geospatial-Intelligence-059669?style=for-the-badge" />
  <img src="https://img.shields.io/badge/Full--Stack-Next.js-111827?style=for-the-badge&logo=next.js&logoColor=white" />

  <br/><br/>

  <img src="https://img.shields.io/badge/React-19-087EA4?style=flat-square&logo=react&logoColor=white" />
  <img src="https://img.shields.io/badge/TypeScript-5-3178C6?style=flat-square&logo=typescript&logoColor=white" />
  <img src="https://img.shields.io/badge/PostgreSQL-Database-4169E1?style=flat-square&logo=postgresql&logoColor=white" />
  <img src="https://img.shields.io/badge/Prisma-ORM-2D3748?style=flat-square&logo=prisma&logoColor=white" />
  <img src="https://img.shields.io/badge/Tailwind-CSS-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white" />

</div>

---

## The idea

**A photograph should be enough to start fixing a problem.**

Traditional civic reporting places the burden on citizens: identify the right department, navigate complicated forms, submit complaints, and hope someone responds.

CivicOS takes a different approach.

Upload a photograph. AI identifies and verifies the civic issue. The platform generates a report, routes it to the relevant GHMC department and MLA, and makes its progress visible through a public tracking system.

The result is a connected reporting and accountability workflow rather than another complaint submission portal.

---

## How it works

<table>
<tr>
<td align="center" width="25%">
<strong>01</strong>
<h3>Report</h3>
Upload a photograph or scan a location-specific QR code.
</td>
<td align="center" width="25%">
<strong>02</strong>
<h3>Intelligence</h3>
AI verifies the image and determines the issue category and severity.
</td>
<td align="center" width="25%">
<strong>03</strong>
<h3>Assignment</h3>
The system routes the report to the responsible department and MLA.
</td>
<td align="center" width="25%">
<strong>04</strong>
<h3>Accountability</h3>
Track progress, receive updates, and verify resolutions.
</td>
</tr>
</table>

---

## The platform

### Intelligent reporting
- **Automated report generation:** Extracts issue category, severity, and description from photographs.
- **AI image verification:** Rejects irrelevant and fake submissions.
- **QR-based reporting:** Makes reporting possible directly at the location of an issue.

### Connected governance
- **Authority routing:** Automatically assigns reports to the relevant GHMC departments and MLAs.
- **Escalation:** WhatsApp notifications keep authorities and affected residents informed.
- **Performance tracking:** Public scorecards provide visibility into department and MLA performance.

### Geographic intelligence
- **Live civic map:** Explore reported issues and their current status.
- **Civic hotspots:** Identify areas with recurring civic problems.
- **Smart Route:** AI-powered routing that accounts for reported hazards.
- **Nearby civic places:** Discover relevant civic locations and recent reports.

### Citizen engagement
- **Resolution rewards:** Earn points for reports resulting in confirmed resolutions.
- **AI assistant:** Get assistance with civic reporting, tracking, and related questions.

---

## Technology

| Component | Technologies |
|---|---|
| Application | Next.js 15, React 19, TypeScript |
| UI | Tailwind CSS, shadcn/ui |
| State | TanStack Query, Zustand |
| API | Next.js API Routes |
| Authentication | NextAuth |
| Database | PostgreSQL, Prisma |
| AI inference | Groq: Qwen3.8-27B, GPT-OSS-120B |
| Object detection | Roboflow YOLO |
| Maps | Leaflet, OpenStreetMap |
| Geospatial | OSRM, Nominatim, Overpass API |
| Storage | Vercel Blob |
| Notifications | WhatsApp |

---

## Getting started

### Prerequisites
- Node.js and npm
- PostgreSQL
- Required API credentials

### Installation

**1. Clone the repository**

```bash
git clone https://github.com/mtalhasid/civic-os.git
cd civic-os
npm install
```

**2. Configure environment variables**

```bash
cp .env.example .env
```

Configure the following:

```env
DATABASE_URL=
NEXTAUTH_SECRET=
GOOGLE_CLIENT_ID=
GOOGLE_CLIENT_SECRET=
AI_API_KEY=
ROBOFLOW_API_KEY=
BLOB_READ_WRITE_TOKEN=
```

**3. Initialize the database**

```bash
npx prisma generate
npx prisma migrate dev
```

**4. Start the application**

```bash
npm run dev
```

Visit [http://localhost:3000](http://localhost:3000).

---

## Architecture

```text
civic-os/
├── app/
│   ├── (main)/              # Dashboard, feed, reports, authorities
│   ├── _components/         # Shared components and maps
│   ├── api/v1/              # REST API endpoints
│   ├── layout.tsx
│   └── page.tsx
│
├── server/
│   ├── api/                 # API response handling
│   ├── auth/                # Authentication and session guards
│   ├── db/                  # Prisma client
│   ├── ml/                  # AI verification pipeline
│   ├── notifications/       # WhatsApp alerts
│   ├── routing/             # Department and MLA assignment
│   ├── rules/               # Validation and reporting rules
│   ├── services/            # Application business logic
│   └── stats/               # Dashboard aggregations
│
├── lib/                     # Client API helpers and utilities
├── store/                   # Zustand stores
├── prisma/                  # Database schema and migrations
├── docs/                    # Technical documentation
├── tests/                   # API test collections
└── scripts/                 # Development utilities
```

---

## Documentation

| Resource | Description |
|---|---|
| [System Design](./docs/SYSTEM-DESIGN.md) | Requirements, features, system walkthrough, and architecture diagram |
| [API Reference](./docs/API.md) | Endpoints, authentication, and request/response formats |
| [Architecture](./docs/ARCHITECTURE.md) | Application structure and technical decisions |
| [ML Pipeline](./docs/ML-PIPELINE.md) | Detailed AI verification workflow |

## Testing

API test collections are located in `tests/` and are compatible with REST Client and Bruno.

```text
tests/
├── public.http
├── citizen.http
├── authority.http
├── ai.http
└── smart-route.http
```

## Contributing

Contributions are welcome.

Read [CONTRIBUTING.md](./CONTRIBUTING.md) for development setup, branch naming conventions, and commit guidelines.

---

## Team Reformers

**Osmania University**  
Final Year Engineering Project

- Mohammad Talha Ahmed
- Mohtashim Ibaad
- Maliha Fatima

## License

[Team Reformers License](./LICENSE) - free to view, use, and contribute with attribution.

## Acknowledgments

- **DataMeet** - Telangana constituency boundary data (CC BY 2.5).
- **Groq** - AI inference infrastructure.
- **Roboflow** - Object detection capabilities.

---

<p align="center">
  <strong>CivicOS</strong>
  <br />
  <span>Making civic accountability visible.</span>
  <br /><br />
  <sub>Designed and built by Team Reformers.</sub>
</p>
