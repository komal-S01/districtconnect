import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Plus, Search } from 'lucide-react';
import useFetch from '../lib/useFetch';
import api, { errMsg } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { BLOCKS, useDepartments, useDirectory } from '../lib/lookups';
import { fmtMoney, toInputDate } from '../lib/format';
import { Button, DueText, Empty, ErrorNote, Field, Input, Loading, Modal, PageHeader, Select, StatusBadge, Textarea, useToast } from '../components/ui';

export const ASSET_CATEGORIES = ['Building', 'Vehicle', 'Equipment', 'Water supply', 'IT equipment', 'Furniture', 'Land', 'Other'];

export function AssetForm({ open, onClose, asset, onSaved }) {
  const { user } = useAuth();
  const toast = useToast();
  const departments = useDepartments();
  const people = useDirectory();
  const [f, setF] = useState({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setError('');
    setF(
      asset
        ? {
            name: asset.name, category: asset.category, department: asset.department?._id, block: asset.location?.block || '',
            address: asset.location?.address || '', condition: asset.condition, acquiredOn: toInputDate(asset.acquiredOn),
            value: asset.value || '', responsibleOfficer: asset.responsibleOfficer?._id || '', inspectionIntervalDays: asset.inspectionIntervalDays,
            nextInspectionDue: toInputDate(asset.nextInspectionDue), notes: asset.notes || '',
          }
        : { name: '', category: 'Building', department: user.department?._id || '', block: '', address: '', condition: 'good', acquiredOn: '', value: '', responsibleOfficer: '', inspectionIntervalDays: 90, nextInspectionDue: '', notes: '' }
    );
  }, [open, asset, user]);

  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  const save = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    const body = {
      ...f,
      location: { block: f.block, address: f.address },
      value: Number(f.value) || 0,
      inspectionIntervalDays: Number(f.inspectionIntervalDays) || 90,
      responsibleOfficer: f.responsibleOfficer || undefined,
      acquiredOn: f.acquiredOn || undefined,
      nextInspectionDue: f.nextInspectionDue || undefined,
    };
    try {
      const res = asset ? await api.put(`/assets/${asset._id}`, body) : await api.post('/assets', body);
      toast(asset ? 'Asset updated' : `Asset ${res.data.assetCode} added`);
      onSaved(res.data);
      onClose();
    } catch (err) {
      setError(errMsg(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} title={asset ? `Edit ${asset.assetCode}` : 'Add an asset'} wide>
      <form onSubmit={save} className="grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2"><ErrorNote message={error} /></div>
        <Field label="Name" required className="sm:col-span-2"><Input value={f.name || ''} onChange={set('name')} required /></Field>
        <Field label="Category">
          <Select value={f.category} onChange={set('category')}>{ASSET_CATEGORIES.map((c) => <option key={c}>{c}</option>)}</Select>
        </Field>
        {user.role === 'admin' && (
          <Field label="Department" required>
            <Select value={f.department || ''} onChange={set('department')} required>
              <option value="">Choose…</option>
              {departments.map((d) => <option key={d._id} value={d._id}>{d.name}</option>)}
            </Select>
          </Field>
        )}
        <Field label="Block">
          <Select value={f.block} onChange={set('block')}>
            <option value="">Choose…</option>
            {BLOCKS.map((b) => <option key={b}>{b}</option>)}
          </Select>
        </Field>
        <Field label="Address / location"><Input value={f.address || ''} onChange={set('address')} /></Field>
        <Field label="Condition">
          <Select value={f.condition} onChange={set('condition')}>
            <option value="good">Good</option><option value="fair">Fair</option><option value="poor">Poor</option><option value="unusable">Unusable</option>
          </Select>
        </Field>
        <Field label="Responsible officer">
          <Select value={f.responsibleOfficer} onChange={set('responsibleOfficer')}>
            <option value="">Not assigned</option>
            {people.filter((p) => !f.department || p.department?._id === f.department).map((p) => <option key={p._id} value={p._id}>{p.name}</option>)}
          </Select>
        </Field>
        <Field label="Acquired on"><Input type="date" value={f.acquiredOn || ''} onChange={set('acquiredOn')} /></Field>
        <Field label="Book value (₹)"><Input type="number" min="0" value={f.value} onChange={set('value')} /></Field>
        <Field label="Inspect every (days)"><Input type="number" min="1" value={f.inspectionIntervalDays || ''} onChange={set('inspectionIntervalDays')} /></Field>
        <Field label="Next inspection due"><Input type="date" value={f.nextInspectionDue || ''} onChange={set('nextInspectionDue')} /></Field>
        <Field label="Notes" className="sm:col-span-2"><Textarea value={f.notes || ''} onChange={set('notes')} /></Field>
        <div className="flex justify-end gap-2 border-t border-line pt-4 sm:col-span-2">
          <Button type="button" variant="secondary" onClick={onClose}>Cancel</Button>
          <Button loading={busy}>{asset ? 'Save changes' : 'Add asset'}</Button>
        </div>
      </form>
    </Modal>
  );
}

export default function Assets() {
  const { can } = useAuth();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const [q, setQ] = useState('');
  const [creating, setCreating] = useState(false);
  const category = params.get('category') || '';
  const condition = params.get('condition') || '';
  const due = params.get('due') === '1';
  const { data, loading, error, reload } = useFetch(
    `/assets?${new URLSearchParams({ category, condition, ...(due ? { dueInspection: 'true' } : {}) })}`,
    []
  );

  const setParam = (k, v) => {
    const next = new URLSearchParams(params);
    v ? next.set(k, v) : next.delete(k);
    setParams(next, { replace: true });
  };

  const rows = useMemo(() => {
    const s = q.trim().toLowerCase();
    return (data || []).filter((a) => !s || [a.name, a.assetCode, a.location?.block, a.location?.address].some((v) => v?.toLowerCase().includes(s)));
  }, [data, q]);

  return (
    <>
      <PageHeader
        title="Departmental assets"
        description="Buildings, vehicles and equipment with their condition, inspections and maintenance."
        actions={can('admin', 'officer') && <Button onClick={() => setCreating(true)}><Plus className="h-4 w-4" /> Add asset</Button>}
      />
      <div className="mb-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
        <div className="relative lg:col-span-2">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-muted" />
          <Input placeholder="Search name, code or location" value={q} onChange={(e) => setQ(e.target.value)} style={{ paddingLeft: '2.25rem' }} aria-label="Search assets" />
        </div>
        <Select value={category} onChange={(e) => setParam('category', e.target.value)} aria-label="Category">
          <option value="">All categories</option>
          {ASSET_CATEGORIES.map((c) => <option key={c}>{c}</option>)}
        </Select>
        <Select value={due ? 'due' : condition} onChange={(e) => { const v = e.target.value; const n = new URLSearchParams(params); n.delete('due'); n.delete('condition'); if (v === 'due') n.set('due', '1'); else if (v) n.set('condition', v); setParams(n, { replace: true }); }} aria-label="Condition">
          <option value="">Any condition</option>
          <option value="due">Inspection due within 7 days</option>
          <option value="good">Good</option><option value="fair">Fair</option><option value="poor">Poor</option><option value="unusable">Unusable</option>
        </Select>
      </div>
      <ErrorNote message={error} onRetry={reload} />
      {loading ? (
        <Loading />
      ) : (
        <div className="table-wrap">
          {rows.length === 0 ? (
            <Empty title="No assets found">Clear the filters or add an asset.</Empty>
          ) : (
            <table className="table">
              <thead>
                <tr><th>Asset</th><th>Department</th><th>Location</th><th>Responsible</th><th className="text-right">Value</th><th>Next inspection</th><th>Condition</th></tr>
              </thead>
              <tbody>
                {rows.map((a) => (
                  <tr key={a._id} className="clickable" onClick={() => navigate(`/assets/${a._id}`)}>
                    <td><span className="font-semibold">{a.name}</span><div className="text-xs text-muted">{a.assetCode} · {a.category}</div></td>
                    <td>{a.department?.code}</td>
                    <td className="whitespace-nowrap">{a.location?.block || '—'}</td>
                    <td className="whitespace-nowrap">{a.responsibleOfficer?.name || '—'}</td>
                    <td className="whitespace-nowrap text-right tabular-nums">{fmtMoney(a.value)}</td>
                    <td className="whitespace-nowrap"><DueText date={a.nextInspectionDue} /></td>
                    <td><StatusBadge status={a.condition} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}
      <AssetForm open={creating} onClose={() => setCreating(false)} onSaved={(a) => navigate(`/assets/${a._id}`)} />
    </>
  );
}
