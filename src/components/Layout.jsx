// import React from "react";
// import { Link, useLocation } from "react-router-dom";

// export default function Layout({ children }) {
//   const { pathname } = useLocation();
//   const active = (p) => pathname === p ? 'text-slate-900' : 'text-slate-600 hover:text-slate-900';

//   return (
//     <div className="min-h-screen bg-gradient-to-br from-slate-100 to-slate-200">
//       {/* Header to match registration.html */}
//       <header className="w-full bg-white/80 sticky top-0 z-10 border-b border-slate-200 backdrop-blur">
//         <div className="max-w-6xl mx-auto px-4 py-3 flex items-center justify-between">
//           <Link to="/" className="text-xl font-semibold tracking-tight">
//             Imperial General • Auctions
//           </Link>
//           <nav className="flex items-center gap-3 text-sm">
//             <Link to="/" className={active('/')}>Browse Auctions</Link>
//             <Link to="/login" className="px-3 py-1.5 rounded-lg border border-slate-300 hover:bg-slate-50">Login</Link>
//             {/* Static HTML registration page in /public */}
//             <a href="/register.html" className="px-3 py-1.5 rounded-lg bg-slate-900 text-white shadow hover:opacity-90">
//               Register
//             </a>
//           </nav>
//         </div>
//       </header>

//       <main className="max-w-6xl mx-auto px-4 py-8">
//         {children}
//       </main>

//       <footer className="max-w-6xl mx-auto px-4 py-10 text-center text-slate-500 text-sm">
//         © {new Date().getFullYear()} Imperial General Assurance — Auction Platform
//       </footer>
//     </div>
//   );
// }

// src/components/Layout.jsx
import React from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../context/auth.jsx";

export default function Layout({ children }) {
  const { user, logout } = useAuth();
  const isAdmin = !!user && ["admin","manager","superadmin"].includes(String(user.role || "").toLowerCase());

  return (
    <div className="min-h-screen bg-gray-50 text-gray-900">
    

        <header className="w-full sticky top-0 z-40 border-b border-slate-200
+                    bg-white/95 supports-[backdrop-filter]:bg-white/75
+                    supports-[backdrop-filter]:backdrop-blur">
  <div className="max-w-6xl mx-auto px-4 py-3 flex items-center justify-between">
    <div className="flex items-center gap-4">
      <Link to="/" className="font-semibold text-lg text-brand-charcoal">Imperial Auctions</Link>
      <Link to="/my-bids" className="text-sm text-brand-charcoal hover:text-brand-purple">My Bids</Link>
      {isAdmin && (
        <Link to="/admin" className="text-sm text-brand-purple hover:underline">Admin</Link>
      )}
      {user && (
        <Link to="/profile" className="text-sm text-brand-charcoal hover:text-brand-purple">Profile</Link>
      )}
    </div>
    <div className="flex items-center gap-3">
      {user && <span className="text-sm text-brand-charcoal">{user.email}</span>}
      {user ? (
        <button onClick={logout} className="px-3 py-1.5 rounded-xl btn-primary">
          Logout
        </button>
      ) : (
        <Link to="/login" className="px-3 py-1.5 rounded-xl btn-primary">
          Login
        </Link>
      )}
    </div>
  </div>
</header>

<main className="max-w-6xl mx-auto px-4 py-6 hero-bg">{children}</main>
<footer className="border-t text-xs text-brand-charcoal/70 py-6 text-center">
  © {new Date().getFullYear()} Imperial
</footer>


    </div>
  );
}
