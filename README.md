# ⚡ QuizPulse — Gamified Live Quiz Platform

A full-featured, production-ready React + Vite quiz platform for classrooms.
Students join with a game PIN — no account needed. Teachers sign up free.

---

## 🚀 Quick Start

```bash
# 1. Install dependencies
npm install

# 2. Start dev server
npm run dev

# 3. Open in browser
http://localhost:3000
```

## 🏗️ Build for Production

```bash
npm run build
npm run preview
```

---

## 📁 Project Structure

```
quizpulse/
│
├── index.html                          ← HTML entry point
├── package.json                        ← Dependencies
├── vite.config.js                      ← Vite config
│
└── src/
    ├── main.jsx                        ← React root (BrowserRouter)
    ├── App.jsx                         ← Routes: /, /join, /login, /signup, /dashboard
    │
    ├── pages/                          ← One file per route
    │   ├── Home.jsx                    ← Landing page
    │   ├── Join.jsx                    ← Student PIN join  →  /join
    │   ├── Login.jsx                   ← Teacher login     →  /login  →  /dashboard
    │   ├── Signup.jsx                  ← Teacher signup    →  /signup
    │   └── Dashboard.jsx               ← Full dashboard    →  /dashboard
    │
    ├── components/
    │   ├── Navbar.jsx                  ← Top nav (hidden on dashboard)
    │   ├── Navbar.css
    │   ├── Footer.jsx                  ← Site footer (home only)
    │   │
    │   └── dashboard/                  ← Dashboard sub-components
    │       ├── DashHome.jsx            ← Overview with stats + quiz grid + reports
    │       ├── CreateQuiz.jsx          ← Quiz creator with type picker
    │       ├── QuestionEditors.jsx     ← 9 question type editors (MCQ, T/F, Type, Pin, Puzzle, Poll, Scale, Drop, Brain)
    │       ├── MediaZone.jsx           ← Large media zone with crop/edit/delete + Unsplash search
    │       ├── MyQuizzes.jsx           ← Quiz management grid
    │       ├── LibraryPage.jsx         ← Browse Kahoot-style quiz library
    │       ├── ReportPage.jsx          ← Analytics with bar chart
    │       ├── LiveSession.jsx         ← Live quiz session with 5 environments + sounds
    │       ├── ProfileDropdown.jsx     ← Avatar → edit profile
    │       └── ExportDropdown.jsx      ← Export PDF / Export Excel dropdown
    │
    ├── hooks/
    │   └── useToast.js                 ← Toast notification hook
    │
    ├── utils/
    │   ├── quizData.js                 ← All static data + constants + makeQuestion()
    │   └── exportUtils.js              ← PDF (jsPDF) + Excel (SheetJS) export logic
    │
    └── styles/                         ← Separated CSS per concern
        ├── global.css                  ← Tokens, reset, shared buttons/forms
        ├── transitions.css             ← Page animations, slide-in, pop-in, etc.
        ├── Home.css                    ← Landing page styles
        ├── Auth.css                    ← Join / Login / Signup pages
        └── Dashboard.css              ← Full dashboard + sidebar + quiz creator + live session
```

---

## 🛣️ Routes

| Path          | Page        | Description |
|---------------|-------------|-------------|
| `/`           | Home        | Landing page — hero, how it works, quiz types, FAQ |
| `/join`       | Join        | Student enters 6-digit PIN + nickname |
| `/login`      | Login       | Teacher logs in → redirects to `/dashboard` |
| `/signup`     | Signup      | Teacher registration |
| `/dashboard`  | Dashboard   | Full instructor dashboard (no auth guard — add later) |

> 🔓 The dashboard is accessible without authentication as requested.
> To add auth later, wrap the route in a `<PrivateRoute>` component.

---

## ✨ Features

### Dashboard Sidebar
- **Slide in/out** on desktop with a `‹ ›` toggle button
- **Mobile**: slides in as overlay with backdrop; hamburger button in topbar
- **Back to Home** link at the bottom

### Create Quiz
- **Large media zone** matching the image — `min-height: 160px`, prominent styling
- Click `+` to open **Media Picker**: upload from device (drag & drop) or search Unsplash
- **Crop tool**: visual crop with adjustable X/Y/W/H sliders
- **Edit / Replace / Delete** image toolbar appears on hover
- **9 question types** — canvas changes layout per type:
  - Multiple Choice, True/False, Type Answer, Pin Answer, Puzzle, Poll, Scale, Drop Pin, Brainstorm
- **Themes panel**: pick background color for quiz canvas
- **Properties panel**: time limit, points, answer options

### Export (PDF + Excel)
- Click **Export ▾** dropdown on any quiz or report row
- **PDF**: styled with header, summary boxes, full student table (jsPDF + autoTable)
- **Excel**: two sheets — Summary + Student Results (SheetJS/xlsx)

### Live Session
- **5 environments**: 🏫 Classroom, 🏛️ Temple, 🎖️ Military, 🚀 Space, 🌊 Ocean Deep
- Each has unique background gradient + floating particles
- **Countdown timer** changes color (green → orange → red)
- **Sound visualizer** — animated bars showing "sound" activity
- **Live leaderboard** updates per question
- **Correct/Wrong overlay** with score animation

### Animations
- Page transitions: `fade-up` and `slide-right` on navigation change
- Sidebar: CSS `transform` slide in/out
- Modals: `popIn` spring animation
- Cards: hover lift with box-shadow transition
- Stat cards stagger in with delay classes

---

## 📦 Dependencies

| Package | Purpose |
|---------|---------|
| `react` / `react-dom` | UI framework |
| `react-router-dom` | Client-side routing |
| `jspdf` | PDF generation |
| `jspdf-autotable` | Table plugin for jsPDF |
| `xlsx` | Excel export (SheetJS) |

---

## ➕ Adding Authentication

To protect `/dashboard`, create `src/components/PrivateRoute.jsx`:

```jsx
import { Navigate } from 'react-router-dom'

export default function PrivateRoute({ children }) {
  const isLoggedIn = !!localStorage.getItem('token') // your auth logic
  return isLoggedIn ? children : <Navigate to="/login" />
}
```

Then in `App.jsx`:
```jsx
<Route path="/dashboard" element={
  <PrivateRoute><Dashboard /></PrivateRoute>
} />
```

And in `Login.jsx` after success:
```js
localStorage.setItem('token', data.token)
navigate('/dashboard')
```

---

## 🎨 Color Palette

| Name       | Hex       | Usage |
|------------|-----------|-------|
| Blue       | `#0057B8` | Primary, nav, buttons |
| Blue Dark  | `#003E85` | Hero gradient, footer |
| Gold       | `#F5A623` | Accent CTAs, quiz grid background |
| White      | `#FFFFFF` | Cards, forms |
| Background | `#ECF0F8` | Page background |

---

© 2025 QuizPulse · Free forever · No subscriptions
