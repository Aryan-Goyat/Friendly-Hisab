import { useState, useEffect } from 'react';
import { calculateDaysElapsed, calculateInterest, getFriendTotals } from './utils/math';
import { auth, db } from './utils/firebase';
import { doc, onSnapshot, setDoc } from 'firebase/firestore';
import Auth from './components/Auth';

// Helper to format date nicely (e.g., Jul 17, 2026)
function formatDate(dateStr) {
  if (!dateStr) return '';
  const date = new Date(dateStr);
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

// Helper to generate initials for avatar
function getInitials(name) {
  if (!name) return '??';
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) {
    return (parts[0][0] + parts[1][0]).toUpperCase();
  }
  return name.trim().slice(0, 2).toUpperCase();
}

// Gradient background generator based on name
function getAvatarGradient(name) {
  const hash = name.split('').reduce((acc, char) => acc + char.charCodeAt(0), 0);
  const gradients = [
    'from-pink-500 to-rose-500',
    'from-purple-500 to-indigo-500',
    'from-blue-500 to-sky-500',
    'from-teal-500 to-emerald-500',
    'from-amber-500 to-orange-500',
    'from-violet-500 to-fuchsia-500',
  ];
  return gradients[hash % gradients.length];
}

// Helper to format Indian Currency
const formatCurrency = (amount) => {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
  }).format(amount);
};

export default function App() {
  // Authentication states
  const [currentUser, setCurrentUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);

  // Core friends state
  const [friends, setFriends] = useState([]);

  // Navigation state: selectedFriendId (null for Dashboard, string for details)
  const [selectedFriendId, setSelectedFriendId] = useState(null);

  // Search filter for Dashboard
  const [searchTerm, setSearchTerm] = useState('');

  // Modal State for adding friend
  const [isAddingFriend, setIsAddingFriend] = useState(false);
  const [newFriendName, setNewFriendName] = useState('');

  // Date Traveler state (to let user simulate passage of time easily to see interest grow)
  const [currentDate, setCurrentDate] = useState(() => {
    // Initialized to current local date
    const today = new Date();
    return today.toISOString().split('T')[0];
  });

  // Transaction form state
  const [txAmount, setTxAmount] = useState('');
  const [txRemark, setTxRemark] = useState('');

  // History Tab Filter inside Details View
  const [historyFilter, setHistoryFilter] = useState('all'); // all, active, settled

  // Listen to Auth state changes
  useEffect(() => {
    const unsubscribe = auth.onAuthStateChanged((user) => {
      setCurrentUser(user);
      setAuthLoading(false);
    });
    return unsubscribe;
  }, []);

  // Listen to Firestore updates for current logged in user
  useEffect(() => {
    if (!currentUser) {
      setFriends([]);
      return;
    }

    const userDocRef = doc(db, 'users', currentUser.uid);
    // Sync Firestore document to React state in real-time
    const unsubscribe = onSnapshot(userDocRef, (docSnap) => {
      if (docSnap.exists()) {
        const data = docSnap.data();
        setFriends(data.friends || []);
      } else {
        // Initialize doc if it doesn't exist
        setDoc(userDocRef, { friends: [] });
        setFriends([]);
      }
    });

    return unsubscribe;
  }, [currentUser]);

  // Helper to push updates to Firestore
  const updateDatabase = async (updatedFriendsList) => {
    if (!currentUser) return;
    try {
      const userDocRef = doc(db, 'users', currentUser.uid);
      await setDoc(userDocRef, { friends: updatedFriendsList });
    } catch (err) {
      console.error('Error writing to Firestore:', err);
    }
  };

  // Fast forward mock date
  const adjustDate = (days) => {
    const d = new Date(currentDate);
    d.setDate(d.getDate() + days);
    setCurrentDate(d.toISOString().split('T')[0]);
  };

  const resetDate = () => {
    const d = new Date();
    setCurrentDate(d.toISOString().split('T')[0]);
  };

  // Find currently selected friend
  const activeFriend = friends.find((f) => f.id === selectedFriendId);

  // Handlers
  const handleAddFriendSubmit = (e) => {
    e.preventDefault();
    if (!newFriendName.trim()) return;

    const newFriend = {
      id: 'friend_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9),
      name: newFriendName.trim(),
      interestRate: 0, // Default interest rate is 0%
      transactions: [],
    };

    const updatedFriends = [...friends, newFriend];
    setFriends(updatedFriends);
    updateDatabase(updatedFriends);

    setNewFriendName('');
    setIsAddingFriend(false);
    setSelectedFriendId(newFriend.id);
  };

  const handleUpdateInterestRate = (friendId, rate) => {
    const numericRate = parseFloat(rate);
    const safeRate = isNaN(numericRate) ? 0 : Math.max(0, Math.min(100, numericRate));

    const updatedFriends = friends.map((f) =>
      f.id === friendId ? { ...f, interestRate: safeRate } : f
    );
    setFriends(updatedFriends);
    updateDatabase(updatedFriends);
  };

  const handleAddTransactionSubmit = (e) => {
    e.preventDefault();
    if (!txAmount || parseFloat(txAmount) <= 0) return;

    const newTx = {
      id: 'tx_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9),
      amount: parseFloat(txAmount),
      remark: txRemark.trim() || 'Money Lent',
      dateLent: currentDate, // Auto-captured date
      isPaid: false,
      paidDate: null,
      settledInterest: 0,
    };

    const updatedFriends = friends.map((f) => {
      if (f.id === selectedFriendId) {
        return {
          ...f,
          transactions: [newTx, ...(f.transactions || [])],
        };
      }
      return f;
    });

    setFriends(updatedFriends);
    updateDatabase(updatedFriends);

    setTxAmount('');
    setTxRemark('');
  };

  const handleMarkAsPaid = (friendId, txId) => {
    const updatedFriends = friends.map((f) => {
      if (f.id === friendId) {
        return {
          ...f,
          transactions: (f.transactions || []).map((t) => {
            if (t.id === txId && !t.isPaid) {
              // Calculate elapsed days from dateLent to currentDate
              const days = calculateDaysElapsed(t.dateLent, currentDate);
              const finalInterest = calculateInterest(t.amount, f.interestRate || 0, days);

              return {
                ...t,
                isPaid: true,
                paidDate: currentDate, // Auto-captured settlement date
                settledInterest: finalInterest, // Permanent lock of interest
              };
            }
            return t;
          }),
        };
      }
      return f;
    });

    setFriends(updatedFriends);
    updateDatabase(updatedFriends);
  };

  const handleDeleteFriend = (friendId) => {
    if (confirm('Are you sure you want to delete this friend and all their lending history? This action cannot be undone.')) {
      const updatedFriends = friends.filter((f) => f.id !== friendId);
      setFriends(updatedFriends);
      updateDatabase(updatedFriends);
      setSelectedFriendId(null);
    }
  };

  // Render loading spinner when verifying auth status
  if (authLoading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <svg className="animate-spin h-8 w-8 text-emerald-600" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
          </svg>
          <span className="text-sm font-semibold text-slate-500">Loading your ledger...</span>
        </div>
      </div>
    );
  }

  // Gate view: Render Auth layout if user is not signed in
  if (!currentUser) {
    return <Auth />;
  }

  // Dashboard Aggregated Stats
  const dashboardStats = friends.reduce(
    (acc, friend) => {
      const totals = getFriendTotals(friend, currentDate);
      acc.totalPrincipal += totals.principal;
      acc.totalInterest += totals.interest;
      acc.grandTotal += totals.grandTotal;
      if (totals.grandTotal > 0) {
        acc.activeBorrowers += 1;
      }
      return acc;
    },
    { totalPrincipal: 0, totalInterest: 0, grandTotal: 0, activeBorrowers: 0 }
  );

  // Filtered friends list for searching
  const filteredFriends = friends.filter((f) =>
    f.name.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800 antialiased flex flex-col font-sans">
      {/* Top Navigation / Header */}
      <header className="sticky top-0 z-10 bg-white/80 backdrop-blur-md border-b border-slate-200 px-4 py-3 sm:px-6">
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          {/* Logo */}
          <div
            className="flex items-center gap-2 cursor-pointer select-none"
            onClick={() => setSelectedFriendId(null)}
          >
            <div className="h-10 w-10 rounded-xl bg-emerald-600 flex items-center justify-center text-white shadow-md shadow-emerald-200">
              <svg
                xmlns="http://www.w3.org/2000/svg"
                fill="none"
                viewBox="0 0 24 24"
                strokeWidth={2.5}
                stroke="currentColor"
                className="w-6 h-6"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M2.25 18.75a60.07 60.07 0 0 1 15.797 2.101c.727.198 1.453-.342 1.453-1.096V18.75M3.75 4.5h.007v.008H3.75V4.5Zm.375 0a.375.375 0 1 1-.75 0 .375.375 0 0 1 .75 0ZM3 7.5h.008v.008H3V7.5Zm.375 0a.375.375 0 1 1-.75 0 .375.375 0 0 1 .75 0Z"
                />
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M12 6.042A8.967 8.967 0 0 0 6 3.75c-1.052 0-2.062.18-3 .512v14.25A8.987 8.987 0 0 1 6 18c2.305 0 4.408.867 6 2.292m0-14.25a8.966 8.966 0 0 1 6-2.292c1.052 0 2.062.18 3 .512v14.25A8.987 8.987 0 0 0 18 18a8.967 8.967 0 0 0-6 2.292m0-14.25v14.25"
                />
              </svg>
            </div>
            <div>
              <h1 className="text-xl font-bold font-display tracking-tight text-slate-900 leading-none">
                friendly hisab
              </h1>
              <span className="text-xs text-slate-500 font-medium">Lending Ledger & Interest Tracker</span>
            </div>
          </div>

          {/* Date Traveler & Sign Out Controls */}
          <div className="flex flex-wrap items-center gap-2 self-start sm:self-center">
            {/* Date Simulator */}
            <div className="flex items-center gap-2 bg-slate-100 p-1 rounded-xl border border-slate-200">
              <span className="text-xs font-semibold px-2 text-slate-600 flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
                Ledger Date: <strong className="text-slate-800 font-mono">{formatDate(currentDate)}</strong>
              </span>
              <div className="flex items-center gap-0.5">
                <button
                  onClick={() => adjustDate(30)}
                  className="text-[10px] font-bold text-emerald-700 bg-white hover:bg-emerald-50 px-2 py-1 rounded-md border border-slate-200 shadow-sm transition active:scale-95"
                  title="Simulate 30 days later"
                >
                  +30d
                </button>
                <button
                  onClick={() => adjustDate(90)}
                  className="text-[10px] font-bold text-emerald-700 bg-white hover:bg-emerald-50 px-2 py-1 rounded-md border border-slate-200 shadow-sm transition active:scale-95"
                  title="Simulate 90 days later"
                >
                  +90d
                </button>
                <button
                  onClick={resetDate}
                  className="text-[10px] font-semibold text-slate-500 hover:text-slate-700 bg-slate-200/60 hover:bg-slate-200 px-2 py-1 rounded-md transition"
                  title="Reset simulation to actual today"
                >
                  Reset
                </button>
              </div>
            </div>

            {/* User Profile / Logout */}
            <div className="flex items-center gap-2 bg-slate-100 p-1 rounded-xl border border-slate-200">
              <span className="text-[11px] font-bold text-slate-600 px-2 max-w-[120px] truncate" title={currentUser.email}>
                👤 {currentUser.email.split('@')[0]}
              </span>
              <button
                onClick={() => auth.signOut()}
                className="text-[10px] font-semibold text-rose-600 hover:text-white hover:bg-rose-600 bg-white px-2.5 py-1 rounded-md border border-slate-200 shadow-sm transition active:scale-95 flex items-center gap-0.5"
              >
                Sign Out
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="flex-1 max-w-6xl w-full mx-auto p-4 sm:p-6">
        {selectedFriendId === null ? (
          /* =========================================================================
             DASHBOARD VIEW
             ========================================================================= */
          <div className="space-y-6">
            {/* Dashboard Stats Dashboard Banner */}
            <div className="bg-gradient-to-tr from-slate-900 via-slate-800 to-indigo-950 rounded-2xl p-6 text-white shadow-xl shadow-slate-200">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
                <div>
                  <h2 className="text-2xl font-bold font-display tracking-tight">Financial Overview</h2>
                  <p className="text-slate-400 text-sm mt-1">
                    Summarizing money currently lent to {dashboardStats.activeBorrowers} active friend{dashboardStats.activeBorrowers === 1 ? '' : 's'}.
                  </p>
                </div>
                <div className="grid grid-cols-3 gap-3 md:gap-8 divide-x divide-slate-700/50">
                  <div className="px-2">
                    <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider block">Principal</span>
                    <span className="text-lg md:text-xl font-bold font-mono text-white block mt-1">
                      {formatCurrency(dashboardStats.totalPrincipal)}
                    </span>
                  </div>
                  <div className="px-4">
                    <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider block">Interest</span>
                    <span className="text-lg md:text-xl font-bold font-mono text-emerald-400 block mt-1">
                      +{formatCurrency(dashboardStats.totalInterest)}
                    </span>
                  </div>
                  <div className="px-4">
                    <span className="text-xs font-semibold text-slate-300 uppercase tracking-wider block">Grand Total</span>
                    <span className="text-xl md:text-2xl font-extrabold font-mono text-emerald-300 block mt-0.5">
                      {formatCurrency(dashboardStats.grandTotal)}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Dashboard Toolbar: Search & Add Friend */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
              <div className="relative flex-1">
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  fill="none"
                  viewBox="0 0 24 24"
                  strokeWidth={2}
                  stroke="currentColor"
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="m21 21-5.197-5.197m0 0A7.5 7.5 0 1 0 5.196 5.196a7.5 7.5 0 0 0 10.637 10.637Z"
                  />
                </svg>
                <input
                  type="text"
                  placeholder="Search friends..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full pl-11 pr-4 py-2.5 bg-white border border-slate-200 rounded-xl text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-600 transition"
                />
              </div>
              <button
                onClick={() => setIsAddingFriend(true)}
                className="bg-emerald-600 hover:bg-emerald-700 text-white font-semibold px-5 py-2.5 rounded-xl shadow-md shadow-emerald-100 hover:shadow-lg hover:shadow-emerald-100 transition duration-150 flex items-center justify-center gap-2 active:scale-98"
              >
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  fill="none"
                  viewBox="0 0 24 24"
                  strokeWidth={2.5}
                  stroke="currentColor"
                  className="w-5 h-5"
                >
                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15" />
                </svg>
                Add Friend
              </button>
            </div>

            {/* Friends Grid List */}
            {filteredFriends.length === 0 ? (
              <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center shadow-sm">
                <div className="h-16 w-16 bg-slate-50 border border-slate-100 rounded-full flex items-center justify-center mx-auto text-slate-400 mb-4">
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    fill="none"
                    viewBox="0 0 24 24"
                    strokeWidth={1.5}
                    stroke="currentColor"
                    className="w-8 h-8"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M18 18.72a9.094 9.094 0 0 0 3.741-.479 3 3 0 0 0-4.682-2.72m.94 3.198.001.031c0 .225-.012.447-.037.666A11.944 11.944 0 0 1 12 21c-2.17 0-4.207-.576-5.963-1.584A6.062 6.062 0 0 1 6 18.719m12 0a5.971 5.971 0 0 0-.941-3.197m0 0A5.995 5.995 0 0 0 12 12.75a5.995 5.995 0 0 0-5.058 2.772m0 0a3 3 0 0 0-4.681 2.72 8.986 8.986 0 0 0 3.74.477m.94-3.197a5.971 5.971 0 0 0-.94 3.197M15 6.75a3 3 0 1 1-6 0 3 3 0 0 1 6 0Zm6 3a2.25 2.25 0 1 1-4.5 0 2.25 2.25 0 0 1 4.5 0Zm-13.5 0a2.25 2.25 0 1 1-4.5 0 2.25 2.25 0 0 1 4.5 0Z"
                    />
                  </svg>
                </div>
                <h3 className="text-lg font-bold text-slate-800 font-display">No friends found</h3>
                <p className="text-slate-500 text-sm mt-1 max-w-sm mx-auto">
                  {searchTerm
                    ? 'No friends match your search term. Try searching for something else.'
                    : 'Start split tracking by adding a friend and logging money lent to them.'}
                </p>
                {!searchTerm && (
                  <button
                    onClick={() => setIsAddingFriend(true)}
                    className="mt-5 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold px-4 py-2 rounded-xl text-sm transition duration-150"
                  >
                    Add Your First Friend
                  </button>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {filteredFriends.map((friend) => {
                  const totals = getFriendTotals(friend, currentDate);
                  const activeTxs = (friend.transactions || []).filter((t) => !t.isPaid);

                  return (
                    <div
                      key={friend.id}
                      onClick={() => setSelectedFriendId(friend.id)}
                      className="group bg-white hover:bg-slate-50/50 border border-slate-200 hover:border-emerald-500/30 rounded-2xl p-5 shadow-sm hover:shadow-md transition duration-200 cursor-pointer flex flex-col justify-between relative overflow-hidden"
                    >
                      {/* Accent highlight on hover */}
                      <div className="absolute top-0 left-0 w-full h-[3px] bg-slate-200 group-hover:bg-emerald-600 transition duration-200"></div>

                      <div className="space-y-4">
                        {/* Card Header */}
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-3">
                            <div
                              className={`h-11 w-11 rounded-xl bg-gradient-to-br ${getAvatarGradient(
                                friend.name
                              )} text-white flex items-center justify-center font-bold text-sm shadow`}
                            >
                              {getInitials(friend.name)}
                            </div>
                            <div>
                              <h3 className="font-bold text-slate-900 group-hover:text-emerald-700 transition duration-150 font-display">
                                {friend.name}
                              </h3>
                              <div className="flex items-center gap-1.5 mt-0.5">
                                <span className="text-[10px] font-bold text-slate-500 uppercase">
                                  {friend.interestRate}% p.m.
                                </span>
                                <span className="w-1 h-1 rounded-full bg-slate-300"></span>
                                <span className="text-[10px] font-bold text-emerald-600 bg-emerald-50 px-1.5 py-0.5 rounded">
                                  {activeTxs.length} active
                                </span>
                              </div>
                            </div>
                          </div>
                        </div>

                        {/* Financial Stack */}
                        <div className="bg-slate-50 group-hover:bg-slate-100/50 border border-slate-100 rounded-xl p-3 grid grid-cols-2 gap-2 text-center transition">
                          <div>
                            <span className="text-[10px] font-semibold text-slate-400 block uppercase">
                              Principal
                            </span>
                            <span className="text-xs font-bold font-mono text-slate-700">
                              {formatCurrency(totals.principal)}
                            </span>
                          </div>
                          <div>
                            <span className="text-[10px] font-semibold text-slate-400 block uppercase">
                              Interest
                            </span>
                            <span className="text-xs font-bold font-mono text-emerald-600">
                              +{formatCurrency(totals.interest)}
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* Card Grand Total Footer */}
                      <div className="flex items-center justify-between border-t border-slate-100 mt-4 pt-3">
                        <span className="text-xs font-medium text-slate-500">Total Owed:</span>
                        <span className="text-base font-extrabold font-mono text-slate-900 group-hover:text-emerald-600 transition">
                          {formatCurrency(totals.grandTotal)}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Elegant Add Friend Dialog Overlay */}
            {isAddingFriend && (
              <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm transition-opacity">
                <div className="bg-white rounded-2xl w-full max-w-md p-6 border border-slate-100 shadow-2xl relative animate-in fade-in-50 zoom-in-95 duration-150">
                  <button
                    onClick={() => setIsAddingFriend(false)}
                    className="absolute top-4 right-4 text-slate-400 hover:text-slate-600 p-1.5 rounded-full hover:bg-slate-100 transition"
                  >
                    <svg
                      xmlns="http://www.w3.org/2000/svg"
                      fill="none"
                      viewBox="0 0 24 24"
                      strokeWidth={2}
                      stroke="currentColor"
                      className="w-5 h-5"
                    >
                      <path strokeLinecap="round" strokeLinejoin="round" d="M6 18 18 6M6 6l12 12" />
                    </svg>
                  </button>

                  <h3 className="text-lg font-bold font-display text-slate-900 mb-2">Add New Friend</h3>
                  <p className="text-xs text-slate-500 mb-4">
                    Enter the name of the friend you want to track ledger history with.
                  </p>

                  <form onSubmit={handleAddFriendSubmit} className="space-y-4">
                    <div>
                      <label htmlFor="friendName" className="block text-xs font-bold text-slate-600 mb-1.5 uppercase">
                        Friend's Name
                      </label>
                      <input
                        type="text"
                        id="friendName"
                        value={newFriendName}
                        onChange={(e) => setNewFriendName(e.target.value)}
                        placeholder="e.g. Alice Smith"
                        className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-600 transition"
                        autoFocus
                        required
                      />
                    </div>

                    <div className="flex gap-3 justify-end pt-2">
                      <button
                        type="button"
                        onClick={() => setIsAddingFriend(false)}
                        className="px-4 py-2 border border-slate-200 rounded-xl text-slate-600 text-sm font-semibold hover:bg-slate-50 transition"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold rounded-xl transition active:scale-98 shadow-md shadow-emerald-100"
                      >
                        Add Friend
                      </button>
                    </div>
                  </form>
                </div>
              </div>
            )}
          </div>
        ) : (
          /* =========================================================================
             FRIEND DETAIL VIEW
             ========================================================================= */
          <div className="space-y-6">
            {/* Navigation back bar */}
            <div className="flex items-center justify-between">
              <button
                onClick={() => setSelectedFriendId(null)}
                className="flex items-center gap-1.5 text-sm font-semibold text-slate-600 hover:text-emerald-700 transition"
              >
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  fill="none"
                  viewBox="0 0 24 24"
                  strokeWidth={2.5}
                  stroke="currentColor"
                  className="w-4 h-4"
                >
                  <path strokeLinecap="round" strokeLinejoin="round" d="M10.5 19.5 3 12m0 0 7.5-7.5M3 12h18" />
                </svg>
                Back to Dashboard
              </button>

              <button
                onClick={() => handleDeleteFriend(activeFriend.id)}
                className="flex items-center gap-1 text-xs font-semibold text-rose-500 hover:text-rose-700 transition px-2.5 py-1.5 hover:bg-rose-50 rounded-lg"
              >
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  fill="none"
                  viewBox="0 0 24 24"
                  strokeWidth={2}
                  stroke="currentColor"
                  className="w-4 h-4"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="m14.74 9-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 0 1-2.244 2.077H8.084a2.25 2.25 0 0 1-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 0 0-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 0 1 3.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09-2.201a51.964 51.964 0 0 0-3.32 0c-1.18.037-2.09 1.022-2.09 2.201v.916m7.5 0a48.667 48.667 0 0 0-7.5 0"
                  />
                </svg>
                Delete Friend
              </button>
            </div>

            {/* Friend Ledger Banner */}
            {(() => {
              const totals = getFriendTotals(activeFriend, currentDate);
              return (
                <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-6">
                  <div className="flex items-center gap-4">
                    <div
                      className={`h-14 w-14 rounded-2xl bg-gradient-to-br ${getAvatarGradient(
                        activeFriend.name
                      )} text-white flex items-center justify-center font-bold text-lg shadow-md`}
                    >
                      {getInitials(activeFriend.name)}
                    </div>
                    <div>
                      <h2 className="text-2xl font-bold font-display text-slate-900 tracking-tight leading-snug">
                        {activeFriend.name}
                      </h2>
                      <div className="flex items-center gap-2 mt-0.5">
                        <span className="text-xs font-semibold text-slate-500">
                          Ledger active at: <strong className="font-mono text-slate-800">{activeFriend.interestRate}% Interest</strong>
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Aggregated totals for this friend */}
                  <div className="grid grid-cols-3 gap-3 md:gap-6 divide-x divide-slate-100 border-t md:border-t-0 pt-4 md:pt-0">
                    <div className="px-2">
                      <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Principal</span>
                      <span className="text-base font-bold font-mono text-slate-700 block mt-0.5">
                        {formatCurrency(totals.principal)}
                      </span>
                    </div>
                    <div className="px-4">
                      <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Interest</span>
                      <span className="text-base font-bold font-mono text-emerald-600 block mt-0.5">
                        +{formatCurrency(totals.interest)}
                      </span>
                    </div>
                    <div className="px-4">
                      <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">Total Owed</span>
                      <span className="text-lg font-black font-mono text-emerald-600 block leading-tight">
                        {formatCurrency(totals.grandTotal)}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })()}

            {/* Split Form & History columns */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* Form & Settings Sidebar */}
              <div className="lg:col-span-4 space-y-6">
                {/* Interest rate settings */}
                <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm space-y-4">
                  <div>
                    <h3 className="font-bold font-display text-slate-900 flex items-center gap-1.5">
                      <svg
                        xmlns="http://www.w3.org/2000/svg"
                        fill="none"
                        viewBox="0 0 24 24"
                        strokeWidth={2}
                        stroke="currentColor"
                        className="w-4 h-4 text-emerald-600"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          d="M10.5 6a7.5 7.5 0 1 0 7.5 7.5h-7.5V6Z"
                        />
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          d="M13.5 10.5H21A7.5 7.5 0 0 0 13.5 3v7.5Z"
                        />
                      </svg>
                      Interest Settings
                    </h3>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      Set simple monthly interest rate specific to {activeFriend.name}.
                    </p>
                  </div>

                  <div>
                    <label htmlFor="interestRate" className="block text-xs font-bold text-slate-600 mb-1.5 uppercase">
                      Interest Rate (% per month)
                    </label>
                    <div className="relative">
                      <input
                        type="number"
                        id="interestRate"
                        value={activeFriend.interestRate}
                        onChange={(e) => handleUpdateInterestRate(activeFriend.id, e.target.value)}
                        placeholder="0"
                        min="0"
                        max="100"
                        step="0.1"
                        className="w-full pl-3 pr-10 py-2 bg-slate-50 border border-slate-200 rounded-xl text-slate-800 font-semibold focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-600 transition"
                      />
                      <div className="absolute right-3.5 top-1/2 -translate-y-1/2 font-bold text-slate-400 text-sm">
                        %
                      </div>
                    </div>
                    <span className="text-[10px] leading-tight text-slate-400 block mt-2">
                      💡 Active transactions calculate interest dynamically daily. Settled transactions are locked in permanent values.
                    </span>
                  </div>
                </div>

                {/* Add Transaction Form */}
                <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm space-y-4">
                  <div>
                    <h3 className="font-bold font-display text-slate-900 flex items-center gap-1.5">
                      <svg
                        xmlns="http://www.w3.org/2000/svg"
                        fill="none"
                        viewBox="0 0 24 24"
                        strokeWidth={2}
                        stroke="currentColor"
                        className="w-4 h-4 text-emerald-600"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          d="M12 9v6m3-3H9m12 0a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z"
                        />
                      </svg>
                      Add Transaction
                    </h3>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      Record a new loan amount lent to {activeFriend.name}.
                    </p>
                  </div>

                  <form onSubmit={handleAddTransactionSubmit} className="space-y-4.5">
                    <div>
                      <label htmlFor="txAmount" className="block text-xs font-bold text-slate-600 mb-1.5 uppercase">
                        Amount (₹)
                      </label>
                      <div className="relative">
                        <span className="absolute left-3.5 top-1/2 -translate-y-1/2 font-bold text-slate-400 text-sm">
                          ₹
                        </span>
                        <input
                          type="number"
                          id="txAmount"
                          value={txAmount}
                          onChange={(e) => setTxAmount(e.target.value)}
                          placeholder="0.00"
                          min="0.01"
                          step="any"
                          className="w-full pl-8 pr-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-slate-800 font-semibold focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-600 transition"
                          required
                        />
                      </div>
                    </div>

                    <div>
                      <label htmlFor="txRemark" className="block text-xs font-bold text-slate-600 mb-1.5 uppercase">
                        Remark / Reason
                      </label>
                      <input
                        type="text"
                        id="txRemark"
                        value={txRemark}
                        onChange={(e) => setTxRemark(e.target.value)}
                        placeholder="e.g. Lunch split, Cab fare"
                        className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-600 transition"
                      />
                    </div>

                    <div className="bg-slate-50 border border-slate-100 rounded-xl p-2.5 text-center">
                      <span className="text-[10px] font-semibold text-slate-400 flex items-center justify-center gap-1">
                        <svg
                          xmlns="http://www.w3.org/2000/svg"
                          fill="none"
                          viewBox="0 0 24 24"
                          strokeWidth={2}
                          stroke="currentColor"
                          className="w-3.5 h-3.5 text-emerald-500"
                        >
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            d="M6.75 3v2.25M17.25 3v2.25M3 18.75V7.5a2.25 2.25 0 0 1 2.25-2.25h13.5A2.25 2.25 0 0 1 21 7.5v11.25m-18 0A2.25 2.25 0 0 0 5.25 21h13.5A2.25 2.25 0 0 0 21 18.75m-18 0v-7.5A2.25 2.25 0 0 1 5.25 9h13.5A2.25 2.25 0 0 1 21 11.25v7.5"
                          />
                        </svg>
                        Auto-captures date: <strong className="text-slate-700 font-mono">{formatDate(currentDate)}</strong>
                      </span>
                    </div>

                    <button
                      type="submit"
                      className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-semibold py-2.5 rounded-xl shadow-md shadow-emerald-100 transition active:scale-98 text-sm"
                    >
                      Lend Money
                    </button>
                  </form>
                </div>
              </div>

              {/* Transactions List Column */}
              <div className="lg:col-span-8 bg-white border border-slate-200 rounded-2xl p-5 shadow-sm space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
                  <div>
                    <h3 className="font-bold font-display text-slate-900 text-lg">Ledger Transactions</h3>
                    <p className="text-xs text-slate-400">
                      All lending and repayment operations logged.
                    </p>
                  </div>

                  {/* Filters Segment Control */}
                  <div className="flex bg-slate-100 p-0.5 rounded-lg border border-slate-200 self-start">
                    {['all', 'active', 'settled'].map((filter) => (
                      <button
                        key={filter}
                        onClick={() => setHistoryFilter(filter)}
                        className={`text-xs font-semibold px-3 py-1.5 rounded-md capitalize transition ${
                          historyFilter === filter
                            ? 'bg-white text-emerald-800 shadow-sm'
                            : 'text-slate-500 hover:text-slate-700'
                        }`}
                      >
                        {filter}
                      </button>
                    ))}
                  </div>
                </div>

                {/* List items */}
                {(() => {
                  const txs = activeFriend.transactions || [];
                  const filteredTxs = txs.filter((t) => {
                    if (historyFilter === 'active') return !t.isPaid;
                    if (historyFilter === 'settled') return t.isPaid;
                    return true;
                  });

                  if (filteredTxs.length === 0) {
                    return (
                      <div className="py-12 text-center text-slate-400">
                        <svg
                          xmlns="http://www.w3.org/2000/svg"
                          fill="none"
                          viewBox="0 0 24 24"
                          strokeWidth={1.5}
                          stroke="currentColor"
                          className="w-10 h-10 mx-auto text-slate-300 mb-2"
                        >
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            d="M9 12h3.75M9 15h3.75M9 18h3.75m3 .75H18a2.25 2.25 0 0 0 2.25-2.25V6.108c0-1.135-.845-2.098-1.976-2.192a48.424 48.424 0 0 0-1.123-.08m-5.801 0c-.065.21-.1.433-.1.664 0 .414.336.75.75.75h4.5a.75.75 0 0 0 .75-.75 2.25 2.25 0 0 0-.1-.664m-5.8 0A2.251 2.251 0 0 1 13.5 2.25H15c1.03 0 1.9.693 2.166 1.638m-7.377 2.24a4.502 4.502 0 0 0-2.207 1.301l-1.503 1.503m0 0-1.5-1.5m1.5 1.5V18a2.25 2.25 0 0 0 2.25 2.25h10.5"
                          />
                        </svg>
                        <h4 className="font-bold text-slate-700 font-display text-sm">No transactions to display</h4>
                        <p className="text-xs text-slate-400 mt-0.5">
                          {historyFilter === 'all'
                            ? 'Lend some money to create transactions.'
                            : `No ${historyFilter} transactions found.`}
                        </p>
                      </div>
                    );
                  }

                  return (
                    <div className="space-y-3 max-h-[500px] overflow-y-auto pr-1">
                      {filteredTxs.map((t) => {
                        const days = t.isPaid
                          ? calculateDaysElapsed(t.dateLent, t.paidDate)
                          : calculateDaysElapsed(t.dateLent, currentDate);

                        const interest = t.isPaid
                          ? t.settledInterest
                          : calculateInterest(t.amount, activeFriend.interestRate || 0, days);

                        return (
                          <div
                            key={t.id}
                            className={`border rounded-xl p-4 transition duration-150 relative ${
                              t.isPaid
                                ? 'bg-emerald-50/20 border-emerald-100 hover:bg-emerald-50/30'
                                : 'bg-white border-slate-200 hover:border-slate-300'
                            }`}
                          >
                            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                              {/* Left Info block */}
                              <div className="space-y-1">
                                <div className="flex items-center gap-2 flex-wrap">
                                  <span className="text-base font-extrabold font-mono text-slate-800">
                                    {formatCurrency(t.amount)}
                                  </span>
                                  <span className="text-xs font-semibold text-slate-600 bg-slate-100 px-2 py-0.5 rounded-lg border border-slate-200/50">
                                    {t.remark}
                                  </span>
                                  {t.isPaid ? (
                                    <span className="text-[10px] font-bold text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded-full flex items-center gap-1">
                                      <svg
                                        xmlns="http://www.w3.org/2000/svg"
                                        fill="none"
                                        viewBox="0 0 24 24"
                                        strokeWidth={3}
                                        stroke="currentColor"
                                        className="w-2.5 h-2.5"
                                      >
                                        <path
                                          strokeLinecap="round"
                                          strokeLinejoin="round"
                                          d="m4.5 12.75 6 6 9-13.5"
                                        />
                                      </svg>
                                      Settled
                                    </span>
                                  ) : (
                                    <span className="text-[10px] font-bold text-slate-500 bg-slate-100 px-2 py-0.5 rounded-full">
                                      Active
                                    </span>
                                  )}
                                </div>

                                <div className="text-xs text-slate-500 flex flex-wrap items-center gap-x-2 gap-y-1">
                                  <span className="font-semibold text-slate-600">Lent: {formatDate(t.dateLent)}</span>
                                  {t.isPaid && (
                                    <>
                                      <span className="w-1.5 h-1.5 rounded-full bg-slate-300"></span>
                                      <span className="font-semibold text-emerald-700">Settled: {formatDate(t.paidDate)}</span>
                                    </>
                                  )}
                                  <span className="w-1.5 h-1.5 rounded-full bg-slate-300"></span>
                                  <span className="font-mono bg-slate-100 px-1 py-0.5 rounded text-[11px] text-slate-600">
                                    {days} day{days === 1 ? '' : 's'} elapsed
                                  </span>
                                </div>
                              </div>

                              {/* Right Action / Details block */}
                              <div className="flex sm:flex-col items-start sm:items-end justify-between sm:justify-start gap-2 border-t sm:border-t-0 pt-2 sm:pt-0 border-slate-100">
                                <div className="text-left sm:text-right">
                                  <span className="text-[10px] font-semibold text-slate-400 block uppercase">
                                    Accrued Interest
                                  </span>
                                  <span className="text-sm font-bold font-mono text-emerald-600">
                                    +{formatCurrency(interest)}
                                  </span>
                                  <span className="text-[10px] text-slate-400 block">
                                    at {activeFriend.interestRate}% p.m.
                                  </span>
                                </div>

                                {!t.isPaid && (
                                  <button
                                    onClick={() => handleMarkAsPaid(activeFriend.id, t.id)}
                                    className="bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs px-3.5 py-1.5 rounded-lg transition active:scale-95 shadow-sm hover:shadow flex items-center gap-1"
                                  >
                                    Mark as Paid
                                  </button>
                                )}
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  );
                })()}
              </div>
            </div>
          </div>
        )}
      </main>

      {/* Footer */}
      <footer className="bg-white border-t border-slate-200 py-4 text-center mt-12">
        <p className="text-xs text-slate-500 font-medium">
          Friendly Hisab © 2026. Made with ❤️ for tracking peer lending. All data is securely synced to your cloud account.
        </p>
      </footer>
    </div>
  );
}
