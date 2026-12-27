# BharatDocs
Ms Doc but for India, reimagined for Indian students, faculty, and organizations.

![BharatDocs preview](image.png)

![Next.js](https://img.shields.io/badge/Next.js-15-black)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-Database-336791)
![Hono](https://img.shields.io/badge/Hono-API-orange)
![Tailwind](https://img.shields.io/badge/Tailwind-CSS-38bdf8)

## Overview
BharatDocs is a web-based word processor designed for Indian languages, accents, and academic workflows. It prioritizes multilingual authoring, translation, and low-data performance while keeping a modern, cloud-first experience.

### Why BharatDocs
- Built for Indian linguistic diversity and academic writing styles
- Voice typing tuned for Indian accents
- Real-time translation across Indian languages and English
- AI-assisted academic workflows and summarization
- Fast and reliable even in low-bandwidth environments

## Core Features
| Category | Highlights |
| --- | --- |
| 🗣️ Language + Accent Support | Hindi, Marathi, Tamil, Telugu, Bengali, and more, with script handling for Indic languages |
| 🌐 Live Translation | Real-time translation between Indian languages and English |
| ✍️ Smart Writing | Grammar suggestions, sentence improvement, and style correction for academic tone |
| 🧠 AI Summary | Auto-summaries and key-point extraction for quick revision |
| ☁️ Cloud Sync | Web-based access with continuous sync and no installs |

## Key Objectives
- Provide a word processor tailored to Indian linguistic diversity
- Support multilingual writing and translation workflows
- Enable efficient document creation on low bandwidth
- Assist students and faculty with smart academic tools
- Offer a cloud-synced, accessible web solution

## Built With
Every service is open source and runs on your own machine or server.

| Part | Tool |
| --- | --- |
| Web app | Next.js, Tailwind CSS, TipTap |
| API | Hono (Node.js) |
| Database | PostgreSQL with Drizzle |
| Login | Better Auth (email and password) |
| Live editing | Hocuspocus and Yjs |
| Writing help and translation (optional) | Ollama |
| Voice typing (optional) | whisper.cpp |
| Typing in Indian scripts, charts, reading aloud, fonts | Run in the browser, no outside service |

## Project Structure
```text
Bharatdocs/
├─ frontend/     Next.js web app
├─ backend/      API, login, live editing and database schema
│  ├─ src/
│  ├─ drizzle/   Database migrations, applied automatically on start
│  └─ test/
└─ deployment/   Dockerfiles, docker-compose.yml and settings template
```

## Run Everything with Docker
```bash
cp deployment/.env.example deployment/.env   # fill in AUTH_SECRET and POSTGRES_PASSWORD
docker compose -f deployment/docker-compose.yml up --build
```

Open [http://localhost:3000](http://localhost:3000) and create an account.

### Optional AI features
Uncomment the AI lines in `deployment/.env`, then:

```bash
docker compose -f deployment/docker-compose.yml --profile ai up --build -d
docker compose -f deployment/docker-compose.yml exec ollama ollama pull gemma4:e4b
```

The models are several gigabytes, and a GPU is strongly recommended. Everything else works without them.

## Local Development
Requires Node.js 22.12 or newer and a PostgreSQL database.

```bash
npm run setup                          # installs backend and frontend packages
cp backend/.env.example backend/.env   # fill in DATABASE_URL and AUTH_SECRET
npm run dev:backend                    # terminal 1
npm run dev:frontend                   # terminal 2: http://localhost:3000
```

To run only the database in Docker, use `docker compose -f deployment/docker-compose.yml up postgres`.
Its user and database are both `bharatdocs`, with the password from `deployment/.env`.

After changing `backend/src/db/schema.ts`, run `npm run db:generate --prefix backend`.

The backend tests need an empty, throwaway database:

```bash
TEST_DATABASE_URL=postgres://user:password@localhost:5432/test npm test --prefix backend
```

## Before Going Public
- Email addresses are not verified yet, so someone can register with an address they do not own.
- There is no "forgot password" yet. Both need an email (SMTP) server.
- Serve the app over `https://` and live editing over `wss://`.

## Learn More
- [Next.js Documentation](https://nextjs.org/docs)
- [Learn Next.js](https://nextjs.org/learn)
- [Next.js GitHub Repository](https://github.com/vercel/next.js)