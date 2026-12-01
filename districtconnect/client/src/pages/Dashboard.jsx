import { Link, useNavigate } from 'react-router-dom';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { HardHat, FolderOpen, ListChecks } from 'lucide-react';
import useFetch from '../lib/useFetch';
import { useAuth } from '../context/AuthContext';
import { fmtDate, fmtDateTime, fmtMoney } from '../lib/format';
import { Empty, ErrorNote, Loading, PageHeader, ProgressBar } from '../components/ui';

const KIND = {
  project: { icon: HardHat, label: 'Work past deadline', to: (id) => `/projects/${id}` },
  action: { icon: ListChecks, label: 'Action overdue', to: (id) => `/actions?open=${id}` },
  file: { icon: FolderOpen, label: 'File overdue', to: (id) => `/files/${id}` },
};

function Stat({ title, value, sub, warn, to }) {
  const navigate = useNavigate();
  return (
    <button onClick={() => navigate(to)} className="panel flex flex-col items-start px-4 py-3.5 text-left hover:border-pine-3">
      <span className="text-sm text-muted">{title}</span>
      <span className="mt-1 text-[1.75rem] font-extrabold leading-none tabular-nums text-ink">{value}</span>
      <span className={`mt-1.5 text-xs ${warn ? 'font-semibold text-brick' : 'text-muted'}`}>{sub}</span>
    </button>
  );
}

/** One horizontal bar showing how projects are split across statuses. */
function StatusBand({ byStatus, total }) {
  const parts = [
    ['completed', 'Completed', 'bg-leaf'],
    ['ongoing', 'Ongoing', 'bg-pine-3'],
    ['not_started', 'Not started', 'bg-line'],
    ['on_hold', 'On hold', 'bg-ochre'],
    ['delayed', 'Delayed', 'bg-brick'],
  ];
  return (
    <div>
      <div className="flex h-3 overflow-hidden rounded-full bg-canvas">
        {parts.map(([k, , c]) =>
          byStatus[k] ? <div key={k} className={c} style={{ width: `${(byStatus[k] / total) * 100}%` }} title={`${k}: ${byStatus[k]}`} /> : null
        )}
      </div>
      <ul className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1.5 text-sm">
        {parts.map(([k, l, c]) => (
          <li key={k} className="flex items-center gap-2">
            <span className={`h-2.5 w-2.5 rounded-sm ${c}`} />
            <span className="flex-1 text-muted">{l}</span>
            <span className="font-semibold tabular-nums">{byStatus[k] || 0}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default function Dashboard() {
  const { user } = useAuth();
  const { data, loading, error, reload } = useFetch('/dashboard/summary');

  if (loading && !data) return <Loading />;
  if (error) return <ErrorNote message={error} onRetry={reload} />;
  const { projects, files, actions, feedback, assets, departments, attention, recentActivity } = data;
  const utilisation = projects.budgetApproved ? Math.round((projects.budgetSpent / projects.budgetApproved) * 100) : 0;
  const scope = user.role === 'admin' ? 'All departments' : user.department?.name;

  return (
    <>
      <PageHeader
        title={user.role === 'admin' ? 'District overview' : 'Department overview'}
        description={`${scope} · ${new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}`}
      />

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
        <Stat title="Works and programmes" value={projects.total} sub={`${projects.byStatus.delayed || 0} delayed`} warn={projects.byStatus.delayed} to="/projects?status=delayed" />
        <Stat title="Open files" value={files.open} sub={`${files.overdue} past due date`} warn={files.overdue} to="/files?tab=overdue" />
        <Stat title="Open actions" value={actions.open} sub={`${actions.overdue} overdue · ${actions.dueThisWeek} due this week`} warn={actions.overdue} to="/actions?tab=overdue" />
        <Stat title="Public feedback" value={feedback.open} sub="awaiting resolution" to="/feedback" />
        <Stat title="Assets" value={assets.total} sub={`${assets.dueInspection} due for inspection`} warn={assets.dueInspection} to="/assets?due=1" />
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-[1.6fr_1fr]">
        {/* The register: the single thing an officer should read first */}
        <section className="panel" aria-labelledby="attention-h">
          <div className="flex items-baseline justify-between border-b border-line px-5 py-3.5">
            <h2 id="attention-h" className="text-base font-bold">Needs attention</h2>
            <span className="text-xs text-muted">Oldest first</span>
          </div>
          {attention.length === 0 ? (
            <Empty title="Nothing is overdue">All works, files and actions in your scope are within their deadlines.</Empty>
          ) : (
            <ol>
              {attention.map((a) => {
                const k = KIND[a.kind];
                return (
                  <li key={`${a.kind}-${a.id}`} className="border-b border-line/70 last:border-b-0">
                    <Link to={k.to(a.id)} className="grid grid-cols-[4.5rem_1fr] gap-4 px-5 py-3 hover:bg-canvas/70">
                      <div className="text-right">
                        <span className={`block text-2xl font-extrabold leading-none tabular-nums ${a.daysOverdue > 14 ? 'text-brick' : 'text-ochre'}`}>
                          {a.daysOverdue}
                        </span>
                        <span className="text-[11px] text-muted">{a.daysOverdue === 1 ? 'day late' : 'days late'}</span>
                      </div>
                      <div className="min-w-0">
                        <p className="flex items-center gap-1.5 text-xs text-muted">
                          <k.icon className="h-3.5 w-3.5" aria-hidden /> {k.label}
                          {a.kind !== 'action' && <span className="font-medium text-ink/70">{a.ref}</span>}
                        </p>
                        <p className="truncate font-semibold text-ink">{a.title}</p>
                        <p className="text-xs text-muted">
                          {a.detail} · was due {fmtDate(a.dueDate)}
                        </p>
                      </div>
                    </Link>
                  </li>
                );
              })}
            </ol>
          )}
        </section>

        <div className="space-y-6">
          <section className="panel p-5">
            <h2 className="text-base font-bold">Works by status</h2>
            <div className="mt-4">{projects.total ? <StatusBand byStatus={projects.byStatus} total={projects.total} /> : <p className="text-sm text-muted">No works registered yet.</p>}</div>
          </section>
          <section className="panel p-5">
            <h2 className="text-base font-bold">Budget utilisation</h2>
            <p className="mt-3 text-sm text-muted">
              <span className="text-xl font-extrabold tabular-nums text-ink">{fmtMoney(projects.budgetSpent)}</span> spent of{' '}
              {fmtMoney(projects.budgetApproved)} approved
            </p>
            <div className="mt-3">
              <ProgressBar value={utilisation} />
            </div>
            <p className="mt-2 text-xs text-muted">Average physical progress across works: {projects.avgProgress}%</p>
          </section>
          <section className="panel p-5">
            <h2 className="text-base font-bold">Files this month</h2>
            <dl className="mt-3 grid grid-cols-2 gap-3 text-sm">
              <div>
                <dt className="text-muted">With you</dt>
                <dd className="text-xl font-extrabold tabular-nums">{files.withMe}</dd>
              </div>
              <div>
                <dt className="text-muted">Resolved</dt>
                <dd className="text-xl font-extrabold tabular-nums">{files.resolvedThisMonth}</dd>
              </div>
            </dl>
          </section>
        </div>
      </div>

      <section className="panel mt-6">
        <div className="border-b border-line px-5 py-3.5">
          <h2 className="text-base font-bold">Department progress</h2>
        </div>
        <div className="grid gap-6 p-5 lg:grid-cols-[1fr_1.2fr]">
          <div className="h-64">
            <ResponsiveContainer>
              <BarChart data={departments} margin={{ left: -20, right: 8 }}>
                <CartesianGrid vertical={false} stroke="#E6EBE8" />
                <XAxis dataKey="code" tick={{ fontSize: 12, fill: '#5B6B66' }} axisLine={false} tickLine={false} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 12, fill: '#5B6B66' }} axisLine={false} tickLine={false} unit="%" />
                <Tooltip
                  cursor={{ fill: '#E3ECE8' }}
                  formatter={(v) => [`${v}%`, 'Average progress']}
                  labelFormatter={(code) => departments.find((d) => d.code === code)?.name}
                />
                <Bar dataKey="avgProgress" fill="#2E5C50" radius={[3, 3, 0, 0]} maxBarSize={36} />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="table-wrap border-0">
            <table className="table">
              <thead>
                <tr>
                  <th>Department</th>
                  <th className="text-right">Works</th>
                  <th className="text-right">Delayed</th>
                  <th className="text-right">Open actions</th>
                  <th className="text-right">Overdue</th>
                </tr>
              </thead>
              <tbody>
                {departments.map((d) => (
                  <tr key={d._id}>
                    <td>
                      <span className="font-medium">{d.name}</span>
                    </td>
                    <td className="text-right tabular-nums">{d.projects}</td>
                    <td className={`text-right tabular-nums ${d.delayed ? 'font-bold text-brick' : ''}`}>{d.delayed}</td>
                    <td className="text-right tabular-nums">{d.openActions}</td>
                    <td className={`text-right tabular-nums ${d.overdueActions ? 'font-bold text-brick' : ''}`}>{d.overdueActions}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {recentActivity?.length > 0 && (
        <section className="panel mt-6">
          <div className="border-b border-line px-5 py-3.5">
            <h2 className="text-base font-bold">{user.role === 'admin' ? 'Recent activity' : 'Your recent activity'}</h2>
          </div>
          <ul className="divide-y divide-line/70">
            {recentActivity.map((a) => (
              <li key={a._id} className="flex flex-wrap justify-between gap-2 px-5 py-2.5 text-sm">
                <span>
                  <span className="font-medium">{a.userName}</span> <span className="text-muted">{a.action.replace(/_/g, ' ')}</span> {a.details}
                </span>
                <span className="text-xs text-muted">{fmtDateTime(a.createdAt)}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
