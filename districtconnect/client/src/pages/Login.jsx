import { useState } from 'react';
import { Navigate, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { errMsg } from '../lib/api';
import { Button, ErrorNote, Field, Input } from '../components/ui';

const DEMO = [
  ['District administrator', 'admin@districtconnect.local', 'Admin@123'],
  ['Department officer (RWD)', 'officer.rwd@districtconnect.local', 'Officer@123'],
  ['Field staff (RWD)', 'field.rwd@districtconnect.local', 'Field@123'],
];

export default function Login() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [params] = useSearchParams();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState(params.get('expired') ? 'Your session has expired. Sign in again.' : '');
  const [busy, setBusy] = useState(false);

  if (user) return <Navigate to="/" replace />;

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await login(email, password);
      navigate(location.state?.from || '/', { replace: true });
    } catch (err) {
      setError(errMsg(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="grid min-h-screen lg:grid-cols-[1.1fr_1fr]">
      <section className="relative hidden overflow-hidden bg-pine p-12 text-white lg:flex lg:flex-col lg:justify-between">
        <div>
          <p className="text-sm text-white/70">Office of the District Magistrate, Khagaria, Bihar</p>
        </div>
        <div className="max-w-md">
          <h1 className="text-[2.6rem] font-extrabold leading-[1.05] tracking-[-0.02em]">
            Every work, file and follow-up in the district, in one place.
          </h1>
          <p className="mt-5 text-base leading-relaxed text-white/75">
            Track public works and programmes, move files between departments, and see what is overdue before it becomes a problem.
          </p>
        </div>
        <p className="text-xs text-white/50">For authorised officers only. Activity is logged.</p>
        {/* River lines: the district sits between the Ganga, Kosi and Gandak */}
        <svg className="absolute -right-10 bottom-24 opacity-[0.08]" width="360" height="360" viewBox="0 0 100 100" aria-hidden>
          <path d="M10 70 C 25 40, 45 80, 60 50 S 85 30, 95 45" stroke="white" strokeWidth="6" fill="none" />
          <path d="M5 85 C 30 60, 50 95, 70 70 S 90 60, 100 65" stroke="white" strokeWidth="3" fill="none" />
        </svg>
      </section>

      <section className="flex items-center justify-center px-5 py-12">
        <div className="w-full max-w-sm">
          <p className="text-2xl font-extrabold tracking-tight text-pine">DistrictConnect</p>
          <h2 className="mt-6 text-xl font-bold">Sign in</h2>
          <p className="mt-1 text-sm text-muted">Use the account issued by the district administration.</p>
          <form onSubmit={submit} className="mt-6 space-y-4">
            <ErrorNote message={error} />
            <Field label="Email">
              <Input type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} required autoFocus />
            </Field>
            <Field label="Password">
              <Input type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
            </Field>
            <Button className="w-full" loading={busy}>
              Sign in
            </Button>
          </form>

          <div className="mt-8 rounded-lg border border-line bg-white p-4">
            <p className="text-sm font-semibold">Demo accounts (sample data)</p>
            <ul className="mt-2 space-y-1">
              {DEMO.map(([role, e, p]) => (
                <li key={e}>
                  <button
                    type="button"
                    className="w-full rounded px-2 py-1.5 text-left text-sm hover:bg-canvas"
                    onClick={() => {
                      setEmail(e);
                      setPassword(p);
                    }}
                  >
                    <span className="font-medium">{role}</span>
                    <span className="block text-xs text-muted">{e} / {p}</span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
          <a href="/public/feedback" className="mt-6 block text-center text-sm font-semibold text-pine underline-offset-2 hover:underline">
            Citizen? Report an issue with a public work
          </a>
        </div>
      </section>
    </div>
  );
}
