import { IconWarning } from './Icons';

export function Loading({ label = 'Caricamento…' }: { label?: string }) {
  return (
    <div className="loading" role="status">
      <span className="spinner" aria-hidden />
      {label}
    </div>
  );
}

export function ErrorBox({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="error-box" role="alert">
      <IconWarning />
      <div>
        <strong>Si è verificato un problema</strong>
        <p>{message}</p>
        {onRetry && <button className="btn btn-small" onClick={onRetry}>Riprova</button>}
      </div>
    </div>
  );
}

export function Empty({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <div className="empty">
      <strong>{title}</strong>
      {children && <div>{children}</div>}
    </div>
  );
}
