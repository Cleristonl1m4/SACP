import type { HTMLAttributes } from 'react';
import { cx } from './cx';

interface Props extends HTMLAttributes<HTMLDivElement> {
  raised?: boolean;
}

export default function Card({ raised = false, className, ...rest }: Props) {
  return (
    <div
      className={cx(
        'rounded-card border border-line p-4 shadow-card sm:p-5',
        raised ? 'bg-surface-raised' : 'bg-surface',
        className,
      )}
      {...rest}
    />
  );
}
