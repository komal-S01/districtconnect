import { useEffect, useState } from 'react';
import api, { errMsg } from '../lib/api';
import { useDirectory } from '../lib/lookups';
import { toInputDate } from '../lib/format';
import { Button, ErrorNote, Field, Input, Modal, Select, Textarea, useToast } from './ui';

/** Create or edit an action. `linked` = { kind, id, label } ties it to a work, file, asset or feedback. */
export default function ActionForm({ open, onClose, onSaved, action, linked, defaultTitle = '' }) {
  const toast = useToast();
  const people = useDirectory();
  const [f, setF] = useState({});
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    setError('');
    setF(
      action
        ? { title: action.title, description: action.description || '', priority: action.priority, dueDate: toInputDate(action.dueDate), assignedTo: action.assignedTo?._id }
        : { title: defaultTitle, description: '', priority: 'medium', dueDate: toInputDate(new Date(Date.now() + 7 * 86400000)), assignedTo: '' }
    );
  }, [open, action, defaultTitle]);

  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  const save = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const body = { ...f, ...(action ? {} : linked ? { linked } : {}) };
      const res = action ? await api.put(`/actions/${action._id}`, body) : await api.post('/actions', body);
      toast(action ? 'Action updated' : 'Action assigned');
      onSaved?.(res.data);
      onClose();
    } catch (err) {
      setError(errMsg(err));
    } finally {
      setBusy(false);
    }
  };

  // Group the directory by department for an easier picker
  const groups = people.reduce((acc, p) => {
    const g = p.department?.name || 'District office';
    (acc[g] ||= []).push(p);
    return acc;
  }, {});

  return (
    <Modal open={open} onClose={onClose} title={action ? 'Edit action' : 'Assign an action'}>
      <form onSubmit={save} className="space-y-4">
        <ErrorNote message={error} />
        {linked && !action && <p className="rounded bg-canvas px-3 py-2 text-sm text-muted">Linked to {linked.label}</p>}
        <Field label="What needs to be done" required>
          <Input value={f.title || ''} onChange={set('title')} required />
        </Field>
        <Field label="Details">
          <Textarea value={f.description || ''} onChange={set('description')} />
        </Field>
        <Field label="Assign to" required>
          <Select value={f.assignedTo || ''} onChange={set('assignedTo')} required>
            <option value="">Choose an officer…</option>
            {Object.entries(groups).map(([g, list]) => (
              <optgroup key={g} label={g}>
                {list.map((p) => (
                  <option key={p._id} value={p._id}>{p.name}{p.designation ? `, ${p.designation}` : ''}</option>
                ))}
              </optgroup>
            ))}
          </Select>
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Priority">
            <Select value={f.priority || 'medium'} onChange={set('priority')}>
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
              <option value="critical">Critical</option>
            </Select>
          </Field>
          <Field label="Deadline" required>
            <Input type="date" value={f.dueDate || ''} onChange={set('dueDate')} required />
          </Field>
        </div>
        <div className="flex justify-end gap-2 border-t border-line pt-4">
          <Button type="button" variant="secondary" onClick={onClose}>Cancel</Button>
          <Button loading={busy}>{action ? 'Save changes' : 'Assign action'}</Button>
        </div>
      </form>
    </Modal>
  );
}
