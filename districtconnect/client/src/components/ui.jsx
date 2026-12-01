import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { X, Loader2, CheckCircle2, AlertCircle } from 'lucide-react';
import { daysFromNow, fmtDate, label } from '../lib/format';

const cx = (...c) => c.filter(Boolean).join(' ');

export function Button({ variant = 'primary', size = 'md', loading, className, children, ...props }) {
  const base =
    'inline-flex items-center justify-center gap-2 rounded-md font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-60';
  const sizes = { sm: 'px-2.5 py-1.5 text-xs', md: 'px-3.5 py-2 text-sm' };
  const variants = {
    primary: 'bg-pine text-white hover:bg-pine-2',
    secondary: 'border border-line bg-white text-ink hover:bg-canvas',
    danger: 'bg-brick text-white hover:bg-brick/90',
    ghost: 'text-pine hover:bg-pine-soft',
  };
  return (
    <button className={cx(base, sizes[size], variants[variant], className)} disabled={loading || props.disabled} {...props}>
      {loading && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
      {children}
    </button>
  );
}

export function Field({ label: text, hint, required, children, className }) {
  return (
    <label className={cx('block', className)}>
      <span className="mb-1 block text-sm font-medium text-ink">
        {text}
        {required && <span className="text-brick"> *</span>}
      </span>
      {children}
      {hint && <span className="mt-1 block text-xs text-muted">{hint}</span>}
    </label>
  );
}

export const Input = (p) => <input className="input" {...p} />;
export const Textarea = (p) => <textarea className="input min-h-[88px]" {...p} />;
export const Select = ({ children, ...p }) => (
  <select className="input pr-8" {...p}>
    {children}
  </select>
);

export function Modal({ open, onClose, title, children, footer, wide }) {
  const ref = useRef(null);
  useEffect(() => {
    if (!open) return;
    const onKey = (e) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    ref.current?.querySelector('input,select,textarea,button')?.focus();
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-ink/40 p-4 sm:p-8" onMouseDown={onClose}>
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={cx('w-full rounded-lg bg-white shadow-xl', wide ? 'max-w-3xl' : 'max-w-lg')}
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-line px-5 py-3.5">
          <h2 className="text-base font-bold">{title}</h2>
          <button onClick={onClose} className="rounded p-1 text-muted hover:bg-canvas" aria-label="Close">
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="px-5 py-4">{children}</div>
        {footer && <div className="flex justify-end gap-2 border-t border-line px-5 py-3">{footer}</div>}
      </div>
    </div>
  );
}

const TONES = {
  neutral: 'bg-canvas text-muted ring-line',
  blue: 'bg-river-soft text-river ring-river/20',
  amber: 'bg-ochre-soft text-ochre ring-ochre/25',
  red: 'bg-brick-soft text-brick ring-brick/20',
  green: 'bg-leaf-soft text-leaf ring-leaf/20',
  pine: 'bg-pine-soft text-pine ring-pine/20',
};

export const Badge = ({ tone = 'neutral', children, className }) => (
  <span className={cx('inline-flex items-center whitespace-nowrap rounded px-1.5 py-0.5 text-xs font-semibold ring-1 ring-inset', TONES[tone], className)}>
    {children}
  </span>
);

const STATUS_TONE = {
  not_started: 'neutral', ongoing: 'blue', delayed: 'red', on_hold: 'amber', completed: 'green',
  received: 'neutral', in_process: 'blue', forwarded: 'pine', pending: 'amber', resolved: 'green', closed: 'green',
  open: 'amber', in_progress: 'blue',
  submitted: 'neutral', acknowledged: 'blue', assigned: 'pine', rejected: 'red',
  good: 'green', fair: 'blue', poor: 'amber', unusable: 'red',
  satisfactory: 'green', needs_improvement: 'amber', unsatisfactory: 'red',
};
export const StatusBadge = ({ status }) => <Badge tone={STATUS_TONE[status] || 'neutral'}>{label(status)}</Badge>;

const PRIORITY_TONE = { low: 'neutral', medium: 'blue', high: 'amber', urgent: 'red', critical: 'red' };
export const PriorityBadge = ({ priority }) => <Badge tone={PRIORITY_TONE[priority]}>{label(priority)}</Badge>;

export function ProgressBar({ value = 0, status }) {
  const color = status === 'delayed' ? 'bg-brick' : value >= 100 ? 'bg-leaf' : 'bg-pine-3';
  return (
    <div className="flex items-center gap-2">
      <div className="h-1.5 w-full min-w-[60px] overflow-hidden rounded-full bg-line" role="progressbar" aria-valuenow={value} aria-valuemin={0} aria-valuemax={100}>
        <div className={cx('h-full rounded-full', color)} style={{ width: `${Math.min(100, value)}%` }} />
      </div>
      <span className="w-9 shrink-0 text-right text-xs font-semibold tabular-nums text-muted">{value}%</span>
    </div>
  );
}

/** "Overdue 5 days" / "Due in 3 days" / plain date. */
export function DueText({ date, done }) {
  if (!date) return <span className="text-muted">—</span>;
  const days = daysFromNow(date);
  if (done || days > 7) return <span>{fmtDate(date)}</span>;
  if (days < 0)
    return (
      <span className="font-semibold text-brick" title={fmtDate(date)}>
        Overdue {Math.abs(days)} {Math.abs(days) === 1 ? 'day' : 'days'}
      </span>
    );
  return (
    <span className="font-semibold text-ochre" title={fmtDate(date)}>
      {days === 0 ? 'Due today' : `Due in ${days} ${days === 1 ? 'day' : 'days'}`}
    </span>
  );
}

export function PageHeader({ title, description, actions, back }) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div className="min-w-0">
        {back}
        <h1 className="text-[1.6rem] font-extrabold leading-tight tracking-[-0.01em] text-ink">{title}</h1>
        {description && <p className="mt-1 max-w-2xl text-sm text-muted">{description}</p>}
      </div>
      {actions && <div className="no-print flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

export function Empty({ title, children, action }) {
  return (
    <div className="px-6 py-12 text-center">
      <p className="font-semibold text-ink">{title}</p>
      {children && <p className="mx-auto mt-1 max-w-sm text-sm text-muted">{children}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export const Loading = ({ text = 'Loading…' }) => (
  <div className="flex items-center justify-center gap-2 py-16 text-sm text-muted">
    <Loader2 className="h-4 w-4 animate-spin" /> {text}
  </div>
);

export const ErrorNote = ({ message, onRetry }) =>
  message ? (
    <div className="flex items-start gap-2 rounded-md border border-brick/30 bg-brick-soft px-3 py-2.5 text-sm text-brick" role="alert">
      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
      <span className="flex-1">{message}</span>
      {onRetry && (
        <button className="font-semibold underline" onClick={onRetry}>
          Try again
        </button>
      )}
    </div>
  ) : null;

export function Tabs({ tabs, value, onChange }) {
  return (
    <div className="mb-4 flex gap-1 overflow-x-auto border-b border-line" role="tablist">
      {tabs.map((t) => (
        <button
          key={t.value}
          role="tab"
          aria-selected={value === t.value}
          onClick={() => onChange(t.value)}
          className={cx(
            '-mb-px whitespace-nowrap border-b-2 px-3 py-2 text-sm font-semibold',
            value === t.value ? 'border-pine text-pine' : 'border-transparent text-muted hover:text-ink'
          )}
        >
          {t.label}
          {t.count !== undefined && <span className="ml-1.5 rounded bg-canvas px-1.5 text-xs tabular-nums">{t.count}</span>}
        </button>
      ))}
    </div>
  );
}

export function Detail({ label: l, children }) {
  return (
    <div>
      <dt className="text-xs font-medium text-muted">{l}</dt>
      <dd className="mt-0.5 text-sm text-ink">{children || '—'}</dd>
    </div>
  );
}

/* ---------- Toasts ---------- */
const ToastCtx = createContext(() => {});
export function ToastProvider({ children }) {
  const [items, setItems] = useState([]);
  const push = useCallback((message, tone = 'success') => {
    const id = Math.random();
    setItems((x) => [...x, { id, message, tone }]);
    setTimeout(() => setItems((x) => x.filter((i) => i.id !== id)), 3500);
  }, []);
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div className="pointer-events-none fixed bottom-4 right-4 z-[60] flex flex-col gap-2" aria-live="polite">
        {items.map((t) => (
          <div
            key={t.id}
            className={cx(
              'pointer-events-auto flex items-center gap-2 rounded-md px-4 py-2.5 text-sm font-medium text-white shadow-lg',
              t.tone === 'error' ? 'bg-brick' : 'bg-pine'
            )}
          >
            {t.tone === 'error' ? <AlertCircle className="h-4 w-4" /> : <CheckCircle2 className="h-4 w-4" />}
            {t.message}
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  );
}
export const useToast = () => useContext(ToastCtx);
