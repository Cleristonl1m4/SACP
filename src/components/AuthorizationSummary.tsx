import { History } from 'lucide-react';
import type { OrderItemWithAuthorizations } from '@/lib/types';
import { formatPercent } from '@/lib/format';
import { Badge, Card } from '@/components/ui';

interface Props {
  items: OrderItemWithAuthorizations[];
}

export default function AuthorizationSummary({ items }: Props) {
  const withAuth = items.filter((i) => i.authorizations.length > 0);
  if (withAuth.length === 0) return null;

  return (
    <section className="mt-8" aria-labelledby="summary-title">
      <h3 id="summary-title" className="flex items-center gap-2 text-sm font-bold">
        <History className="h-4 w-4 text-accent" aria-hidden />
        Autorizações atuais
      </h3>
      <Card className="mt-2 p-0 sm:p-0">
        <ul className="divide-y divide-line">
          {withAuth.map((item) => {
            const latest = item.authorizations[0];
            return (
              <li key={item.id} className="flex items-center justify-between gap-3 px-4 py-3">
                <div className="min-w-0">
                  <p className="text-xs font-medium text-ink-muted">Linha {item.line_number}</p>
                  <p className="line-clamp-2 break-words text-sm">{item.description}</p>
                </div>
                <Badge variant="success" className="shrink-0">
                  {formatPercent(latest.authorized_percentage)}%
                </Badge>
              </li>
            );
          })}
        </ul>
      </Card>
    </section>
  );
}
