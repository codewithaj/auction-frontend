import React, { useEffect, useMemo, useState, useCallback, useContext } from "react";
import { BrowserRouter, Routes, Route, Link, useParams, useNavigate } from "react-router-dom";

/**
 * Minimal front-end for your auction backend
 * - List:   GET /api/auctions
 * - Detail: GET /api/auctions/:id
 * - Bids:   GET /api/bids/auction/:auctionId, POST /api/bids/:auctionId
 * - Login:  POST /api/users/login  -> stores JWT in localStorage
 *
 * Tailwind classes included for quick styling.
 */

/*********************** Auth Context *************************/
const AuthContext = React.createContext({ token: null, setToken: () => {}, logout: () => {} });

function useAuth() {
  return useContext(AuthContext);
}

function AuthProvider({ children }) {
  const [token, setToken] = useState(() => localStorage.getItem("token") || "");
  const logout = useCallback(() => {
    localStorage.removeItem("token");
    setToken("");
  }, []);

  useEffect(() => {
    if (token) localStorage.setItem("token", token);
  }, [token]);

  const value = useMemo(() => ({ token, setToken, logout }), [token, logout]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

/*********************** Helpers *************************/
const fmtCurrency = (n) => new Intl.NumberFormat(undefined, { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(Number(n || 0));
const timeLeft = (endISO) => {
  if (!endISO) return "—";
  const end = new Date(endISO).getTime();
  const now = Date.now();
  const d = Math.max(0, end - now);
  const days = Math.floor(d / (24*3600*1000));
  const hrs = Math.floor((d % (24*3600*1000)) / (3600*1000));
  const mins = Math.floor((d % (3600*1000)) / (60*1000));
  return `${days}d ${hrs}h ${mins}m`;
};

async function apiFetch(path, { method = "GET", token, body } = {}) {
  const res = await fetch(path, {
    method,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg = data?.error || `HTTP ${res.status}`;
    throw new Error(msg);
  }
  return data;
}

/*********************** Nav *************************/
// function NavBar() {
//   const { token, logout } = useAuth();
//   return (
//     <nav className="w-full bg-white/80 backdrop-blur border-b border-gray-200 sticky top-0 z-10">
//       <div className="max-w-5xl mx-auto px-4 py-3 flex items-center justify-between">
//         <div className="flex items-center gap-4">
//           <Link to="/" className="font-semibold text-lg">Auctions</Link>
//           <Link to="/my-bids" className="text-sm text-gray-600 hover:text-gray-900">My Bids</Link>
//         </div>
//         <div>
//           {token ? (
//             <button onClick={logout} className="px-3 py-1.5 rounded-xl bg-gray-900 text-white text-sm hover:bg-black">Logout</button>
//           ) : (
//             <Link to="/login" className="px-3 py-1.5 rounded-xl bg-gray-900 text-white text-sm hover:bg-black">Login</Link>
//           )}
//         </div>
//       </div>
//     </nav>
//   );
// }

function NavBar() {
  const { user, logout } = useAuth();
  const isAdmin = !!user && ['admin','manager','superadmin'].includes(
    (user.role || '').toLowerCase()
  );

  return (
    <nav className="w-full bg-white/80 backdrop-blur border-b border-gray-200 sticky top-0 z-10">
      <div className="max-w-5xl mx-auto px-4 py-3 flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Link to="/" className="font-semibold text-lg">Auctions</Link>
          <Link to="/my-bids" className="text-sm text-gray-600 hover:text-gray-900">My Bids</Link>
          {isAdmin && (
            <Link to="/admin" className="text-sm text-blue-600 hover:text-blue-800">Admin</Link>
          )}
          {user && (
            <Link to="/profile" className="text-sm text-gray-600 hover:text-gray-900">Profile</Link>
          )}
        </div>

        <div className="flex items-center gap-3">
          {user && <span className="text-sm text-gray-600">{user.email}</span>}
          {user ? (
            <button
              onClick={logout}
              className="px-3 py-1.5 rounded-xl bg-gray-900 text-white text-sm hover:bg-black"
            >
              Logout
            </button>
          ) : (
            <Link
              to="/login"
              className="px-3 py-1.5 rounded-xl bg-gray-900 text-white text-sm hover:bg-black"
            >
              Login
            </Link>
          )}
        </div>
      </div>
    </nav>
  );
}


/*********************** Pages *************************/
function AuctionsList() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    (async () => {
      try {
        setLoading(true);
        const data = await apiFetch("/api/auctions");
        setItems(data);
      } catch (e) {
        setError(String(e.message || e));
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  return (
    <div className="max-w-5xl mx-auto px-4 py-6">
      <h1 className="text-2xl font-semibold mb-4">Active Auctions</h1>
      {loading && <div className="text-gray-500">Loading…</div>}
      {error && <div className="text-red-600">{error}</div>}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {items.map((a) => (
          <Link key={a.id} to={`/auction/${a.id}`} className="group border border-gray-200 rounded-2xl overflow-hidden hover:shadow-md transition">
            <div className="aspect-video bg-gray-100">
              {/* Using placeholder path from backend */}
              <img src={a.imageUrl || "/images/placeholder.jpg"} alt="cover" className="w-full h-full object-cover" />
            </div>
            <div className="p-3">
              <div className="font-medium group-hover:underline">{a.title}</div>
              <div className="text-sm text-gray-600 line-clamp-2">{a.description}</div>
              <div className="mt-2 text-sm flex items-center justify-between">
                <span>Start: <b>{fmtCurrency(a.startingPrice)}</b></span>
                <span className="text-gray-500">{timeLeft(a.endTime)} left</span>
              </div>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}

function AuctionDetail() {
  const { id } = useParams();
  const { token } = useAuth();
  const [auction, setAuction] = useState(null);
  const [bids, setBids] = useState([]);
  const [amount, setAmount] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setError("");
    const [a, b] = await Promise.all([
      apiFetch(`/api/auctions/${id}`),
      apiFetch(`/api/bids/auction/${id}`)
    ]);
    setAuction(a);
    setBids(b || []);
  }, [id]);

  useEffect(() => { load().catch(e => setError(String(e.message || e))); }, [load]);

  const highest = useMemo(() => {
    const maxBid = bids.reduce((m, x) => Math.max(m, Number(x.amount) || 0), 0);
    const base = Math.max(Number(auction?.startingPrice) || 0, maxBid || 0);
    // UI hint: server enforces increment; you set MIN_INCREMENT=1 in backend
    return base;
  }, [bids, auction]);

  const suggestedNext = highest + 1; // match backend MIN_INCREMENT=1 for hint only

  const placeBid = async () => {
    try {
      setBusy(true);
      setError("");
      if (!token) throw new Error("Please login to place a bid.");
      await apiFetch(`/api/bids/${id}`, { method: "POST", token, body: { amount: Number(amount) } });
      setAmount("");
      await load();
    } catch (e) {
      setError(String(e.message || e));
    } finally {
      setBusy(false);
    }
  };

  if (!auction) return <div className="max-w-4xl mx-auto px-4 py-8">Loading…</div>;

  return (
    <div className="max-w-4xl mx-auto px-4 py-6">
      <Link to="/" className="text-sm text-gray-600 hover:text-gray-900">← Back</Link>
      <div className="mt-3 grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="aspect-video bg-gray-100 rounded-2xl overflow-hidden">
          <img src={auction.imageUrl || "/images/placeholder.jpg"} alt="cover" className="w-full h-full object-cover" />
        </div>
        <div>
          <h1 className="text-2xl font-semibold">{auction.title}</h1>
          <p className="text-gray-700 mt-1">{auction.description}</p>
          <div className="mt-3 text-sm text-gray-600">Ends in: <b>{timeLeft(auction.endTime)}</b></div>
          <div className="mt-4 p-3 border rounded-xl">
            <div className="text-sm">Current: <b>{fmtCurrency(highest || auction.startingPrice)}</b></div>
            <div className="text-sm text-gray-600">Suggested next: <b>{fmtCurrency(suggestedNext)}</b> (server may require more)</div>
            <div className="mt-3 flex gap-2">
              <input
                className="flex-1 rounded-xl border px-3 py-2"
                type="number"
                min={suggestedNext}
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder={suggestedNext}
              />
              <button
                onClick={placeBid}
                disabled={busy}
                className="px-4 py-2 rounded-xl bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-50"
              >{busy ? "Placing…" : "Place Bid"}</button>
            </div>
            {error && <div className="mt-2 text-red-600 text-sm">{error}</div>}
          </div>
          <div className="mt-6">
            <div className="font-medium mb-2">Recent Bids</div>
            <div className="space-y-2 max-h-64 overflow-auto pr-1">
              {bids.length === 0 && <div className="text-sm text-gray-500">No bids yet.</div>}
              {bids.map((b) => (
                <div key={b.id} className="text-sm flex items-center justify-between border rounded-xl px-3 py-2">
                  <div>Bid: <b>{fmtCurrency(b.amount)}</b></div>
                  <div className="text-gray-500">{new Date(b.createdAt).toLocaleString()}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function Login() {
  const { setToken } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const nav = useNavigate();

  const onSubmit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const data = await apiFetch("/api/users/login", { method: "POST", body: { email, password } });
      if (!data?.token) throw new Error("No token in response");
      setToken(data.token);
      nav("/");
    } catch (e) {
      setError(String(e.message || e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="max-w-md mx-auto px-4 py-10">
      <h1 className="text-2xl font-semibold mb-4">Login</h1>
      <form onSubmit={onSubmit} className="space-y-3">
        <input className="w-full border rounded-xl px-3 py-2" placeholder="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
        <input className="w-full border rounded-xl px-3 py-2" placeholder="password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} />
        <button disabled={busy} className="w-full rounded-xl bg-gray-900 text-white py-2 hover:bg-black disabled:opacity-50">{busy ? "Logging in…" : "Login"}</button>
        {error && <div className="text-red-600 text-sm">{error}</div>}
      </form>
      <div className="text-xs text-gray-500 mt-3">
        Tip: register via Postman first, then login here.
      </div>
    </div>
  );
}

function MyBids() {
  const { token } = useAuth();
  const [rows, setRows] = useState([]);
  const [error, setError] = useState("");

  useEffect(() => {
    (async () => {
      try {
        const data = await apiFetch("/api/bids/me", { token });
        setRows(data || []);
      } catch (e) {
        setError(String(e.message || e));
      }
    })();
  }, [token]);

  return (
    <div className="max-w-3xl mx-auto px-4 py-6">
      <h1 className="text-2xl font-semibold mb-4">My Bids</h1>
      {error && <div className="text-red-600 mb-2">{error}</div>}
      <div className="space-y-2">
        {rows.length === 0 && <div className="text-sm text-gray-500">No bids yet.</div>}
        {rows.map((b) => (
          <div key={b.id} className="flex items-center justify-between border rounded-xl px-3 py-2">
            <div>Amount: <b>{fmtCurrency(b.amount)}</b></div>
            <div className="text-gray-500">{new Date(b.createdAt).toLocaleString()}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

/*********************** App *************************/
export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <div className="min-h-screen bg-gray-50">
          <NavBar />
          <Routes>
            <Route path="/" element={<AuctionsList />} />
            <Route path="/auction/:id" element={<AuctionDetail />} />
            <Route path="/login" element={<Login />} />
            <Route path="/my-bids" element={<MyBids />} />
          </Routes>
        </div>
      </BrowserRouter>
    </AuthProvider>
  );
}
