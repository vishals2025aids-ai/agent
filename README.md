# AGENT ZERO – AI Agent Testing & Evaluation Platform

> *"Don't just build AI agents. Make sure they work."*

AGENT ZERO is a full-stack MERN (MongoDB, Express, React, Node.js) platform where developers connect external AI agents, run automated & adversarial test suites, monitor real-time execution progress, analyze behaviour, diagnose root causes, compare agent versions, and export PDF evaluation reports.

## Tech Stack
- **Frontend**: React.js + Vite + Tailwind CSS + Recharts + Socket.IO Client
- **Backend**: Node.js + Express.js + Socket.IO + PDFKit + Helmet
- **Database**: MongoDB + Mongoose
- **Auth**: JWT + bcryptjs
- **AI**: Configurable OpenAI-compatible LLM API (backend-only) with deterministic rule-based fallback

## Setup & Running Locally

1. **Configure Environment**
   Copy `.env.example` to `server/.env` and update `MONGODB_URI` and `JWT_SECRET` (and optionally `LLM_API_KEY`).

2. **Install & Run Backend**
   ```bash
   cd server
   npm install
   npm run dev
   ```

3. **Install & Run Frontend**
   ```bash
   cd client
   npm install
   npm run dev
   ```

4. Open `http://localhost:5173` in your browser.
