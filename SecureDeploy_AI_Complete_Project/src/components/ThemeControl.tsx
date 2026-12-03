import { Monitor, Moon, Sun } from 'lucide-react';
import type { ThemeMode } from '../types';

interface ThemeControlProps {
  theme: ThemeMode;
  onChange: (next: ThemeMode) => void;
  compact?: boolean;
}

export function ThemeControl({ theme, onChange, compact = false }: ThemeControlProps) {
  const options: Array<{ id: ThemeMode; label: string; Icon: typeof Sun }> = [
    { id: 'light', label: 'Light', Icon: Sun },
    { id: 'dark', label: 'Dark', Icon: Moon },
    { id: 'system', label: 'System', Icon: Monitor },
  ];

  return (
    <div
      role="group"
      aria-label="Theme preference"
      className="inline-flex items-center gap-0.5 rounded-lg border border-slate-200 bg-slate-100 p-1 dark:border-slate-800 dark:bg-[#080B12]"
    >
      {options.map(({ id, label, Icon }) => {
        const active = theme === id;
        return (
          <button
            key={id}
            type="button"
            onClick={() => onChange(id)}
            title={`${label} theme`}
            className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              active
                ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-800 dark:text-white'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
            }`}
          >
            <Icon className="h-3.5 w-3.5" aria-hidden="true" />
            {!compact && <span>{label}</span>}
          </button>
        );
      })}
    </div>
  );
}
