const DAY = 86400000;

export const fmtDate = (d) =>
  d ? new Date(d).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '—';

export const fmtDateTime = (d) =>
  d
    ? new Date(d).toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })
    : '—';

/** ₹ in lakh / crore, the way budgets are read in district offices. */
export function fmtMoney(n) {
  const v = Number(n) || 0;
  if (v >= 1e7) return `₹${(v / 1e7).toFixed(2)} cr`;
  if (v >= 1e5) return `₹${(v / 1e5).toFixed(1)} lakh`;
  return `₹${v.toLocaleString('en-IN')}`;
}

export const daysFromNow = (d) => (d ? Math.ceil((new Date(d) - new Date()) / DAY) : null);

export const toInputDate = (d) => (d ? new Date(d).toISOString().slice(0, 10) : '');

export const LABELS = {
  not_started: 'Not started',
  ongoing: 'Ongoing',
  delayed: 'Delayed',
  on_hold: 'On hold',
  completed: 'Completed',
  received: 'Received',
  in_process: 'In process',
  forwarded: 'Forwarded',
  pending: 'Pending',
  resolved: 'Resolved',
  closed: 'Closed',
  open: 'Open',
  in_progress: 'In progress',
  submitted: 'Submitted',
  acknowledged: 'Acknowledged',
  assigned: 'Assigned',
  rejected: 'Rejected',
  good: 'Good',
  fair: 'Fair',
  poor: 'Poor',
  unusable: 'Unusable',
  satisfactory: 'Satisfactory',
  needs_improvement: 'Needs improvement',
  unsatisfactory: 'Unsatisfactory',
  admin: 'District administrator',
  officer: 'Department officer',
  field: 'Field staff',
  work: 'Public work',
  programme: 'Programme',
};

export const label = (k) => LABELS[k] || (k ? k.charAt(0).toUpperCase() + k.slice(1).replace(/_/g, ' ') : '—');

/** Download rows as a CSV file (opens in Excel). */
export function downloadCSV(filename, columns, rows) {
  const esc = (v) => {
    const s = v === null || v === undefined ? '' : String(v);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const lines = [columns.map((c) => esc(c.label)).join(',')];
  rows.forEach((r) => lines.push(columns.map((c) => esc(c.csv ? c.csv(r) : r[c.key])).join(',')));
  const blob = new Blob(['\ufeff' + lines.join('\n')], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
  URL.revokeObjectURL(a.href);
}
