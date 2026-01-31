# Cognition Devin Automation

A Next.js application that integrates Devin AI with GitHub Issues, allowing you to:

- View a dashboard of GitHub issues
- Trigger Devin sessions to triage issues and assign confidence scores
- Trigger Devin sessions to implement fixes based on triage action plans
- Track session progress and view pull requests created by Devin

## Features

- **Issues Dashboard**: View GitHub issues with labels, status, and triage information
- **Intelligent Triage**: Devin analyzes issues and provides:
  - Confidence score (0-100%)
  - Action plan with specific steps
  - Risk factors
  - Questions for human review
  - Files likely to be affected
- **Automated Fixes**: Devin implements fixes based on the triage plan
- **Session Monitoring**: Track the status of all Devin sessions
- **PR Links**: Quick access to pull requests created by Devin

## Tech Stack

- **Framework**: Next.js 14 (App Router)
- **Styling**: Tailwind CSS + shadcn/ui
- **Database**: Prisma + SQLite
- **APIs**: GitHub REST API, Devin API v1

## Getting Started

### Prerequisites

- Node.js 18+
- npm or yarn
- GitHub Personal Access Token
- Devin API Key

### Installation

1. Clone the repository:

```bash
git clone <repo-url>
cd cognition-devin-automation
```

2. Install dependencies:

```bash
npm install
```

3. Set up environment variables:

```bash
cp .env.example .env
```

Edit `.env` with your credentials:

```env
GITHUB_TOKEN=ghp_your_github_token
DEVIN_API_KEY=your_devin_api_key
DEFAULT_REPO=owner/repo  # optional
DATABASE_URL="file:./dev.db"
```

4. Initialize the database:

```bash
npm run db:generate
npm run db:push
```

5. Start the development server:

```bash
npm run dev
```

6. Open [http://localhost:3000](http://localhost:3000) in your browser.

## Usage

### Viewing Issues

1. Enter a GitHub repository in the format `owner/repo` (e.g., `facebook/react`)
2. Click "Load Issues" to fetch open issues
3. Use the "Refresh" button to sync with GitHub

### Triaging Issues

1. Click the "Triage" button on any issue row
2. Devin will analyze the issue and generate:
   - A confidence score indicating likelihood of successful completion
   - A detailed action plan
   - Risk factors and questions for human review
3. View the triage results by clicking "View Plan" in the dropdown menu

### Fixing Issues

1. After triage is complete and confidence is >= 75%, click the "Fix" button
2. Devin will implement the fix following the triage plan
3. A PR link will appear once Devin creates a pull request
4. For lower confidence issues, use the "Fix (Override)" option in the dropdown

### Monitoring Sessions

1. Navigate to the "Sessions" page from the sidebar
2. View all triage and fix sessions with their current status
3. Click "Open" to view the session in the Devin app

## Project Structure

```
cognition-devin-automation/
├── prisma/
│   └── schema.prisma       # Database schema
├── src/
│   ├── app/
│   │   ├── api/            # API routes
│   │   ├── issues/         # Issues dashboard page
│   │   ├── sessions/       # Sessions monitor page
│   │   └── layout.tsx      # Root layout
│   ├── components/
│   │   ├── ui/             # shadcn/ui components
│   │   └── *.tsx           # Custom components
│   ├── lib/
│   │   ├── devin.ts        # Devin API wrapper
│   │   ├── github.ts       # GitHub API wrapper
│   │   └── *.ts            # Utilities
│   └── server/
│       ├── triage.ts       # Triage session logic
│       ├── fix.ts          # Fix session logic
│       └── sync.ts         # Issue sync logic
└── package.json
```

## API Endpoints

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/api/github/issues` | GET | Fetch issues from GitHub |
| `/api/triage` | POST | Start a triage session |
| `/api/triage` | PATCH | Update triage status |
| `/api/fix` | POST | Start a fix session |
| `/api/fix` | PATCH | Update fix status |
| `/api/sessions/[id]` | GET | Get session details |
| `/api/sessions/list` | GET | List all sessions |

## Configuration

### Confidence Threshold

The default confidence threshold for enabling the "Fix" button is 75%. This can be modified in `src/lib/score.ts`:

```typescript
export const CONFIDENCE_THRESHOLD = 0.75;
```

### Polling Intervals

Session status polling uses exponential backoff. Configure in `src/lib/polling.ts`:

```typescript
const DEFAULT_OPTIONS = {
  maxAttempts: 100,
  initialDelayMs: 2000,
  maxDelayMs: 30000,
  backoffMultiplier: 1.5,
};
```

## License

MIT
