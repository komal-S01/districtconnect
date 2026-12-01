import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Send, MessageSquare, CheckCircle2, Paperclip, CornerUpLeft } from 'lucide-react';
import useFetch from '../lib/useFetch';
import api, { errMsg, toFormData } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { useDirectory } from '../lib/lookups';
import { fmtDate, fmtDateTime, label } from '../lib/format';
import { AttachmentList, FilePicker } from '../components/Attachments';
import {
  Button, Detail, DueText, ErrorNote, Field, Loading, Modal, PageHeader, PriorityBadge, Select, StatusBadge, Textarea, useToast,
} from '../components/ui';

const STEP = {
  created: { verb: 'opened the file', icon: CheckCircle2 },
  forwarded: { verb: 'forwarded to', icon: Send },
  returned: { verb: 'returned to', icon: CornerUpLeft },
  remark: { verb: 'added a note', icon: MessageSquare },
  status: { verb: 'changed status to', icon: CheckCircle2 },
  attachment: { verb: 'attached', icon: Paperclip },
};

export default function FileDetail() {
  const { id } = useParams();
  const toast = useToast();
  const { user } = useAuth();
  const people = useDirectory();
  const { data: f, setData, loading, error, reload } = useFetch(`/files/${id}`);
  const [panel, setPanel] = useState(null); // 'forward' | 'status' | 'remark' | 'attach'
  const [form, setForm] = useState({});
  const [files, setFiles] = useState([]);
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState('');

  if (loading && !f) return <Loading />;
  if (error) return <ErrorNote message={error} onRetry={reload} />;

  const closed = ['resolved', 'closed'].includes(f.status);
  const holds = f.currentOfficer?._id === user._id;
  const canAct = user.role === 'admin' || holds || (user.role === 'officer' && f.department?._id === user.department?._id);

  const open = (p) => {
    setPanel(p);
    setForm(p === 'status' ? { status: closed ? 'in_process' : 'resolved', remark: '' } : {});
    setFiles([]);
    setFormError('');
  };

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setFormError('');
    try {
      let res;
      if (panel === 'forward') res = await api.post(`/files/${id}/forward`, form);
      if (panel === 'status') res = await api.post(`/files/${id}/status`, form);
      if (panel === 'remark') res = await api.post(`/files/${id}/remarks`, form);
      if (panel === 'attach') res = await api.post(`/files/${id}/attachments`, toFormData({ files }));
      setData(res.data);
      toast({ forward: form.returned ? 'File returned' : 'File forwarded', status: 'Status updated', remark: 'Note added', attach: 'Documents attached' }[panel]);
      setPanel(null);
    } catch (err) {
      setFormError(errMsg(err));
    } finally {
      setBusy(false);
    }
  };

  const daysOpen = Math.max(0, Math.floor(((f.closedAt ? new Date(f.closedAt) : new Date()) - new Date(f.receivedOn)) / 86400000));

  return (
    <>
      <PageHeader
        back={
          <Link to="/files" className="mb-2 inline-flex items-center gap-1 text-sm font-medium text-pine hover:underline">
            <ArrowLeft className="h-4 w-4" /> Files
          </Link>
        }
        title={f.subject}
        description={`${f.fileNo} · ${f.category}${f.source ? ` · from ${f.source}` : ''}`}
        actions={
          canAct && (
            <>
              {!closed && <Button onClick={() => open('forward')}><Send className="h-4 w-4" /> Forward</Button>}
              <Button variant="secondary" onClick={() => open('status')}>{closed ? 'Reopen' : 'Change status'}</Button>
            </>
          )
        }
      />

      <div className="grid gap-6 lg:grid-cols-[1fr_1.4fr]">
        <div className="space-y-6">
          <section className="panel p-5">
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge status={f.status} />
              <PriorityBadge priority={f.priority} />
            </div>
            <dl className="mt-4 grid grid-cols-2 gap-4">
              <Detail label="Currently with">
                {f.currentOfficer?.name}
                {holds && <span className="ml-1 text-xs font-semibold text-pine">(you)</span>}
              </Detail>
              <Detail label="Department">{f.department?.name}</Detail>
              <Detail label="Received">{fmtDate(f.receivedOn)}</Detail>
              <Detail label="Decision due"><DueText date={f.dueDate} done={closed} /></Detail>
              <Detail label={closed ? 'Took' : 'Pending for'}>{daysOpen} days</Detail>
              <Detail label="Opened by">{f.createdBy?.name}</Detail>
            </dl>
            {f.description && <p className="mt-4 border-t border-line pt-4 text-sm">{f.description}</p>}
          </section>

          <section className="panel p-5">
            <div className="flex items-center justify-between">
              <h2 className="font-bold">Documents</h2>
              <Button size="sm" variant="ghost" onClick={() => open('attach')}><Paperclip className="h-4 w-4" /> Attach</Button>
            </div>
            {f.attachments.length ? <AttachmentList files={f.attachments} /> : <p className="mt-2 text-sm text-muted">No documents attached.</p>}
          </section>
        </div>

        {/* Noting trail: the file's history read top to bottom, like the noting sheet */}
        <section className="panel">
          <div className="flex items-center justify-between border-b border-line px-5 py-3.5">
            <h2 className="font-bold">Noting and movement</h2>
            <Button size="sm" variant="ghost" onClick={() => open('remark')}><MessageSquare className="h-4 w-4" /> Add note</Button>
          </div>
          <ol className="relative px-5 py-4">
            {f.movements.map((m, i) => {
              const s = STEP[m.action] || STEP.remark;
              const Icon = s.icon;
              const last = i === f.movements.length - 1;
              return (
                <li key={m._id} className="relative flex gap-4 pb-5 last:pb-0">
                  {!last && <span className="absolute left-[15px] top-8 h-[calc(100%-1.5rem)] w-px bg-line" aria-hidden />}
                  <span className={`z-10 flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${last ? 'bg-pine text-white' : 'bg-pine-soft text-pine'}`}>
                    <Icon className="h-4 w-4" />
                  </span>
                  <div className="min-w-0 flex-1 pt-1">
                    <p className="text-sm">
                      <span className="font-semibold">{m.from?.name || 'System'}</span> {s.verb}{' '}
                      {m.to && ['forwarded', 'returned'].includes(m.action) && (
                        <span className="font-semibold">{m.to.name}{m.toDepartment ? ` (${m.toDepartment.code})` : ''}</span>
                      )}
                      {m.action === 'created' && m.to && m.to._id !== m.from?._id && (
                        <>and marked it to <span className="font-semibold">{m.to.name}</span></>
                      )}
                      {m.action === 'status' && <StatusBadge status={m.status} />}
                    </p>
                    {m.remark && <p className="mt-1 whitespace-pre-line rounded-md bg-canvas px-3 py-2 text-sm">{m.remark}</p>}
                    <p className="mt-1 text-xs text-muted">{fmtDateTime(m.at)}</p>
                  </div>
                </li>
              );
            })}
          </ol>
        </section>
      </div>

      <Modal
        open={Boolean(panel)}
        onClose={() => setPanel(null)}
        title={{ forward: 'Forward file', status: closed ? 'Reopen file' : 'Change status', remark: 'Add a note', attach: 'Attach documents' }[panel] || ''}
      >
        <form onSubmit={submit} className="space-y-4">
          <ErrorNote message={formError} />
          {panel === 'forward' && (
            <>
              <Field label="Forward to" required>
                <Select value={form.to || ''} onChange={(e) => setForm({ ...form, to: e.target.value })} required>
                  <option value="">Choose an officer…</option>
                  {people.filter((p) => p._id !== user._id).map((p) => (
                    <option key={p._id} value={p._id}>
                      {p.name}{p.designation ? `, ${p.designation}` : ''}{p.department ? ` (${p.department.code})` : ''}
                    </option>
                  ))}
                </Select>
              </Field>
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" className="h-4 w-4 accent-pine" checked={Boolean(form.returned)} onChange={(e) => setForm({ ...form, returned: e.target.checked })} />
                Returning the file (sending it back with comments)
              </label>
            </>
          )}
          {panel === 'status' && (
            <Field label="New status">
              <Select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
                {(closed ? ['in_process', 'pending'] : ['in_process', 'pending', 'resolved', 'closed']).map((s) => (
                  <option key={s} value={s}>{label(s)}</option>
                ))}
              </Select>
            </Field>
          )}
          {['forward', 'status', 'remark'].includes(panel) && (
            <Field
              label={panel === 'status' && ['resolved', 'closed'].includes(form.status) ? 'Decision taken' : 'Note'}
              required={panel !== 'status' || ['resolved', 'closed'].includes(form.status)}
            >
              <Textarea value={form.remark || ''} onChange={(e) => setForm({ ...form, remark: e.target.value })} required={panel !== 'status' || ['resolved', 'closed'].includes(form.status)} />
            </Field>
          )}
          {panel === 'attach' && <FilePicker files={files} onChange={setFiles} label="Choose documents" />}
          <div className="flex justify-end gap-2 border-t border-line pt-4">
            <Button type="button" variant="secondary" onClick={() => setPanel(null)}>Cancel</Button>
            <Button loading={busy}>
              {{ forward: form.returned ? 'Return file' : 'Forward file', status: 'Update status', remark: 'Add note', attach: 'Attach' }[panel]}
            </Button>
          </div>
        </form>
      </Modal>
    </>
  );
}
