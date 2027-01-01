import { Moon, Sun } from 'lucide-react';
import { useTheme } from '../context/ThemeContext';

export default function ThemeToggle({ showLabel = false, className = '' }) {
  const { isDark, toggleTheme, setTheme } = useTheme();

  if (showLabel) {
    return (
      <div
        className={`inline-flex items-center p-1 rounded-xl bg-gray-100 dark:bg-slate-800/90 border border-gray-300 dark:border-slate-700 shadow-inner select-none transition-colors ${className}`}
        role="group"
        aria-label="Theme mode selector"
      >
        <button
          type="button"
          onClick={() => setTheme('light')}
          className={`
            inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer
            ${
              !isDark
                ? 'bg-white text-navy-950 shadow-sm border border-gray-200 font-bold'
                : 'text-slate-400 hover:text-slate-200'
            }
          `}
          title="Switch to Light Theme"
        >
          <Sun size={14} className={!isDark ? 'text-amber-500' : 'text-slate-400'} />
          <span>Light</span>
        </button>

        <button
          type="button"
          onClick={() => setTheme('dark')}
          className={`
            inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer
            ${
              isDark
                ? 'bg-slate-900 text-amber-300 shadow-sm border border-slate-700 font-bold'
                : 'text-gray-500 hover:text-navy-900'
            }
          `}
          title="Switch to Dark Theme"
        >
          <Moon size={14} className={isDark ? 'text-indigo-400' : 'text-gray-400'} />
          <span>Dark</span>
        </button>
      </div>
    );
  }

  // Icon-only compact version for mobile or small spaces
  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={`Switch to ${isDark ? 'Light' : 'Dark'} theme`}
      title={`Current: ${isDark ? 'Dark Theme' : 'Light Theme'} — Click to toggle`}
      className={`
        inline-flex items-center justify-center w-8 h-8 rounded-xl border transition-all cursor-pointer select-none
        ${
          isDark
            ? 'bg-slate-800 hover:bg-slate-700 text-amber-400 border-slate-700 shadow-sm'
            : 'bg-white hover:bg-gray-100 text-navy-800 border-gray-200 shadow-sm'
        }
        ${className}
      `}
    >
      {isDark ? <Sun size={16} className="text-amber-400" /> : <Moon size={16} className="text-indigo-600" />}
    </button>
  );
}
