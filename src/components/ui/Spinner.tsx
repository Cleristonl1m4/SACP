import { Loader2 } from 'lucide-react';
import { cx } from './cx';

interface Props {
  className?: string;
}

/** Indicador decorativo; o texto de status deve acompanhar o uso. */
export default function Spinner({ className }: Props) {
  return <Loader2 className={cx('h-4 w-4 animate-spin', className)} aria-hidden />;
}
