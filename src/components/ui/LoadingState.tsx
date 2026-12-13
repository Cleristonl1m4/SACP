import Spinner from './Spinner';

export default function LoadingState({ label }: { label: string }) {
  return (
    <div
      role="status"
      aria-busy="true"
      className="flex items-center justify-center gap-2 py-16 text-sm text-ink-muted"
    >
      <Spinner className="h-5 w-5 text-accent" />
      <span>{label}</span>
    </div>
  );
}
