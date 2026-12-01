import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Plus, Search } from 'lucide-react';
import useFetch from '../lib/useFetch';
import api, { errMsg, toFormData } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { fmtDate, fmtDateTime } from '../lib/format';
import ActionForm from '../components/ActionForm';
import { AttachmentList, FilePicker } from '../components/Attachments';
import {
  Button, Detail, DueText, Empty, ErrorNote, Field, Input, Loading, Modal, PageHeader, PriorityBadge, StatusBadge, Tabs, Textarea, useToast,
} from '../components/ui';

const LINK_TO = { Project: (id) => `/projects/${id}`, AdminFile: (id) => `/files/${id}`, Asset: (id) => `/assets/${id}`, Feedback: (id) => `/feedback?open=${id}` };

function ActionDetail({ id, onClose, onChanged }) {
  const toast = useToast();
  const { user } = useAuth();
  const { data: a, setData, loading, error } = useFetch(id ? `/actions/${id}` : null);
  const [resolving, setResolving] = useState(false);
  const [notes, setNotes] = useState('');
  const [evidence, setEvidence] = useState([]);
  const [comment, setComment] = useState('');
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState(false);

  const run = async (fn, msg) => {
    setBusy(true);
    try {
      const res = await fn();
      setData(res.data);
      onChanged();
      if (msg) toast(msg);
      return true;
    } catch (err) {
      toast(errMsg(err), 'error');
      return false;
    } finally {
      setBusy(false);
    }
  };

  const manage =
    a && (user.role === 'admin' || a.assignedBy?._id === user._id || (user.role === 'officer' && a.department?._id === user.department?._id));
  const work = a && (manage || a.assignedTo?._id === user._id);

  return (
    <Modal open={Boolean(id)} onClose={onClose} title={a ? a.title : 'Action'} wide>
      {loading || !a ? (
        error ? <ErrorNote message={error} /> : <Loading />
      ) : (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge status={a.status} />
            <PriorityBadge priority={a.priority} />
            {manage && a.status !== 'resolved' && (
              <button className="ml-auto text-sm font-semibold text-pine hover:underline" onClick={() => setEditing(true)}>Edit</button>
            )}
          </div>
          <dl className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            <Detail label="Assigned to">{a.assignedTo?.name}</Detail>
            <Detail label="Assigned by">{a.assignedBy?.name}</Detail>
            <Detail label="Deadline"><DueText date={a.dueDate} done={a.status === 'resolved'} /></Detail>
            <Detail label="Department">{a.department?.code}</Detail>
          </dl>
          {a.linked?.id && (
            <p className="text-sm">
              Linked to{' '}
              <Link to={LINK_TO[a.linked.kind](a.linked.id)} className="font-semibold text-pine hover:underline" onClick={onClose}>
                {a.linked.label || a.linked.kind}
              </Link>
            </p>
          )}
          {a.description && <p className="whitespace-pre-line rounded-md bg-canvas px-3 py-2 text-sm">{a.description}</p>}

          {a.status === 'resolved' ? (
            <section className="rounded-md border border-leaf/30 bg-leaf-soft p-4">
              <p className="text-sm font-bold text-leaf">Resolved {fmtDate(a.resolution?.at)} by {a.resolution?.by?.name}</p>
              <p className="mt-1 text-sm">{a.resolution?.notes}</p>
              <AttachmentList files={a.resolution?.evidence} />
              {manage && (
                <Button size="sm" variant="secondary" className="mt-3" loading={busy} onClick={() => run(() => api.post(`/actions/${a._id}/status`, { status: 'open', note: 'Reopened' }), 'Action reopened')}>
                  Reopen
                </Button>
              )}
            </section>
          ) : (
            work && (
              <div className="flex flex-wrap gap-2">
                {a.status === 'open' && (
                  <Button variant="secondary" loading={busy} onClick={() => run(() => api.post(`/actions/${a._id}/status`, { status: 'in_progress' }), 'Marked in progress')}>
                    Start work
                  </Button>
                )}
                <Button onClick={() => setResolving((r) => !r)}>Mark resolved</Button>
              </div>
            )
          )}

          {resolving && a.status !== 'resolved' && (
            <form
              className="space-y-3 rounded-md border border-line p-4"
              onSubmit={async (e) => {
                e.preventDefault();
                const ok = await run(() => api.post(`/actions/${a._id}/resolve`, toFormData({ notes, evidence })), 'Action resolved');
                if (ok) {
                  setResolving(false);
                  setNotes('');
                  setEvidence([]);
                }
              }}
            >
              <Field label="How was it resolved?" required>
                <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} required />
              </Field>
              <FilePicker files={evidence} onChange={setEvidence} label="Attach evidence (photos, letters)" />
              <div className="flex justify-end">
                <Button loading={busy}>Confirm resolution</Button>
              </div>
            </form>
          )}

          <section>
            <h3 className="mb-2 text-sm font-bold">Comments</h3>
            {a.comments.length === 0 && <p className="text-sm text-muted">No comments yet.</p>}
            <ul className="space-y-2">
              {a.comments.map((c) => (
                <li key={c._id} className="rounded-md bg-canvas px-3 py-2 text-sm">
                  <span className="font-semibold">{c.by?.name}</span> <span className="text-xs text-muted">{fmtDateTime(c.at)}</span>
                  <p>{c.text}</p>
                </li>
              ))}
            </ul>
            <form
              className="mt-3 flex gap-2"
              onSubmit={async (e) => {
                e.preventDefault();
                if (await run(() => api.post(`/actions/${a._id}/comments`, { text: comment }))) setComment('');
              }}
            >
              <Input value={comment} onChange={(e) => setComment(e.target.value)} placeholder="Write an update or question" required aria-label="Comment" />
              <Button variant="secondary" loading={busy}>Post</Button>
            </form>
          </section>
          <ActionForm open={editing} onClose={() => setEditing(false)} action={a} onSaved={(x) => { setData(x); onChanged(); }} />
        </div>
      )}
    </Modal>
  );
}

export default function Actions() {
  const { can } = useAuth();
  const [params, setParams] = useSearchParams();
  const tab = params.get('tab') || 'mine';
  const openId = params.get('open');
  const [q, setQ] = useState('');
  const [creating, setCreating] = useState(false);

  const query = { mine: { mine: 'true', open: 'true' }, open: { open: 'true' }, overdue: { overdue: 'true' }, resolved: { status: 'resolved' } }[tab];
  const { data, loading, error, reload } = useFetch(`/actions?${new URLSearchParams(query)}`, []);

  const rows = useMemo(() => {
    const s = q.trim().toLowerCase();
    return (data || []).filter((a) => !s || [a.title, a.linked?.label, a.assignedTo?.name].some((v) => v?.toLowerCase().includes(s)));
  }, [data, q]);

  const setParam = (k, v) => {
    const next = new URLSearchParams(params);
    v ? next.set(k, v) : next.delete(k);
    setParams(next, { replace: true });
  };

  return (
    <>
      <PageHeader
        title="Actions and follow-up"
        description="Responsibilities assigned to officers, with deadlines and the evidence of how each was resolved."
        actions={can('admin', 'officer') && <Button onClick={() => setCreating(true)}><Plus className="h-4 w-4" /> Assign action</Button>}
      />
      <Tabs
        value={tab}
        onChange={(v) => setParam('tab', v)}
        tabs={[
          { value: 'mine', label: 'Assigned to me' },
          { value: 'open', label: 'All open' },
          { value: 'overdue', label: 'Overdue' },
          { value: 'resolved', label: 'Resolved' },
        ]}
      />
      <div className="relative mb-4 max-w-xl">
        <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-muted" />
        <Input placeholder="Search actions, linked work or officer" value={q} onChange={(e) => setQ(e.target.value)} style={{ paddingLeft: '2.25rem' }} aria-label="Search actions" />
      </div>
      <ErrorNote message={error} onRetry={reload} />
      {loading ? (
        <Loading />
      ) : (
        <div className="table-wrap">
          {rows.length === 0 ? (
            <Empty title={tab === 'overdue' ? 'Nothing is overdue' : 'No actions here'}>
              {tab === 'mine' ? 'Actions assigned to you will appear here.' : 'Try another tab.'}
            </Empty>
          ) : (
            <table className="table">
              <thead>
                <tr>
                  <th>Action</th>
                  <th>Assigned to</th>
                  <th>Deadline</th>
                  <th>Priority</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((a) => (
                  <tr key={a._id} className="clickable" onClick={() => setParam('open', a._id)}>
                    <td className="max-w-[420px]">
                      <span className="font-semibold">{a.title}</span>
                      {a.linked?.label && <div className="truncate text-xs text-muted">{a.linked.label}</div>}
                    </td>
                    <td className="whitespace-nowrap">
                      {a.assignedTo?.name}
                      <div className="text-xs text-muted">{a.department?.code} · by {a.assignedBy?.name}</div>
                    </td>
                    <td className="whitespace-nowrap"><DueText date={a.dueDate} done={a.status === 'resolved'} /></td>
                    <td><PriorityBadge priority={a.priority} /></td>
                    <td><StatusBadge status={a.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}
      <ActionForm open={creating} onClose={() => setCreating(false)} onSaved={() => reload()} />
      <ActionDetail key={openId || 'none'} id={openId} onClose={() => setParam('open', null)} onChanged={reload} />
    </>
  );
}
