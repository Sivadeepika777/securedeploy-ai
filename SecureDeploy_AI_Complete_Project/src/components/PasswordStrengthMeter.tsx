export function evaluatePasswordStrength(password: string): {
  score: number;
  label: 'Empty' | 'Weak' | 'Fair' | 'Strong' | 'Very Strong';
  checks: {
    length: boolean;
    upper: boolean;
    lower: boolean;
    number: boolean;
    symbol: boolean;
  };
} {
  const checks = {
    length: password.length >= 8,
    upper: /[A-Z]/.test(password),
    lower: /[a-z]/.test(password),
    number: /[0-9]/.test(password),
    symbol: /[^A-Za-z0-9]/.test(password),
  };

  if (!password) {
    return { score: 0, label: 'Empty', checks };
  }

  const passed = Object.values(checks).filter(Boolean).length;
  if (passed <= 2) return { score: 1, label: 'Weak', checks };
  if (passed === 3) return { score: 2, label: 'Fair', checks };
  if (passed === 4) return { score: 3, label: 'Strong', checks };
  return { score: 4, label: 'Very Strong', checks };
}

export function PasswordStrengthMeter({ password }: { password: string }) {
  const { score, label, checks } = evaluatePasswordStrength(password);
  if (!password) return null;

  const barColors = [
    'bg-slate-300 dark:bg-slate-700',
    'bg-rose-500',
    'bg-amber-500',
    'bg-sky-500',
    'bg-emerald-500',
  ];

  const textColors = [
    'text-slate-500',
    'text-rose-600 dark:text-rose-400',
    'text-amber-600 dark:text-amber-300',
    'text-sky-600 dark:text-sky-400',
    'text-emerald-600 dark:text-emerald-400',
  ];

  return (
    <div className="mt-2 space-y-1.5">
      <div className="flex items-center justify-between text-[11px]">
        <span className="text-slate-500 dark:text-slate-400">Password strength</span>
        <span className={`font-semibold ${textColors[score]}`}>{label}</span>
      </div>
      <div className="grid grid-cols-4 gap-1">
        {[1, 2, 3, 4].map((idx) => (
          <div
            key={idx}
            className={`h-1.5 rounded-full transition-colors ${
              idx <= score ? barColors[score] : 'bg-slate-200 dark:bg-slate-800'
            }`}
          />
        ))}
      </div>
      <p className="text-[11px] text-slate-500 dark:text-slate-400">
        {!checks.length && 'Use 8+ characters · '}
        {!checks.upper && 'Add uppercase · '}
        {!checks.lower && 'Add lowercase · '}
        {!checks.number && 'Add a number · '}
        {checks.length && checks.upper && checks.lower && checks.number
          ? checks.symbol
            ? 'Meets strong security criteria'
            : 'Meets requirements (add symbol for extra strength)'
          : ''}
      </p>
    </div>
  );
}
