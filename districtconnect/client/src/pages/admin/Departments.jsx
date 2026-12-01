import { useEffect, useState } from 'react';
import { Plus } from 'lucide-react';
import useFetch from '../../lib/useFetch';
import api, { errMsg } from '../../lib/api';
import { Button, Empty, ErrorNote, Field, Input, Loading, Modal, PageHeader, Textarea, useToast } from '../../components/ui';

export default function Departments() {
  const toast = useToast();
  const { data, loading, error, reload } = useFetch('/departments', []);
  const [editing, setEditing] = useState(null);
  const [f, setF] = useState({});
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState('');

  useEffect(() => {
    if (!editing) return;
    setFormError('');
    setF(editing === 'new' ? { name: '', code: '', head: '', description: '' } : { name: editing.name, code: editing.code, head: editing.head || '', description: editing.description || '' });
  }, [editing]);

  const save = async (e) => {
    e.preventDefault();
    setBusy(true);
    setFormError('');
    try {
      editing === 'new' ? await api.post('/departments', f) : await api.put(`/departments/${editing._id}`, f);
      toast('Department saved');
      setEditing(null);
      reload();
    } catch (err) {
      setFormError(errMsg(err));
    } finally {
      setBusy(false);
    }
  };

  const remove = async (d) => {
    if (!window.confirm(`Delete ${d.name}?`)) return;
    try {
      await api.delete(`/departments/${d._id}`);
      toast('Department deleted');
      reload();
    } catch (err) {
      toast(errMsg(err), 'error');
    }
  };

  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  return (
    <>
      <PageHeader title="Departments" description="Departments that own works, files, assets and actions." actions={<Button onClick={() => setEditing('new')}><Plus className="h-4 w-4" /> Add department</Button>} />
      <ErrorNote message={error} onRetry={reload} />
      {loading ? <Loading /> : (
        <div className="table-wrap">
          {!data.length ? <Empty title="No departments yet" /> : (
            <table className="table">
              <thead><tr><th>Code</th><th>Name</th><th>Head</th><th /></tr></thead>
              <tbody>
                {data.map((d) => (
                  <tr key={d._id}>
                    <td className="font-semibold">{d.code}</td>
                    <td>{d.name}{d.description && <div className="text-xs text-muted">{d.description}</div>}</td>
                    <td>{d.head || '—'}</td>
                    <td className="whitespace-nowrap text-right">
                      <Button size="sm" variant="ghost" onClick={() => setEditing(d)}>Edit</Button>
                      <Button size="sm" variant="ghost" onClick={() => remove(d)}>Delete</Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}
      <Modal open={Boolean(editing)} onClose={() => setEditing(null)} title={editing === 'new' ? 'Add department' : 'Edit department'}>
        <form onSubmit={save} className="space-y-4">
          <ErrorNote message={formError} />
          <Field label="Name" required><Input value={f.name || ''} onChange={set('name')} required /></Field>
          <Field label="Short code" hint="Used in file and project numbers, e.g. RWD" required><Input value={f.code || ''} onChange={set('code')} required maxLength={8} /></Field>
          <Field label="Head of department"><Input value={f.head || ''} onChange={set('head')} /></Field>
          <Field label="Description"><Textarea value={f.description || ''} onChange={set('description')} /></Field>
          <div className="flex justify-end gap-2 border-t border-line pt-4">
            <Button type="button" variant="secondary" onClick={() => setEditing(null)}>Cancel</Button>
            <Button loading={busy}>Save</Button>
          </div>
        </form>
      </Modal>
    </>
  );
}
