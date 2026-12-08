# Ipon 🌱

> *Ipon* (Filipino, /i·pon/) — *to save money*

Ipon is an intentional personal finance, budgeting, and savings tracker built for Filipino students and young professionals. It pairs a payday-centered financial horizon, anti-drift wallet tracking, inline-editable tables, 100% local statement importing, and AI-assisted insights to answer one everyday question clearly: **"How much can I safely spend today?"**

[![Next.js](https://img.shields.io/badge/Next.js-16.2-black?style=flat&logo=next.js)](https://nextjs.org/)
[![React](https://img.shields.io/badge/React-19.2-149eca?style=flat&logo=react)](https://react.dev/)
[![Convex](https://img.shields.io/badge/Convex-1.36-ff5a5f?style=flat)](https://www.convex.dev/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind-CSS_v4-38bdf8?style=flat&logo=tailwind-css)](https://tailwindcss.com/)
[![Clerk](https://img.shields.io/badge/Auth-Clerk-6c47ff?style=flat&logo=clerk)](https://clerk.com/)
[![Gemini API](https://img.shields.io/badge/AI-Gemini_API-blue?style=flat&logo=google-gemini)](https://ai.google.dev/)

---

## ✨ Features

- **Payday Horizon Dashboard & Ring:** Unified Payday Horizon Hero leading with daily **Safe-to-Spend**, an accessible SVG **Payday Horizon Ring** (`Day X of Y · Z days to sahod`), inline monthly figures (`Income`, `Spent`, `Saved`, `Remaining`), a **Formula Transparency Drawer**, docked wallet chips with 1-click `+ Transfer`, expandable Spending Pulse, and Quick-Deposit Savings Milestones.
- **Monarch-Style Inline-Editable Transactions:** Desktop inline editing for **Title**, **Category**, **Wallet**, and **Amount** (`Enter`/blur to save, `Esc` to cancel) with goal-linked and transfer guards, bulk select/delete with Undo snackbar, search/date/wallet/sort filters, infinite scroll, and foreign currency conversion.
- **Monarch-Style Budget Setup & Presets:** 2-column desktop layout pairing a draggable inline-editable Budget table (`Category · Budgeted · Actual · Remaining · Progress`) with a sticky radial allocation hub, plus a compact mobile sticky allocation mini-bar, per-category color customization, copy-last-month, and a **Budget Presets & Public Gallery** (`/dashboard/budget/presets`).
- **100% Local Statement Importer & Rule Studio:** Parse receipts (OCR via `tesseract.js`), CSVs, and bank/GCash PDFs (`pdfjs-dist`) entirely in-browser with zero raw transaction rows sent to any LLM, duplicate detection, and a visual **Statement Rule Studio** (`/dashboard/transactions/studio`).
- **Anti-Drift Wallet Ledger:** Per-wallet opening balances, live running balances, atomic wallet-to-wallet transfers, 1-click balance reconciliation, and isolated `entryKind` accounting so transfers and adjustments never inflate monthly income or spending.
- **Reports, Financial Vitals & Guided Audit:** `/dashboard/reports` with period selectors (`This Month`, `Last Month`, `3M`, `6M`, `Year`), Spending/Trends/Goals tabs, 26 deterministic financial tips, a 5-step Guided Financial Audit, and RFC-4180 CSV export.
- **Savings Goals Lifecycle:** Full CRUD, deposit/withdrawal sheets, movement history, and quick-deposit chips directly from the dashboard.
- **Reactive AI Spending Insights & AI Chat:** Fingerprint-driven staleness detection that automatically revalidates dashboard insights after transaction edits/deletes, budget changes, or goal updates (preserving the 3/day manual refresh quota), plus a guardrailed AI assistant (`/dashboard/chat`) with in-thread undo.
- **6-Step Onboarding Journey:** Protected `/onboarding` wizard with PH Gross-to-Net statutory deduction estimation, starter plan recommendations, and Student/Allowance defaults.
- **Dual Theme System & Accessibility:** Toggleable **Classic Emerald** and **Hoshinoumi Horizon** palettes across **Daylight** and **Stargazing Night** modes (accessible from the User Profile Menu and Settings), backed by an automated `4 themes × 15 token pairs` WCAG 2.1 AA contrast gate (`npm run verify:wcag`).

---

## 🛠 Tech Stack

| Layer | Technology |
|---|---|
| **Frontend** | Next.js 16.2.4 (App Router), React 19.2.4 |
| **Styling & Motion** | Tailwind CSS v4, shadcn/ui (`@base-ui/react`), GSAP |
| **Database & Backend** | [Convex](https://www.convex.dev/) 1.36 (Real-time reactive BaaS) |
| **Authentication** | [Clerk](https://clerk.com/) (`@clerk/nextjs` + `ConvexProviderWithClerk`) |
| **State & Forms** | Zustand (ephemeral UI flags), React Hook Form + Zod v4 |
| **Charts & Local Import** | Recharts, `pdfjs-dist`, `tesseract.js` |
| **AI Integration** | Google Gemini API & Groq API |
| **Hosting** | Vercel (Frontend) + Convex Cloud (Backend) |
| **Testing & Quality** | Vitest (`happy-dom`), Playwright, ESLint 9, TypeScript 5, WCAG Contrast Gate |

---

## 🏗 Architecture Highlights

- **State Management Split:**
  - **Auth State:** Clerk (`useAuth`, `useUser`) bridged to Convex via `ConvexProviderWithClerk` and protected by Next.js 16 `src/proxy.ts`.
  - **Server Data:** Strictly user-scoped Convex queries, mutations, and actions (`convex/lib/auth.ts`).
  - **UI State:** Ephemeral modal/sidebar flags in Zustand (`src/store/ui-store.ts`).
- **Privacy-First Local Importing:** Receipt OCR and PDF/CSV statement parsing run 100% client-side; only confirmed, user-reviewed transactions are persisted.
- **Deterministic Design Tokens & Copy:** All colors flow through runtime CSS variables (`--theme-*` in `src/app/globals.css`) validated by `scripts/check-wcag.mjs`; all user-facing strings live in `src/locale/<area>.ts`.

---

## 🚀 Getting Started

### Prerequisites

- Node.js **22** (matches CI)
- npm 10+
- Clerk application keys, Convex deployment, and Gemini / Groq API keys

### Installation

1. **Clone the repository:**
   ```bash
   git clone https://github.com/Kairu-Dev/ipon.git
   cd ipon
   ```

2. **Install dependencies:**
   ```bash
   npm install
   ```

3. **Configure environment variables:**
   Create `.env.local` for Next.js (`NEXT_PUBLIC_CONVEX_URL`, `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`, `CLERK_SECRET_KEY`) and configure Convex environment variables (`CLERK_FRONTEND_API_URL`, `GEMINI_API_KEY`, `GROQ_API_KEY`) in your Convex dashboard or via `npx convex env set`.

4. **Start Convex (in a separate terminal):**
   ```bash
   npx convex dev
   ```

5. **Start the development server:**
   ```bash
   npm run dev
   ```

Open [http://localhost:3000](http://localhost:3000) to view the app.

---

## 📂 Project Structure

```text
ipon/
├── src/
│   ├── app/
│   │   ├── (auth)/                  # Login, sign-up, verify, forgot-password, SSO callback
│   │   ├── onboarding/              # 6-step guided setup wizard
│   │   └── dashboard/               # Protected app shell & feature routes
│   │       ├── budget/              # Inline-editable Budget table + /presets gallery
│   │       ├── chat/                # Guardrailed AI financial chat
│   │       ├── reports/             # Analytics, Vitals, Trends, Goals, Guided Audit
│   │       ├── savings-goals/       # Savings goals CRUD & deposit/withdraw history
│   │       ├── settings/            # Preferences, Categories & Wallets, Appearance, Activity Log
│   │       └── transactions/        # Inline-editable Transactions + /studio Rule Studio
│   ├── components/
│   │   ├── auth/                    # Clerk auth forms & session guards
│   │   ├── budget/                  # Budget table rows, radial allocation hub, preset cards
│   │   ├── chat/                    # Chat bubbles, action confirmation cards with undo
│   │   ├── dashboard/               # Shell, Payday Horizon Hero & Ring, AI Insights, Profile Menu
│   │   ├── finance/                 # Formula Transparency Drawer
│   │   ├── goals/                   # Goal cards, contribute/withdraw sheet, modals
│   │   ├── motion/                  # AnimatedCurrency, ThemeRippleOverlay
│   │   ├── onboarding/              # Multi-step onboarding components
│   │   ├── reports/                 # Vitals, Plan vs Actual, Smart Tips, Audit & Leaks
│   │   ├── settings/                # Categories/Wallets manager, Appearance Studio, Activity Log
│   │   ├── transactions/            # Inline-editable rows, filters, local importer, PDF Rule Studio
│   │   └── ui/                      # Shared primitives (SurfaceCard, FieldInput, FieldSelect, StatusPill, Button, Dialog)
│   ├── lib/
│   │   ├── budget-presets/          # Starter presets, Wilson ranking, lossless apply
│   │   ├── finance/                 # Pure financial math (payday safe-to-spend, vitals, tips, wallets, PH deductions)
│   │   ├── import/                  # 100% local CSV/PDF/OCR parsers & token grammar induction
│   │   ├── motion/                  # Reduced-motion-safe GSAP helpers
│   │   ├── theme.ts                 # Emerald/Horizon palette & Daylight/Night runtime controller
│   │   └── utils.ts                 # Collision-free tailwind-merge cn() utility
│   ├── locale/                      # Centralized user-facing copy per feature
│   ├── store/                       # Zustand UI & import studio stores
│   └── proxy.ts                     # Next.js 16 Clerk route protection
├── convex/
│   ├── schema.ts                    # Convex tables & indexes
│   ├── auth.config.ts               # Clerk JWT provider config
│   ├── activityLogs.ts              # Transactional user activity audit trail
│   ├── budgets.ts                   # Per-row budget limits, reorder, copy-last-month
│   ├── categories.ts                # Per-user expense/income categories & buckets
│   ├── chat.ts                      # AI chat & guardrailed action execution + undo
│   ├── exchangeRates.ts             # Daily-cached PHP FX conversion
│   ├── goals.ts                     # Goals CRUD, deposit/withdraw, movement history
│   ├── importer.ts                  # Batch transaction import persistence
│   ├── insights.ts                  # Fingerprint-synced AI spending insights
│   ├── paymentMethods.ts            # Wallets, running balances & reconciliation
│   ├── presets.ts                   # Budget presets & community voting
│   ├── reports.ts                   # Period aggregations, vitals, audit snapshots
│   ├── transactions.ts              # Ledger CRUD, transfers, bulk delete, pagination
│   └── users.ts                     # User profile, payday cycle, onboarding status
├── scripts/
│   ├── check-wcag.mjs               # Automated 4 themes × 15 token pairs contrast + JSX guard
│   └── audit-styling.mjs            # Styling & focus-ring audit script
└── e2e/                             # Playwright end-to-end tests
```

---

## 🧪 Verification & Testing

```bash
npm run verify:fast    # TypeScript (tsc --noEmit) + ESLint + WCAG contrast gate
npm run verify:quiet   # Full gate: tsc + ESLint + WCAG contrast gate + Vitest suite
npm run verify:wcag    # Run 4 themes × 15 token pairs WCAG contrast & JSX guards
npm run test           # Run Vitest unit & component tests
npm run test:coverage  # Run Vitest with coverage report
npm run test:e2e       # Run Playwright E2E tests
```

---

## 🚢 Deployment

Frontend deploys via **Vercel** and backend via **Convex Cloud**. Ensure production environment variables are configured in both Vercel and Convex dashboards before deploying.

---

*Built with ❤️ for better financial habits.*
