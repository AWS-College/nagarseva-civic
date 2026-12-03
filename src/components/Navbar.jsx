import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  Sun,
  Moon,
  LogOut,
  UserCheck,
  ShieldCheck,
  Lock,
  LogIn,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function Navbar({
  selectedCity,
  onCityChange,
  lockedCity,
  cities,
  theme,
  onToggleTheme,
}) {
  const { currentUser, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const isAuthPage = location.pathname === '/login' || location.pathname === '/officer-login';

  const handleLogout = async () => {
    const wasOfficer = currentUser?.role === 'officer';
    await logout();
    navigate(wasOfficer ? '/officer-login' : '/login', { replace: true });
  };

  return (
    <header className="sticky top-0 z-40 w-full bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-b border-slate-200/80 dark:border-slate-800 shadow-xs transition-colors duration-200">
      {/* Main Navigation Bar (No public Citizen | Officer switcher) */}
      <div className="max-w-7xl mx-auto px-3 sm:px-6 py-2.5 flex items-center justify-between gap-2 sm:gap-3">
        <Link
          to={currentUser?.role === 'officer' ? '/dashboard' : '/citizen'}
          className="flex items-center gap-2.5 group shrink-0"
        >
          <div className="bg-slate-900 dark:bg-slate-800 text-white px-3 py-1.5 sm:px-3.5 sm:py-2 rounded-xl flex items-center gap-2 shadow-sm group-hover:bg-slate-800 dark:group-hover:bg-slate-700 transition-colors">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-400" />
            <span className="font-display font-bold text-sm sm:text-base tracking-tight">
              NagarLens<span className="text-emerald-400">.</span>
            </span>
          </div>
          <div className="hidden lg:block leading-tight">
            <p className="text-xs font-bold text-slate-800 dark:text-slate-100">
              Smart Civic &amp; Fare Accountability
            </p>
          </div>
        </Link>

        {/* Authenticated User Badge & Controls */}
        <div className="flex items-center gap-2 sm:gap-2.5">
          {!isAuthPage && cities && onCityChange && (
            lockedCity ? (
              <span
                title={`Jurisdiction locked to ${lockedCity}`}
                className="hidden md:inline-flex items-center gap-1.5 text-xs font-semibold bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-full px-3 py-1.5 text-slate-700 dark:text-slate-200"
              >
                <Lock className="w-3 h-3 text-emerald-500" />
                {cities.find((c) => c.id.toLowerCase() === lockedCity.toLowerCase())?.name || lockedCity}
              </span>
            ) : (
              <select
                aria-label="Select City"
                value={selectedCity}
                onChange={(e) => onCityChange(e.target.value)}
                className="hidden md:block text-xs font-medium bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-full px-3 py-2 text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500/30 cursor-pointer"
              >
                {cities.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            )
          )}

          {currentUser && (
            <div
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold border ${
                currentUser.role === 'officer'
                  ? 'bg-slate-900 text-white border-slate-800 dark:bg-emerald-950/80 dark:border-emerald-700 dark:text-emerald-200'
                  : 'bg-emerald-50 text-emerald-900 border-emerald-200 dark:bg-emerald-950/60 dark:border-emerald-800 dark:text-emerald-200'
              }`}
            >
              {currentUser.role === 'officer' ? (
                <>
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  <span className="truncate max-w-[150px] sm:max-w-[220px]">
                    Officer: {currentUser.ward || currentUser.city}
                  </span>
                </>
              ) : (
                <>
                  <UserCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  <span className="truncate max-w-[130px] sm:max-w-[200px]">
                    Citizen: {currentUser.name}
                  </span>
                </>
              )}
            </div>
          )}

          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            className="p-2 rounded-full bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-amber-300 border border-slate-200/80 dark:border-slate-700 transition-colors cursor-pointer"
          >
            {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>

          {currentUser ? (
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 sm:py-2 rounded-full bg-red-50 hover:bg-red-100 dark:bg-red-950/50 dark:hover:bg-red-900/60 text-red-700 dark:text-red-300 border border-red-200 dark:border-red-800 text-xs font-bold cursor-pointer transition-colors"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Logout</span>
            </button>
          ) : (
            !isAuthPage && (
              <Link
                to="/login"
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 sm:py-2 rounded-full bg-emerald-500 hover:bg-emerald-600 text-white text-xs font-bold shadow-sm shadow-emerald-500/20 transition-colors"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>Sign In / Register</span>
              </Link>
            )
          )}
        </div>
      </div>
    </header>
  );
}
