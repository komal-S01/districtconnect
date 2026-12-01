import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ExternalLink, Search } from 'lucide-react';
import useFetch from '../lib/useFetch';
import api, { errMsg } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { useDirectory } from '../lib/lookups';
import { fmtDate, fmtDateTime, label, toInputDate } from '../lib/format';
import { AttachmentList } from '../components/Attachments';
import { Button, Detail, Empty, ErrorNote, Field, Input, Loading, Modal, PageHeader, Select, StatusBadge, Tabs, Textarea, useToast } from '../components/ui';

const NEXT = {
  submitted: ['acknowledged', 'assigned', 'rejected'],
  acknowledged: ['assigned', 'resolved', 'rejected'],
  assigned: ['resolved', 'rejected'],
  resolved: ['acknowledged'],
  rejected: ['acknowledged'],
};
const VERB = { acknowledged: 'Acknowledge', assigned: 'Assign to officer', resolved: 'Mark resolved', rejected: 'Reject' };

function FeedbackDetail({ id, onClose, onChanged }) {
  const toast = useToast();
  const { can } = useAuth();
  const people = useDirectory();
  const { data: fb, setData, loading, error } = useFetch(id ? `/feedback/${id}` : null);
  const [next, setNext] = useState('');
  const [form, setForm] = useState({ note: '', assignedTo: '', dueDate: toInputDate(new Date(Date.now() + 7 * 86400000)) });
  const [busy, setBusy] = useState(false);

  const save = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await api.post(`/feedback/${id}/status`, { status: next, ...form });
      setData(res.data);
      toast(next === 'assigned' ? 'Assigned; an action was created for follow-up' : `Marked ${label(next).toLowerCase()}`);
      setNext('');
      setForm({ ...form, note: '' });
      onChanged();
    } catch (err) {
      toast(errMsg(err), 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal open={Boolean(id)} onClose={onClose} title={fb ? `Feedback ${fb.ticketNo}` : 'Feedback'} wide>
      {!fb ? (
        error ? <ErrorNote message={error} /> : <Loading />
      ) : (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge status={fb.status} />
            <span className="text-sm text-muted">{fb.category} · received {fmtDateTime(fb.createdAt)}</span>
          </div>
          <p className="whitespace-pre-line rounded-md bg-canvas px-4 py-3">{fb.description}</p>
          {fb.photo && <AttachmentList files={[fb.photo]} />}
          <dl className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            <Detail label="Citizen">{fb.name}</Detail>
            <Detail label="Mobile">{fb.phone}</Detail>
            <Detail label="Public work">
              {fb.project ? <Link to={`/projects/${fb.project._id}`} onClick={onClose} className="font-semibold text-pine hover:underline">{fb.project.code}</Link> : '—'}
            </Detail>
            <Detail label="Location">{fb.location}</Detail>
            <Detail label="Department">{fb.department?.name}</Detail>
            <Detail label="Assigned to">{fb.assignedTo?.name}</Detail>
            {fb.action && (
              <Detail label="Follow-up action">
                <Link to={`/actions?open=${fb.action._id}`} onClick={onClose} className="font-semibold text-pine hover:underline">
                  {label(fb.action.status)}, due {fmtDate(fb.action.dueDate)}
                </Link>
              </Detail>
            )}
          </dl>

          {can('admin', 'officer') && (
            <div className="rounded-md border border-line p-4">
              <div className="flex flex-wrap gap-2">
                {NEXT[fb.status].map((s) => (
                  <Button key={s} size="sm" variant={next === s ? 'primary' : 'secondary'} onClick={() => setNext(s)}>
                    {s === 'acknowledged' && ['resolved', 'rejected'].includes(fb.status) ? 'Reopen' : VERB[s]}
                  </Button>
                ))}
              </div>
              {next && (
                <form onSubmit={save} className="mt-4 space-y-3">
                  {next === 'assigned' && (
                    <div className="grid gap-3 sm:grid-cols-2">
                      <Field label="Officer" required>
                        <Select value={form.assignedTo} onChange={(e) => setForm({ ...form, assignedTo: e.target.value })} required>
                          <option value="">Choose…</option>
                          {people.map((p) => <option key={p._id} value={p._id}>{p.name}{p.department ? ` (${p.department.code})` : ''}</option>)}
                        </Select>
                      </Field>
                      <Field label="Resolve by"><Input type="date" value={form.dueDate} onChange={(e) => setForm({ ...form, dueDate: e.target.value })} /></Field>
                    </div>
                  )}
                  <Field label="Message for the citizen" hint="Shown when they track this ticket." required={['resolved', 'rejected'].includes(next)}>
                    <Textarea value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} required={['resolved', 'rejected'].includes(next)} />
                  </Field>
                  <div className="flex justify-end gap-2">
                    <Button type="button" variant="secondary" onClick={() => setNext('')}>Cancel</Button>
                    <Button loading={busy}>{VERB[next] || 'Save'}</Button>
                  </div>
                </form>
              )}
            </div>
          )}

          <section>
            <h3 className="mb-2 text-sm font-bold">Timeline</h3>
            <ol className="space-y-2">
              {fb.history.map((h) => (
                <li key={h._id} className="flex gap-3 text-sm">
                  <span className="w-36 shrink-0 text-xs text-muted">{fmtDateTime(h.at)}</span>
                  <span><StatusBadge status={h.status} /> {h.note} {h.by && <span className="text-xs text-muted">— {h.by.name}</span>}</span>
                </li>
              ))}
            </ol>
          </section>
        </div>
      )}
    </Modal>
  );
}

export default function Feedback() {
  const [params, setParams] = useSearchParams();
  const tab = params.get('tab') || 'open';
  const openId = params.get('open');
  const [q, setQ] = useState('');
  const { data, loading, error, reload } = useFetch(`/feedback?${tab === 'open' ? 'open=true' : tab === 'all' ? '' : `status=${tab}`}`, []);

  const setParam = (k, v) => {
    const n = new URLSearchParams(params);
    v ? n.set(k, v) : n.delete(k);
    setParams(n, { replace: true });
  };

  const rows = useMemo(() => {
    const s = q.trim().toLowerCase();
    return (data || []).filter((f) => !s || [f.ticketNo, f.description, f.location, f.name, f.project?.title].some((v) => v?.toLowerCase().includes(s)));
  }, [data, q]);

  return (
    <>
      <PageHeader
        title="Public feedback"
        description="Concerns raised by citizens about public works, from receipt to resolution."
        actions={
          <a href="/public/feedback" target="_blank" rel="noreferrer">
            <Button variant="secondary"><ExternalLink className="h-4 w-4" /> Open public page</Button>
          </a>
        }
      />
      <Tabs value={tab} onChange={(v) => setParam('tab', v)} tabs={[{ value: 'open', label: 'Open' }, { value: 'resolved', label: 'Resolved' }, { value: 'rejected', label: 'Rejected' }, { value: 'all', label: 'All' }]} />
      <div className="relative mb-4 max-w-xl">
        <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-muted" />
        <Input placeholder="Search ticket, description, place or name" value={q} onChange={(e) => setQ(e.target.value)} style={{ paddingLeft: '2.25rem' }} aria-label="Search feedback" />
      </div>
      <ErrorNote message={error} onRetry={reload} />
      {loading ? <Loading /> : (
        <div className="table-wrap">
          {rows.length === 0 ? <Empty title="No feedback here">New submissions from the public page will appear under Open.</Empty> : (
            <table className="table">
              <thead><tr><th>Ticket</th><th>Concern</th><th>Public work</th><th>Received</th><th>Status</th></tr></thead>
              <tbody>
                {rows.map((f) => (
                  <tr key={f._id} className="clickable" onClick={() => setParam('open', f._id)}>
                    <td className="whitespace-nowrap font-semibold">{f.ticketNo}</td>
                    <td className="max-w-[420px]"><span className="line-clamp-2">{f.description}</span><div className="text-xs text-muted">{f.category}{f.location ? ` · ${f.location}` : ''}</div></td>
                    <td className="max-w-[240px] text-sm">{f.project?.title || '—'}</td>
                    <td className="whitespace-nowrap">{fmtDate(f.createdAt)}</td>
                    <td><StatusBadge status={f.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}
      <FeedbackDetail key={openId || 'none'} id={openId} onClose={() => setParam('open', null)} onChanged={reload} />
    </>
  );
}
