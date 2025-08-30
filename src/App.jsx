import React, { useEffect, useMemo, useState, useCallback, useContext } from "react";
import { BrowserRouter, Routes, Route, Link, useParams, useNavigate } from "react-router-dom";
import { io } from 'socket.io-client';
// at top
import Layout from "./components/Layout.jsx";
import { AuthProvider, useAuth } from "./context/auth.jsx";

// const API_BASE = import.meta.env.VITE_API_BASE || 'http://localhost:3000';
// const abs = (p) => (!p ? '' : (p.startsWith('http') ? p : API_BASE + p));

// App.jsx (top)
const API_BASE = import.meta.env.VITE_API_BASE ?? '';   // ← no forced localhost
const abs = (p) => (!p ? '' : (p.startsWith('http') ? p : API_BASE + p));


const normImgs = (x) => {
  if (!x) return [];
  if (Array.isArray(x)) return x;
  if (typeof x === 'string') {
    try { const arr = JSON.parse(x); return Array.isArray(arr) ? arr : []; }
    catch { return []; }
  }
  return [];
};


const decodeJwt = (t) => {
  try {
    const p = (t || '').split('.')[1] || '';
    const b64 = p.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(p.length / 4) * 4, '=');
    return JSON.parse(atob(b64));
  } catch { return null; }
};


const fmtCurrency = n => new Intl.NumberFormat('en-GH',{style:'currency',currency:'GHS'}).format(Number(n||0));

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
const FALLBACK_IMG = abs('/images/placeholder.jpg');

function SafeImg({ src, alt = '', className = '', ...rest }) {
  const [url, setUrl] = React.useState(src);
  React.useEffect(() => { setUrl(src); }, [src]); // only change when src changes
  return (
    <img
      src={url}
      alt={alt}
      className={className}
      onError={() => { if (url !== FALLBACK_IMG) setUrl(FALLBACK_IMG); }}
      {...rest}
    />
  );
}

//const AuthContext = React.createContext({ token: null, setToken: () => {}, logout: () => {} });

// function useAuth() {
//   return useContext(AuthContext);
// }

// function AuthProvider({ children }) {
//   const [token, setToken] = useState(() => localStorage.getItem("token") || "");
//   const [user, setUser] = useState(() => token ? decodeJwt(token) : null);

//   const logout = useCallback(() => {
//     localStorage.removeItem("token");
//     setToken("");
//     setUser(null);
//   }, []);

//   useEffect(() => {
//     if (token) {
//       localStorage.setItem("token", token);
//       setUser(decodeJwt(token));
//     }
//   }, [token]);

//   const value = useMemo(() => ({ token, setToken, logout, user }), [token, logout, user]);
//   return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
// }



/*********************** Helpers *************************/
// const fmtCurrency = (n) => new Intl.NumberFormat(undefined, { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(Number(n || 0));
// const timeLeft = (endISO) => {
//   if (!endISO) return "—";
//   const end = new Date(endISO).getTime();
//   const now = Date.now();
//   const d = Math.max(0, end - now);
//   const days = Math.floor(d / (24*3600*1000));
//   const hrs = Math.floor((d % (24*3600*1000)) / (3600*1000));
//   const mins = Math.floor((d % (3600*1000)) / (60*1000));
//   return `${days}d ${hrs}h ${mins}m`;
// };
// Normalize "YYYY-MM-DD HH:mm:ss.sss +00:00" → proper ISO for Date()
const normalizeEnd = (end) => {
  if (!end) return null;
  if (typeof end === 'string' && end.includes(' +')) {
    // treat DB time as UTC
    const ts = end.replace(' ', 'T').split(' +')[0] + 'Z';
    return new Date(ts);
  }
  return new Date(end);
};

const timeLeft = (end) => {
  const dt = normalizeEnd(end);
  if (!dt) return '—';
  const ms = dt - Date.now();
  if (ms <= 0) return 'Ended';
  const s = Math.floor(ms / 1000);
  const d = Math.floor(s / 86400);
  const h = Math.floor((s % 86400) / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  if (d) return `${d}d ${h}h ${m}m ${sec}s`;
  if (h) return `${h}h ${m}m ${sec}s`;
  if (m) return `${m}m ${sec}s`;
  return `${sec}s`;
};


const statusLabel = (a) =>
  (a.isClosed || new Date(a.endTime) <= new Date())
    ? 'Auction Ended'
    : `${timeLeft(a.endTime)} left`;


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
//   const { token, logout, user } = useAuth();
//   return (
//     <nav className="w-full bg-white/80 backdrop-blur border-b border-gray-200 sticky top-0 z-10">
//       <div className="max-w-5xl mx-auto px-4 py-3 flex items-center justify-between">
//         <div className="flex items-center gap-4">
//           <Link to="/" className="font-semibold text-lg">Auctions</Link>
//           <Link to="/my-bids" className="text-sm text-gray-600 hover:text-gray-900">My Bids</Link>
//           {user?.role === 'admin' && (
//             <Link to="/admin" className="text-sm text-blue-600 hover:text-blue-800">Admin</Link>
//           )}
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


/*********************** Shell Child *************************/
// function Shell({ children }) {
//   return (
//     <div className="min-h-screen bg-gray-50 text-gray-900">
//       <header className="border-b bg-white/70 backdrop-blur">
//         <div className="max-w-6xl mx-auto px-4 h-14 flex items-center justify-between">
//           <Link to="/" className="font-semibold tracking-wide">Imperial Auctions</Link>
//           <nav className="text-sm text-gray-600">GHS • Live</nav>
//         </div>
//       </header>
//       <main className="max-w-6xl mx-auto px-4 py-6">{children}</main>
//       <footer className="border-t text-xs text-gray-500 py-6 text-center">© {new Date().getFullYear()} Imperial</footer>
//     </div>
//   );
// }


/*********************** Pages *************************/
function AuctionsList() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [, setRerender] = useState(0); 
  useEffect(() => { const id = setInterval(() => setRerender(x => x + 1), 1000); return () => clearInterval(id); }, []);
  const [tab, setTab] = useState('new');

  const visibleItems = useMemo(() => {
  let arr = [...items];
  if (tab === 'ending') {
    arr = arr
      .filter(a => !a.isClosed && a.endTime)
      .sort((a, b) => new Date(a.endTime) - new Date(b.endTime));
  } else if (tab === 'top') {
    // fallback to bidCount if present, else startingPrice
    arr.sort((a, b) =>
      (b.bidCount || 0) - (a.bidCount || 0) || (b.startingPrice || 0) - (a.startingPrice || 0)
    );
  } else {
    // newly listed
    arr.sort((a, b) =>
      new Date(b.createdAt || 0) - new Date(a.createdAt || 0) || (b.id || 0) - (a.id || 0)
    );
  }
  return arr;
}, [items, tab]);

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
  <div className="max-w-6xl mx-auto px-4 py-6">
    <h1 className="text-3xl font-semibold mb-2">Auctions</h1>

{/* Tabs */}
<div className="mb-0">
  <div className="flex gap-2">
    {[
      ['new', 'Newly Listed'],
      ['top', 'Top Rated'],
      ['ending', 'Ending Soon'],
    ].map(([id, label]) => {
      const active = tab === id;
      return (
        <button
          key={id}
          onClick={() => setTab(id)}
          className={
            active
              ? "relative -mb-px px-4 py-2 rounded-t-xl bg-white text-gray-900 border border-gray-200 " +
                "shadow [box-shadow:inset_0_1px_0_rgba(255,255,255,.6),0_1px_0_#e5e7eb,0_6px_12px_-4px_rgba(0,0,0,.25)]"
              : "px-4 py-2 text-gray-600 hover:text-gray-900 border-b-2 border-transparent"
          }
        >
          {label}
        </button>
      );
    })}
  </div>
</div>

{/* Panel that feels “behind” the active tab */}
<div className="border border-gray-200 rounded-2xl bg-white p-4 -mt-0">
  {loading && <div className="text-gray-500">Loading…</div>}
  {error && <div className="text-red-600">{error}</div>}

  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
    {visibleItems.map(a => (
      <Link
        key={a.id}
        to={`/auction/${a.id}`}
        className="group rounded-2xl overflow-hidden bg-white border border-gray-200 shadow-sm hover:shadow-md transition"
      >
        <div className="relative aspect-[16/9] bg-gray-100">
          <img
         // src={abs(normImgs(a.images)[0] || a.imageUrl || '/images/placeholder.jpg')}
          src={abs(a.images?.[0] || a.imageUrl || '/images/placeholder.jpg')}
          onError={(e) => { e.currentTarget.src = abs('/images/placeholder.jpg'); }}
          alt={a.title}
          className="w-full h-full object-cover"
        />


          </div>


        <div className="p-4">
          <div className="text-lg font-semibold line-clamp-1">{a.title}</div>
          <div className="text-sm text-gray-600 line-clamp-1 mt-1">{a.description}</div>

          <div className="mt-3 flex items-center justify-between text-sm">
            <span className="text-gray-500">{statusLabel(a)}</span>
            <span className="font-medium">{fmtCurrency(a.highestBid ?? a.startingPrice)}</span>
          </div>
        </div>
      </Link>
    ))}
  </div>
</div>

  </div>




);

}



function AuctionDetail() {
  const { id } = useParams();
  const { token } = useAuth();

  const [amount, setAmount] = useState("");
  const [placing, setPlacing] = useState(false);
  const [bidError, setBidError] = useState("");
  const [, setTick] = useState(0);
  useEffect(() => { const id = setInterval(() => setTick(x => x + 1), 1000); return () => clearInterval(id); }, []);

//const ended = auction.isClosed || (auction.endTime && normalizeEnd(auction.endTime) <= new Date());


  const [auction, setAuction] = useState(null);
  const [bids, setBids] = useState([]);
  const [error, setError] = useState("");
  const [imgIdx, setImgIdx] = useState(0);

  // load data (defensive)
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        setError("");
        const [a, b] = await Promise.all([
          apiFetch(`/api/auctions/${id}`),
          apiFetch(`/api/bids/auction/${id}`)
        ]);
        if (cancelled) return;
        setAuction(a);
        setBids(Array.isArray(b) ? b : []);
        setImgIdx(0);
      } catch (e) {
        if (cancelled) return;
        setAuction(null);
        setBids([]);
        setError(String(e.message || e));
      }
    })();

    

    return () => { cancelled = true; };
  }, [id]);

  // live updates (joins a room for this auction id)
useEffect(() => {
  // const socket = io('http://localhost:3000', { transports: ['websocket'] });
  const SOCKET_URL = import.meta.env.VITE_SOCKET_URL || import.meta.env.VITE_API_BASE || 'http://localhost:3000';
  const socket = io(SOCKET_URL, { transports: ['websocket'] });
  
  socket.emit('joinAuction', id);

  socket.on('bid:new', (p) => {
    if (String(p.auctionId) !== String(id)) return;
    setBids(prev => [p.bid, ...prev]);
    setAuction(prev => (prev ? { ...prev, highestBid: p.highestBid, bidCount: p.bidCount } : prev));
  });

  socket.on('auction:extended', ({ endTime }) => {
    setAuction(prev => (prev ? { ...prev, endTime } : prev));
  });

  socket.on('auction:closed', ({ winnerUserId }) => {
    setAuction(prev => (prev ? { ...prev, isClosed: true, winnerUserId } : prev));
  });

  return () => {
    socket.emit('leaveAuction', id);
    socket.disconnect();
  };
}, [id]);


  if (error) return <div className="max-w-4xl mx-auto px-4 py-8 text-red-600">Error: {error}</div>;
  if (!auction) return <div className="max-w-4xl mx-auto px-4 py-8">Loading…</div>;

  // safe images (always at least one)
  // const images = (Array.isArray(auction.images) && auction.images.length)
  //   ? auction.images.filter(Boolean)
  //   : [auction.imageUrl || '/images/placeholder.jpg'];

  //   const imagesAbs = images.map((s) => abs(s));

//   const images = (normImgs(auction.images).length
//   ? normImgs(auction.images)
//   : [auction.imageUrl || '/images/placeholder.jpg']
// ).map(abs);


// const imagesAbs = images.map((s) => abs(s));

// safe images (always at least one), make them ABSOLUTE once

// const rawImgs = normImgs(auction.images);
// const images = (rawImgs.length ? rawImgs : [auction.imageUrl || '/images/placeholder.jpg']).map(abs);

const rawImages = Array.isArray(auction.images) ? auction.images
                 : (typeof auction.images === 'string' ? JSON.parse(auction.images || '[]') : []);
const images = (rawImages.length ? rawImages : [auction.imageUrl || '/images/placeholder.jpg']).map(abs);

//const [imgIdx, setImgIdx] = useState(0);


  // display helpers (no fragile math)
  const ended = auction.isClosed || (auction.endTime && new Date(auction.endTime) <= new Date());
  const endsLabel = ended ? 'Ended' : (auction.endTime ? `Ends in: ${timeLeft(auction.endTime)}` : '—');

  // simple highest (no suggested calc yet)
  const highest = auction.highestBid ?? bids.reduce((m, x) => Math.max(m, Number(x.amount) || 0), 0);
  
  const suggestedNext = highest + 1;

  

  const placeBid = async () => {
  try {
    setPlacing(true);
    setBidError("");
    if (!token) throw new Error("Please login to place a bid.");
    await apiFetch(`/api/bids/${id}`, {
      method: "POST",
      token,
      body: { amount: Number(amount) }
    });
    setAmount("");
    // refresh detail + bids
    const [a, b] = await Promise.all([
      apiFetch(`/api/auctions/${id}`),
      apiFetch(`/api/bids/auction/${id}`)
    ]);
    setAuction(a);
    setBids(Array.isArray(b) ? b : []);
  } catch (e) {
    setBidError(String(e.message || e));
  } finally {
    setPlacing(false);
  }
};




  return (

    
    <div className="max-w-4xl mx-auto px-4 py-6">
      <Link to="/" className="text-sm text-gray-600 hover:text-gray-900">← Back</Link>

      <div className="mt-3 grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Gallery */}
        <div>
          {/* <div className="aspect-video bg-gray-100 rounded-2xl overflow-hidden">
            {/* <img src={images[imgIdx]} alt="cover" className="w-full h-full object-cover" /> */}
            {/* <img src={images[imgIdx]} onError={(e)=>e.currentTarget.src='/images/placeholder.jpg'} alt="cover" className="w-full h-full object-cover"/>
          </div> */ } 
          {/* {imagesAbs.length > 1 && (
            <div className="mt-3 grid grid-cols-5 gap-2">
              {imagesAbs.map((src, i) => (
                <button
                  key={i}
                  onClick={() => setImgIdx(i)}
                  className={`border rounded-xl overflow-hidden ${i === imgIdx ? 'ring-2 ring-blue-500' : ''}`}
                  title={`Image ${i + 1}`}
                >
                  <img src={images[i]} onError={(e)=>e.currentTarget.src='/images/placeholder.jpg'} alt="" className="aspect-video object-cover w-full" />
                </button>
              ))}
            </div>
          )} */}
          <div className="aspect-video bg-gray-100 rounded-2xl overflow-hidden">
  <img
    src={images[imgIdx]}
    onError={(e)=>{ e.currentTarget.src = abs('/images/placeholder.jpg'); }}
    alt="cover"
    className="w-full h-full object-cover"
  />
</div>

{images.length > 1 && (
  <div className="mt-3 grid grid-cols-5 gap-2">
    {images.map((src, i) => (
      <button
        key={i}
        onClick={() => setImgIdx(i)}
        className={`border rounded-xl overflow-hidden ${i===imgIdx ? 'ring-2 ring-blue-500' : ''}`}
        title={`Image ${i+1}`}
      >
        <img
          src={src}
          onError={(e)=>{ e.currentTarget.src = abs('/images/placeholder.jpg'); }}
          alt=""
          className="aspect-video object-cover w-full"
        />
      </button>
    ))}
  </div>
)}

        </div>

        {/* Side panel */}
        <div>
          <h1 className="text-2xl font-semibold">{auction.title}</h1>
          <p className="text-gray-700 mt-1">{auction.description}</p>
          <div className="mt-3 text-sm text-gray-600"><b>{endsLabel}</b></div>

          <div className="mt-4 p-3 border rounded-xl">
          



<div className="mt-4 p-3 border rounded-xl">
  <div className="text-sm">Current: <b>{fmtCurrency(highest || auction.startingPrice)}</b></div>
  <div className="mt-2 text-xs text-gray-500">Bids: {auction.bidCount ?? bids.length}</div>

  <div className="mt-3 flex gap-2">
    <input
      className="flex-1 rounded-xl border px-3 py-2"
      type="number"
      step="1"
      min={suggestedNext}
      value={amount}
      onChange={(e) => setAmount(e.target.value)}
      placeholder={suggestedNext}
      disabled={ended}
    />
    <button
      onClick={placeBid}
      disabled={ended || placing}
      className="btn btn-primary md:col-span-3 w-full hover:btn-primary disabled:opacity-50"
    >
      {ended ? "Ended" : (placing ? "Placing…" : "Place Bid")}
    </button>
  </div>

  {bidError && <div className="mt-2 text-red-600 text-sm">{bidError}</div>}
</div>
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

      {/* Raw JSON toggle for debugging (optional) */}
      {/* <pre className="mt-6 p-3 bg-gray-50 rounded-xl text-xs overflow-auto">{JSON.stringify(auction, null, 2)}</pre> */}
    </div>
  );
}


// function Login() {
//   const { setToken } = useAuth();
//   const [email, setEmail] = useState("");
//   const [password, setPassword] = useState("");
//   const [error, setError] = useState("");
//   const [busy, setBusy] = useState(false);
//   const nav = useNavigate();

//   // const onSubmit = async (e) => {
//   //   e.preventDefault();
//   //   setBusy(true);
//   //   setError("");
//   //   try {
//   //     const data = await apiFetch("/api/users/login", { method: "POST", body: { email, password } });
//   //     if (!data?.token) throw new Error("No token in response");
//   //     setToken(data.token);
//   //     nav("/");
//   //   } catch (e) {
//   //     setError(String(e.message || e));
//   //   } finally {
//   //     setBusy(false);
//   //   }
//   // };

//   const onSubmit = async (e) => {
//   e.preventDefault();
//   setBusy(true);
//   setError("");
//   try {
//     const data = await apiFetch("/api/users/login", {
//       method: "POST",
//       body: { email, password },
//     });
//     if (!data?.token) throw new Error("No token in response");
//     setToken(data.token);
//     nav("/");
//   } catch (e) {
//     const msg = String(e.message || e);

//     // ⬇️ New: if backend says the account isn't verified, redirect to verify.html
//     if (msg.toLowerCase().includes("account not verified")) {
//       localStorage.setItem("pendingEmail", email.trim().toLowerCase());
//       // If you ever capture phone on login, also do:
//       // localStorage.setItem("pendingPhone", phone);
//       window.location.href = "/verify.html";
//       return; // stop here so we don't show the error under the form
//     }

//     setError(msg);
//   } finally {
//     setBusy(false);
//   }
// };

//   return (
//     <div className="max-w-md mx-auto px-4 py-10">
//       <h1 className="text-2xl font-semibold mb-4">Login</h1>
//       <form onSubmit={onSubmit} className="space-y-3">
//         <input className="w-full border rounded-xl px-3 py-2" placeholder="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
//         <input className="w-full border rounded-xl px-3 py-2" placeholder="password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} />
//         <button disabled={busy} className="w-full rounded-xl bg-gray-900 text-white py-2 hover:bg-black disabled:opacity-50">{busy ? "Logging in…" : "Login"}</button>
//         {error && <div className="text-red-600 text-sm">{error}</div>}
//       </form>
//       <div className="text-xs text-gray-500 mt-3">
//   Not verified yet?{" "}
//   <a className="underline text-gray-900" href="/verify.html">Verify your account</a>
// </div>

//       <div className="text-xs text-gray-500 mt-3">
//         Tip: register via Postman first, then login here.
//       </div>
//     </div>
//   );
// }

function Login() {
  const { setToken } = useAuth();
  const [email, setEmail] = useState(localStorage.getItem('pendingEmail') || "");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  // verification UI state
  const [verifyMode, setVerifyMode] = useState(false);
  const [phone, setPhone] = useState(localStorage.getItem('pendingPhone') || "");
  const [code, setCode] = useState("");
  const [busyVerify, setBusyVerify] = useState(false);
  const pendingUserId = localStorage.getItem('pendingUserId'); // <- NEW

  const nav = useNavigate();

  

//   useEffect(() => {
//   if (!verifyMode) return;
//   (async () => {
//     try {
//       await apiFetch("/api/users/resend-code", {
//         method: "POST",
//         body: {
//           email: email.trim().toLowerCase(),
//           ...(phone ? { phone } : {})
//         }
//       });
//       setMsg("New code sent. Check your email and phone.");
//       localStorage.setItem('pendingEmail', email.trim().toLowerCase());
//       if (phone) localStorage.setItem('pendingPhone', phone);
//     } catch (e) {
//       // don't block UI; just show the message
//       setMsg(String(e.message || e));
//     }
//   })();
// }, 
// ONLY resend automatically if we have a valid email
useEffect(() => {
  if (!verifyMode) return;

  const em = (email || localStorage.getItem('pendingEmail') || '').trim().toLowerCase();
  if (!em) {
    setMsg('Enter your email, then click “Resend code”.');
    return; // ← don’t call the API with empty email
  }

  (async () => {
    try {
      await apiFetch("/api/users/resend-code", {
        method: "POST",
        body: { email: em, ...(phone ? { phone } : {}) },
      });
      setMsg("New code sent. Check your email and phone.");
      localStorage.setItem('pendingEmail', em);
      if (phone) localStorage.setItem('pendingPhone', phone);
    } catch (e) {
      setError(String(e.message || e));
    }
  })();
}, [verifyMode]);  // runs once when verify shows

//[verifyMode]);  // runs once when verify panel becomes visible


  const onSubmit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    setMsg("");
    try {
      const data = await apiFetch("/api/users/login", { method: "POST", body: { email, password } });
      if (!data?.token) throw new Error("No token in response");
      setToken(data.token);
      nav("/");
    //} 
    //   catch (e2) {
    //   const message = String(e2.message || e2);

    //   // If backend blocked login because account isn't verified,
    //   // reveal the verify panel and prefill localStorage for consistency
    //   if (/account not verified/i.test(message)) {
    //     setVerifyMode(true);
    //     setMsg("We sent a 6-digit code to your email and phone. Enter it below to finish verification.");
    //     localStorage.setItem('pendingEmail', email);
    //     if (phone) localStorage.setItem('pendingPhone', phone);
    //   } else {
    //     setError(message);
    //   }
    // } 
//     } catch (e2) {
//   const message = String(e2.message || e2);
//   if (/account not verified/i.test(message)) {
//     const em = email.trim().toLowerCase();
//     localStorage.setItem('pendingEmail', em);  // <-- ensure saved BEFORE verifyMode
//     if (phone) localStorage.setItem('pendingPhone', phone);
//     setVerifyMode(true);
//     setMsg("We sent a 6-digit code to your email and phone. Enter it below.");
//   } else {
//     setError(message);
//   }
// }

    } catch (e2) {
  const message = String(e2.message || e2);
  if (/account not verified/i.test(message)) {
    const em = (email || '').trim().toLowerCase();
    if (em) localStorage.setItem('pendingEmail', em);
    if (phone) localStorage.setItem('pendingPhone', phone);
    setVerifyMode(true);
    setMsg("We sent a 6-digit code to your email and phone. Enter it below.");
  } else {
    setError(message);
  }
}


    finally {
      setBusy(false);
    }
  };

//   const handleVerify = async (e) => {
//     e.preventDefault();
//     setError("");
//     setMsg("");

//     // sanitize -> 6 digits
//     const clean = (code || "").replace(/\D/g, "").slice(0, 6);
//     if (clean.length !== 6) {
//       setError("Enter a valid 6-digit code.");
//       return;
//     }
//     if (!email) {
//       setError("Email is required.");
//       return;
//     }
//     // if (!phone) {
//     //   setError("Phone is required (same number used during registration).");
//     //   return;
//     // }

//     setBusyVerify(true);
//     try {
//       // verify first
//       await apiFetch("/api/users/verify", {
//         method: "POST",
//        body: pendingUserId
//           ? { userId: Number(pendingUserId), code: clean }
//           : {
//               email: email.trim().toLowerCase(),
//               code: clean,
//               ...(phone ? { phone } : {})
//             }
//       });

//       setMsg("Verification successful. Logging you in…");

//       // auto-login after successful verification
//       const login = await apiFetch("/api/users/login", {
//         method: "POST",
//         body: { email, password }
//       });

//       const e = (email || "").trim().toLowerCase() || localStorage.getItem('pendingEmail') || "";
// const body = pendingUserId
//   ? { userId: Number(pendingUserId), code: clean }
//   : { email: e, code: clean, ...(phone ? { phone } : {}) };

// await apiFetch("/api/users/verify", { method: "POST", body });


//       setToken(login.token);
//       // cleanup pending storage
//       localStorage.removeItem('pendingEmail');
//       localStorage.removeItem('pendingPhone');
//       localStorage.removeItem('pendingUserId');
//       nav("/");
//     } catch (e2) {
//       setError(String(e2.message || e2));
//     } finally {
//       setBusyVerify(false);
//     }

    
//   };

//   const handleResend = async () => {
//     setError("");
//     setMsg("");
//     try {
//       if (!email) throw new Error("Email is required.");
//       //if (!phone) throw new Error("Phone is required (same number used during registration).");
//       await apiFetch("/api/users/resend-code", {
//         method: "POST",
//        // body: { email, phone }
//         body: pendingUserId
//           ? { userId: Number(pendingUserId) }
//           : {
//               email: email.trim().toLowerCase(),
//               ...(phone ? { phone } : {})
//             }

//       });

//       const e = (email || "").trim().toLowerCase() || localStorage.getItem('pendingEmail') || "";
// const body = pendingUserId
//   ? { userId: Number(pendingUserId), code: clean }
//   : { email: e, code: clean, ...(phone ? { phone } : {}) };

// await apiFetch("/api/users/verify", { method: "POST", body });


//       setMsg("New code sent. Check your email and phone.");
//       localStorage.setItem('pendingEmail', email);
//       localStorage.setItem('pendingPhone', phone);
//     } catch (e2) {
//       setError(String(e2.message || e2));
//     }
//   };

  const handleVerify = async (e) => {
  e.preventDefault();
  setError(""); setMsg("");

  const clean = (code || "").replace(/\D/g, "").slice(0, 6);
  if (clean.length !== 6) return setError("Enter a valid 6-digit code.");

  // ← pull from state or fallback to what we saved earlier
  const em = (email || localStorage.getItem('pendingEmail') || '').trim().toLowerCase();
  const ph = (phone || localStorage.getItem('pendingPhone') || '').trim();

  if (!em && !ph) {
    setError("Enter your email or phone (same as registration).");
    return;
  }

  setBusyVerify(true);
  try {
    await apiFetch("/api/users/verify", {
      method: "POST",
      body: { email: em || undefined, phone: ph || undefined, code: clean }
    });

    setMsg("Verification successful. Logging you in…");
    const login = await apiFetch("/api/users/login", { method: "POST", body: { email: em, password } });
    setToken(login.token);
    localStorage.removeItem('pendingEmail');
    localStorage.removeItem('pendingPhone');
    localStorage.removeItem('pendingUserId');
    nav("/");
  } catch (e2) {
    setError(String(e2.message || e2));
  } finally {
    setBusyVerify(false);
  }
};



  const handleResend = async () => {
  setError(""); setMsg("");
  const em = email.trim().toLowerCase() || localStorage.getItem('pendingEmail');
  if (!em) return setError("Email is required.");
  await apiFetch("/api/users/resend-code", {
    method: "POST",
    body: { email: em, ...(phone ? { phone } : {}) }
  });
  setMsg("New code sent. Check your email and phone.");
  localStorage.setItem('pendingEmail', em);
  if (phone) localStorage.setItem('pendingPhone', phone);
};


  return (
    <div className="max-w-md mx-auto px-4 py-10">
      <h1 className="text-2xl font-semibold mb-4">Login</h1>

      {/* LOGIN FORM */}
      <form onSubmit={onSubmit} noValidate className="space-y-3">
        <input
          className="w-full border rounded-xl px-3 py-2"
          placeholder="email"
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          autoComplete="email"
        />
        <input
          className="w-full border rounded-xl px-3 py-2"
          placeholder="password"
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          autoComplete="current-password"
        />
        <button
          disabled={busy}
          className="w-full rounded-xl bg-gray-900 text-white py-2 hover:bg-black disabled:opacity-50"
        >
          {busy ? "Logging in…" : "Login"}
        </button>
      </form>

      {/* VERIFY PANEL (shows only when needed) */}
      {verifyMode && (
        <div className="mt-6 p-4 border rounded-2xl">
          <div className="font-medium mb-2">Verify your account</div>
          <p className="text-sm text-gray-600 mb-3">
            Enter the 6-digit code we sent. If you didn’t get it, update your phone (E.164 like <b>+23324…</b>) and tap <b>Resend</b>.
          </p>

          <form onSubmit={handleVerify} noValidate className="space-y-3">
            <input
              className="w-full border rounded-xl px-3 py-2"
              placeholder="phone (e.g. +23324xxxxxxx)"
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              autoComplete="tel"
            />
            <input
              className="w-full border rounded-xl px-3 py-2 text-center tracking-widest"
              placeholder="6-digit code"
              inputMode="numeric"
              maxLength={6}
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/[^\d]/g, "").slice(0, 6))}
              autoComplete="one-time-code"
            />
            <div className="flex items-center gap-3">
              <button
                disabled={busyVerify}
                className="px-4 py-2 rounded-xl bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-50"
              >
                {busyVerify ? "Verifying…" : "Verify"}
              </button>
              <button
                type="button"
                onClick={handleResend}
                className="text-sm underline"
              >
                Resend code
              </button>
            </div>
          </form>
        </div>
      )}

      {/* messages */}
      {msg && <div className="mt-3 text-emerald-700 text-sm">{msg}</div>}
      {error && <div className="mt-2 text-red-600 text-sm">{error}</div>}

      <div className="text-xs text-gray-500 mt-4">
        Tip: if you registered earlier on the register page, use that same email + phone.
      </div>
      <div className="text-sm text-gray-600 mt-3">
  No account? <a className="underline text-gray-900" href="/register.html">Register</a>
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
{rows.map((b) => {
  const s = b.status || (b.Auction?.isClosed ? 'Ended' : '');
  const sCls =
    s === 'Leading' ? 'bg-green-100 text-green-700' :
    s === 'Won'     ? 'bg-emerald-100 text-emerald-700' :
    s === 'Outbid'  ? 'bg-amber-100 text-amber-800' :
                      'bg-gray-100 text-gray-700';

  return (
    <Link key={b.id} to={`/auction/${b.auctionId}`}
      className="flex items-center gap-3 border rounded-xl p-3 hover:shadow-sm">
      {/* <img
        src={abs(b.Auction?.images?.[0] || b.Auction?.imageUrl || '/images/placeholder.jpg')}
        onError={(e)=> (e.currentTarget.src='/images/placeholder.jpg')}
        alt=""
        className="w-16 h-16 rounded-lg object-cover bg-gray-100"
      /> */}

      <img
  src={abs(normImgs(b.Auction?.images)[0] || b.Auction?.imageUrl || '/images/placeholder.jpg')}
  onError={(e)=>{ e.currentTarget.src = abs('/images/placeholder.jpg'); }}
  alt=""
  className="w-16 h-16 rounded-lg object-cover bg-gray-100"
/>


      <div className="flex-1">
        <div className="text-sm font-medium line-clamp-1 flex items-center gap-2">
          {b.Auction?.title || `Auction #${b.auctionId}`}
          {s && <span className={`text-[11px] px-2 py-0.5 rounded-full ${sCls}`}>{s}</span>}
        </div>
        <div className="text-xs text-gray-500">{new Date(b.createdAt).toLocaleString()}</div>
      </div>
      <div className="text-sm font-semibold mr-2">{fmtCurrency(b.amount)}</div>
      <div className="text-gray-400">›</div>
    </Link>
  );
})}
 
       
      </div>
    </div>
  );
}

function Profile() {
  const { token, user } = useAuth();
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [pmsg, setPmsg] = useState('');
  const [perr, setPerr] = useState('');

  useEffect(() => {
    (async () => {
      try {
        const me = await apiFetch('/api/users/me', { token });
        setFullName(me?.fullName || '');
        setPhone(me?.phone || '');
      } catch (e) {
        setErr(String(e.message || e));
      }
    })();
  }, [token]);

  async function saveProfile(e) {
    e.preventDefault(); setMsg(''); setErr('');
    try {
      await apiFetch('/api/users/me', { method:'PUT', token, body:{ fullName, phone } });
      setMsg('Profile updated.');
    } catch (e) { setErr(String(e.message||e)); }
  }

  async function changePass(e) {
    e.preventDefault(); setPmsg(''); setPerr('');
    try {
      await apiFetch('/api/users/me/password', {
        method:'PUT', token, body:{ currentPassword, newPassword }
      });
      setPmsg('Password changed.');
      setCurrentPassword(''); setNewPassword('');
    } catch (e) { setPerr(String(e.message||e)); }
  }

  if (!user) return <div className="max-w-3xl mx-auto px-4 py-6 text-red-600">Login required.</div>;

  return (
    <div className="max-w-3xl mx-auto px-4 py-6 space-y-8">
      <h1 className="text-2xl font-semibold">My Profile</h1>

      <form onSubmit={saveProfile} className="space-y-3 p-4 border rounded-2xl bg-white">
        <div className="grid gap-3 md:grid-cols-2">
          <div>
            <label className="block text-sm font-medium">Full name</label>
            <input className="w-full border rounded-xl px-3 py-2" value={fullName} onChange={e=>setFullName(e.target.value)} />
          </div>
          <div>
            <label className="block text-sm font-medium">Phone</label>
            <input className="w-full border rounded-xl px-3 py-2" value={phone} onChange={e=>setPhone(e.target.value)} />
          </div>
        </div>
        <button className="btn btn-primary md:col-span-3 w-full">Save</button>
        {msg && <div className="text-emerald-700 text-sm mt-2">{msg}</div>}
        {err && <div className="text-red-600 text-sm mt-2">{err}</div>}
      </form>

      <form onSubmit={changePass} className="space-y-3 p-4 border rounded-2xl bg-white">
        <div className="grid gap-3 md:grid-cols-2">
          <div>
            <label className="block text-sm font-medium">Current password</label>
            <input type="password" className="w-full border rounded-xl px-3 py-2" value={currentPassword} onChange={e=>setCurrentPassword(e.target.value)} />
          </div>
          <div>
            <label className="block text-sm font-medium">New password</label>
            <input type="password" className="w-full border rounded-xl px-3 py-2" value={newPassword} onChange={e=>setNewPassword(e.target.value)} />
          </div>
        </div>
        <button className="px-4 py-2 rounded-xl bg-gray-900 text-white">Change password</button>
        {pmsg && <div className="text-emerald-700 text-sm mt-2">{pmsg}</div>}
        {perr && <div className="text-red-600 text-sm mt-2">{perr}</div>}
      </form>
    </div>
  );
}


// function AdminGate({ children }) {
//   const { user } = useAuth();
//   if (!user) return <div className="max-w-4xl mx-auto px-4 py-8 text-red-600">Login required.</div>;
//   if (user.role !== 'admin') return <div className="max-w-4xl mx-auto px-4 py-8 text-red-600">Forbidden: admin only.</div>;
//   return children;
// }

function AdminGate({ children }) {
  const { user } = useAuth();
  const canSeeSuper = user?.role?.toLowerCase() === 'superadmin';
  //const roleOptions = ['user','bidder','manager', ...(canSeeSuper ? ['admin','superadmin'] : [])];

  const canChangeRole = user?.role?.toLowerCase() === 'superadmin';
  const roleOptions = canChangeRole
  ? ['bidder','manager','admin','superadmin']
  : ['bidder','manager','admin']; // or hide the control entirely

// When saving:
// const endpoint = canChangeRole
 // ? `/api/admin/users/${id}/role`
 // : `/api/admin/users/${id}`; // won’t accept "role" anyway


  if (!user) return <div className="max-w-4xl mx-auto px-4 py-8 text-red-600">Login required.</div>;
  const role = String(user.role || "").toLowerCase();
  if (!["admin","manager","superadmin"].includes(role)) {
    return <div className="max-w-4xl mx-auto px-4 py-8 text-red-600">Forbidden: admin only.</div>;
  }
  return children;
}



// function AdminNav({ tab, setTab }) {
//   const tabs = [
//     ['auctions','Auctions'],
//     ['users','Users'],
//     ['winners','Winners'],
//     ['email','Email'],
//     ['sms','SMS'],
//   ];
//   return (
//     <div className="flex gap-2 border-b mb-4">
//       {tabs.map(([k,label]) => (
//         <button key={k}
//           onClick={() => setTab(k)}
//           // className={`px-3 py-2 text-sm border-b-2 ${tab===k ? 'border-blue-600 text-blue-700' : 'border-transparent text-gray-600 hover:text-gray-900'}`}>
//           className={`tab ${tab===k ? 'tab-active' : ''}`}>

//           {label}
//         </button>
//       ))}
//     </div>
//   );
// }

// function AdminPage() {
//   const { token } = useAuth();
//   const [tab, setTab] = useState('auctions');

//   return (
//     <AdminGate>
//       <div className="max-w-6xl mx-auto px-4 py-6">
//         <h1 className="text-2xl font-semibold mb-2">Admin</h1>
//         <AdminNav tab={tab} setTab={setTab} />
//         {tab === 'auctions' && <AdminAuctions token={token} />}
//         {tab === 'users'    && <AdminUsers token={token} />}
//         {tab === 'winners'  && <AdminWinners token={token} />}
//         {tab === 'email'    && <AdminEmail token={token} />}
//       </div>
//     </AdminGate>
//   );
// }

function AdminNav({ tab, setTab }) {
  const tabs = [
    ['auctions','Auctions'],
    ['users','Users'],
    ['winners','Winners'],
    ['email','Email'],
    ['sms','SMS'],
  ];
  return (
    <nav className="admin-tabs">
      {tabs.map(([k,label]) => (
        <button
          key={k}
          onClick={()=>setTab(k)}
          className={`admin-tab ${tab===k ? 'active' : ''}`}
        >
          {label}
        </button>
      ))}
    </nav>
  );
}


function AdminPage() {
  const { token } = useAuth();
  const [tab, setTab] = useState('auctions');

  return (
    <AdminGate>
      <div className="glass p-6 md:p-8 rounded-3xl bg-white shadow-2xl border border-slate-200">
        <h1 className="text-2xl font-semibold mb-2">Admin</h1>
        <AdminNav tab={tab} setTab={setTab} />
        <div className="mt-4">
          {tab === 'auctions' && <AdminAuctions token={token} />}
          {tab === 'users'    && <AdminUsers token={token} />}
          {tab === 'winners'  && <AdminWinners token={token} />}
          {tab === 'email'    && <AdminEmail token={token} />}
          {tab === 'sms'   && <AdminSMS  token={token} />}
        </div>
      </div>
    </AdminGate>
  );
}


/* === AUCTIONS (CRUD + filters + close/delete) === */
function AdminAuctions({ token }) {
  const [rows, setRows] = useState([]);
  const [status, setStatus] = useState('running'); // running | closed | (blank=all)
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setError('');
    const qs = status ? `?status=${status}` : '';
    const data = await apiFetch(`/api/admin/auctions${qs}`, { token });
    setRows(data || []);
  }, [status, token]);

  async function uploadFor(id, files) {
  const fd = new FormData();
  [...files].forEach(f => fd.append('images', f));   // field name MUST be "images"
  await fetch(`${API_BASE}/api/admin/auctions/${id}/images`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },   // no Content-Type on purpose
    body: fd
  }).then(r => {
    if (!r.ok) throw new Error('Upload failed');
    return r.json();
  });
  await load();                                      // refresh list
}


  useEffect(() => { load().catch(e=>setError(String(e.message||e))); }, [load]);

  

  async function createAuction(e) {
  e.preventDefault();
  setBusy(true); setError('');
  const fd = new FormData(e.target);

  // grab files (may be empty)
  const files = fd.getAll('images');

  // build JSON body for the auction creation
  const body = {
    title: fd.get('title'),
    description: fd.get('description'),
    startingPrice: Number(fd.get('startingPrice')),
    endTime: fd.get('endTime') || null,
    imageUrl: fd.get('imageUrl') || '/images/placeholder.jpg'
  };

  try {
    // 1) create auction (JSON)
    const created = await apiFetch('/api/admin/auctions', { method: 'POST', token, body });

    // 2) if files selected, upload them to the gallery endpoint
    if (files && files.length && files[0] && files[0].size) {
      const up = new FormData();
      files.forEach(f => up.append('images', f)); // field name must be 'images'
      await fetch(`${API_BASE}/api/admin/auctions/${created.id}/images`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` }, // NOTE: no 'Content-Type' here
        body: up
      });
    }

    e.target.reset();
    await load();
  } catch (err) {
    setError(String(err.message || err));
  } finally {
    setBusy(false);
  }

  
  async function uploadForRow(id, fileList) {
  if (!fileList || !fileList.length) return;
  setBusy(true); setError('');
  try {
    const up = new FormData();
    Array.from(fileList).forEach(f => up.append('images', f)); // field name MUST be 'images'
    const res = await fetch(`${API_BASE}/api/admin/auctions/${id}/images`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` }, // do NOT set Content-Type
      body: up,
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(json?.error || `HTTP ${res.status}`);
    // Optional: console.log('uploaded:', json);
    await load();
  } catch (err) {
    setError(String(err.message || err));
  } finally {
    setBusy(false);
  }
}

}


  async function closeNow(id) {
    setBusy(true); setError('');
    try {
      await apiFetch(`/api/admin/auctions/${id}/close`, { method:'POST', token });
      await load();
    } catch (err) { setError(String(err.message||err)); }
    finally { setBusy(false); }
  }

  async function deleteAuction(id) {
    if (!confirm('Delete this auction?')) return;
    setBusy(true); setError('');
    try {
      await apiFetch(`/api/admin/auctions/${id}`, { method:'DELETE', token });
      await load();
    } catch (err) { setError(String(err.message||err)); }
    finally { setBusy(false); }
  }

  return (
    <div>
      <div className="flex items-center gap-3 mb-4">
        <label className="text-sm">Filter:</label>
        <select className="border rounded px-2 py-1 text-sm" value={status} onChange={e=>setStatus(e.target.value)}>
          <option value="running">Running</option>
          <option value="closed">Closed</option>
          <option value="">All</option>
        </select>
        {/* <button onClick={()=>load()} className="px-3 py-1.5 rounded bg-gray-900 text-white text-sm">Refresh</button> */}
        {/* <button onClick={()=>load()} className="btn btn-outline text-sm">Refresh</button> */}
        <button onClick={()=>load()} className="btn btn-outline btn-sm">Refresh</button>

        {busy && <span className="text-sm text-gray-500">Working…</span>}
        {error && <span className="text-sm text-red-600">{error}</span>}
      </div>

      {/* <form onSubmit={createAuction} className="grid grid-cols-1 md:grid-cols-5 gap-2 p-3 border rounded-xl mb-5">
        <input name="title" placeholder="Title" className="border rounded px-2 py-1 md:col-span-1" required />
        <input name="description" placeholder="Description" className="border rounded px-2 py-1 md:col-span-2" required />
        <input name="startingPrice" placeholder="Start Price" type="number" className="border rounded px-2 py-1" required />
        <input name="endTime" placeholder="End (ISO e.g. 2025-12-31T23:59:59Z)" className="border rounded px-2 py-1 md:col-span-1" />
        <input name="imageUrl" placeholder="Image URL" className="border rounded px-2 py-1 md:col-span-1" />
        <button disabled={busy} className="md:col-span-5 px-3 py-2 rounded bg-blue-600 text-white">{busy?'Creating…':'Create Auction'}</button>
      </form> */}

      <form onSubmit={createAuction} className="grid grid-cols-1 md:grid-cols-5 gap-2 p-3 border rounded-xl mb-5">
  <input name="title" placeholder="Title" className="border rounded px-2 py-1 md:col-span-1" required />
  <input name="description" placeholder="Description" className="border rounded px-2 py-1 md:col-span-2" required />
  <input name="startingPrice" placeholder="Start Price" type="number" className="border rounded px-2 py-1" required />
  <input name="endTime" placeholder="End (ISO e.g. 2025-12-31T23:59:59Z)" className="border rounded px-2 py-1 md:col-span-1" />

  {/* Optional cover URL (kept) */}
  <input name="imageUrl" placeholder="Image URL" className="border rounded px-2 py-1 md:col-span-1" />

  {/* NEW: gallery images uploader */}
  <input
    name="images"
    type="file"
    accept="image/*"
    multiple
    className="border rounded px-2 py-1 md:col-span-2"
  />

  {/* <button disabled={busy} className="md:col-span-5 px-3 py-2 rounded bg-blue-600 text-white">
    {busy ? 'Creating…' : 'Create Auction'}
  </button> */}
  <button disabled={busy} className="btn btn-primary w-full">
  {busy ? 'Creating…' : 'Create Auction'}
</button>
</form>


      <div className="space-y-2">
        {rows.map(a => (
          <div key={a.id} className="flex items-center gap-3 border rounded-xl p-3">
            {/* <img src={abs(a.images?.[0] || a.imageUrl || '/images/placeholder.jpg')} alt="" className="w-20 h-14 object-cover rounded-lg" /> */}

            <img
              src={abs(normImgs(a.images)[0] || a.imageUrl || '/images/placeholder.jpg')}
              onError={(e)=>{ e.currentTarget.src = abs('/images/placeholder.jpg'); }}
              alt=""
              className="w-20 h-14 object-cover rounded-lg"
            />


            <div className="flex-1">
              <div className="font-medium">{a.title}</div>
              <div className="text-xs text-gray-500">Ends: {a.endTime || '—'} • Closed: {String(a.isClosed)}</div>
            </div>

            {/* NEW: inline uploader */}
        {/* <label className="px-3 py-1.5 rounded bg-indigo-600 text-white text-sm cursor-pointer">
          Upload images
          <input
            type="file"
            multiple
            accept="image/*"
            className="hidden"
            onChange={(e)=> uploadForRow(a.id, e.target.files)}
          />
        </label> */}
{/* 
        <label className="px-3 py-1.5 rounded bg-indigo-600 text-white text-sm cursor-pointer">
  Upload images
  <input
    type="file"
    multiple
    accept="image/*"
    className="hidden"
    onChange={(e) => { uploadForRow(a.id, e.target.files); e.target.value = ''; }}
  />
</label> */}
{/* <label className="text-xs text-blue-700 cursor-pointer"> */}
{/* <label className="px-3 py-1.5 rounded bg-indigo-600 text-white text-sm cursor-pointer">
  <input
    type="file"
    multiple
    accept="image/*"
    className="hidden"
    onChange={(e) => { if (e.target.files?.length) uploadFor(a.id, e.target.files); e.target.value = ''; }}
  />
  + Upload images
</label> */}

<label className="btn btn-outline btn-sm cursor-pointer">
  + Upload images
  <input type="file" multiple accept="image/*" className="hidden"
         onChange={(e)=>{ if(e.target.files?.length) uploadFor(a.id,e.target.files); e.target.value=''; }} />
</label>


            {!a.isClosed && (
              <button onClick={()=>closeNow(a.id)} className="btn btn-gold btn-sm">Close now</button>
            )}
            <button onClick={()=>deleteAuction(a.id)} className="btn btn-danger btn-sm">Delete</button>
          </div>
        ))}
        {rows.length === 0 && <div className="text-sm text-gray-500">No auctions.</div>}
      </div>
    </div>
  );
}

/* === USERS === */
// function AdminUsers({ token }) {
//   const [rows, setRows] = useState([]);
//   const [error, setError] = useState('');
//   useEffect(() => {
//     apiFetch('/api/admin/users', { token }).then(setRows).catch(e=>setError(String(e.message||e)));
//   }, [token]);
//   return (
//     <div>
//       {error && <div className="text-red-600 mb-2">{error}</div>}
//       <div className="space-y-2">
//         {rows.map(u => (
//           <div key={u.id} className="flex items-center justify-between border rounded-xl p-3">
//             <div>
//               <div className="font-medium">{u.email}</div>
//               <div className="text-xs text-gray-500">Role: {u.role} • Joined: {new Date(u.createdAt).toLocaleString()}</div>
//             </div>
//             <div className="text-xs text-gray-500">ID: {u.id}</div>
//           </div>
//         ))}
//         {rows.length === 0 && <div className="text-sm text-gray-500">No users.</div>}
//       </div>
//     </div>
//   );
// }

// function AdminUsers({ token }) {
//   const { user: me } = useAuth();
//   const [rows, setRows] = useState([]);
//   const [loading, setLoading] = useState(true);
//   const [error, setError] = useState('');
//   const [q, setQ] = useState('');
//   const [onlyDisabled, setOnlyDisabled] = useState(false);

//   const load = useCallback(async () => {
//     setError('');
//     setLoading(true);
//     try {
//       const data = await apiFetch('/api/admin/users', { token });
//       setRows(Array.isArray(data) ? data : []);
//     } catch (e) {
//       setError(String(e.message || e));
//     } finally {
//       setLoading(false);
//     }
//   }, [token]);

//   useEffect(() => { load(); }, [load]);

//   const filtered = useMemo(() => {
//     const needle = q.trim().toLowerCase();
//     return rows.filter(u =>
//       (!onlyDisabled || u.isDisabled) &&
//       (
//         needle === '' ||
//         u.email?.toLowerCase().includes(needle) ||
//         String(u.id).includes(needle)
//       )
//     );
//   }, [rows, q, onlyDisabled]);

//   async function toggleDisabled(u) {
//     try {
//       await apiFetch(`/api/admin/users/${u.id}/disabled`, {
//         method: 'PUT',
//         token,
//         body: { disabled: !u.isDisabled }
//       });
//       // update local row
//       setRows(prev => prev.map(x => x.id === u.id ? { ...x, isDisabled: !u.isDisabled } : x));
//     } catch (e) {
//       setError(String(e.message || e));
//     }
//   }

//   async function deleteUser(u) {
//     if (!confirm(`Permanently disable/delete user ${u.email}?`)) return;
//     try {
//       await apiFetch(`/api/admin/users/${u.id}`, {
//         method: 'DELETE',
//         token
//       });
//       // reflect server (soft-disable by default)
//       setRows(prev => prev.map(x => x.id === u.id ? { ...x, isDisabled: true } : x));
//     } catch (e) {
//       setError(String(e.message || e));
//     }
//   }

//   return (
//     <div>
//       <div className="flex flex-wrap items-center gap-3 mb-4">
//         <input
//           value={q}
//           onChange={e=>setQ(e.target.value)}
//           placeholder="Search email or ID…"
//           className="border rounded px-3 py-1.5 text-sm"
//         />
//         <label className="text-sm flex items-center gap-2">
//           <input type="checkbox" checked={onlyDisabled} onChange={e=>setOnlyDisabled(e.target.checked)} />
//           Show only disabled
//         </label>
//         <button onClick={load} className="px-3 py-1.5 rounded bg-gray-900 text-white text-sm">Refresh</button>
//         {loading && <span className="text-sm text-gray-500">Loading…</span>}
//         {error && <span className="text-sm text-red-600">{error}</span>}
//       </div>

//       <div className="space-y-2">
//         {filtered.map(u => {
//           const isSelf = me?.id === u.id;
//           return (
//             <div key={u.id} className="flex items-center justify-between border rounded-xl p-3 bg-white">
//               <div className="min-w-0">
//                 <div className="flex items-center gap-2">
//                   <div className="font-medium truncate">{u.email}</div>
//                   <span className={`text-[11px] px-2 py-0.5 rounded-full ${
//                     u.isDisabled ? 'bg-gray-200 text-gray-700' : 'bg-emerald-100 text-emerald-700'
//                   }`}>{u.isDisabled ? 'Disabled' : 'Active'}</span>
//                   <span className="text-[11px] px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-700">
//                     {u.role}
//                   </span>
//                 </div>
//                 <div className="text-xs text-gray-500 mt-0.5">
//                   ID: {u.id} • {u.phone ? `Phone: ${u.phone} • ` : ''}Joined: {new Date(u.createdAt).toLocaleString()}
//                 </div>
//               </div>

//               <div className="flex items-center gap-2 shrink-0">
//                 <button
//                   onClick={() => toggleDisabled(u)}
//                   disabled={isSelf}
//                   title={isSelf ? 'You cannot disable your own account' : ''}
//                   className={`px-3 py-1.5 rounded text-sm ${
//                     u.isDisabled ? 'bg-emerald-600 hover:bg-emerald-700' : 'bg-amber-600 hover:bg-amber-700'
//                   } text-white disabled:opacity-50`}
//                 >
//                   {u.isDisabled ? 'Enable' : 'Disable'}
//                 </button>
//                 <button
//                   onClick={() => deleteUser(u)}
//                   disabled={isSelf}
//                   title={isSelf ? 'You cannot delete your own account' : ''}
//                   className="px-3 py-1.5 rounded bg-red-600 hover:bg-red-700 text-white text-sm disabled:opacity-50"
//                 >
//                   Delete
//                 </button>
//               </div>
//             </div>
//           );
//         })}
//         {filtered.length === 0 && !loading && (
//           <div className="text-sm text-gray-500">No users found.</div>
//         )}
//       </div>
//     </div>
//   );
// }

function AdminUsers({ token }) {
  const [rows, setRows] = useState([]);
  const [error, setError] = useState('');
  const [editing, setEditing] = useState(null); // user object being edited
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');

  const load = useCallback(async () => {
    setError('');
    const data = await apiFetch('/api/admin/users', { token });
    setRows(data);
  }, [token]);

  useEffect(() => { load().catch(e=>setError(String(e.message||e))); }, [load]);

  async function openEdit(id) {
    setMsg(''); setError('');
    try {
      const u = await apiFetch(`/api/admin/users/${id}`, { token });
      setEditing(u);
    } catch (e) { setError(String(e.message||e)); }
  }

  async function saveEdit(e) {
    e.preventDefault();
    if (!editing) return;
    setBusy(true); setMsg(''); setError('');
    try {
      const body = {
        fullName: editing.fullName ?? '',
        phone: editing.phone ?? '',
        role: editing.role,
        isDisabled: !!editing.isDisabled
      };
      await apiFetch(`/api/admin/users/${editing.id}`, { method:'PUT', token, body });
      setMsg('User updated.');
      setEditing(null);
      await load();
    } catch (e2) { setError(String(e2.message||e2)); }
    finally { setBusy(false); }
  }

  async function resetPassword() {
    if (!editing) return;
    setBusy(true); setMsg(''); setError('');
    try {
      const r = await apiFetch(`/api/admin/users/${editing.id}/reset-password`, { method:'POST', token, body:{} });
      setMsg(`Password reset.${r.tempPassword ? ' Temp password (DEV): ' + r.tempPassword : ''}`);
    } catch (e) { setError(String(e.message||e)); }
    finally { setBusy(false); }
  }

  return (
    <div>
      {msg && <div className="text-green-700 mb-2">{msg}</div>}
      {error && <div className="text-red-600 mb-2">HTTP {error}</div>}

      {/* List */}
      <div className="space-y-2">
        {rows.map(u => (
          <div key={u.id} className="flex items-center justify-between border rounded-xl p-3 bg-white">
            <div>
              <div className="font-medium">{u.email}</div>
              <div className="text-xs text-gray-500">
                Role: {u.role} • Joined: {new Date(u.createdAt).toLocaleString()} • ID: {u.id}
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button className="btn btn-outline btn-sm"
                onClick={()=>openEdit(u.id)}>Manage</button>
            </div>
          </div>
        ))}
        {rows.length === 0 && <div className="text-sm text-gray-500">No users.</div>}
      </div>

      {/* Editor */}
      {editing && (
        <form onSubmit={saveEdit} className="mt-4 p-4 border rounded-2xl bg-white space-y-3">
          <div className="font-semibold">Manage user #{editing.id}</div>
          <div className="grid md:grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-medium">Email</label>
              <input className="w-full border rounded-xl px-3 py-2 bg-gray-100" value={editing.email} disabled />
            </div>
            <div>
              <label className="block text-sm font-medium">Role</label>
              <select className="w-full border rounded-xl px-3 py-2"
                value={editing.role}
                onChange={e=>setEditing({ ...editing, role: e.target.value })}>
                {['user','bidder','admin','manager','superadmin'].map(r=>(
                  <option key={r} value={r}>{r}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium">Full name</label>
              <input className="w-full border rounded-xl px-3 py-2"
                value={editing.fullName||''}
                onChange={e=>setEditing({ ...editing, fullName: e.target.value })} />
            </div>
            <div>
              <label className="block text-sm font-medium">Phone</label>
              <input className="w-full border rounded-xl px-3 py-2"
                value={editing.phone||''}
                onChange={e=>setEditing({ ...editing, phone: e.target.value })} />
            </div>
            <div className="flex items-center gap-2">
              <input id="dis" type="checkbox"
                     checked={!!editing.isDisabled}
                     onChange={e=>setEditing({ ...editing, isDisabled: e.target.checked })} />
              <label htmlFor="dis" className="text-sm">Disabled</label>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button disabled={busy} className="btn btn-primary">
              {busy ? 'Saving…' : 'Save'}
            </button>
            <button type="button" className="btn btn-gold"
              onClick={resetPassword} disabled={busy}>
              Reset password
            </button>
            <button type="button" className="btn btn-outline"
              onClick={()=>setEditing(null)} disabled={busy}>
              Cancel
            </button>
          </div>
        </form>
      )}
    </div>
  );
}



/* === WINNERS === */
function AdminWinners({ token }) {
  const [rows, setRows] = useState([]);
  const [error, setError] = useState('');
  useEffect(() => {
    apiFetch('/api/admin/winners', { token }).then(setRows).catch(e=>setError(String(e.message||e)));
  }, [token]);
  return (
    <div>
      {error && <div className="text-red-600 mb-2">{error}</div>}
      <div className="space-y-2">
        {rows.map(a => (
          <div key={a.id} className="flex items-center gap-3 border rounded-xl p-3">
           {/* <img src={abs(a.images?.[0] || a.imageUrl || '/images/placeholder.jpg')} alt="" className="w-20 h-14 object-cover rounded-lg" /> */}

            <img
            src={abs(normImgs(a.images)[0] || a.imageUrl || '/images/placeholder.jpg')}
            onError={(e)=>{ e.currentTarget.src = abs('/images/placeholder.jpg'); }}
            alt=""
            className="w-20 h-14 object-cover rounded-lg"
          />



            <div className="flex-1">
              <div className="font-medium">{a.title}</div>
              <div className="text-xs text-gray-500">Winner: {a.winner?.email || `User #${a.winnerUserId}`}</div>
            </div>
            <div className="text-xs text-gray-500">{new Date(a.updatedAt).toLocaleString()}</div>
          </div>
        ))}
        {rows.length === 0 && <div className="text-sm text-gray-500">No closed auctions yet.</div>}
      </div>
    </div>
  );
}

/* === EMAIL === */
function AdminEmail({ token }) {
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');

  async function sendToUser(e) {
    e.preventDefault(); setMsg(''); setError('');
    const fd = new FormData(e.target);
    try {
      await apiFetch('/api/admin/email/user', {
        method: 'POST', token,
        body: { userId: Number(fd.get('userId')), subject: fd.get('subject'), text: fd.get('text') }
      });
      setMsg('Sent to user.'); e.target.reset();
    } catch (e2) { setError(String(e2.message||e2)); }
  }
  async function sendCustom(e) {
    e.preventDefault(); setMsg(''); setError('');
    const fd = new FormData(e.target);
    try {
      await apiFetch('/api/admin/email/custom', {
        method: 'POST', token,
        body: { to: fd.get('to'), subject: fd.get('subject2'), text: fd.get('text2') }
      });
      setMsg('Sent to custom address.'); e.target.reset();
    } catch (e2) { setError(String(e2.message||e2)); }
  }

  return (
    <div className="space-y-6">
      {msg && <div className="text-green-700">{msg}</div>}
      {error && <div className="text-red-600">{error}</div>}

      <form onSubmit={sendToUser} className="grid grid-cols-1 md:grid-cols-3 gap-2 p-3 border rounded-xl">
        <input name="userId" type="number" placeholder="User ID" className="border rounded px-2 py-1" required />
        <input name="subject" placeholder="Subject" className="border rounded px-2 py-1 md:col-span-2" required />
        <textarea name="text" placeholder="Plain text body" className="border rounded px-2 py-1 md:col-span-3" rows={3} required />
        <button className="btn btn-primary md:col-span-0 w-full">Send to User</button>
      </form>

      <form onSubmit={sendCustom} className="grid grid-cols-1 md:grid-cols-3 gap-2 p-3 border rounded-xl">
        <input name="to" type="email" placeholder="to@example.com" className="border rounded px-2 py-1" required />
        <input name="subject2" placeholder="Subject" className="border rounded px-2 py-1 md:col-span-2" required />
        <textarea name="text2" placeholder="Plain text body" className="border rounded px-2 py-1 md:col-span-3" rows={3} required />
        <button className="btn btn-primary md:col-span-0 w-full">Send to Custom Email</button>
      </form>
    </div>
  );
}

/* === SMS === */
function AdminSMS({ token }) {
  const [users, setUsers] = useState([]);
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    apiFetch('/api/admin/users', { token })
      .then(setUsers)
      .catch(e => setError(String(e.message || e)));
  }, [token]);

  async function sendToUser(e) {
    e.preventDefault(); setMsg(''); setError('');
    const fd = new FormData(e.target);
    try {
      await apiFetch('/api/admin/sms/user', {
        method: 'POST', token,
        body: { userId: Number(fd.get('userId')), text: fd.get('text') }
      });
      setMsg('SMS sent to user.');
      e.target.reset();
    } catch (e2) { setError(String(e2.message || e2)); }
  }

  async function sendCustom(e) {
    e.preventDefault(); setMsg(''); setError('');
    const fd = new FormData(e.target);
    try {
      await apiFetch('/api/admin/sms/custom', {
        method: 'POST', token,
        body: { msisdn: fd.get('msisdn'), text: fd.get('text2') }
      });
      setMsg('SMS sent to number.');
      e.target.reset();
    } catch (e2) { setError(String(e2.message || e2)); }
  }

  return (
    <div className="space-y-6">
      {msg && <div className="text-green-700">{msg}</div>}
      {error && <div className="text-red-600">{error}</div>}

      {/* Send to user */}
      <form onSubmit={sendToUser} className="grid grid-cols-1 md:grid-cols-3 gap-2 p-3 border rounded-xl bg-white">
        <select name="userId" className="border rounded px-2 py-1" required defaultValue="">
          <option value="" disabled>Select user…</option>
          {users.map(u => (
            <option key={u.id} value={u.id}>
              {u.email}{u.phone ? `  (${u.phone})` : ''}
            </option>
          ))}
        </select>
        <div className="md:col-span-2 text-xs text-gray-500 self-center">
          Sends to the user’s saved phone number.
        </div>
        <textarea name="text" placeholder="Message…" className="border rounded px-2 py-1 md:col-span-3" rows={3} required />
        <button className="btn btn-primary md:col-span-0 w-full">Send to User</button>
      </form>

      {/* Send to any number */}
      <form onSubmit={sendCustom} className="grid grid-cols-1 md:grid-cols-3 gap-2 p-3 border rounded-xl bg-white">
        <input name="msisdn" placeholder="Phone (e.g. +23324…)" className="border rounded px-2 py-1" required />
        <div className="md:col-span-2 text-xs text-gray-500 self-center">
          Direct send (bypasses user list).
        </div>
        <textarea name="text2" placeholder="Message…" className="border rounded px-2 py-1 md:col-span-3" rows={3} required />
        <button className="btn btn-primary md:col-span-0 w-full">Send to Number</button>
      </form>
    </div>
  );
}



// inside default export:
export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Layout>
          <Routes>
            <Route path="/" element={<AuctionsList />} />
            <Route path="/auction/:id" element={<AuctionDetail />} />
            <Route path="/login" element={<Login />} />
            <Route path="/my-bids" element={<MyBids />} />
            <Route path="/admin" element={<AdminPage />} />
            <Route path="/profile" element={<Profile />} />
          </Routes>
        </Layout>
      </BrowserRouter>
    </AuthProvider>
  );
}
