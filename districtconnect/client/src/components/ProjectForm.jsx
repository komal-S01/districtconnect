import { useEffect, useState } from 'react';
import api, { errMsg } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { BLOCKS, useDepartments, useDirectory } from '../lib/lookups';
import { toInputDate } from '../lib/format';
import { Button, ErrorNote, Field, Input, Modal, Select, Textarea, useToast } from './ui';

const EMPTY = {
  title: '', type: 'work', scheme: '', description: '', department: '', officer: '',
  block: '', village: '', approved: '', spent: '', startDate: '', endDate: '', status: 'not_started', isPublic: true,
};

export default function ProjectForm({ open, onClose, project, onSaved }) {
  const { user } = useAuth();
  const toast = useToast();
  const departments = useDepartments();
  const people = useDirectory();
  const [f, setF] = useState(EMPTY);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    setError('');
    setF(
      project
        ? {
            title: project.title, type: project.type, scheme: project.scheme || '', description: project.description || '',
            department: project.department?._id || '', officer: project.officer?._id || '',
            block: project.location?.block || '', village: project.location?.village || '',
            approved: project.budget?.approved ?? '', spent: project.budget?.spent ?? '',
            startDate: toInputDate(project.startDate), endDate: toInputDate(project.endDate),
            status: project.status, isPublic: project.isPublic,
          }
        : { ...EMPTY, department: user.role === 'admin' ? '' : user.department?._id }
    );
  }, [open, project, user]);

  const set = (k) => (e) => setF({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });
  const deptPeople = people.filter((p) => p.role !== 'admin' && (!f.department || p.department?._id === f.department));

  const save = async (e) => {
    e.preventDefault();
    if (f.startDate && f.endDate && f.endDate < f.startDate) return setError('The completion date must be after the start date.');
    setBusy(true);
    setError('');
    const body = {
      title: f.title, type: f.type, scheme: f.scheme, description: f.description,
      department: f.department, officer: f.officer || undefined,
      location: { block: f.block, village: f.village },
      budget: { approved: Number(f.approved) || 0, spent: Number(f.spent) || 0 },
      startDate: f.startDate || undefined, endDate: f.endDate || undefined,
      status: f.status, isPublic: f.isPublic,
    };
    try {
      const res = project ? await api.put(`/projects/${project._id}`, body) : await api.post('/projects', body);
      toast(project ? 'Changes saved' : `Registered ${res.data.code}`);
      onSaved(res.data);
      onClose();
    } catch (err) {
      setError(errMsg(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} title={project ? `Edit ${project.code}` : 'Register a work or programme'} wide>
      <form onSubmit={save} className="grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <ErrorNote message={error} />
        </div>
        <Field label="Title" required className="sm:col-span-2">
          <Input value={f.title} onChange={set('title')} required placeholder="e.g. Road from Gogri to Jamalpur (4.2 km)" />
        </Field>
        <Field label="Type">
          <Select value={f.type} onChange={set('type')}>
            <option value="work">Public work</option>
            <option value="programme">Government programme</option>
          </Select>
        </Field>
        <Field label="Scheme">
          <Input value={f.scheme} onChange={set('scheme')} placeholder="e.g. Har Ghar Nal Ka Jal" />
        </Field>
        {user.role === 'admin' && (
          <Field label="Department" required>
            <Select value={f.department} onChange={set('department')} required>
              <option value="">Choose…</option>
              {departments.map((d) => (
                <option key={d._id} value={d._id}>{d.name}</option>
              ))}
            </Select>
          </Field>
        )}
        <Field label="Responsible officer">
          <Select value={f.officer} onChange={set('officer')}>
            <option value="">Not assigned</option>
            {deptPeople.map((p) => (
              <option key={p._id} value={p._id}>{p.name}{p.designation ? `, ${p.designation}` : ''}</option>
            ))}
          </Select>
        </Field>
        <Field label="Block">
          <Select value={f.block} onChange={set('block')}>
            <option value="">Choose…</option>
            {BLOCKS.map((b) => <option key={b}>{b}</option>)}
          </Select>
        </Field>
        <Field label="Village / ward">
          <Input value={f.village} onChange={set('village')} />
        </Field>
        <Field label="Approved budget (₹)">
          <Input type="number" min="0" value={f.approved} onChange={set('approved')} />
        </Field>
        <Field label="Expenditure so far (₹)">
          <Input type="number" min="0" value={f.spent} onChange={set('spent')} />
        </Field>
        <Field label="Start date">
          <Input type="date" value={f.startDate} onChange={set('startDate')} />
        </Field>
        <Field label="Target completion date">
          <Input type="date" value={f.endDate} onChange={set('endDate')} />
        </Field>
        {project && (
          <Field label="Status" hint="Delayed and completed are also set automatically from deadline and progress.">
            <Select value={f.status} onChange={set('status')}>
              <option value="not_started">Not started</option>
              <option value="ongoing">Ongoing</option>
              <option value="on_hold">On hold</option>
              <option value="delayed">Delayed</option>
              <option value="completed">Completed</option>
            </Select>
          </Field>
        )}
        <Field label="Description" className="sm:col-span-2">
          <Textarea value={f.description} onChange={set('description')} />
        </Field>
        <label className="flex items-center gap-2 text-sm sm:col-span-2">
          <input type="checkbox" checked={f.isPublic} onChange={set('isPublic')} className="h-4 w-4 accent-pine" />
          Citizens can give feedback on this work through the public page
        </label>
        <div className="flex justify-end gap-2 border-t border-line pt-4 sm:col-span-2">
          <Button type="button" variant="secondary" onClick={onClose}>Cancel</Button>
          <Button loading={busy}>{project ? 'Save changes' : 'Register'}</Button>
        </div>
      </form>
    </Modal>
  );
}
