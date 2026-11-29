# MindMeter

MindMeter is a private self-reflection web app for students at Universitas Gadjah Mada (UGM). A student logs their mood once a day, sees their own pattern in plain words, and always has real human support one tap away.

> MindMeter is a proof of concept for a Senior Project. It is **not** a medical or diagnostic tool.

| | |
|---|---|
| **Live app** | https://mindmeter.duckdns.org/ |
| **API health check** | https://api-production-335a1e31.up.railway.app/health |
| **Project page** | https://nalen518.github.io/Senior-Project/ |
| **Demo video** | _Link will be added here_ <!-- TODO: replace with the video link --> |

Senior Project, Department of Electrical and Information Engineering (DTETI), Faculty of Engineering, Universitas Gadjah Mada. Group: **Blind leading the blind**.

## Contents

1. [Background](#1-background)
2. [Our solution](#2-our-solution)
3. [Technology and why we chose it](#3-technology-and-why-we-chose-it)
4. [Try it: guide for lecturers](#4-try-it-guide-for-lecturers)
5. [Purpose of the software](#5-purpose-of-the-software)
6. [Team and contributions](#6-team-and-contributions)
7. [Software architecture and demo video](#7-software-architecture-and-demo-video)
8. [License](#8-license)

## 1. Background

Many young people in Indonesia struggle with their mental health, and few of them reach a service that can help.

- **Few people get help.** In Indonesia's first national adolescent mental health survey (ages 10 to 17), one in three had a mental health problem in the past 12 months, about 15.5 million people. Only 2.6% of those with a problem used a service. [[1]](#sources)
- **Students feel it too.** In a 2024 survey of students aged 18 to 21, lack of sleep was the most common challenge among Indonesian students (60%), and 11% rated their mental health as bad. [[2]](#sources)
- **Support at UGM is uneven.** UGM opened its Mental Health Service Unit (ULKM) in July 2024. In October 2024, the Dean of Psychology said that not every faculty had a mental health team or psychologist. [[3]](#sources)

The first survey covers teenagers, not university students. We use it to show the national gap between needing help and getting it.

This leaves two problems that software can help with. Students may not notice their own pattern until it gets worse, and they may not know which service to contact.

### Sources

1. UGM, [Burden of Adolescent Mental Disorders in Indonesia](https://ugm.ac.id/en/news/23169-burden-of-adolescent-mental-disorders-in-indonesia-results-from-indonesia-s-first-national-mental-health-survey/), 15 November 2022 (I-NAMHS, 5,664 adolescent and caregiver pairs).
2. GoodStats, [Ini Dia Faktor Penyebab Gangguan Kesehatan Mental Mahasiswa RI](https://data.goodstats.id/statistic/ini-dia-faktor-penyebab-gangguan-kesehatan-mental-mahasiswa-ri-aTdcE), 13 September 2025 (Chegg Global Student Survey 2025, collected in October 2024).
3. UGM, [Merawat Kesehatan Mental Mahasiswa lewat Buddy Counsellor](https://ugm.ac.id/?p=72127), 27 October 2024.

## 2. Our solution

MindMeter makes it easy to notice a pattern and find support, without asking who the student is.

| Feature | What it does |
|---------|--------------|
| Daily check-in | Pick one of five moods and add an optional note of up to 200 characters. There is one check-in per day, and it can be updated |
| My week | Shows a 7 or 30 day mood chart, check-in history, a plain-language insight and themes from the notes |
| Help card | Shows a short, pre-written suggestion with UGM-wide services and the student's own faculty service, if one is listed |
| Crisis path | Checks the note for crisis phrases in English and Indonesian **before any AI runs**. A match opens the support screen, and the note is never sent to the AI |
| Support page | Lists support contacts and is linked from every page. It needs no login |
| Offline check-in | Saves check-ins on the device when there is no connection and sends them automatically later |
| Anonymous use | Needs no account, name, email or student number. A random token in the browser identifies the student, and the server stores only its SHA-256 hash |

**Known limits:** the crisis check only finds listed phrases, so it can miss indirect wording. This is why support is always visible. History stays with one browser, so clearing its data removes access to it. The design is for desktop screens.

## 3. Technology and why we chose it

### Computer networks

| Technology | Why we chose it |
|------------|-----------------|
| REST API with JSON over HTTPS | The frontend and backend can be built, tested and hosted separately, and traffic is encrypted |
| Offline queue and `POST /api/checkins/sync` | Campus Wi-Fi can drop. Sending the same queue twice never creates duplicates, and the newest check-in for each day is kept |
| CORS, security headers and rate limiting | Browsers only allow our site to call the API. Each IP address gets 60 requests per minute, but the public support list is never limited |

### Cloud computing

| Technology | Why we chose it |
|------------|-----------------|
| AWS EC2 for the frontend (IaaS) | We manage the virtual machine ourselves, including the server setup, remote access and updates |
| Caddy on EC2 | It provides HTTPS and passes requests to Next.js |
| Railway for the API (PaaS) | It runs the API from our GitHub code, so we do not manage another server |
| Supabase PostgreSQL (managed database) | Our data is relational, and database rules enforce one check-in per student per day. Row level security blocks access through Supabase's public API |
| GitHub Actions | It runs lint, frontend build and backend tests on pull requests, including tests with a real PostgreSQL database |

Secrets are kept in environment variables, never in the repository. The OpenRouter key is only available to the backend.

### Artificial intelligence

| Technology | Why we chose it |
|------------|-----------------|
| Rule-based trends | Fixed rules look at the last 7 days of moods. They are easy to explain and test, and still work when the language model is off |
| Pre-trained language model (`openai/gpt-5.6-luna` through OpenRouter) | It reads short English and Indonesian notes, so we do not need to collect student data or train a model |
| Checks on the model's output | The model only returns a sentiment, a score and themes from a fixed list. **It never writes text that a student sees**, and invalid output is rejected |

The model receives only the note, with no user ID. It runs after the check-in is saved, so it never delays saving. We only allow model providers with zero data retention.

On 28 November 2026, we tested the model on 20 notes written by the team. All 20 sentiments were correct, theme recall was 88% and theme precision was 96%. Results vary slightly between runs. This small test does not measure accuracy on real student notes. See the [full results and later runs](docs/ARCHITECTURE.md#37-model-evaluation-28-november-2026).

### Application

| Technology | Why we chose it |
|------------|-----------------|
| Next.js, React and TypeScript | Pages are built from reusable components, and type checks catch mismatches with the API before release |
| Tailwind CSS and GSAP | Tailwind keeps the design consistent. GSAP adds gentle motion and respects the reduced-motion setting |
| Node.js 22 and Express 5 (JavaScript) | It is a small, clear API framework in a language close to the frontend's |
| Shared API types ([`shared/contract.ts`](shared/contract.ts)) | The frontend uses these types, and backend integration tests check API responses against them |

## 4. Try it: guide for lecturers

You only need a desktop browser and about 5 minutes. There is nothing to install and no account to create.

> Please use invented notes only. Check-ins are saved in our database, so use a **private or incognito window** to keep the test separate from your normal browser. Keep this window open until you finish.

### Step 1: Load a sample week

A new user has no history, and the app needs 3 check-ins within 7 days to show a trend. This step adds seven invented past days using the app's own offline sync.

1. Open the [live app](https://52-62-254-93.sslip.io) and close the welcome message.
2. Press `F12` and open the **Console** tab.
3. Paste this code and press Enter. If the browser blocks pasting, follow the instruction it shows first.

```js
localStorage.setItem('mindmeter_sync_queue', JSON.stringify(
  [4, 4, 3, 3, 2, 2, 2].map((mood_value, i) => ({
    mood_value,
    note_text: i > 3 ? 'Three project deadlines in one week' : null,
    client_ts: new Date(Date.now() - (7 - i) * 86400000).toISOString(),
  }))
));
location.reload();
```

4. Wait a few seconds, then open **My week** and select **Stay on dashboard**. The insight should say that the mood has been low for 3 days in a row. The chart, suggested resources and help card should also appear.
5. Refresh the page after a few more seconds to see the themes. The AI finds them in the background, and the result can vary.

### Step 2: Try the main features

| Try this | What you should see |
|----------|---------------------|
| In **Today**, pick a mood, add a note and save | A confirmation with an insight. Today's check-in also appears in **My week** |
| Open **Today** again | A message that you already checked in, with an option to update it |
| In **My week**, choose **7 days** or **30 days** | The chart changes to that period |
| In the help card, choose a faculty | That faculty's service appears first, if one is listed. The choice stays in your browser |
| Select **Support** on any page | Support contacts |

### Step 3: Try it offline

1. Open **Today**. If you already checked in, select **Update today's check-in**.
2. Press `F12`, open the **Network** tab and change **No throttling** to **Offline** (in Firefox, **No Throttling**).
3. Save a check-in. The app should say that it is saved on this device, or that the offline check-in was updated.
4. Change the setting back to **No throttling**. The app syncs automatically. Open **My week** to see the check-in.

### Step 4: Try the crisis path last

Open **Today**, update the check-in with the note `self harm` and save it. The support screen should open straight away. This is a test phrase, and **MindMeter does not alert anyone or contact any service**. Please do not call the listed numbers as part of the test.

For the next 14 days, the help card in this test history will show the crisis message. To start again, close **all** private windows and open a new one.

### Run it on your computer (optional)

You need Node.js 22 or newer and an empty PostgreSQL database named `mindmeter`.

```bash
git clone https://github.com/Nalen518/Senior-Project.git
cd Senior-Project/backend
npm install
cp .env.example .env       # set DATABASE_URL to your local database
npm run db:migrate
npm run db:seed-safety     # loads the crisis phrases and support contacts
npm run dev                # API: http://localhost:3000
```

In a second terminal, start from the `Senior-Project` folder:

```bash
cd frontend
npm install
cp .env.example .env.local
npm run dev                # app: http://localhost:3001
```

The language model is optional and stays off until you add an OpenRouter key and model to `backend/.env`. To run the backend unit tests, use `npm test` in `backend/`. See the [backend README](backend/README.md) for integration tests and other settings.

## 5. Purpose of the software

MindMeter helps UGM students:

1. **Reflect** on their mood with a quick daily check-in.
2. **Understand** their own pattern through clear, explainable messages.
3. **Find real people** who can help, at UGM and beyond, before things get harder.
4. **Stay private**, with no account and no personal profile.

MindMeter does not diagnose, treat or give medical advice, and it does not replace a counsellor or emergency service. It does not monitor students or report on them to the university. Students should not put names or other personal details in their notes.

## 6. Team and contributions

| Member | NIU | Role | Main contributions |
|--------|-----|------|--------------------|
| **Arya Raditya Ardana** | 536660 | Group leader, UI/UX designer | Led the group, owned the wireframes, visual design and wording, reviewed the crisis phrase list, and set up the first project page |
| **Nalen Raditya Sadewa** | 536801 | Cloud, backend and AI engineer | Built the API, database, crisis check, trend rules and language model integration. Also worked on backend tests, CI, hosting, technical documents, frontend integration, and the landing page and accessibility updates |
| **Christania Putri Rachmadewi** | 532874 | Frontend and software engineer | Built the Next.js app's main pages, including check-in, dashboard, support and crisis. Also built the offline experience, check-in updates and page animations, and contributed to the API, shared types, support data and tests |

Work was tracked with GitHub branches and [pull requests](https://github.com/Nalen518/Senior-Project/pulls?q=is%3Apr).

## 7. Software architecture and demo video

MindMeter has three main parts: a frontend, an API and a database. Pages come from AWS EC2. The browser then calls the API directly, and only the API can reach the database and the language model.

```mermaid
flowchart LR
  subgraph Browser["Student's browser"]
    UI["MindMeter pages"]
    LS[("localStorage<br/>anonymous token<br/>offline queue")]
    UI <--> LS
  end
  subgraph AWS["AWS EC2 (IaaS)"]
    WEB["Caddy HTTPS<br/>+ Next.js"]
  end
  subgraph Railway["Railway (PaaS)"]
    API["Node.js + Express<br/>REST API"]
  end
  subgraph Supabase["Supabase (managed database)"]
    DB[("PostgreSQL")]
  end
  LLM["OpenRouter<br/>pre-trained language model"]

  WEB -- "pages over HTTPS" --> UI
  UI -- "JSON over HTTPS" --> API
  API -- "SSL" --> DB
  API -- "non-crisis notes only" --> LLM
```

### What happens when a student checks in

1. The browser sends the mood and optional note to the API. If it cannot reach the API, it saves the check-in on the device and sends it later.
2. The API checks the note for crisis phrases before using any AI.
3. The API saves the check-in. If there is a match, the support screen opens and the process **stops here**. The note is never sent to the language model.
4. If there is no match, the API returns an insight based on fixed rules. If there is a note and the language model is on, the model labels the note in the background.
5. The API checks the labels before saving them. Fixed rules then use them to choose a pre-written message for the help card.

### Repository structure

| Folder | Contents |
|--------|----------|
| [`frontend/`](frontend) | Next.js and TypeScript app |
| [`backend/`](backend) | Express API, rules, database schema, scripts and tests |
| [`shared/`](shared) | API types shared by the frontend and backend tests |
| [`docs/`](docs) | Project documents and the project page |
| [`.github/workflows/`](.github/workflows) | Automated checks |

### More documents

- [Architecture, database diagram and AI pipeline](docs/ARCHITECTURE.md)
- [Requirements](docs/SRD.md)
- [API contract](docs/API-CONTRACT.md) and [API reference](docs/API-REFERENCE.md)
- [Data retention and deletion](docs/DATA-RETENTION.md)

### Demo video

_The link will be added here._ <!-- TODO: replace with the video link -->

## 8. License

Required Notice: Copyright (c) 2026 MindMeter (https://github.com/Nalen518/Senior-Project)

MindMeter uses the [PolyForm Noncommercial License 1.0.0](LICENSE.md). You may use, change and share it for noncommercial purposes, including study, research and teaching, under the license terms. Commercial use is not covered. Anyone who receives a copy must also receive the license terms or their URL, and the Required Notice above.

This is a summary. [LICENSE.md](LICENSE.md) has the full terms. The AI model and third-party packages keep their own terms, listed in [NOTICE.md](NOTICE.md).
