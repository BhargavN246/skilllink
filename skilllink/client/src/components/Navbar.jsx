import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { LogOut, User as UserIcon, Menu, Wrench } from 'lucide-react';
import Button from './Button';

const Navbar = ({ onToggleSidebar }) => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <nav className="sticky top-0 z-40 flex items-center justify-between gap-4 border-b border-slate-200/80 bg-white/95 px-4 py-4 text-slate-900 backdrop-blur sm:px-6">
      <div className="flex items-center space-x-3">
        {!onToggleSidebar && (
          <div className="relative md:hidden">
            <button
              type="button"
              aria-label="Open site navigation"
              aria-expanded={mobileMenuOpen}
              onClick={() => setMobileMenuOpen((open) => !open)}
              className="rounded-lg border border-slate-200 bg-white p-2 text-slate-700 shadow-sm hover:bg-slate-50"
            >
              <Menu size={18} />
            </button>
            {mobileMenuOpen && (
              <div className="absolute left-0 top-full z-50 mt-2 grid min-w-44 gap-1 rounded-xl border border-slate-200 bg-white p-2 shadow-xl">
                <Link onClick={() => setMobileMenuOpen(false)} to="/workers" className="rounded-lg px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-blue-50">Find Workers</Link>
                <Link onClick={() => setMobileMenuOpen(false)} to="/jobs" className="rounded-lg px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-blue-50">Find Jobs</Link>
                <Link onClick={() => setMobileMenuOpen(false)} to="/#how-it-works" className="rounded-lg px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-blue-50">How It Works</Link>
              </div>
            )}
          </div>
        )}
        {user && onToggleSidebar && (
          <button
            onClick={onToggleSidebar}
            type="button"
            aria-label="Toggle dashboard navigation"
            className="rounded-lg p-2 text-slate-600 transition hover:bg-slate-100 hover:text-blue-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 md:hidden"
          >
            <Menu size={20} />
          </button>
        )}
        <Link to="/" className="flex items-center gap-2 text-xl font-black tracking-tight text-slate-950">
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-600 text-white"><Wrench size={18} /></span>
          SkillLink
        </Link>
      </div>

      <div className="hidden items-center gap-7 text-sm font-semibold text-slate-600 md:flex">
        <Link to="/workers" className="hover:text-blue-600">Find Workers</Link>
        <Link to="/jobs" className="hover:text-blue-600">Find Jobs</Link>
        <Link to="/#how-it-works" className="hover:text-blue-600">How It Works</Link>
      </div>

      <div className="flex items-center space-x-4">
        {user ? (
          <>
            <Link
              to="/profile"
              className="flex items-center space-x-2 text-sm text-slate-600 transition-colors hover:text-blue-700"
            >
              <div className="flex h-8 w-8 items-center justify-center rounded-full border border-blue-200 bg-blue-50 text-blue-700">
                <UserIcon size={16} />
              </div>
              <span className="hidden sm:inline font-semibold">{user.name}</span>
            </Link>
            <Button variant="outline" size="sm" onClick={handleLogout} className="flex items-center space-x-1.5 border-slate-200 text-slate-700 hover:bg-slate-100">
              <LogOut size={14} />
              <span className="hidden sm:inline">Logout</span>
            </Button>
          </>
        ) : (
          <div className="flex items-center gap-3">
            <Link to="/login" className="text-sm font-medium text-slate-600 transition-colors hover:text-blue-700">
              Login
            </Link>
            <Link to="/register" className="inline-flex items-center justify-center rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white transition hover:-translate-y-0.5 hover:bg-indigo-500 active:translate-y-0 active:scale-[0.98]">
              Register
            </Link>
          </div>
        )}
      </div>
    </nav>
  );
};

export default Navbar;
