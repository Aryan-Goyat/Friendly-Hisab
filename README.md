# 💵 Friendly Hisab — Peer Lending & Interest Tracker

🔗 **Live Demo:** [friendly-hisab.vercel.app](https://friendly-hisab-9pv7gj1nu-aryangoyat1152-1176s-projects.vercel.app/)

**Friendly Hisab** is a sleek, minimalistic, and mobile-friendly single-page application built to help you track money lent to friends with accrued monthly simple interest.

All ledger details, history, and settings are saved on-device using `localStorage`, ensuring your data persists privately across page reloads.

---

## ✨ Features

- **👥 Friend Ledger Cards**: Add friends and view summaries of outstanding principal, accrued unpaid interest, and the grand total owed.
- **📈 Dynamic Monthly Interest**: Automatically calculates simple monthly interest for active loans:
  $$\text{Interest} = \text{Amount} \times \left( \frac{\text{Rate}}{100} \right) \times \left( \frac{\text{Days Elapsed}}{30} \right)$$
- **🔒 Interest Lock-in**: Once a loan is marked as paid, the app auto-captures the settlement date and locks in the final interest, freezing future growth.
- **📅 Date Traveler Engine**: A built-in simulator tool allowing you to fast-forward the reference date (+30d, +90d) to instantly verify interest growth.
- **📱 Clean Modern UI**: Beautiful responsive layout styled with Tailwind CSS v4, custom pastel gradients, and slate-emerald accents.

---

## 🛠️ Technology Stack

- **Framework**: React 19
- **Bundler**: Vite
- **Styling**: Tailwind CSS v4
- **Typography**: Inter & Outfit (Google Fonts)

---

## 🚀 Getting Started

### Prerequisites

Make sure you have [Node.js](https://nodejs.org/) installed.

### Installation

1. Clone or download the repository files.
2. Navigate to the project root:
   ```bash
   cd friendly-hisab
   ```
3. Install dependencies:
   ```bash
   npm install
   ```

### Running Locally

To start the development server:
```bash
npm run dev
```
Open **`http://localhost:5173`** in your browser to view the application.

### Building for Production

To compile files into a minified, production-ready bundle (`dist` folder):
```bash
npm run build
```

---

## 🌐 Deployment

This is a static client-side application and can be hosted for free:

### Deploy with Vercel CLI
```bash
npx vercel
```
To deploy straight to production:
```bash
npx vercel --prod
```
