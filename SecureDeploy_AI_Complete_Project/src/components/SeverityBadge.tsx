import { AlertOctagon, AlertTriangle, CheckCircle2, Info, ShieldAlert } from 'lucide-react';
import type { DeploymentReadiness, HealthStatus, Severity } from '../types';

export function SeverityText({ severity }: { severity: Severity }) {
  const styles: Record<Severity, { cls: string; Icon: typeof AlertOctagon }> = {
    Critical: { cls: 'text-rose-600 dark:text-rose-400', Icon: AlertOctagon },
    High: { cls: 'text-orange-600 dark:text-orange-400', Icon: ShieldAlert },
    Medium: { cls: 'text-amber-600 dark:text-amber-300', Icon: AlertTriangle },
    Low: { cls: 'text-sky-600 dark:text-sky-300', Icon: Info },
    Informational: { cls: 'text-slate-600 dark:text-slate-400', Icon: Info },
  };
  const { cls, Icon } = styles[severity];
  return (
    <span
      className={`inline-flex items-center gap-1.5 text-xs font-semibold ${cls} whitespace-nowrap`}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{severity}</span>
    </span>
  );
}

export function HealthStatusLabel({ status }: { status: HealthStatus }) {
  if (status === 'Healthy') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
        Healthy
      </span>
    );
  }
  if (status === 'Warning') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-600 dark:text-amber-300">
        <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
        Warning
      </span>
    );
  }
  if (status === 'Critical') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-rose-600 dark:text-rose-400">
        <AlertOctagon className="h-3.5 w-3.5" aria-hidden="true" />
        Critical
      </span>
    );
  }
  return <span className="text-xs font-medium text-slate-500 dark:text-slate-400">Not Applicable</span>;
}

export function DeploymentGateBadge({ status }: { status: DeploymentReadiness }) {
  if (status === 'READY TO DEPLOY') {
    return (
      <span className="inline-flex items-center gap-2 rounded-md border border-emerald-500/40 bg-emerald-500/10 px-3 py-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300 whitespace-nowrap">
        <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
        READY TO DEPLOY
      </span>
    );
  }
  if (status === 'REVIEW BEFORE DEPLOYMENT') {
    return (
      <span className="inline-flex items-center gap-2 rounded-md border border-amber-500/40 bg-amber-500/10 px-3 py-1.5 text-xs font-semibold text-amber-700 dark:text-amber-300 whitespace-nowrap">
        <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
        REVIEW REQUIRED
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-2 rounded-md border border-rose-500/40 bg-rose-500/10 px-3 py-1.5 text-xs font-semibold text-rose-700 dark:text-rose-300 whitespace-nowrap">
      <AlertOctagon className="h-4 w-4 shrink-0" aria-hidden="true" />
      BLOCKED
    </span>
  );
}
