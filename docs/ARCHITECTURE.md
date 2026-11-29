# MindMeter architecture

System design, database and AI pipeline as built. The code is the source of truth. Details of each endpoint are in [API-CONTRACT.md](./API-CONTRACT.md).

## 1. System overview

```mermaid
flowchart LR
  subgraph Browser["Student's browser (desktop)"]
    UI["Next.js pages (TypeScript)<br/>check-in, dashboard, support, crisis"]
    LIB["lib/<br/>api.ts, anonToken.ts, syncQueue.ts"]
    LS[("localStorage<br/>anonymous token<br/>offline check-in queue")]
    UI --> LIB
    LIB <--> LS
  end
  subgraph AWS["AWS EC2 (Sydney)"]
    WEB["Caddy HTTPS<br/>+ Next.js server"]
  end
  subgraph Railway["Railway"]
    API["Node.js 22 + Express 5<br/>REST API"]
  end
  subgraph Supabase["Supabase"]
    DB[("PostgreSQL<br/>8 tables, RLS on every table")]
  end
  LLM["OpenRouter<br/>pre-trained LLM, JSON only"]

  WEB -. serves pages .-> UI
  LIB -- "HTTPS + JSON, X-Anon-Token" --> API
  API -- "SSL, connection pooler" --> DB
  API -- "in the background, non-crisis notes only" --> LLM
```

| Part | Technology | Status |
|------|------------|--------|
| Frontend | Next.js + TypeScript | Deployed on AWS EC2 (29 Nov 2026) |
| API | Node.js + Express (JavaScript) | Deployed on Railway (29 Nov 2026) |
| Database | Supabase PostgreSQL | Created, schema, safety data and demo account loaded |
| LLM | OpenRouter, `openai/gpt-5.6-luna` | On in the deployed API |

The browser only ever talks to the API. It never connects to the database and never holds the OpenRouter key. The types shared by both sides are in [`shared/contract.ts`](../shared/contract.ts), and the integration tests check every API response against them.

### Why these hosts
The frontend runs on a virtual machine (IaaS), the API on Railway (PaaS) and the database on Supabase (managed service). All run on free plans or credits. The app reads its settings from environment variables, so changing a host needs configuration, not a rewrite.

### Networking features
- REST over HTTPS with CORS limited to the frontend address
- Rate limit of 60 requests a minute per IP (`429 RATE_LIMITED`). The public support list is never limited
- Offline queue in the browser with an idempotent `POST /api/checkins/sync`
- One log line per request with a request id, status and latency, never the note or token

## 2. Check-in flow

```mermaid
sequenceDiagram
  participant S as Student
  participant F as Frontend
  participant A as API
  participant D as Database
  participant L as LLM (OpenRouter)

  S->>F: Pick a mood, add an optional note
  F->>A: POST /api/checkins
  A->>A: Crisis keyword check (code, no AI)
  A->>D: Save check-in (one per Jakarta day)
  alt Crisis phrase found
    A-->>F: saved, crisis_flag true
    F-->>S: Full support screen
  else No crisis phrase
    A-->>F: saved, rule-based insight
    F-->>S: Confirmation
    opt LLM switched on and the check-in has a note
      A->>L: Note text only
      L-->>A: JSON labels
      A->>D: Store validated labels
    end
  end
```

If the request cannot reach the server, the frontend keeps the check-in in its offline queue and sends it later.

## 3. AI pipeline

MindMeter uses two kinds of AI, with a safety check in front of both. No model is trained.

```mermaid
flowchart TD
  N["Check-in and optional note"] --> C{"Crisis keyword check<br/>fixed list, plain code"}
  C -- match --> CR["Support screen<br/>note never sent to the LLM"]
  C -- no match --> R["Rule-based trend<br/>last 7 days of mood values"]
  C -- no match --> L["LLM labels the note<br/>sentiment and themes"]
  L --> V{"Output check<br/>JSON, allowed values only"}
  V -- invalid, error or timeout --> X["Marked failed<br/>student sees no error"]
  V -- valid --> DB[("Labels stored")]
  R --> H["Help card rules<br/>pre-written sentences"]
  DB --> H
  H --> OUT["GET /api/insights<br/>trend, themes, resources, help"]
```

### 3.1 Safety check (not AI)
`logic/crisisCheck.js` matches whole phrases in English and Indonesian from the reviewed keyword list. It runs before anything else and cannot be overridden by the LLM.

Limit: it matches listed phrases only, so indirect wording can be missed. This is why the support button is always visible.

### 3.2 Rule-based trend (`logic/trendRules.js`)
Explainable rules on the last 7 days:

| Rule | Value |
|------|-------|
| Fewer than 3 check-ins | "Stable", ask for more data |
| Low day | Mood 1 or 2 |
| 3 low days in a row | Declining, support suggested |
| 7-day average 2.5 or below | Support suggested |
| Change between the two halves of the window of 0.75 or more | Declining or improving |

### 3.3 LLM labels (`services/nlpService.js`)
The note is sent alone, with no user id, to a pre-trained model through OpenRouter. The prompt asks for JSON only, says the note is data, not instructions, and tells the model not to guess a theme when the note names no topic. The model returns a sentiment (positive, neutral, negative), a confidence score and up to 3 themes from a fixed list of 8: sleep, workload, exams, isolation, relationships, finance, health, motivation.

It runs after the response is sent, with temperature 0 and a 15 second timeout, so a slow model never delays a check-in.

Every request is restricted to providers that do not collect data and have zero data retention (`provider.data_collection: "deny"`, `provider.zdr: true`). What is stored and how to delete it: [DATA-RETENTION.md](./DATA-RETENTION.md).

### 3.4 Output guardrail
- Only the sentiment, score and themes are read. Any other field, such as invented advice, is dropped
- Themes outside the fixed list are removed
- Broken JSON, a missing or unknown sentiment, an HTTP error or a timeout mark the analysis `failed`
- The note is never written to logs

### 3.5 Help card (`logic/helpRules.js`)
The LLM never writes text a student sees. Fixed rules pick pre-written sentences:

| Input | Result |
|-------|--------|
| Crisis check-in in the last 14 days | Reach-out message, crisis contacts first |
| Most frequent theme in 14 days | A short tip for that theme |
| Low trend, or 3 or more negative notes in 14 days | Direct suggestion to book a counsellor |
| Otherwise | Gentle booking pointer |
| No counselling contacts available | Points to the Support page |

The booking list includes UGM-wide and faculty counselling services. The faculty is chosen in the browser and never sent to the API.

The API returns the help card. The dashboard does not show it yet.

### 3.6 Evidence
| Claim | Test |
|-------|------|
| Crisis notes never reach the LLM | `tests/unit/services.test.js`, `tests/integration/api.test.js` |
| Bad model output is dropped | `nlpService guardrails` in `services.test.js` |
| Every listed crisis phrase triggers | `tests/unit/safetyData.test.js` |
| Works with the LLM switched off | failure drill in `api.test.js` |
| Help card rules | `tests/unit/helpRules.test.js` |

### 3.7 Model evaluation (28 November 2026)
`npm run eval:nlp` runs the production code against the real model on the 20 invented notes in `backend/data/eval-notes.json`. Model: `openai/gpt-5.6-luna`.

| Notes | Count | Failed | Sentiment correct | Theme recall | Theme precision | Median ms | Max ms |
|-------|-------|--------|-------------------|--------------|-----------------|-----------|--------|
| All | 20 | 0 | 100% | 88% | 96% | 1411 | 3008 |
| English | 10 | 0 | 100% | 85% | 92% | 1311 | 2527 |
| Indonesian | 10 | 0 | 100% | 92% | 100% | 2588 | 3008 |

Repeated the same day with zero data retention switched on: 0 failed, the same accuracy figures, median 1697 ms, max 5811 ms.

**29 November 2026, after telling the model not to guess:** a vague note such as "Heavy day" had been labelled `workload`. With the new instruction, four vague notes (English and Indonesian) got no theme in 12 of 12 tries, and clear notes about a task or an exam kept their theme. Three runs of the 20 notes: 0 failed, sentiment 100%, theme recall 84% to 88%, precision 88% to 95%. The model's labels vary a little between runs. The table and the misses below describe the 28 November run.

Recall is the share of expected themes the model found. Precision is the share of its themes that were expected. The misses: "health" was not tagged for a note about a walk (English and Indonesian), "workload" was not tagged for a note about being alone in a group project, and "motivation" was added to a note about lack of sleep.

Limits: 20 short invented notes written by the team, one run, one model. This shows the pipeline works. It is not a measure of accuracy on real student notes. The model runs after the response, so its latency does not slow a check-in.

### 3.8 Live checks (28 November 2026)
Run from a local backend against Supabase with invented notes. Test users were deleted afterwards.

- A normal note produced the themes exams and sleep, and a help card
- A crisis note was flagged, returned no insight and was never analysed
- With the key removed, check-in and insights still worked and nothing was analysed (AT-05)
- A request without a token returned `401`
- Server logs contained no note text or token (AT-09)

## 4. Database (ERD)

Source: [`backend/src/models/schema.sql`](../backend/src/models/schema.sql). This diagram replaces the older images in `docs/image/`.

```mermaid
erDiagram
  users ||--o{ checkins : has
  checkins ||--o| note_analyses : "analysed as"
  note_analyses ||--o{ analysis_themes : tagged
  themes ||--o{ analysis_themes : used_in
  resources ||--o{ resource_themes : tagged
  themes ||--o{ resource_themes : used_in

  users {
    uuid id PK
    text anon_token_hash UK
    boolean is_demo
    boolean reminder_enabled
    time reminder_time
    timestamptz created_at
  }
  checkins {
    uuid id PK
    uuid user_id FK
    smallint mood_value
    varchar note_text
    date check_date
    timestamptz client_ts
    checkin_source source
    boolean crisis_flag
    timestamptz created_at
    timestamptz updated_at
  }
  note_analyses {
    uuid id PK
    uuid checkin_id FK
    analysis_status status
    sentiment_label sentiment
    numeric score
    text model_name
    text error_message
    timestamptz analyzed_at
    timestamptz created_at
  }
  themes {
    smallint id PK
    text code UK
    text label
  }
  analysis_themes {
    uuid analysis_id FK
    smallint theme_id FK
  }
  resources {
    uuid id PK
    text title
    text description
    text url
    text phone
    resource_type type
    support_group support_group
    boolean is_primary_crisis
    smallint sort_order
    text faculty
    boolean active
    date verified_at
    timestamptz created_at
  }
  resource_themes {
    uuid resource_id FK
    smallint theme_id FK
  }
  crisis_keywords {
    int id PK
    text phrase UK
    char lang
    boolean active
  }
```

- One check-in per user per day (`unique (user_id, check_date)`)
- No names, emails or other personal details. The browser token is stored only as a SHA-256 hash
- `crisis_keywords` stands alone and is read by the crisis check
- Row level security is on for every table with no policies, so Supabase's public API reads nothing. The API connects as the table owner
