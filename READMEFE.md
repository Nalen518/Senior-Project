# MindMeter Frontend

Browser-side UI for the MindMeter student self-reflection app. The code is in [`frontend/`](frontend).

## What lives here

| Path in `frontend/` | Purpose |
|------|---------|
| `app/` | Routes and the root layout |
| `modules/` | Content of each page: landing, check-in, dashboard, support, crisis and about |
| `components/` | Shared parts, such as the navbar, footer and offline banner |
| `lib/` | API calls, anonymous token, offline queue and faculty choice |
| `constant/` | Navigation links and offline support contacts |
| `styles/` | Global styles and design tokens |
| `public/` | Static files |

## Responsibilities

- Daily mood check-in (mood value 1 to 5, with an optional note of up to 200 characters)
- Personal dashboard with a mood chart, plain-language insight, themes, resource cards and help card
- Support page, linked from every page
- Crisis screen, shown when the backend flags a check-in
- Offline check-ins that sync automatically
- Calls to the backend REST API (`/api/checkins`, `/api/checkins/sync`, `/api/insights`, `/api/resources`)

## Tech stack

Next.js 16, React 19, TypeScript, Tailwind CSS 4 and GSAP. The site runs on AWS EC2. See [why we chose them](README.md#3-technology-and-why-we-chose-it).

## Getting started

Start the [backend](backend/README.md) first. Then run this from the repository root:

```bash
cd frontend
npm install
cp .env.example .env.local
npm run dev
```

The app opens at http://localhost:3001. For deployment, see the [frontend README](frontend/README.md#deployment-aws-ec2).

## API contract

See the [API contract](docs/API-CONTRACT.md) and the shared types in [`shared/contract.ts`](shared/contract.ts).
