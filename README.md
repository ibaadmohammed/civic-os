# CivicOS - AI-Powered Civic Issue Reporting

An intelligent civic issue reporting system that uses AI to automate report generation, reducing citizen effort from 60-90 seconds to just 5-10 seconds.

## Features

### Zero-Input Reporting
- **Just upload a photo** - no manual form filling required
- AI automatically detects issue category and severity
- AI generates detailed descriptions
- Automatic location validation and MLA assignment

### AI-Powered ML Pipeline
- **Layer 1**: Vision Gate (filters out non-civic images)
- **Layer 2**: Object Detection (95%+ confidence with Roboflow)
- **Layer 3**: Vision Analysis (category, severity, description generation)
- **Layer 4**: Location validation with 100% Telangana constituency coverage

### Complete MLA Coverage
- 119 Telangana constituencies with accurate MLA data
- Automatic MLA assignment based on GPS location
- Up-to-date information including defections and by-elections

## Tech Stack

- **Frontend**: Next.js 15, React 19, TypeScript, Tailwind CSS, shadcn/ui
- **Backend**: Next.js API Routes, PostgreSQL, Prisma ORM
- **AI/ML**: Groq Vision AI (qwen-2-vl-7b), Roboflow Object Detection (COS40007)
- **Storage**: Vercel Blob Storage
- **Authentication**: NextAuth.js with Google OAuth

## Quick Start

```bash
# Install dependencies
npm install

# Set up environment variables
cp .env.example .env
# Add your API keys: AI_API_KEY, ROBOFLOW_API_KEY, BLOB_READ_WRITE_TOKEN

# Run database migrations
npx prisma migrate dev

# Start development server
npm run dev
```

Visit `http://localhost:3000` to see the app.

## Project Structure

```
civic-os/
├── app/                      # Next.js app directory
│   ├── (pages)/             # Page routes
│   │   ├── ml-upload/       # AI-powered quick report page
│   │   ├── reports/         # Reports management
│   │   └── ...
│   └── api/                 # API routes
│       ├── upload/          # Manual upload endpoint
│       ├── ml-upload/       # AI pipeline endpoint
│       └── ...
├── components/              # React components
│   ├── global/             # Global components (Navbar, Footer)
│   └── ui/                 # shadcn/ui components
├── lib/                    # Shared utilities
│   ├── constants/          # Constants and enums
│   ├── actions/            # Server actions
│   └── utils.ts
├── ml/                     # ML Pipeline
│   ├── pipeline/           # 4-layer ML pipeline
│   │   ├── layer1-vision-gate.ts
│   │   ├── layer2-detector.ts
│   │   ├── layer3-vision-analysis.ts
│   │   └── layer4-location-mla.ts
│   └── README.md
├── prisma/                 # Database schema and migrations
├── docs/                   # Documentation
│   ├── README.md           # Docs index
│   ├── roadmap.md          # Complete project roadmap
│   └── ml-pipeline/        # ML technical documentation
├── scripts/                # Development scripts
│   ├── test/               # ML pipeline test scripts
│   └── archived/           # One-time use scripts
├── tests/                  # Testing documentation
│   └── TESTING_INSTRUCTIONS.md
└── test-images/            # Sample test images
```

## Documentation

- **[Project Roadmap](./docs/roadmap.md)** - Complete 8-phase development plan
- **[ML Pipeline Documentation](./docs/ml-pipeline/)** - Technical details of the AI pipeline
- **[Testing Guide](./tests/TESTING_INSTRUCTIONS.md)** - Comprehensive testing instructions

## Testing the ML Pipeline

```bash
# Test with a pothole image (should be accepted)
npx tsx scripts/test/test-ml-upload.ts test-images/pothole_daylight.jpg

# Test with a non-civic image (should be rejected)
npx tsx scripts/test/test-ml-upload.ts test-images/rejection_selfie.jpg
```

See [TESTING_INSTRUCTIONS.md](./tests/TESTING_INSTRUCTIONS.md) for comprehensive test cases.

## Performance

- **Traditional Manual Report**: 60-90 seconds
- **AI-Powered Quick Report**: 5-10 seconds (after upload)
- **Processing Time**: ~25 seconds per image
- **Detection Confidence**: 95%+ for civic issues

## Environment Variables

Required environment variables:

```env
# Database
DATABASE_URL="postgresql://..."

# NextAuth
NEXTAUTH_SECRET="your-secret"
NEXTAUTH_URL="http://localhost:3000"

# Google OAuth
GOOGLE_CLIENT_ID="..."
GOOGLE_CLIENT_SECRET="..."

# AI/ML
AI_API_KEY="your-groq-api-key"
VISION_MODEL="qwen/qwen-2-vl-7b-instruct"
ROBOFLOW_API_KEY="your-roboflow-api-key"
ROBOFLOW_MODEL="cos40007/1"

# Storage
BLOB_READ_WRITE_TOKEN="your-vercel-blob-token"
```

## Team

Final Year Engineering Project

## License

MIT License - see LICENSE file for details

## Acknowledgments

- DataMeet for Telangana constituency boundary data (CC BY 2.5)
- Groq for AI inference
- Roboflow for object detection models