import type { ReactNode } from 'react';
import { AlertTriangle, CheckCircle2, Info, XCircle } from 'lucide-react';
import { cx } from './cx';

export type AlertVariant = 'success' | 'danger' | 'warning' | 'info';

const borders: Record<AlertVariant, string> = {
  success: 'border-l-ok',
  danger: 'border-l-bad',
  warning: 'border-l-warn',
  info: 'border-l-info',
};

const iconStyles: Record<AlertVariant, string> = {
  success: 'text-ok',
  danger: 'text-bad',
  warning: 'text-warn',
  info: 'text-info',
};

const icons = {
  success: CheckCircle2,
  danger: XCircle,
  warning: AlertTriangle,
  info: Info,
} as const;

interface Props {
  variant: AlertVariant;
  id?: string;
  className?: string;
  title?: string;
  action?: ReactNode;
  children: ReactNode;
}

/** Erro e aviso usam role alert; sucesso e info usam role status. */
export default function Alert({ variant, id, className, title, action, children }: Props) {
  const Icon = icons[variant];
  const role = variant === 'danger' || variant === 'warning' ? 'alert' : 'status';
  return (
    <div
      id={id}
      role={role}
      className={cx(
        'flex flex-wrap items-start gap-3 rounded-control border border-l-4 border-line bg-surface-raised px-4 py-3 text-sm text-ink shadow-alert',
        borders[variant],
        className,
      )}
    >
      <Icon className={cx('mt-0.5 h-4 w-4 shrink-0', iconStyles[variant])} aria-hidden />
      <div className="min-w-0 flex-1">
        {title && <p className="font-bold">{title}</p>}
        <div>{children}</div>
      </div>
      {action}
    </div>
  );
}
