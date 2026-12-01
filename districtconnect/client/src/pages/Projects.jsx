import { useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Plus, Search } from 'lucide-react';
import useFetch from '../lib/useFetch';
import { useAuth } from '../context/AuthContext';
import { useDepartments, BLOCKS } from '../lib/lookups';
import { fmtMoney } from '../lib/format';
import ProjectForm from '../components/ProjectForm';
import { Button, DueText, Empty, ErrorNote, Input, Loading, PageHeader, ProgressBar, Select, StatusBadge } from '../components/ui';

export default function Projects() {
  const { can } = useAuth();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const departments = useDepartments();
  const [q, setQ] = useState('');
  const [creating, setCreating] = useState(false);

  const status = params.get('status') || '';
  const type = params.get('type') || '';
  const department = params.get('department') || '';
  const block = params.get('block') || '';
  const url = `/projects?${new URLSearchParams({ status, type, department, block }).toString()}`;
  const { data, loading, error, reload } = useFetch(url, []);

  const setParam = (k) => (e) => {
    const next = new URLSearchParams(params);
    e.target.value ? next.set(k, e.target.value) : next.delete(k);
    setParams(next, { replace: true });
  };

  const rows = useMemo(() => {
    const s = q.trim().toLowerCase();
    if (!s) return data || [];
    return (data || []).filter((p) =>
      [p.title, p.code, p.scheme, p.location?.village, p.officer?.name].some((v) => v?.toLowerCase().includes(s))
    );
  }, [data, q]);

  return (
    <>
      <PageHeader
        title="Works and programmes"
        description="Public works and government programmes with budget, timeline and physical progress."
        actions={
          can('admin', 'officer') && (
            <Button onClick={() => setCreating(true)}>
              <Plus className="h-4 w-4" /> Register work or programme
            </Button>
          )
        }
      />

      <div className="mb-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
        <div className="relative lg:col-span-2">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-muted" />
          <Input placeholder="Search title, code, scheme, village or officer" value={q} onChange={(e) => setQ(e.target.value)} style={{ paddingLeft: '2.25rem' }} aria-label="Search" />
        </div>
        <Select value={status} onChange={setParam('status')} aria-label="Status">
          <option value="">Any status</option>
          <option value="not_started">Not started</option>
          <option value="ongoing">Ongoing</option>
          <option value="delayed">Delayed</option>
          <option value="on_hold">On hold</option>
          <option value="completed">Completed</option>
        </Select>
        <Select value={block} onChange={setParam('block')} aria-label="Block">
          <option value="">Any block</option>
          {BLOCKS.map((b) => <option key={b}>{b}</option>)}
        </Select>
        {can('admin') ? (
          <Select value={department} onChange={setParam('department')} aria-label="Department">
            <option value="">All departments</option>
            {departments.map((d) => <option key={d._id} value={d._id}>{d.name}</option>)}
          </Select>
        ) : (
          <Select value={type} onChange={setParam('type')} aria-label="Type">
            <option value="">Works and programmes</option>
            <option value="work">Public works</option>
            <option value="programme">Programmes</option>
          </Select>
        )}
      </div>

      <ErrorNote message={error} onRetry={reload} />
      {loading ? (
        <Loading />
      ) : (
        <div className="table-wrap">
          {rows.length === 0 ? (
            <Empty title="No works match these filters">Clear a filter or register a new work.</Empty>
          ) : (
            <table className="table">
              <thead>
                <tr>
                  <th>Work / programme</th>
                  <th>Department</th>
                  <th>Location</th>
                  <th className="w-40">Progress</th>
                  <th className="text-right">Budget</th>
                  <th>Completion</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((p) => (
                  <tr key={p._id} className="clickable" onClick={() => navigate(`/projects/${p._id}`)}>
                    <td className="max-w-[320px]">
                      <a href={`/projects/${p._id}`} onClick={(e) => e.preventDefault()} className="font-semibold text-ink hover:underline">
                        {p.title}
                      </a>
                      <div className="text-xs text-muted">
                        {p.code}
                        {p.scheme && ` · ${p.scheme}`}
                      </div>
                    </td>
                    <td className="whitespace-nowrap">{p.department?.code}</td>
                    <td className="whitespace-nowrap">
                      {p.location?.block || '—'}
                      {p.location?.village && <div className="text-xs text-muted">{p.location.village}</div>}
                    </td>
                    <td><ProgressBar value={p.progress} status={p.status} /></td>
                    <td className="whitespace-nowrap text-right tabular-nums">
                      {fmtMoney(p.budget?.approved)}
                      <div className="text-xs text-muted">{fmtMoney(p.budget?.spent)} spent</div>
                    </td>
                    <td className="whitespace-nowrap text-sm"><DueText date={p.endDate} done={p.status === 'completed'} /></td>
                    <td><StatusBadge status={p.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}
      <ProjectForm open={creating} onClose={() => setCreating(false)} onSaved={(p) => navigate(`/projects/${p._id}`)} />
    </>
  );
}
