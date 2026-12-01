import { useState } from 'react';
import api, { errMsg, toFormData } from '../lib/api';
import useFetch from '../lib/useFetch';
import { fmtDateTime, label } from '../lib/format';
import { FilePicker } from '../components/Attachments';
import { Button, ErrorNote, Field, Input, Select, StatusBadge, Textarea } from '../components/ui';

const CATEGORIES = ['Quality of work', 'Work stopped', 'Delay in completion', 'Service not available', 'Safety hazard', 'Other'];

function Submit() {
  const { data: projects } = useFetch('/public/projects', []);
  const blank = { project: '', location: '', category: CATEGORIES[0], description: '', name: '', phone: '' };
  const [f, setF] = useState(blank);
  const [photo, setPhoto] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [ticket, setTicket] = useState(null);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const res = await api.post('/public/feedback', toFormData({ ...f, photo: photo[0] }));
      setTicket(res.data.ticketNo);
      setF(blank);
      setPhoto([]);
    } catch (err) {
      setError(errMsg(err));
    } finally {
      setBusy(false);
    }
  };

  if (ticket)
    return (
      <div className="rounded-lg border border-leaf/30 bg-leaf-soft p-6">
        <p className="text-sm text-leaf">Your feedback has been registered.</p>
        <p className="mt-2 text-sm">Ticket number</p>
        <p className="text-3xl font-extrabold tracking-tight">{ticket}</p>
        <p className="mt-3 text-sm text-muted">Note this number. Use it with your mobile number to check progress.</p>
        <Button variant="secondary" className="mt-4" onClick={() => setTicket(null)}>Report another issue</Button>
      </div>
    );

  return (
    <form onSubmit={submit} className="space-y-4">
      <ErrorNote message={error} />
      <Field label="Which public work is this about?">
        <Select value={f.project} onChange={set('project')}>
          <option value="">Not listed / I don’t know</option>
          {(projects || []).map((p) => (
            <option key={p._id} value={p._id}>{p.title}{p.location?.block ? ` (${p.location.block})` : ''}</option>
          ))}
        </Select>
      </Field>
      <Field label="Place" hint={f.project ? 'Optional: the exact spot, e.g. near the school' : 'Village, ward or landmark'} required={!f.project}>
        <Input value={f.location} onChange={set('location')} required={!f.project} />
      </Field>
      <Field label="Type of concern">
        <Select value={f.category} onChange={set('category')}>{CATEGORIES.map((c) => <option key={c}>{c}</option>)}</Select>
      </Field>
      <Field label="Describe the issue" required>
        <Textarea value={f.description} onChange={set('description')} required minLength={15} placeholder="What is wrong, since when, and who is affected" />
      </Field>
      <FilePicker files={photo} onChange={setPhoto} accept="image/jpeg,image/png,image/webp" label="Add a photo (optional)" multiple={false} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Your name" required><Input value={f.name} onChange={set('name')} required autoComplete="name" /></Field>
        <Field label="Mobile number" required hint="Used only to update you on this ticket">
          <Input value={f.phone} onChange={set('phone')} required inputMode="numeric" pattern="[6-9][0-9]{9}" maxLength={10} autoComplete="tel" />
        </Field>
      </div>
      <Button className="w-full sm:w-auto" loading={busy}>Submit feedback</Button>
    </form>
  );
}

function Track() {
  const [ticketNo, setTicketNo] = useState('');
  const [phone, setPhone] = useState('');
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const check = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    setResult(null);
    try {
      const res = await api.get(`/public/feedback/${encodeURIComponent(ticketNo.trim())}`, { params: { phone: phone.trim() } });
      setResult(res.data);
    } catch (err) {
      setError(errMsg(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <form onSubmit={check} className="space-y-3">
        <Field label="Ticket number"><Input value={ticketNo} onChange={(e) => setTicketNo(e.target.value)} placeholder="FB-2026-00001" required /></Field>
        <Field label="Mobile number used"><Input value={phone} onChange={(e) => setPhone(e.target.value)} inputMode="numeric" maxLength={10} required /></Field>
        <Button variant="secondary" loading={busy}>Check status</Button>
      </form>
      <div className="mt-4"><ErrorNote message={error} /></div>
      {result && (
        <div className="mt-4 rounded-lg border border-line bg-white p-4">
          <div className="flex items-center justify-between">
            <span className="font-bold">{result.ticketNo}</span>
            <StatusBadge status={result.status} />
          </div>
          {result.project && <p className="mt-1 text-sm text-muted">{result.project.title}</p>}
          <ol className="mt-3 space-y-2 border-t border-line pt-3">
            {result.history.map((h, i) => (
              <li key={i} className="text-sm">
                <span className="font-semibold">{label(h.status)}</span> <span className="text-xs text-muted">{fmtDateTime(h.at)}</span>
                {h.note && <p className="text-muted">{h.note}</p>}
              </li>
            ))}
          </ol>
        </div>
      )}
    </div>
  );
}

export default function PublicFeedback() {
  return (
    <div className="min-h-screen bg-canvas">
      <header className="bg-pine px-5 py-8 text-white sm:px-10">
        <div className="mx-auto max-w-5xl">
          <p className="text-sm text-white/70">District Administration, Khagaria</p>
          <h1 className="mt-2 max-w-2xl text-3xl font-extrabold leading-tight tracking-[-0.01em] sm:text-4xl">Tell us about a problem with a public work</h1>
          <p className="mt-3 max-w-xl text-white/75">
            Roads, water supply, buildings and other government works. Each report gets a ticket number and is sent to the responsible department.
          </p>
        </div>
      </header>
      <main className="mx-auto grid max-w-5xl gap-8 px-5 py-8 sm:px-10 lg:grid-cols-[1.5fr_1fr]">
        <section className="panel p-6">
          <h2 className="mb-4 text-lg font-bold">Report an issue</h2>
          <Submit />
        </section>
        <section>
          <h2 className="mb-4 text-lg font-bold">Check your ticket</h2>
          <Track />
          <p className="mt-8 text-xs text-muted">
            For emergencies, contact the district control room directly. Your mobile number is not shown publicly.
          </p>
        </section>
      </main>
    </div>
  );
}
