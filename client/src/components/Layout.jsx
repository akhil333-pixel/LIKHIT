import { useState } from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import { Home, FilePlus, Folder, Menu, X, Scale, UploadCloud } from 'lucide-react';
import ThemeToggle from './ThemeToggle';

const navItems = [
  { to: '/', label: 'Dashboard', icon: Home },
  { to: '/new', label: 'New Document', icon: FilePlus },
  { to: '/upload-format', label: 'Upload Format', icon: UploadCloud, badge: 'New' },
  { to: '#', label: 'My Documents', icon: Folder, disabled: true, badge: 'Soon' },
];

export default function Layout() {
  const [sidebarOpen, setSidebarOpen] = useState(false);

  return (
    <div className="flex h-screen overflow-hidden bg-gray-50 dark:bg-slate-950 text-gray-900 dark:text-slate-100 transition-colors">
      {/* ── Mobile overlay ─────────────────────────────── */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-30 bg-black/40 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* ── Sidebar ────────────────────────────────────── */}
      <aside
        className={`
          fixed inset-y-0 left-0 z-40 flex w-64 flex-col bg-navy-900 dark:bg-slate-900 text-white border-r border-navy-800 dark:border-slate-800
          transition-transform duration-300 ease-in-out
          lg:static lg:translate-x-0
          ${sidebarOpen ? 'translate-x-0' : '-translate-x-full'}
        `}
      >
        {/* Brand */}
        <div className="flex items-center gap-3 px-6 py-5 border-b border-navy-700 dark:border-slate-800">
          <div className="flex items-center justify-center w-9 h-9 rounded-lg bg-primary-500 shadow-sm">
            <Scale size={20} className="text-white" />
          </div>
          <div>
            <h1 className="text-lg font-bold tracking-wide">Likhit</h1>
            <p className="text-[10px] uppercase tracking-widest text-navy-300 dark:text-slate-400">Legal Automation</p>
          </div>
          <button
            className="ml-auto lg:hidden text-navy-300 hover:text-white"
            onClick={() => setSidebarOpen(false)}
            aria-label="Close menu"
          >
            <X size={20} />
          </button>
        </div>

        {/* Nav */}
        <nav className="flex-1 overflow-y-auto py-4 px-3 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            if (item.disabled) {
              return (
                <div
                  key={item.label}
                  className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-navy-400 dark:text-slate-500 cursor-not-allowed select-none"
                >
                  <Icon size={18} />
                  <span className="text-sm">{item.label}</span>
                  {item.badge && (
                    <span className="ml-auto text-[10px] uppercase bg-navy-700 dark:bg-slate-800 text-navy-300 dark:text-slate-400 px-2 py-0.5 rounded-full">
                      {item.badge}
                    </span>
                  )}
                </div>
              );
            }
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                onClick={() => setSidebarOpen(false)}
                className={({ isActive }) =>
                  `flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-primary-600/20 text-primary-300 dark:bg-primary-500/20 dark:text-primary-400'
                      : 'text-navy-200 dark:text-slate-300 hover:bg-navy-800 dark:hover:bg-slate-800 hover:text-white'
                  }`
                }
              >
                <Icon size={18} />
                <span>{item.label}</span>
                {item.badge && (
                  <span className="ml-auto text-[10px] uppercase font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 px-2 py-0.5 rounded-full">
                    {item.badge}
                  </span>
                )}
              </NavLink>
            );
          })}
        </nav>

        {/* Footer with theme toggle */}
        <div className="px-5 py-4 border-t border-navy-700 dark:border-slate-800">
          <ThemeToggle showLabel className="w-full justify-center mb-3" />
          <div className="text-[11px] text-center text-navy-400 dark:text-slate-500">
            © {new Date().getFullYear()} Likhit · v1.0
          </div>
        </div>
      </aside>

      {/* ── Main area ──────────────────────────────────── */}
      <div className="flex flex-1 flex-col overflow-hidden">
        {/* Top header */}
        <header className="flex items-center gap-4 bg-white dark:bg-slate-900 border-b border-gray-200 dark:border-slate-800 px-4 sm:px-6 py-3 no-print transition-colors">
          <button
            className="lg:hidden text-gray-600 dark:text-slate-300 hover:text-gray-900 dark:hover:text-white"
            onClick={() => setSidebarOpen(true)}
            aria-label="Open menu"
          >
            <Menu size={22} />
          </button>
          <div className="flex items-center gap-2">
            <h2 className="text-base font-semibold text-navy-900 dark:text-white">Likhit</h2>
            <span className="hidden sm:inline text-xs text-navy-400 dark:text-slate-500">|</span>
            <span className="hidden sm:inline text-xs text-navy-400 dark:text-slate-400">AI-Powered Legal Document Automation</span>
          </div>

          {/* Theme Setup Button in Header */}
          <div className="ml-auto flex items-center gap-2">
            <ThemeToggle showLabel className="hidden sm:inline-flex" />
            <ThemeToggle className="sm:hidden" />
          </div>
        </header>

        {/* Page content */}
        <main className="flex-1 overflow-y-auto bg-gray-50 dark:bg-slate-950 transition-colors">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
