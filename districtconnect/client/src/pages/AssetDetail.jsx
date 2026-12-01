import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Pencil, Trash2, Plus } from 'lucide-react';
import useFetch from '../lib/useFetch';
import api, { errMsg, toFormData } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { fmtDate, fmtMoney, toInputDate } from '../lib/format';
import { AssetForm } from './Assets';
import ActionForm from '../components/ActionForm';
import { AttachmentList, FilePicker } from '../components/Attachments';
import { Button, Detail, DueText, Empty, ErrorNote, Field, Input, Loading, PageHeader, Select, StatusBadge, Tabs, Textarea, useToast } from '../components/ui';

export default function AssetDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const { can } = useAuth();
  const { data: a, setData, loading, error, reload } = useFetch(`/assets/${id}`);
  const [tab, setTab] = useState('inspections');
  const [editing, setEditing] = useState(false);
  const [assigning, setAssigning] = useState(false);
  const [insp, setInsp] = useState({ date: toInputDate(new Date()), condition: 'good', notes: '' });
  const [photos, setPhotos] = useState([]);
  const [mnt, setMnt] = useState({ date: toInputDate(new Date()), description: '', cost: '', vendor: '' });
  const [busy, setBusy] = useState(false);

  if (loading && !a) return <Loading />;
  if (error) return <ErrorNote message={error} onRetry={reload} />;

  const post = async (url, body, msg, reset) => {
    setBusy(true);
    try {
      const res = await api.post(url, body);
      setData(res.data);
      toast(msg);
      reset();
    } catch (err) {
      toast(errMsg(err), 'error');
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    if (!window.confirm(`Delete ${a.assetCode}?`)) return;
    try {
      await api.delete(`/assets/${a._id}`);
      toast('Asset deleted');
      navigate('/assets');
    } catch (err) {
      toast(errMsg(err), 'error');
    }
  };

  const totalMaintenance = a.maintenance.reduce((s, m) => s + (m.cost || 0), 0);

  return (
    <>
      <PageHeader
        back={<Link to="/assets" className="mb-2 inline-flex items-center gap-1 text-sm font-medium text-pine hover:underline"><ArrowLeft className="h-4 w-4" /> Assets</Link>}
        title={a.name}
        description={`${a.assetCode} · ${a.category}`}
        actions={
          <>
            {can('admin', 'officer') && <Button variant="secondary" onClick={() => setAssigning(true)}><Plus className="h-4 w-4" /> Assign repair action</Button>}
            {can('admin', 'officer') && <Button variant="secondary" onClick={() => setEditing(true)}><Pencil className="h-4 w-4" /> Edit</Button>}
            {can('admin') && <Button variant="secondary" onClick={remove} aria-label="Delete asset"><Trash2 className="h-4 w-4 text-brick" /></Button>}
          </>
        }
      />
      <div className="panel mb-6 grid grid-cols-2 gap-4 p-5 md:grid-cols-4">
        <Detail label="Condition"><StatusBadge status={a.condition} /></Detail>
        <Detail label="Next inspection"><DueText date={a.nextInspectionDue} /></Detail>
        <Detail label="Department">{a.department?.name}</Detail>
        <Detail label="Responsible officer">{a.responsibleOfficer?.name}</Detail>
        <Detail label="Location">{[a.location?.address, a.location?.block].filter(Boolean).join(', ')}</Detail>
        <Detail label="Acquired">{fmtDate(a.acquiredOn)}</Detail>
        <Detail label="Book value">{fmtMoney(a.value)}</Detail>
        <Detail label="Maintenance spend">{fmtMoney(totalMaintenance)}</Detail>
        {a.notes && <p className="col-span-full text-sm text-muted">{a.notes}</p>}
      </div>

      <Tabs value={tab} onChange={setTab} tabs={[{ value: 'inspections', label: 'Inspections', count: a.inspections.length }, { value: 'maintenance', label: 'Maintenance', count: a.maintenance.length }]} />

      {tab === 'inspections' && (
        <div className="grid gap-6 lg:grid-cols-[1fr_1.3fr]">
          <form
            className="panel space-y-3 p-4"
            onSubmit={(e) => {
              e.preventDefault();
              post(`/assets/${a._id}/inspections`, toFormData({ ...insp, photos }), 'Inspection recorded', () => { setInsp({ ...insp, notes: '' }); setPhotos([]); });
            }}
          >
            <h3 className="font-bold">Record inspection</h3>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Date"><Input type="date" value={insp.date} onChange={(e) => setInsp({ ...insp, date: e.target.value })} /></Field>
              <Field label="Condition found">
                <Select value={insp.condition} onChange={(e) => setInsp({ ...insp, condition: e.target.value })}>
                  <option value="good">Good</option><option value="fair">Fair</option><option value="poor">Poor</option><option value="unusable">Unusable</option>
                </Select>
              </Field>
            </div>
            <Field label="Observations"><Textarea value={insp.notes} onChange={(e) => setInsp({ ...insp, notes: e.target.value })} /></Field>
            <FilePicker files={photos} onChange={setPhotos} accept="image/jpeg,image/png,image/webp" label="Add photographs" />
            <p className="text-xs text-muted">The next inspection date is set {a.inspectionIntervalDays} days after this one.</p>
            <div className="flex justify-end"><Button loading={busy}>Save inspection</Button></div>
          </form>
          <div className="panel">
            {a.inspections.length === 0 ? <Empty title="No inspections recorded" /> : (
              <ol className="divide-y divide-line">
                {[...a.inspections].reverse().map((i) => (
                  <li key={i._id} className="p-4">
                    <div className="flex items-center justify-between"><StatusBadge status={i.condition} /><span className="text-xs text-muted">{fmtDate(i.date)} · {i.by?.name}</span></div>
                    {i.notes && <p className="mt-1 text-sm">{i.notes}</p>}
                    <AttachmentList files={i.photos} />
                  </li>
                ))}
              </ol>
            )}
          </div>
        </div>
      )}

      {tab === 'maintenance' && (
        <div className="grid gap-6 lg:grid-cols-[1fr_1.3fr]">
          <form
            className="panel space-y-3 p-4"
            onSubmit={(e) => {
              e.preventDefault();
              post(`/assets/${a._id}/maintenance`, mnt, 'Maintenance recorded', () => setMnt({ ...mnt, description: '', cost: '', vendor: '' }));
            }}
          >
            <h3 className="font-bold">Record maintenance</h3>
            <Field label="Work carried out" required><Textarea value={mnt.description} onChange={(e) => setMnt({ ...mnt, description: e.target.value })} required /></Field>
            <div className="grid grid-cols-3 gap-3">
              <Field label="Date"><Input type="date" value={mnt.date} onChange={(e) => setMnt({ ...mnt, date: e.target.value })} /></Field>
              <Field label="Cost (₹)"><Input type="number" min="0" value={mnt.cost} onChange={(e) => setMnt({ ...mnt, cost: e.target.value })} /></Field>
              <Field label="Agency"><Input value={mnt.vendor} onChange={(e) => setMnt({ ...mnt, vendor: e.target.value })} /></Field>
            </div>
            <div className="flex justify-end"><Button loading={busy}>Save</Button></div>
          </form>
          <div className="panel">
            {a.maintenance.length === 0 ? <Empty title="No maintenance recorded" /> : (
              <table className="table">
                <thead><tr><th>Date</th><th>Work</th><th className="text-right">Cost</th></tr></thead>
                <tbody>
                  {[...a.maintenance].reverse().map((m) => (
                    <tr key={m._id}>
                      <td className="whitespace-nowrap">{fmtDate(m.date)}</td>
                      <td>{m.description}<div className="text-xs text-muted">{[m.vendor, m.by?.name].filter(Boolean).join(' · ')}</div></td>
                      <td className="whitespace-nowrap text-right tabular-nums">{fmtMoney(m.cost)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}

      <AssetForm open={editing} onClose={() => setEditing(false)} asset={a} onSaved={setData} />
      <ActionForm
        open={assigning}
        onClose={() => setAssigning(false)}
        linked={{ kind: 'Asset', id: a._id, label: `${a.assetCode} ${a.name}` }}
        defaultTitle={`Repair: ${a.name}`}
      />
    </>
  );
}
