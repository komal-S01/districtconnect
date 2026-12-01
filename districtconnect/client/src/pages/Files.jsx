import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Plus, Search } from 'lucide-react';
import useFetch from '../lib/useFetch';
import api, { errMsg } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { useDepartments, useDirectory } from '../lib/lookups';
import { fmtDate } from '../lib/format';
import {
  Button, DueText, Empty, ErrorNote, Field, Input, Loading, Modal, PageHeader, PriorityBadge, Select,
  StatusBadge, Tabs, Textarea, useToast,
} from '../components/ui';

const CATEGORIES = ['General', 'Estimate approval', 'Fund release', 'Land acquisition', 'Land dispute', 'Grievance', 'Establishment', 'Procurement', 'Accounts', 'Court case', 'RTI'];

function NewFile({ open, onClose, onSaved }) {
  const { user } = useAuth();
  const toast = useToast();
  const departments = useDepartments();
  const people = useDirectory();
  const blank = { subject: '', description: '', category: 'General', source: '', priority: 'medium', dueDate: '', department: user.department?._id || '', currentOfficer: '', remark: '' };
  const [f, setF] = useState(blank);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => {
    if (open) {
      setF(blank);
      setError('');
    }
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  const save = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const res = await api.post('/files', { ...f, currentOfficer: f.currentOfficer || undefined });
      toast(`File ${res.data.fileNo} opened`);
      onSaved(res.data);
    } catch (err) {
      setError(errMsg(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} title="Open a new file" wide>
      <form onSubmit={save} className="grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2"><ErrorNote message={error} /></div>
        <Field label="Subject" required className="sm:col-span-2">
          <Input value={f.subject} onChange={set('subject')} required />
        </Field>
        <Field label="Category">
          <Select value={f.category} onChange={set('category')}>
            {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
          </Select>
        </Field>
        <Field label="Received from" hint="Letter, office or person the matter came from">
          <Input value={f.source} onChange={set('source')} />
        </Field>
        {user.role === 'admin' && (
          <Field label="Department" required>
            <Select value={f.department} onChange={set('department')} required>
              <option value="">Choose…</option>
              {departments.map((d) => <option key={d._id} value={d._id}>{d.name}</option>)}
            </Select>
          </Field>
        )}
        <Field label="Mark to officer" hint="Leave blank to keep the file with you">
          <Select value={f.currentOfficer} onChange={set('currentOfficer')}>
            <option value="">Me</option>
            {people.filter((p) => !f.department || p.department?._id === f.department).map((p) => (
              <option key={p._id} value={p._id}>{p.name}{p.designation ? `, ${p.designation}` : ''}</option>
            ))}
          </Select>
        </Field>
        <Field label="Priority">
          <Select value={f.priority} onChange={set('priority')}>
            <option value="low">Low</option>
            <option value="medium">Medium</option>
            <option value="high">High</option>
            <option value="urgent">Urgent</option>
          </Select>
        </Field>
        <Field label="Decision due by">
          <Input type="date" value={f.dueDate} onChange={set('dueDate')} />
        </Field>
        <Field label="Summary of the matter" className="sm:col-span-2">
          <Textarea value={f.description} onChange={set('description')} />
        </Field>
        <Field label="Opening note" className="sm:col-span-2">
          <Input value={f.remark} onChange={set('remark')} placeholder="e.g. Put up for examination" />
        </Field>
        <div className="flex justify-end gap-2 border-t border-line pt-4 sm:col-span-2">
          <Button type="button" variant="secondary" onClick={onClose}>Cancel</Button>
          <Button loading={busy}>Open file</Button>
        </div>
      </form>
    </Modal>
  );
}

export default function Files() {
  const navigate = useNavigate();
  const { can } = useAuth();
  const [params, setParams] = useSearchParams();
  const tab = params.get('tab') || 'mine';
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('');
  const [creating, setCreating] = useState(false);

  const query = { mine: { mine: 'true', open: 'true' }, open: { open: 'true' }, overdue: { overdue: 'true' }, all: {} }[tab] || {};
  const { data, loading, error, reload } = useFetch(`/files?${new URLSearchParams({ ...query, ...(status ? { status } : {}) })}`, []);

  const rows = useMemo(() => {
    const s = q.trim().toLowerCase();
    return (data || []).filter((f) => !s || [f.fileNo, f.subject, f.category, f.source, f.currentOfficer?.name].some((v) => v?.toLowerCase().includes(s)));
  }, [data, q]);

  return (
    <>
      <PageHeader
        title="Files"
        description="Administrative files and matters, who holds them, and how long they have been pending."
        actions={can('admin', 'officer') && <Button onClick={() => setCreating(true)}><Plus className="h-4 w-4" /> Open new file</Button>}
      />
      <Tabs
        value={tab}
        onChange={(v) => setParams({ tab: v }, { replace: true })}
        tabs={[
          { value: 'mine', label: 'With me' },
          { value: 'open', label: 'All open' },
          { value: 'overdue', label: 'Past due date' },
          { value: 'all', label: 'All files' },
        ]}
      />
      <div className="mb-4 grid gap-2 sm:grid-cols-[2fr_1fr]">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-muted" />
          <Input placeholder="Search file number, subject, category or officer" value={q} onChange={(e) => setQ(e.target.value)} style={{ paddingLeft: '2.25rem' }} aria-label="Search files" />
        </div>
        {tab === 'all' && (
          <Select value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Status">
            <option value="">Any status</option>
            {['received', 'in_process', 'forwarded', 'pending', 'resolved', 'closed'].map((s) => (
              <option key={s} value={s}>{s.replace('_', ' ')}</option>
            ))}
          </Select>
        )}
      </div>
      <ErrorNote message={error} onRetry={reload} />
      {loading ? (
        <Loading />
      ) : (
        <div className="table-wrap">
          {rows.length === 0 ? (
            <Empty title={tab === 'mine' ? 'No files are with you' : 'No files found'}>
              {tab === 'mine' ? 'Files forwarded to you will appear here.' : 'Try another tab or search.'}
            </Empty>
          ) : (
            <table className="table">
              <thead>
                <tr>
                  <th>File</th>
                  <th>With</th>
                  <th>Received</th>
                  <th>Due</th>
                  <th>Priority</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((f) => (
                  <tr key={f._id} className="clickable" onClick={() => navigate(`/files/${f._id}`)}>
                    <td className="max-w-[380px]">
                      <span className="font-semibold">{f.subject}</span>
                      <div className="text-xs text-muted">{f.fileNo} · {f.category}</div>
                    </td>
                    <td className="whitespace-nowrap">
                      {f.currentOfficer?.name || '—'}
                      <div className="text-xs text-muted">{f.department?.code}</div>
                    </td>
                    <td className="whitespace-nowrap">{fmtDate(f.receivedOn)}</td>
                    <td className="whitespace-nowrap"><DueText date={f.dueDate} done={['resolved', 'closed'].includes(f.status)} /></td>
                    <td><PriorityBadge priority={f.priority} /></td>
                    <td><StatusBadge status={f.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}
      <NewFile open={creating} onClose={() => setCreating(false)} onSaved={(f) => navigate(`/files/${f._id}`)} />
    </>
  );
}
