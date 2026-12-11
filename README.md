# Veritas — Online MCQ Examination Platform with AI Proctoring

A production-ready full-stack examination platform featuring strict student identity verification, an institutional admin console, browser lockdown, and on-device AI proctoring.

## Architecture

- **`/server`** — Node.js, Express.js, MongoDB (Mongoose ODM), JWT Authentication, Nodemailer (Gmail OTP)
- **`/admin`** — React.js (Vite), TypeScript, Tailwind CSS (Assessment Builder, Dynamic MCQ & Bulk JSON/CSV Manager, Release Workflow, Live Proctoring & Results Dashboard)
- **`/client`** — Next.js (App Router), TypeScript, Tailwind CSS, `@vladmandic/face-api` (Student Portal, Strict Sign-Up/Login + OTP Gate, Exam Engine, 3-Strike Lockdown, AI Proctoring)

---

## Prerequisites

- **Node.js** v20+ (tested on v22.x)
- **MongoDB** running locally (`mongodb://127.0.0.1:27017`) or a MongoDB Atlas URI
- **Gmail App Password** (optional for local dev; if omitted, 6-digit OTPs are printed to the `/server` console in development mode)

---

## 1. Environment Setup

Copy the `.env.example` files in each directory:

```bash
# Server
cp server/.env.example server/.env

# Admin Dashboard
cp admin/.env.example admin/.env

# Student Portal
cp client/.env.example client/.env.local
```

Update `server/.env` with your `MONGODB_URI`, `JWT_SECRET`, and `GMAIL_USER` / `GMAIL_APP_PASSWORD`.

---

## 2. Install Dependencies & Seed Database

```bash
# 1. Install server dependencies and seed default admin + sample assessments
cd server
npm install
npm run seed

# 2. Install admin dependencies
cd ../admin
npm install

# 3. Install client dependencies
cd ../client
npm install
```

Default seeded Administrator credentials (configurable in `server/.env`):
- **Email:** `admin@gmail.com`
- **Password:** `Admin@12345`

---

## 3. Run All Three Services Locally

Open three terminals:

```bash
# Terminal 1: Backend API (http://localhost:5000)
cd server
npm run dev
```

```bash
# Terminal 2: Admin Dashboard (http://localhost:5173)
cd admin
npm run dev
```

```bash
# Terminal 3: Student Portal (http://localhost:3000)
cd client
npm run dev
```

---

## 4. Running Tests & Production Builds

```bash
# Backend unit tests (validators & scoring engine)
cd server && npm test

# Admin TypeScript + Vite production build
cd admin && npm run build

# Client TypeScript + Next.js production build
cd client && npm run build
```
