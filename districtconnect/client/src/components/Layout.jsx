import { useEffect, useRef, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard, HardHat, FolderOpen, ListChecks, Building2, MessageSquareWarning, BarChart3,
  Users, Landmark, History, Bell, Menu, LogOut, KeyRound, X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import api, { errMsg } from '../lib/api';
import { label } from '../lib/format';
import { Button, Field, Input, Modal, useToast } from './ui';

const NAV = [
  { to: '/', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/projects', label: 'Works and programmes', icon: HardHat },
  { to: '/files', label: 'Files', icon: FolderOpen },
  { to: '/actions', label: 'Actions and follow-up', icon: ListChecks },
  { to: '/assets', label: 'Departmental assets', icon: Building2 },
  { to: '/feedback', label: 'Public feedback', icon: MessageSquareWarning },
  { to: '/reports', label: 'Reports', icon: BarChart3, roles: ['admin', 'officer'] },
];
const ADMIN_NAV = [
  { to: '/admin/users', label: 'Users', icon: Users },
  { to: '/admin/departments', label: 'Departments', icon: Landmark },
  { to: '/admin/activity', label: 'Activity log', icon: History },
];

function NavItem({ item, onClick }) {
  const Icon = item.icon;
  return (
    <NavLink
      to={item.to}
      end={item.end}
      onClick={onClick}
      className={({ isActive }) =>
        `flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium ${
          isActive ? 'bg-white/10 text-white' : 'text-white/70 hover:bg-white/5 hover:text-white'
        }`
      }
    >
      <Icon className="h-4 w-4 shrink-0" aria-hidden />
      {item.label}
    </NavLink>
  );
}

function Notifications() {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState([]);
  const navigate = useNavigate();
  const ref = useRef(null);
  const location = useLocation();

  useEffect(() => {
    api.get('/dashboard/notifications').then((r) => setItems(r.data)).catch(() => {});
  }, [location.pathname]);

  useEffect(() => {
    const close = (e) => ref.current && !ref.current.contains(e.target) && setOpen(false);
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);

  const go = (n) => {
    setOpen(false);
    navigate(n.kind === 'action' ? `/actions?open=${n.id}` : n.kind === 'file' ? `/files/${n.id}` : `/feedback?open=${n.id}`);
  };
  const urgent = items.filter((i) => i.severity === 'high').length;

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setOpen((o) => !o)}
        className="relative rounded-md p-2 text-muted hover:bg-canvas hover:text-ink"
        aria-label={`Notifications (${items.length})`}
      >
        <Bell className="h-5 w-5" />
        {items.length > 0 && (
          <span className={`absolute right-1 top-1 min-w-[18px] rounded-full px-1 text-[11px] font-bold leading-[18px] text-white ${urgent ? 'bg-brick' : 'bg-ochre'}`}>
            {items.length}
          </span>
        )}
      </button>
      {open && (
        <div className="absolute right-0 z-40 mt-2 w-[340px] max-w-[calc(100vw-2rem)] rounded-lg border border-line bg-white shadow-xl">
          <div className="border-b border-line px-4 py-2.5 text-sm font-bold">Needs your attention</div>
          <div className="max-h-[60vh] overflow-y-auto">
            {items.length === 0 && <p className="px-4 py-6 text-center text-sm text-muted">Nothing pending with you.</p>}
            {items.map((n) => (
              <button key={`${n.kind}-${n.id}`} onClick={() => go(n)} className="block w-full border-b border-line/60 px-4 py-2.5 text-left hover:bg-canvas">
                <span className="block text-sm font-medium text-ink">{n.title}</span>
                <span className={`text-xs ${n.severity === 'high' ? 'font-semibold text-brick' : 'text-muted'}`}>{n.detail}</span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function PasswordModal({ open, onClose }) {
  const toast = useToast();
  const [form, setForm] = useState({ currentPassword: '', newPassword: '' });
  const [busy, setBusy] = useState(false);
  const save = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await api.put('/auth/password', form);
      toast('Password changed');
      setForm({ currentPassword: '', newPassword: '' });
      onClose();
    } catch (err) {
      toast(errMsg(err), 'error');
    } finally {
      setBusy(false);
    }
  };
  return (
    <Modal open={open} onClose={onClose} title="Change password">
      <form onSubmit={save} className="space-y-3">
        <Field label="Current password" required>
          <Input type="password" autoComplete="current-password" value={form.currentPassword} onChange={(e) => setForm({ ...form, currentPassword: e.target.value })} required />
        </Field>
        <Field label="New password" hint="At least 8 characters." required>
          <Input type="password" autoComplete="new-password" minLength={8} value={form.newPassword} onChange={(e) => setForm({ ...form, newPassword: e.target.value })} required />
        </Field>
        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="secondary" onClick={onClose}>Cancel</Button>
          <Button loading={busy}>Change password</Button>
        </div>
      </form>
    </Modal>
  );
}

export default function Layout() {
  const { user, logout, can } = useAuth();
  const [menu, setMenu] = useState(false);
  const [pw, setPw] = useState(false);
  const navigate = useNavigate();
  const close = () => setMenu(false);

  const sidebar = (
    <div className="flex h-full flex-col">
      <div className="px-5 pb-5 pt-6">
        <p className="text-lg font-extrabold tracking-tight text-white">DistrictConnect</p>
        <p className="text-xs text-white/60">District Administration, Khagaria</p>
      </div>
      <nav className="flex-1 space-y-0.5 overflow-y-auto px-3" aria-label="Main">
        {NAV.filter((n) => !n.roles || can(...n.roles)).map((n) => (
          <NavItem key={n.to} item={n} onClick={close} />
        ))}
        {can('admin') && (
          <>
            <p className="px-3 pb-1 pt-5 text-xs font-semibold text-white/50">Administration</p>
            {ADMIN_NAV.map((n) => (
              <NavItem key={n.to} item={n} onClick={close} />
            ))}
          </>
        )}
      </nav>
      <div className="border-t border-white/10 px-5 py-4 text-xs text-white/60">
        <a href="/public/feedback" target="_blank" rel="noreferrer" className="hover:text-white">
          Open public feedback page
        </a>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen lg:pl-64">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 bg-pine lg:block">{sidebar}</aside>
      {menu && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-ink/50" onClick={close} />
          <aside className="absolute inset-y-0 left-0 w-72 bg-pine">
            <button onClick={close} className="absolute right-3 top-5 p-1 text-white/70" aria-label="Close menu">
              <X className="h-5 w-5" />
            </button>
            {sidebar}
          </aside>
        </div>
      )}

      <header className="sticky top-0 z-20 flex items-center gap-3 border-b border-line bg-white/95 px-4 py-2.5 backdrop-blur sm:px-6">
        <button className="rounded-md p-2 text-muted hover:bg-canvas lg:hidden" onClick={() => setMenu(true)} aria-label="Open menu">
          <Menu className="h-5 w-5" />
        </button>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold">{user.name}</p>
          <p className="truncate text-xs text-muted">
            {label(user.role)}
            {user.department ? `, ${user.department.name}` : ''}
          </p>
        </div>
        <Notifications />
        <button onClick={() => setPw(true)} className="rounded-md p-2 text-muted hover:bg-canvas hover:text-ink" aria-label="Change password" title="Change password">
          <KeyRound className="h-5 w-5" />
        </button>
        <button
          onClick={() => {
            logout();
            navigate('/login');
          }}
          className="flex items-center gap-1.5 rounded-md px-2 py-2 text-sm font-medium text-muted hover:bg-canvas hover:text-ink"
        >
          <LogOut className="h-4 w-4" /> <span className="hidden sm:inline">Sign out</span>
        </button>
      </header>

      <main className="mx-auto max-w-[1400px] px-4 py-6 sm:px-6 lg:px-8">
        <Outlet />
      </main>
      <PasswordModal open={pw} onClose={() => setPw(false)} />
    </div>
  );
}
