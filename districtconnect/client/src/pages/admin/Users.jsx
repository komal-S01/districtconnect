import { useEffect, useMemo, useState } from 'react';
import { Plus, Search } from 'lucide-react';
import useFetch from '../../lib/useFetch';
import api, { errMsg } from '../../lib/api';
import { useDepartments } from '../../lib/lookups';
import { fmtDateTime, label } from '../../lib/format';
import { Badge, Button, Empty, ErrorNote, Field, Input, Loading, Modal, PageHeader, Select, useToast } from '../../components/ui';

function UserForm({ open, onClose, user, onSaved }) {
  const toast = useToast();
  const departments = useDepartments();
  const [f, setF] = useState({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setError('');
    setF(
      user
        ? { name: user.name, email: user.email, role: user.role, department: user.department?._id || '', designation: user.designation || '', phone: user.phone || '', password: '' }
        : { name: '', email: '', role: 'officer', department: '', designation: '', phone: '', password: '' }
    );
  }, [open, user]);

  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  const save = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    const body = { ...f };
    if (!body.password) delete body.password;
    if (body.role === 'admin' && !body.department) delete body.department;
    try {
      const res = user ? await api.put(`/users/${user._id}`, body) : await api.post('/users', body);
      toast(user ? 'User updated' : `Account created for ${res.data.name}`);
      onSaved();
      onClose();
    } catch (err) {
      setError(errMsg(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} title={user ? `Edit ${user.name}` : 'Add a user'}>
      <form onSubmit={save} className="space-y-4">
        <ErrorNote message={error} />
        <Field label="Full name" required><Input value={f.name || ''} onChange={set('name')} required /></Field>
        <Field label="Email" required><Input type="email" value={f.email || ''} onChange={set('email')} required /></Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Role">
            <Select value={f.role} onChange={set('role')}>
              <option value="admin">District administrator</option>
              <option value="officer">Department officer</option>
              <option value="field">Field staff</option>
            </Select>
          </Field>
          <Field label="Department" required={f.role !== 'admin'}>
            <Select value={f.department || ''} onChange={set('department')} required={f.role !== 'admin'}>
              <option value="">{f.role === 'admin' ? 'District office' : 'Choose…'}</option>
              {departments.map((d) => <option key={d._id} value={d._id}>{d.name}</option>)}
            </Select>
          </Field>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Designation"><Input value={f.designation || ''} onChange={set('designation')} /></Field>
          <Field label="Mobile"><Input value={f.phone || ''} onChange={set('phone')} /></Field>
        </div>
        <Field label={user ? 'New password' : 'Password'} hint={user ? 'Leave blank to keep the current password.' : 'At least 8 characters. Share it securely.'} required={!user}>
          <Input type="password" autoComplete="new-password" minLength={8} value={f.password || ''} onChange={set('password')} required={!user} />
        </Field>
        <div className="flex justify-end gap-2 border-t border-line pt-4">
          <Button type="button" variant="secondary" onClick={onClose}>Cancel</Button>
          <Button loading={busy}>{user ? 'Save changes' : 'Create account'}</Button>
        </div>
      </form>
    </Modal>
  );
}

export default function Users() {
  const toast = useToast();
  const { data, loading, error, reload } = useFetch('/users', []);
  const [q, setQ] = useState('');
  const [editing, setEditing] = useState(null); // null | 'new' | user

  const rows = useMemo(() => {
    const s = q.trim().toLowerCase();
    return (data || []).filter((u) => !s || [u.name, u.email, u.designation, u.department?.name].some((v) => v?.toLowerCase().includes(s)));
  }, [data, q]);

  const toggle = async (u) => {
    try {
      await api.put(`/users/${u._id}`, { active: !u.active });
      toast(u.active ? `${u.name} deactivated` : `${u.name} reactivated`);
      reload();
    } catch (err) {
      toast(errMsg(err), 'error');
    }
  };

  return (
    <>
      <PageHeader title="Users" description="Officers and staff who can sign in, their role and department." actions={<Button onClick={() => setEditing('new')}><Plus className="h-4 w-4" /> Add user</Button>} />
      <div className="relative mb-4 max-w-md">
        <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-muted" />
        <Input placeholder="Search name, email or department" value={q} onChange={(e) => setQ(e.target.value)} style={{ paddingLeft: '2.25rem' }} aria-label="Search users" />
      </div>
      <ErrorNote message={error} onRetry={reload} />
      {loading ? <Loading /> : (
        <div className="table-wrap">
          {rows.length === 0 ? <Empty title="No users found" /> : (
            <table className="table">
              <thead><tr><th>Name</th><th>Role</th><th>Department</th><th>Last sign-in</th><th>Status</th><th /></tr></thead>
              <tbody>
                {rows.map((u) => (
                  <tr key={u._id}>
                    <td><span className="font-semibold">{u.name}</span><div className="text-xs text-muted">{u.email}{u.designation ? ` · ${u.designation}` : ''}</div></td>
                    <td className="whitespace-nowrap">{label(u.role)}</td>
                    <td>{u.department?.name || 'District office'}</td>
                    <td className="whitespace-nowrap text-sm">{u.lastLoginAt ? fmtDateTime(u.lastLoginAt) : 'Never'}</td>
                    <td>{u.active ? <Badge tone="green">Active</Badge> : <Badge tone="red">Deactivated</Badge>}</td>
                    <td className="whitespace-nowrap text-right">
                      <Button size="sm" variant="ghost" onClick={() => setEditing(u)}>Edit</Button>
                      <Button size="sm" variant="ghost" onClick={() => toggle(u)}>{u.active ? 'Deactivate' : 'Reactivate'}</Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}
      <UserForm open={Boolean(editing)} onClose={() => setEditing(null)} user={editing === 'new' ? null : editing} onSaved={reload} />
    </>
  );
}
