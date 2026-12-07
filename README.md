# Loozit — the schedule that plans itself

**Loozit** is a smart planning app for students and working people. You add a task, it estimates how long the task will really take, finds a place for it in your free time, and learns your personal pace as you go.

> Built end to end by [Hagar Ram](https://www.linkedin.com/in/hagar-ram-262a0722a): product definition, UX, prioritization logic, and implementation.
> The interface is in Hebrew (RTL).

<p align="center">
  <img src="docs/loozit-demo.gif" alt="Loozit demo: adding a task with an AI time estimate, automatic scheduling in the weekly calendar, completing a task, and the insights screen" width="100%" />
</p>

<p align="center"><sub>Add a task → AI time estimate adjusted to your pace → automatic scheduling around classes → mark as done → insights · <a href="docs/loozit-promo.mp4">Full video (MP4)</a></sub></p>

---

## The problem

Students and working people know *what* they need to do, but they are bad at estimating *how long* it will take. A to-do list doesn't tell you whether everything fits into the week, and a calendar makes you place every task by hand. The result: underestimated tasks, last-minute work, and plans that fall apart after the first delay.

## The solution

Loozit closes the gap between a to-do list and a calendar:

1. **Estimate.** For every new task, Loozit suggests a duration based on the task type, its description or an attached file (with AI), and how long similar tasks took you in the past.
2. **Schedule.** Tasks are placed automatically into free time, around classes, work hours, and other fixed commitments, ordered by urgency and deadline.
3. **Learn.** When you finish a task, you report how long it actually took. Loozit compares this with the estimate and adjusts future estimates to your personal pace.

---

## Key features

| | Feature | What it does |
|---|---|---|
| ⚡ | **"Now" view** | Shows what you should be working on right now, and the full plan for today. |
| 🧠 | **AI time estimation** | Gemini estimates the duration from the title, notes, or an attached PDF/image, and the result is adjusted by your personal history in that category. |
| 📅 | **Automatic scheduling** | Places tasks in free slots for the coming days, never on top of classes or constraints, and splits long tasks across days when needed. |
| 🎯 | **Smart prioritization** | Each task gets a score that combines urgency and deadline proximity; the most urgent tasks are scheduled first. |
| 🗓️ | **Timetable and constraints** | Set active hours per day, a weekly class timetable, recurring constraints, breaks, and days off. |
| 📊 | **Insights** | Estimated vs. actual time per category, estimation accuracy, and total work time, so you see where you under- or over-estimate. |
| 👥 | **Group coordination** | Invite other users to a shared task; Loozit checks whether they are free and notifies them when the task moves. |
| ⚠️ | **Overload warning** | Alerts you when today's deadlines don't fit into today's free time. |
| 🔔 | **Reminders and to-dos** | Quick reminders that don't need scheduling, next to the planned tasks. |
| 📱 | **Installable app (PWA)** | Can be installed on a phone or computer like a native app. |

### Product decisions worth mentioning

- **Two user profiles.** Students and working people get different default categories and active hours, chosen during onboarding.
- **Onboarding and a guided tour** so a new user reaches a working schedule in a few minutes.
- **Personal Hebrew.** Hebrew is gendered, so users choose how the app addresses them, and every message adapts. Buttons use neutral wording.
- **Estimates that improve over time.** The AI is the starting point; the user's real history in each category is what makes the estimate personal. When the AI is unavailable or the daily limit is reached, estimation falls back to the user's history.

---

## How it evolved

| Stage | What I did |
|---|---|
| **1. Prototype** | Mapped the user need, defined the MVP scope, user flows, and the prioritization logic. Built a first React/JavaScript prototype. |
| **2. Base44 MVP** | Built a working MVP on Base44 (an AI no-code platform) with persistent data, onboarding, the task lifecycle, and dynamic rescheduling. |
| **3. Custom stack (this repo)** | Moved the app off the no-code platform to React + Supabase to fix security, performance, and reliability issues found in the MVP. |

### What changed in the move from Base44

**Security and data**
- **Row Level Security**: each user can access only their own data. In the MVP, tables were shared, so settings and categories were readable by other users.
- User search for invites and availability checks run on the server and return only what is needed.
- Attachments are stored in a private folder per user.

**AI**
- The Gemini API key is stored only on the server (Supabase Edge Function) and never reaches the browser.
- The prompt is built on the server, so the endpoint can't be misused as a free chatbot.
- A daily usage limit per user.

**Performance**
- Each page loads only when it is opened, instead of one 1.2 MB bundle.
- Removed 41 unused libraries and 30 unused UI components.

**Bugs fixed**
- Group tasks did not save their invite list, so moving them did not notify participants.
- Invitations were not saved with the task ID.

---

## Tech stack

| Layer | Technology |
|---|---|
| Frontend | React 18, Vite, Tailwind CSS, Radix UI, TanStack Query, Framer Motion |
| Backend and auth | Supabase (PostgreSQL, Auth, Storage, Row Level Security) |
| AI | Google Gemini, called through a Supabase Edge Function |
| App | PWA (installable on mobile and desktop) |

### Project structure

```
src/
  pages/            Home ("Now"), Calendar, Tasks, Reminders, Insights, Settings, Invites, auth screens
  components/       Task cards and forms, onboarding, guided tour, layout
  lib/scheduler.js  Scheduling engine: priority score, free-slot search, task splitting
  hooks/            Data hooks (tasks, categories, settings), notifications
  api/client.js     Supabase client
  api/demo.js       Demo mode: runs fully in the browser, no server needed
supabase/
  migrations/       Database schema and Row Level Security policies
  functions/        ai-estimate: server-side AI time estimation
```

### Database

Eight tables (`tasks`, `categories`, `user_settings`, `todos`, `task_invites`, `invite_messages`, `feedback`, `ai_usage`), each protected with Row Level Security policies.

---

## Running locally

### Quick start: demo mode (no setup)

```bash
npm install
npm run dev
```

Open `http://localhost:5173`. Without a `.env` file, Loozit runs in **demo mode**: no server and no API keys, and all data is stored in your browser (localStorage). It's meant for trying the app, not for real use.

<details>
<summary>Full setup with Supabase and AI</summary>

**Requirements:** Node.js 18+, a Supabase project, and a Google AI Studio API key.

1. **Database.** In the Supabase SQL Editor, run `supabase/migrations/0001_init.sql`.
2. **Auth.** In Authentication → Emails → Confirm signup, include `{{ .Token }}` in the email body (the app asks for a 6-digit code). Set the Site URL and add `/reset-password` to the redirect URLs.
3. **Environment.** Copy `.env.example` to `.env` and fill in `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` (Project Settings → API).
4. **AI function.**
   ```bash
   supabase login
   supabase link --project-ref <project-id>
   supabase secrets set GEMINI_API_KEY=<your-key>
   supabase functions deploy ai-estimate
   ```
   Optional secrets: `GEMINI_MODEL` (default `gemini-3.1-flash-lite`), `DAILY_LIMIT` (default 20 estimates per user per day).
5. **Run** with `npm install` and `npm run dev`.

</details>

---

## Roadmap

- A hosted public demo
- Deployment for real users

---

**Hagar Ram** · Industrial Engineering & Management student, Ben-Gurion University
[LinkedIn](https://www.linkedin.com/in/hagar-ram-262a0722a) · hagaram2023@gmail.com
