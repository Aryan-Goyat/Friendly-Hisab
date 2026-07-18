# 💵 Friendly Hisab — Peer Lending & Cloud-Synced Interest Tracker

🔗 **Live Demo:** [friendly-hisab.vercel.app](https://friendly-hisab-9pv7gj1nu-aryangoyat1152-1176s-projects.vercel.app/)

**Friendly Hisab** is a sleek, minimalistic, and mobile-friendly single-page application built to help you track money lent to friends with accrued monthly simple interest. 

With **Firebase integration**, you can sign up and sign in securely to access your synchronized ledger accounts in real-time from any device (phone, tablet, or laptop).

---

## ✨ Features

- **👥 Friend Ledger Cards**: Add friends and view real-time summaries of outstanding principal, accrued monthly interest, and the grand total owed.
- **🔄 Cross-Device Real-Time Sync**: Powered by Firebase Firestore, your transactions are automatically updated and synced in real-time across all your active devices.
- **📈 Dynamic Monthly Interest**: Automatically calculates simple monthly interest for active loans:
  $$\text{Interest} = \text{Amount} \times \left( \frac{\text{Rate}}{100} \right) \times \left( \frac{\text{Days Elapsed}}{30} \right)$$
- **🔒 Interest Lock-in**: Once a loan is marked as paid, the app auto-captures the settlement date and locks in the final interest, freezing future growth.
- **📅 Date Traveler Engine**: A built-in simulator tool allowing you to fast-forward the reference date (+30d, +90d) to instantly verify interest growth.
- **📱 Clean Modern UI**: Beautiful responsive layout styled with Tailwind CSS v4, custom pastel gradients, and slate-emerald accents.

---

## 🛠️ Technology Stack

- **Framework**: React 19
- **Database & Auth**: Firebase Auth & Cloud Firestore
- **Bundler**: Vite
- **Styling**: Tailwind CSS v4
- **Typography**: Inter & Outfit (Google Fonts)

---

## 🚀 Getting Started

### Prerequisites

Make sure you have [Node.js](https://nodejs.org/) installed.

### Installation & Run

1. Clone or download the repository files.
2. Navigate to the project root:
   ```bash
   cd friendly-hisab
   ```
3. Install dependencies:
   ```bash
   npm install
   ```

### Configuring Environment Variables

Create a file named `.env.local` in the project root and add your Firebase credentials:

```bash
VITE_FIREBASE_API_KEY=your_api_key
VITE_FIREBASE_AUTH_DOMAIN=your_auth_domain
VITE_FIREBASE_PROJECT_ID=your_project_id
VITE_FIREBASE_STORAGE_BUCKET=your_storage_bucket
VITE_FIREBASE_MESSAGING_SENDER_ID=your_messaging_sender_id
VITE_FIREBASE_APP_ID=your_app_id
```

### Running Locally

To start the local development server:
```bash
npm run dev
```
Open **`http://localhost:5173`** in your browser to view the application.

---

## 🌐 Deployment

This is a static client-side application and can be hosted for free on **Vercel**:

1. Add the variables from your `.env.local` file to the **Environment Variables** section in your Vercel Project Settings.
2. Deploy using Vercel CLI:
   ```bash
   npx vercel --prod
   ```
3. Open your live URL on any device and sign up to start tracking!
