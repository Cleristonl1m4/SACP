import { useEffect, useState, type ReactNode } from 'react';
import {
  Building2,
  CircleCheck,
  Clock,
  Coins,
  FileX,
  Layers,
  Package,
  Percent,
  ShoppingCart,
  Tag,
  User,
  type LucideIcon,
} from 'lucide-react';
import { Alert, Button, EmptyState, LoadingState } from '@/components/ui';
import { formatCurrency, formatDate, formatPercent, formatQuantity } from '@/lib/format';
import { formatReportDateTime } from '@/lib/report';
import {
  fetchPublicCommission,
  tokenFromHash,
  type PublicCommission,
  type PublicCommissionResult,
} from '@/lib/publicCommission';

type State = { status: 'loading' } | PublicCommissionResult;

/** Linha autorizada aberta pelo link do acompanhamento no Cigam, sem login. */
export default function PublicCommissionScreen() {
  const [state, setState] = useState<State>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);

  // Outro link colado na mesma aba só troca o fragmento (#): recarrega a linha.
  useEffect(() => {
    const reload = () => setAttempt((value) => value + 1);
    window.addEventListener('hashchange', reload);
    return () => window.removeEventListener('hashchange', reload);
  }, []);

  useEffect(() => {
    const token = tokenFromHash(window.location.hash);
    if (!token) {
      setState({ status: 'not_found' });
      return;
    }
    let active = true;
    setState({ status: 'loading' });
    void fetchPublicCommission(token).then((result) => {
      if (active) setState(result);
    });
    return () => {
      active = false;
    };
  }, [attempt]);

  return (
    <div className="relative flex min-h-dvh flex-col overflow-x-hidden bg-page text-ink">
      {/* Fundo decorativo (ondas suaves), atrás do conteúdo. */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(120%_80%_at_100%_100%,#164f82_0%,transparent_55%),radial-gradient(90%_60%_at_0%_100%,#10416f_0%,transparent_60%)]"
      />

      <header className="relative border-b border-line/70 bg-page/80 backdrop-blur">
        <div className="mx-auto flex w-full max-w-4xl items-center gap-3 px-4 py-3 sm:gap-5 sm:px-6 sm:py-4">
          <p className="text-2xl font-extrabold tracking-tight sm:text-3xl">REPTEC</p>
          <span className="h-7 w-px shrink-0 bg-line-strong/70" aria-hidden />
          <p className="flex min-w-0 items-center gap-2 text-sm font-semibold sm:text-base">
            <CircleCheck className="h-5 w-5 shrink-0 text-ok sm:h-6 sm:w-6" aria-hidden />
            <span className="truncate">Comissão autorizada</span>
          </p>
        </div>
      </header>

      <main className="relative mx-auto w-full max-w-4xl flex-1 px-3 py-5 sm:px-6 sm:py-10">
        {state.status === 'loading' && <LoadingState label="Carregando a comissão…" />}

        {state.status === 'not_found' && (
          <EmptyState
            icon={<FileX className="h-9 w-9" />}
            title="Link inválido ou indisponível"
            description="Confira se o endereço foi aberto completo, a partir do acompanhamento do pedido no Cigam."
          />
        )}

        {(state.status === 'error' || state.status === 'rate_limited') && (
          <div className="space-y-3">
            <Alert variant="danger" title="Não foi possível carregar a comissão">
              {state.status === 'rate_limited'
                ? 'Muitas consultas em pouco tempo. Aguarde alguns minutos e tente novamente.'
                : 'Serviço temporariamente indisponível. Tente novamente em instantes.'}
            </Alert>
            <Button
              variant="secondary"
              className="w-full sm:w-auto"
              onClick={() => setAttempt((value) => value + 1)}
            >
              Tentar novamente
            </Button>
          </div>
        )}

        {state.status === 'ok' && state.data.supersededAt && (
          <Alert variant="warning" className="mb-4" title="Comissão substituída">
            Este link mostra a comissão como foi autorizada naquela data. Ela foi alterada em{' '}
            {formatReportDateTime(state.data.supersededAt)}; o valor vigente está no acompanhamento mais recente do item.
          </Alert>
        )}

        {state.status === 'ok' && <CommissionCard data={state.data} />}
      </main>
    </div>
  );
}

function CommissionCard({ data }: { data: PublicCommission }) {
  return (
    <article className="overflow-hidden rounded-card border border-line-strong/40 bg-slate-50 text-slate-900 shadow-[0_1.5rem_3rem_rgb(0_0_0/35%)]">
      <h1 className="sr-only">
        Comissão do pedido {data.orderNumber}, item {data.itemSequence}
      </h1>

      {/* Cabeçalho: pedido e percentual autorizado. */}
      <div className="flex flex-wrap items-center justify-between gap-4 bg-gradient-to-r from-[#0b3a6e] to-[#0b315b] px-4 py-4 text-white sm:px-7 sm:py-5">
        <div className="flex min-w-0 items-center gap-3 sm:gap-4">
          <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-[#1d5fa8] shadow-card sm:h-16 sm:w-16">
            <ShoppingCart className="h-6 w-6 sm:h-8 sm:w-8" aria-hidden />
          </span>
          <div className="min-w-0">
            <p className="break-words text-xl font-extrabold leading-tight sm:text-3xl">Pedido #{data.orderNumber}</p>
            <p className="mt-0.5 text-sm text-white/80 sm:text-base">Emissão: {formatDate(data.orderDate)}</p>
          </div>
        </div>
        <div className="flex w-full flex-col items-center rounded-2xl bg-emerald-700 px-5 py-2.5 text-center shadow-card sm:w-auto sm:min-w-44">
          <p className="flex items-center gap-1.5 text-xl font-extrabold sm:text-2xl">
            <Coins className="h-5 w-5" aria-hidden />
            {formatPercent(data.percent)}%
          </p>
          <p className="text-xs text-white/90 sm:text-sm">Comissão autorizada</p>
        </div>
      </div>

      {/* Cliente e representante. */}
      <div className="grid border-b border-slate-200 bg-slate-100 sm:grid-cols-2">
        <Party icon={Building2} label="Cliente" name={data.customerName} code={data.customerCode} />
        <Party
          icon={User}
          label="Representante"
          name={data.representativeName}
          code={data.representativeCode}
          className="border-t border-slate-200 sm:border-l sm:border-t-0"
        />
      </div>

      <div className="space-y-3 p-3 sm:space-y-4 sm:p-6">
        {/* Item. */}
        <section className="flex overflow-hidden rounded-2xl bg-white shadow-[0_0.25rem_0.9rem_rgb(15_23_42/10%)]">
          <div className="flex w-20 shrink-0 flex-col items-center justify-center gap-1.5 bg-sky-50 px-2 py-3 text-[#1d5fa8] sm:w-24">
            <Package className="h-7 w-7" aria-hidden />
            <span className="text-sm font-bold">Item {data.itemSequence}</span>
          </div>
          <div className="min-w-0 flex-1 px-3 py-3 sm:px-5">
            <p className="break-words font-bold uppercase leading-snug sm:text-lg">{data.materialDescription}</p>
            <dl className="mt-1.5 flex flex-wrap gap-x-4 gap-y-0.5 text-sm text-slate-600">
              <div className="flex min-w-0 gap-1">
                <dt>Código:</dt>
                <dd className="break-all font-semibold text-slate-900">{data.materialCode || '—'}</dd>
              </div>
              <div className="flex min-w-0 gap-1">
                <dt>Especificador:</dt>
                <dd className="break-all font-semibold text-slate-900">{data.specification || '—'}</dd>
              </div>
            </dl>
          </div>
        </section>

        {/* Valores. */}
        <div className="grid gap-3 sm:grid-cols-2 sm:gap-4">
          <Figure icon={Layers} label="Quantidade" value={`${formatQuantity(data.quantity)} un.`} />
          <Figure
            icon={Tag}
            label="Total do item"
            value={formatCurrency(data.itemTotal)}
            valueClassName="text-orange-700"
          />
          {data.previousPercent !== null && (
            <Figure
              icon={Percent}
              label="Percentual anterior"
              value={`${formatPercent(data.previousPercent)}%`}
              className="sm:col-span-2"
            />
          )}
        </div>

        <p className="flex items-start gap-2 border-t border-slate-200 pt-3 text-sm text-slate-700 sm:pt-4 sm:text-base">
          <Clock className="mt-0.5 h-5 w-5 shrink-0 text-[#1d5fa8]" aria-hidden />
          <span className="min-w-0 break-words">
            Lançada por {data.responsibleName} em {formatReportDateTime(data.confirmedAt)}
          </span>
        </p>
      </div>
    </article>
  );
}

function IconTile({ icon: Icon }: { icon: LucideIcon }) {
  return (
    <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-sky-100/70 text-[#1d5fa8]">
      <Icon className="h-6 w-6" aria-hidden />
    </span>
  );
}

function Party({
  icon,
  label,
  name,
  code,
  className = '',
}: {
  icon: LucideIcon;
  label: string;
  name: string;
  code: string;
  className?: string;
}) {
  return (
    <div className={`flex min-w-0 items-start gap-3 px-4 py-4 sm:px-7 ${className}`}>
      <IconTile icon={icon} />
      <div className="min-w-0">
        <p className="text-sm text-slate-600">{label}</p>
        <p className="break-words font-bold uppercase leading-snug">{name}</p>
        <p className="text-sm text-slate-600">Cód. {code}</p>
      </div>
    </div>
  );
}

function Figure({
  icon,
  label,
  value,
  valueClassName = '',
  className = '',
}: {
  icon: LucideIcon;
  label: string;
  value: ReactNode;
  valueClassName?: string;
  className?: string;
}) {
  return (
    <div className={`flex min-w-0 items-center gap-3 rounded-2xl bg-white px-4 py-3 shadow-[0_0.25rem_0.9rem_rgb(15_23_42/10%)] sm:px-5 ${className}`}>
      <IconTile icon={icon} />
      <div className="min-w-0">
        <p className="text-sm text-slate-600">{label}</p>
        <p className={`break-words text-xl font-bold ${valueClassName}`}>{value}</p>
      </div>
    </div>
  );
}
