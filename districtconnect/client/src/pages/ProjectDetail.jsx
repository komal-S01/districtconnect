import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Pencil, Plus, Trash2 } from 'lucide-react';
import useFetch from '../lib/useFetch';
import api, { errMsg, toFormData } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { useDirectory } from '../lib/lookups';
import { fmtDate, fmtDateTime, fmtMoney, label, toInputDate } from '../lib/format';
import ProjectForm from '../components/ProjectForm';
import ActionForm from '../components/ActionForm';
import { AttachmentList, FilePicker } from '../components/Attachments';
import {
  Button, Detail, DueText, Empty, ErrorNote, Field, Input, Loading, PageHeader, ProgressBar, Select,
  StatusBadge, Tabs, Textarea, useToast, PriorityBadge,
} from '../components/ui';

function UpdateForm({ project, onSaved }) {
  const toast = useToast();
  const [f, setF] = useState({ progress: project.progress, spent: project.budget?.spent ?? '', note: '' });
  const [photos, setPhotos] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const save = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const res = await api.post(`/projects/${project._id}/updates`, toFormData({ ...f, photos }));
      toast('Progress update recorded');
      setF({ progress: res.data.progress, spent: res.data.budget?.spent ?? '', note: '' });
      setPhotos([]);
      onSaved(res.data);
    } catch (err) {
      setError(errMsg(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={save} className="panel space-y-3 p-4">
      <h3 className="font-bold">Record progress</h3>
      <ErrorNote message={error} />
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label={`Physical progress: ${f.progress}%`}>
          <input type="range" min="0" max="100" step="5" value={f.progress} onChange={(e) => setF({ ...f, progress: e.target.value })} className="w-full accent-pine" />
        </Field>
        <Field label="Total expenditure (₹)">
          <Input type="number" min="0" value={f.spent} onChange={(e) => setF({ ...f, spent: e.target.value })} />
        </Field>
      </div>
      <Field label="Work done since last update" required>
        <Textarea value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} required placeholder="e.g. Sub-base laid on 1.2 km; culvert at chainage 2.4 km completed." />
      </Field>
      <FilePicker files={photos} onChange={setPhotos} accept="image/jpeg,image/png,image/webp" label="Add site photographs" />
      <div className="flex justify-end">
        <Button loading={busy}>Save update</Button>
      </div>
    </form>
  );
}

function InspectionForm({ project, onSaved }) {
  const toast = useToast();
  const people = useDirectory();
  const [f, setF] = useState({ date: toInputDate(new Date()), findings: '', correctiveAction: '', rating: 'satisfactory', createAction: false, actionDueDate: '', actionAssignee: '' });
  const [report, setReport] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const set = (k) => (e) => setF({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });

  const save = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const res = await api.post(`/projects/${project._id}/inspections`, toFormData({ ...f, createAction: String(f.createAction), report }));
      toast(f.createAction ? 'Inspection recorded and action assigned' : 'Inspection recorded');
      setF({ ...f, findings: '', correctiveAction: '', createAction: false });
      setReport([]);
      onSaved(res.data);
    } catch (err) {
      setError(errMsg(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={save} className="panel space-y-3 p-4">
      <h3 className="font-bold">Record inspection</h3>
      <ErrorNote message={error} />
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Date of inspection">
          <Input type="date" value={f.date} onChange={set('date')} />
        </Field>
        <Field label="Overall finding">
          <Select value={f.rating} onChange={set('rating')}>
            <option value="satisfactory">Satisfactory</option>
            <option value="needs_improvement">Needs improvement</option>
            <option value="unsatisfactory">Unsatisfactory</option>
          </Select>
        </Field>
      </div>
      <Field label="Findings" required>
        <Textarea value={f.findings} onChange={set('findings')} required />
      </Field>
      <Field label="Corrective action required">
        <Textarea value={f.correctiveAction} onChange={set('correctiveAction')} />
      </Field>
      {f.correctiveAction && (
        <div className="rounded-md bg-canvas p-3">
          <label className="flex items-center gap-2 text-sm font-medium">
            <input type="checkbox" checked={f.createAction} onChange={set('createAction')} className="h-4 w-4 accent-pine" />
            Assign this corrective action for follow-up
          </label>
          {f.createAction && (
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <Field label="Assign to" hint={project.officer ? `Leave blank for ${project.officer.name}` : undefined}>
                <Select value={f.actionAssignee} onChange={set('actionAssignee')}>
                  <option value="">{project.officer ? project.officer.name : 'Choose…'}</option>
                  {people.filter((p) => p.department?._id === project.department?._id).map((p) => (
                    <option key={p._id} value={p._id}>{p.name}</option>
                  ))}
                </Select>
              </Field>
              <Field label="Deadline" hint="Defaults to 14 days">
                <Input type="date" value={f.actionDueDate} onChange={set('actionDueDate')} />
              </Field>
            </div>
          )}
        </div>
      )}
      <FilePicker files={report} onChange={setReport} label="Attach inspection report or photos" />
      <div className="flex justify-end">
        <Button loading={busy}>Save inspection</Button>
      </div>
    </form>
  );
}

export default function ProjectDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const { can } = useAuth();
  const { data: p, setData, loading, error, reload } = useFetch(`/projects/${id}`);
  const [tab, setTab] = useState('updates');
  const [editing, setEditing] = useState(false);
  const [assigning, setAssigning] = useState(false);

  if (loading && !p) return <Loading />;
  if (error) return <ErrorNote message={error} onRetry={reload} />;

  const remove = async () => {
    if (!window.confirm(`Delete ${p.code}? This removes its updates and inspections.`)) return;
    try {
      await api.delete(`/projects/${p._id}`);
      toast('Project deleted');
      navigate('/projects');
    } catch (err) {
      toast(errMsg(err), 'error');
    }
  };

  const utilisation = p.budget?.approved ? Math.round((p.budget.spent / p.budget.approved) * 100) : 0;

  return (
    <>
      <PageHeader
        back={
          <Link to="/projects" className="mb-2 inline-flex items-center gap-1 text-sm font-medium text-pine hover:underline">
            <ArrowLeft className="h-4 w-4" /> Works and programmes
          </Link>
        }
        title={p.title}
        description={`${p.code} · ${label(p.type)}${p.scheme ? ` under ${p.scheme}` : ''}`}
        actions={
          <>
            {can('admin', 'officer') && (
              <Button variant="secondary" onClick={() => setEditing(true)}>
                <Pencil className="h-4 w-4" /> Edit
              </Button>
            )}
            {can('admin') && (
              <Button variant="secondary" onClick={remove} aria-label="Delete project">
                <Trash2 className="h-4 w-4 text-brick" />
              </Button>
            )}
          </>
        }
      />

      <div className="panel mb-6 grid gap-5 p-5 md:grid-cols-[1.2fr_1fr_1fr]">
        <div>
          <div className="mb-2 flex items-center gap-2">
            <StatusBadge status={p.status} />
            <span className="text-sm text-muted">Physical progress</span>
          </div>
          <p className="text-4xl font-extrabold tabular-nums leading-none">{p.progress}%</p>
          <div className="mt-3"><ProgressBar value={p.progress} status={p.status} /></div>
        </div>
        <dl className="grid grid-cols-2 gap-3">
          <Detail label="Approved">{fmtMoney(p.budget?.approved)}</Detail>
          <Detail label="Spent">{fmtMoney(p.budget?.spent)} ({utilisation}%)</Detail>
          <Detail label="Start">{fmtDate(p.startDate)}</Detail>
          <Detail label="Target completion"><DueText date={p.endDate} done={p.status === 'completed'} /></Detail>
        </dl>
        <dl className="grid grid-cols-2 gap-3">
          <Detail label="Department">{p.department?.name}</Detail>
          <Detail label="Responsible officer">{p.officer?.name}</Detail>
          <Detail label="Block">{p.location?.block}</Detail>
          <Detail label="Village / ward">{p.location?.village}</Detail>
        </dl>
        {p.description && <p className="text-sm text-muted md:col-span-3">{p.description}</p>}
      </div>

      <Tabs
        value={tab}
        onChange={setTab}
        tabs={[
          { value: 'updates', label: 'Progress updates', count: p.updates.length },
          { value: 'inspections', label: 'Inspections', count: p.inspections.length },
          { value: 'actions', label: 'Follow-up actions', count: p.actions.length },
        ]}
      />

      {tab === 'updates' && (
        <div className="grid gap-6 lg:grid-cols-[1fr_1.3fr]">
          <UpdateForm project={p} onSaved={setData} />
          <div className="panel">
            {p.updates.length === 0 ? (
              <Empty title="No progress recorded yet">Field staff can add the first update with site photographs.</Empty>
            ) : (
              <ol className="divide-y divide-line">
                {[...p.updates].reverse().map((u) => (
                  <li key={u._id} className="p-4">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <span className="font-bold tabular-nums">{u.progress}%</span>
                      <span className="text-xs text-muted">{fmtDateTime(u.at)} · {u.by?.name}</span>
                    </div>
                    <p className="mt-1 text-sm">{u.note}</p>
                    <AttachmentList files={u.photos} />
                  </li>
                ))}
              </ol>
            )}
          </div>
        </div>
      )}

      {tab === 'inspections' && (
        <div className="grid gap-6 lg:grid-cols-[1fr_1.3fr]">
          <InspectionForm project={p} onSaved={setData} />
          <div className="panel">
            {p.inspections.length === 0 ? (
              <Empty title="No inspections recorded">Record findings after each site visit so corrective work can be followed up.</Empty>
            ) : (
              <ol className="divide-y divide-line">
                {[...p.inspections].reverse().map((i) => (
                  <li key={i._id} className="p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <StatusBadge status={i.rating} />
                      <span className="text-xs text-muted">{fmtDate(i.date)} · {i.inspector?.name}</span>
                    </div>
                    <p className="mt-2 text-sm"><span className="font-semibold">Findings: </span>{i.findings}</p>
                    {i.correctiveAction && <p className="mt-1 text-sm"><span className="font-semibold">Corrective action: </span>{i.correctiveAction}</p>}
                    {i.action && <Link to={`/actions?open=${i.action}`} className="mt-1 inline-block text-sm font-semibold text-pine hover:underline">View follow-up action</Link>}
                    <AttachmentList files={i.report} />
                  </li>
                ))}
              </ol>
            )}
          </div>
        </div>
      )}

      {tab === 'actions' && (
        <div className="panel">
          <div className="flex justify-between border-b border-line px-4 py-3">
            <h3 className="font-bold">Actions linked to this work</h3>
            {can('admin', 'officer') && (
              <Button size="sm" onClick={() => setAssigning(true)}>
                <Plus className="h-4 w-4" /> Assign action
              </Button>
            )}
          </div>
          {p.actions.length === 0 ? (
            <Empty title="No follow-up actions">Assign one when something needs doing by a deadline.</Empty>
          ) : (
            <ul className="divide-y divide-line">
              {p.actions.map((a) => (
                <li key={a._id}>
                  <Link to={`/actions?open=${a._id}`} className="flex flex-wrap items-center gap-3 px-4 py-3 hover:bg-canvas/60">
                    <span className="flex-1 font-medium">{a.title}</span>
                    <PriorityBadge priority={a.priority} />
                    <span className="text-sm text-muted">{a.assignedTo?.name}</span>
                    <span className="text-sm"><DueText date={a.dueDate} done={a.status === 'resolved'} /></span>
                    <StatusBadge status={a.status} />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      <ProjectForm open={editing} onClose={() => setEditing(false)} project={p} onSaved={() => reload()} />
      <ActionForm
        open={assigning}
        onClose={() => setAssigning(false)}
        linked={{ kind: 'Project', id: p._id, label: `${p.code} ${p.title}` }}
        onSaved={() => reload()}
      />
    </>
  );
}
