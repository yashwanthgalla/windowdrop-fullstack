import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { Sun, Moon, Menu, X, LogOut, History, User } from 'lucide-react';
import { useThemeStore } from '../../store/useThemeStore';
import { useAuthStore } from '../../store/useAuthStore';

const links = [
  ['/how-it-works', 'How It Works'],
  ['/security', 'Security'],
  ['/faq', 'FAQ'],
  ['/support', 'Support'],
] as const;

export function BrandMark({ size = 20 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
    >
      <rect x="3.5" y="3.5" width="7.5" height="7.5" rx="2" fill="currentColor" fillOpacity="0.95" />
      <rect x="13" y="3.5" width="7.5" height="7.5" rx="2" fill="currentColor" fillOpacity="0.55" />
      <rect x="3.5" y="13" width="7.5" height="7.5" rx="2" fill="currentColor" fillOpacity="0.55" />
      <path
        d="M16.75 13v6m0 0-2.5-2.5m2.5 2.5 2.5-2.5"
        stroke="currentColor"
        strokeWidth="2.1"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function Navbar() {
  const location = useLocation();
  const routeKey = `${location.pathname}${location.search}`;
  const { theme, toggleTheme } = useThemeStore();
  const { user, signOut } = useAuthStore();
  const [openRoute, setOpenRoute] = useState<string | null>(null);
  const [accountOpenRoute, setAccountOpenRoute] = useState<string | null>(null);
  const accountRef = useRef<HTMLDivElement>(null);

  const open = openRoute === routeKey;
  const accountOpen = accountOpenRoute === routeKey;

  useEffect(() => {
    const onPointer = (e: MouseEvent) => {
      if (!accountRef.current?.contains(e.target as Node)) setAccountOpenRoute(null);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setAccountOpenRoute(null);
        setOpenRoute(null);
      }
    };
    document.addEventListener('mousedown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onPointer);
      document.removeEventListener('keydown', onKey);
    };
  }, []);

  return (
    <header className="sticky top-0 z-40 glass-nav">
      <div className="site-width h-[72px] px-4 sm:px-8 flex items-center justify-between gap-3">
        <Link to="/" className="flex items-center gap-2.5 shrink-0" aria-label="WindowsDrop home">
          <span className="transfer-mark">
            <BrandMark size={20} />
          </span>
          <span className="text-lg sm:text-xl font-bold tracking-[-.04em] text-[#182238] dark:text-[#F1F4FA]">
            Windows<span className="text-[#4858C9] dark:text-[#6375E8]">Drop</span>
          </span>
        </Link>

        <nav className="hidden lg:flex items-center gap-1" aria-label="Main navigation">
          {links.map(([to, label]) => (
            <NavLink key={to} to={to} className="nav-link transition-colors">
              {label}
            </NavLink>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          <button
            type="button"
            className="icon-action transition-colors"
            onClick={toggleTheme}
            aria-label={`Switch to ${theme === 'light' ? 'dark' : 'light'} mode`}
          >
            {theme === 'light' ? <Moon size={19} /> : <Sun size={19} />}
          </button>

          {user ? (
            <div ref={accountRef} className="relative">
              <button
                type="button"
                className="w-10 h-10 rounded-full bg-[#4858C9] text-white font-semibold flex items-center justify-center overflow-hidden shadow-sm hover:bg-[#3D4CB5] transition-colors"
                aria-label="Account menu"
                aria-expanded={accountOpen}
                aria-haspopup="menu"
                onClick={() => setAccountOpenRoute((prev) => (prev === routeKey ? null : routeKey))}
              >
                {user.photoURL ? (
                  <img src={user.photoURL} alt="" className="w-full h-full object-cover" />
                ) : (
                  (user.displayName?.[0] || user.email?.[0] || 'U').toUpperCase()
                )}
              </button>

              {accountOpen && (
                <div
                  role="menu"
                  className="absolute right-0 top-12 w-60 rounded-2xl bg-white dark:bg-[#151C2D] border border-[#DCE3EF] dark:border-[#2A354C] shadow-apple-floating p-2 z-50"
                >
                  <div className="px-3 py-2 border-b border-[#DCE3EF] dark:border-[#2A354C] mb-1">
                    <p className="text-sm font-semibold text-[#182238] dark:text-[#F1F4FA] truncate">
                      {user.displayName || 'Account'}
                    </p>
                    <p className="text-xs text-[#526079] dark:text-[#A4B0C8] truncate">
                      {user.email}
                    </p>
                  </div>
                  <Link
                    to="/profile"
                    role="menuitem"
                    onClick={() => setAccountOpenRoute(null)}
                    className="nav-link flex items-center gap-2.5"
                  >
                    <User size={16} /> Profile
                  </Link>
                  <Link
                    to="/history"
                    role="menuitem"
                    onClick={() => setAccountOpenRoute(null)}
                    className="nav-link flex items-center gap-2.5"
                  >
                    <History size={16} /> History
                  </Link>
                  <div className="my-1 border-t border-[#DCE3EF] dark:border-[#2A354C]" />
                  <button
                    type="button"
                    role="menuitem"
                    className="nav-link flex items-center gap-2.5 w-full text-left text-[#C83939] hover:bg-[#C83939]/10"
                    onClick={() => {
                      setAccountOpenRoute(null);
                      void signOut();
                    }}
                  >
                    <LogOut size={16} /> Sign out
                  </button>
                </div>
              )}
            </div>
          ) : (
            <>
              <Link to="/auth?mode=signin" className="nav-link hidden sm:inline-flex">
                Sign In
              </Link>
              <Link to="/auth?mode=signup" className="primary-link hidden sm:inline-flex">
                Get Started
              </Link>
            </>
          )}

          <button
            type="button"
            className="icon-action lg:hidden"
            aria-label={open ? 'Close navigation' : 'Open navigation'}
            aria-expanded={open}
            onClick={() => setOpenRoute((prev) => (prev === routeKey ? null : routeKey))}
          >
            {open ? <X size={21} /> : <Menu size={21} />}
          </button>
        </div>
      </div>

      {open && (
        <nav
          className="lg:hidden px-4 pb-4 pt-2 border-t border-[#DCE3EF] dark:border-[#2A354C] bg-[#FFFFFF] dark:bg-[#151C2D] space-y-1"
          aria-label="Mobile navigation"
        >
          {links.map(([to, label]) => (
            <NavLink
              key={to}
              to={to}
              onClick={() => setOpenRoute(null)}
              className="nav-link block"
            >
              {label}
            </NavLink>
          ))}
          {!user && (
            <div className="pt-2 mt-2 border-t border-[#DCE3EF] dark:border-[#2A354C] flex flex-col gap-2 sm:hidden">
              <Link to="/auth?mode=signin" onClick={() => setOpenRoute(null)} className="nav-link block text-center border border-[#DCE3EF] dark:border-[#2A354C]">
                Sign In
              </Link>
              <Link to="/auth?mode=signup" onClick={() => setOpenRoute(null)} className="primary-link block text-center">
                Get Started
              </Link>
            </div>
          )}
        </nav>
      )}
    </header>
  );
}
