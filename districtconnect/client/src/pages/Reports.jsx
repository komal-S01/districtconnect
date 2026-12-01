import { useState } from 'react';
import { Download, Printer } from 'lucide-react';
import useFetch from '../lib/useFetch';
import { downloadCSV, fmtDate, fmtMoney } from '../lib/format';
import { Button, Empty, ErrorNote, Loading, PageHeader, PriorityBadge, ProgressBar, Tabs } from '../components/ui';

const REPORTS = {
  performance: {
    title: 'Department performance',
    url: '/reports/department-performance',
    columns: [
      { key: 'department', label: 'Department' },
      { key: 'projects', label: 'Works', num: true },
      { key: 'completed', label: 'Completed', num: true },
      { key: 'delayed', label: 'Delayed', num: true, warn: true },
      { key: 'avgProgress', label: 'Avg progress %', render: (r) => <ProgressBar value={r.avgProgress} /> },
      { key: 'budgetApproved', label: 'Approved (₹)', num: true, render: (r) => fmtMoney(r.budgetApproved) },
      { key: 'budgetSpent', label: 'Spent (₹)', num: true, render: (r) => fmtMoney(r.budgetSpent) },
      { key: 'openFiles', label: 'Open files', num: true },
      { key: 'overdueFiles', label: 'Overdue files', num: true, warn: true },
      { key: 'actionsOverdue', label: 'Overdue actions', num: true, warn: true },
      { key: 'onTimeRate', label: 'Actions on time %', num: true, render: (r) => (r.onTimeRate === null ? '—' : `${r.onTimeRate}%`) },
    ],
  },
  pending: {
    title: 'Pending actions by officer',
    url: '/reports/pending-actions',
    columns: [
      { key: 'officer', label: 'Officer' },
      { key: 'designation', label: 'Designation' },
      { key: 'department', label: 'Department' },
      { key: 'open', label: 'Open', num: true },
      { key: 'overdue', label: 'Overdue', num: true, warn: true },
      { key: 'maxDaysOverdue', label: 'Oldest overdue (days)', num: true, warn: true },
    ],
  },
  delayed: {
    title: 'Delayed works',
    url: '/reports/delayed-projects',
    columns: [
      { key: 'code', label: 'Code' },
      { key: 'title', label: 'Work' },
      { key: 'department', label: 'Dept', csv: (r) => r.department?.code, render: (r) => r.department?.code },
      { key: 'officer', label: 'Officer', csv: (r) => r.officer?.name, render: (r) => r.officer?.name || '—' },
      { key: 'progress', label: 'Progress %', num: true },
      { key: 'endDate', label: 'Target date', csv: (r) => fmtDate(r.endDate), render: (r) => fmtDate(r.endDate) },
      { key: 'daysDelayed', label: 'Days delayed', num: true, warn: true },
    ],
  },
  files: {
    title: 'Files past due date',
    url: '/reports/overdue-files',
    columns: [
      { key: 'fileNo', label: 'File no.' },
      { key: 'subject', label: 'Subject' },
      { key: 'priority', label: 'Priority', render: (r) => <PriorityBadge priority={r.priority} /> },
      { key: 'currentOfficer', label: 'With', csv: (r) => r.currentOfficer?.name, render: (r) => r.currentOfficer?.name || '—' },
      { key: 'dueDate', label: 'Due', csv: (r) => fmtDate(r.dueDate), render: (r) => fmtDate(r.dueDate) },
      { key: 'daysOverdue', label: 'Days overdue', num: true, warn: true },
    ],
  },
};

export default function Reports() {
  const [tab, setTab] = useState('performance');
  const report = REPORTS[tab];
  const { data, loading, error, reload } = useFetch(report.url, []);
  const rows = data || [];

  return (
    <>
      <PageHeader
        title="Reports"
        description={`Generated ${new Date().toLocaleString('en-IN')}. Download as CSV to open in Excel, or print.`}
        actions={
          <>
            <Button variant="secondary" onClick={() => window.print()}><Printer className="h-4 w-4" /> Print</Button>
            <Button onClick={() => downloadCSV(`${tab}-${new Date().toISOString().slice(0, 10)}.csv`, report.columns, rows)} disabled={!rows.length}>
              <Download className="h-4 w-4" /> Download CSV
            </Button>
          </>
        }
      />
      <div className="no-print">
        <Tabs value={tab} onChange={setTab} tabs={Object.entries(REPORTS).map(([k, r]) => ({ value: k, label: r.title }))} />
      </div>
      <h2 className="mb-3 hidden text-lg font-bold print:block">{report.title}</h2>
      <ErrorNote message={error} onRetry={reload} />
      {loading ? <Loading /> : (
        <div className="table-wrap">
          {rows.length === 0 ? <Empty title="Nothing to report">No records match this report right now.</Empty> : (
            <table className="table">
              <thead>
                <tr>{report.columns.map((c) => <th key={c.key} className={c.num ? 'text-right' : ''}>{c.label}</th>)}</tr>
              </thead>
              <tbody>
                {rows.map((r, i) => (
                  <tr key={r._id || r.code || i}>
                    {report.columns.map((c) => {
                      const v = c.render ? c.render(r) : r[c.key];
                      return (
                        <td key={c.key} className={`${c.num ? 'whitespace-nowrap text-right tabular-nums' : ''} ${c.key === 'department' || c.key === 'title' || c.key === 'subject' ? 'min-w-[200px]' : ''} ${c.warn && Number(r[c.key]) > 0 ? 'font-bold text-brick' : ''} ${c.key === 'avgProgress' ? 'min-w-[140px]' : ''}`}>
                          {v ?? '—'}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}
    </>
  );
}
