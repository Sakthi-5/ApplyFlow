# ApplyFlow — Your Placement Journey, on Autopilot

ApplyFlow is a student-focused placement assistant. It turns a pasted job description into structured requirements, checks those requirements against a student profile, and helps organize opportunities, approvals and reminders.

## What works in this MVP

- Groq-powered job description extraction (requires your own API key).
- Deterministic eligibility checks for CGPA, branch, graduation year and listed skills.
- Persistent SQLite storage for profile, jobs, applications, activity, approvals and reminders.
- Application status tracking.
- Human approval before an approved in-app action is executed.
- Approval execution creates a real reminder in the local database.
- Responsive React dashboard.

**Honest limitation:** this version does not submit job applications to company portals or send external emails. The approved action is an in-app reminder creation, and the interface records the execution result. Skill matching is a basic text comparison and should be reviewed by the student.

## Requirements

- Python 3.10+
- Node.js 18+
- A Groq API key for AI extraction

## Setup on Windows

### 1. Backend

Open PowerShell in the `backend` folder:

```powershell
py -m venv venv
.\venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
Copy-Item .env.example .env
```

Open `backend/.env` and add your own key:

```dotenv
GROQ_API_KEY=your_actual_key
GROQ_MODEL=openai/gpt-oss-120b
```

Do not commit `.env` or share your API key.

Start the backend:

```powershell
python -m uvicorn app.main:app --reload
```

API: http://127.0.0.1:8000  
Swagger docs: http://127.0.0.1:8000/docs

### 2. Frontend

Open a second PowerShell terminal in the `frontend` folder:

```powershell
npm install
npm run dev
```

Open the Vite URL shown in the terminal (normally http://localhost:5173).

## Suggested first run

1. Open Student Profile and save your details.
2. Open AI Job Analyzer and paste a complete placement description.
3. Review extracted facts and eligibility reasoning.
4. Add the opportunity to the tracker.
5. Create an approval request and approve it.
6. Confirm that an in-app reminder appears.
7. Review Agent Activity to see recorded actions.

## Data and privacy

SQLite data is stored in `backend/applyflow.db` on your computer. The job description is sent to Groq for extraction when you use AI analysis. Do not paste confidential or sensitive information. The API key remains in your local `.env` file.

## Project structure

```text
ApplyFlow/
  backend/
    app/
      db.py
      main.py
    requirements.txt
    .env.example
  frontend/
    src/
      App.tsx
      main.tsx
      style.css
    package.json
    vite.config.ts
  README.md
```

## Hackathon write-up starter

ApplyFlow started from a familiar student problem: placement information is scattered across messages, portals and long job descriptions. Students have to repeatedly read eligibility criteria, compare them with their own details, and remember deadlines. It is easy to miss a requirement or lose track of an opportunity.

We built ApplyFlow to make that process more organized. A student pastes a job description, and a Groq-powered extraction step converts the text into structured fields such as role, company, skills, CGPA requirement and deadline. A separate Python eligibility engine compares the extracted requirements with the student's saved profile. We kept objective checks deterministic so that the language model does not make the final eligibility decision. When information is missing, the system reports that instead of pretending to know the answer.

The application stores opportunities and application progress in SQLite. It also keeps an activity history and an approval center. Before the system performs its supported action, the student must approve it. In this MVP, approving the proposed follow-up action creates a reminder inside ApplyFlow. This is a real, locally verifiable action; the project does not claim to submit applications to external company portals.

The architecture is intentionally simple: React provides the interface, FastAPI exposes the workflow, Groq extracts job information, Python rules evaluate eligibility, and SQLite stores the records. We chose this approach so that the project stays understandable, testable and practical for a student-built hackathon prototype.

## Before submission

- Test the workflow on your own machine.
- Add screenshots or a short screen recording as evidence.
- Replace this starter write-up with your actual build experience and test observations.
- Push source code only; never push `.env`, `venv`, `node_modules` or the SQLite database.
