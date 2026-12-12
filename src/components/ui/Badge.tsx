import type { ReactNode } from 'react';
import { cx } from './cx';

export type BadgeVariant = 'success' | 'danger' | 'warning' | 'info' | 'neutral';

const variants: Record<BadgeVariant, string> = {
  success: 'border-ok/50 bg-ok/15 text-ok',
  danger: 'border-bad/50 bg-bad/15 text-bad',
  warning: 'border-warn/50 bg-warn/15 text-warn',
  info: 'border-info/50 bg-info/15 text-info',
  neutral: 'border-line-strong bg-surface-raised text-ink-muted',
};

interface Props {
  variant?: BadgeVariant;
  className?: string;
  children: ReactNode;
}

export default function Badge({ variant = 'neutral', className, children }: Props) {
  return (
    <span
      className={cx(
        'inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-bold',
        variants[variant],
        className,
      )}
    >
      {children}
    </span>
  );
}
