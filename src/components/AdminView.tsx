import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Ban,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Laptop,
  Loader2,
  RefreshCw,
  Search,
  Shield,
  ShieldAlert,
  Users,
} from 'lucide-react';
import {
  collection,
  doc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  updateDoc,
  type Timestamp,
} from 'firebase/firestore';
import {
  BOOTSTRAPPED_ADMIN_EMAIL,
  OperationType,
  db,
  handleFirestoreError,
} from '../firebase.ts';
import { useAuth, type UserProfileDoc } from './AuthContext.tsx';

interface UserDeviceDoc {
  deviceId: string;
  userId: string;
  label: string;
  platform: string;
  browser: string;
  userAgentSummary: string;
  screen: string;
  timezone: string;
  createdAt?: Timestamp | null;
  lastSeenAt?: Timestamp | null;
}

function formatDate(ts?: Timestamp | null): string {
  if (!ts || typeof ts.toDate !== 'function') return '—';
  try {
    return ts.toDate().toLocaleString([], {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '—';
  }
}

export function AdminView() {
  const { user, isAdmin } = useAuth();
  const [users, setUsers] = useState<UserProfileDoc[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'blocked'>('all');
  const [busyUid, setBusyUid] = useState<string | null>(null);

  const [expandedUid, setExpandedUid] = useState<string | null>(null);
  const [devicesByUser, setDevicesByUser] = useState<Record<string, UserDeviceDoc[]>>({});
  const [loadingDevicesFor, setLoadingDevicesFor] = useState<string | null>(null);

  const loadUsers = useCallback(async () => {
    if (!isAdmin) return;
    setLoading(true);
    setError(null);
    try {
      const snap = await getDocs(query(collection(db, 'users'), limit(100)));
      const rows: UserProfileDoc[] = snap.docs.map((d) => {
        const data = d.data() as Partial<UserProfileDoc>;
        return {
          uid: data.uid || d.id,
          email: data.email || '',
          displayName: data.displayName || 'User',
          photoUrl: data.photoUrl,
          status: data.status === 'blocked' ? 'blocked' : 'active',
          deviceCount: typeof data.deviceCount === 'number' ? data.deviceCount : 0,
          lastDeviceLabel: data.lastDeviceLabel || 'Unknown device',
          createdAt: data.createdAt ?? null,
          lastSeenAt: data.lastSeenAt ?? null,
        };
      });
      rows.sort((a, b) => {
        const ta = a.lastSeenAt?.toMillis?.() ?? 0;
        const tb = b.lastSeenAt?.toMillis?.() ?? 0;
        return tb - ta;
      });
      setUsers(rows);
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.LIST, 'users');
      } catch (formatted) {
        setError(formatted instanceof Error ? formatted.message : 'Unable to load users.');
      }
    } finally {
      setLoading(false);
    }
  }, [isAdmin]);

  useEffect(() => {
    void loadUsers();
  }, [loadUsers]);

  const toggleDevices = async (uid: string) => {
    if (expandedUid === uid) {
      setExpandedUid(null);
      return;
    }
    setExpandedUid(uid);
    if (devicesByUser[uid]) return;

    setLoadingDevicesFor(uid);
    try {
      const snap = await getDocs(query(collection(db, 'users', uid, 'devices'), limit(25)));
      const list = snap.docs.map((d) => ({
        ...(d.data() as UserDeviceDoc),
        deviceId: d.id,
      }));
      list.sort((a, b) => {
        const ta = a.lastSeenAt?.toMillis?.() ?? 0;
        const tb = b.lastSeenAt?.toMillis?.() ?? 0;
        return tb - ta;
      });
      setDevicesByUser((prev) => ({ ...prev, [uid]: list }));
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.LIST, `users/${uid}/devices`);
      } catch (formatted) {
        setError(formatted instanceof Error ? formatted.message : 'Unable to load devices.');
      }
    } finally {
      setLoadingDevicesFor(null);
    }
  };

  const handleToggleBlock = async (target: UserProfileDoc) => {
    if (target.uid === user?.uid) return;
    const nextStatus: 'active' | 'blocked' = target.status === 'blocked' ? 'active' : 'blocked';
    setBusyUid(target.uid);
    setError(null);
    try {
      await updateDoc(doc(db, 'users', target.uid), {
        status: nextStatus,
        lastSeenAt: serverTimestamp(),
      });
      setUsers((prev) =>
        prev.map((u) => (u.uid === target.uid ? { ...u, status: nextStatus } : u)),
      );
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.UPDATE, `users/${target.uid}`);
      } catch (formatted) {
        setError(formatted instanceof Error ? formatted.message : 'Failed to update user status.');
      }
    } finally {
      setBusyUid(null);
    }
  };

  const stats = useMemo(() => {
    const total = users.length;
    const active = users.filter((u) => u.status === 'active').length;
    const blocked = users.filter((u) => u.status === 'blocked').length;
    const devices = users.reduce((sum, u) => sum + (u.deviceCount || 0), 0);
    return { total, active, blocked, devices };
  }, [users]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return users.filter((u) => {
      if (statusFilter !== 'all' && u.status !== statusFilter) return false;
      if (!q) return true;
      return (
        u.displayName.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.lastDeviceLabel.toLowerCase().includes(q)
      );
    });
  }, [users, search, statusFilter]);

  if (!isAdmin) {
    return (
      <div className="h-full flex items-center justify-center p-6">
        <div className="max-w-md w-full glass-surface rounded-2xl p-6 text-center space-y-3">
          <div className="w-11 h-11 rounded-2xl bg-rose-500/12 text-rose-500 flex items-center justify-center mx-auto">
            <ShieldAlert className="w-5 h-5" />
          </div>
          <h2 className="text-[18px] font-semibold text-slate-900 dark:text-white">
            Admin access required
          </h2>
          <p className="text-[13px] text-slate-600 dark:text-slate-400">
            Sign in with the verified administrator account to view registered users, emails, and devices.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="h-full overflow-y-auto prism-scroll px-5 py-6">
      <div className="max-w-5xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
          <div>
            <h1 className="text-[22px] font-semibold tracking-tight text-slate-900 dark:text-white flex items-center gap-2">
              <Shield className="w-5 h-5 text-emerald-500" />
              <span>Admin Console</span>
            </h1>
            <p className="text-[13.5px] text-slate-600 dark:text-slate-400 mt-1">
              Manage registered accounts, review connected devices, and block or unblock access in real time.
            </p>
          </div>
          <button
            type="button"
            disabled={loading}
            onClick={() => void loadUsers()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-[12.5px] font-medium glass-surface glass-surface-interactive text-slate-800 dark:text-slate-100 cursor-pointer shrink-0 disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        </div>

        {/* KPI Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {[
            { label: 'Total Users', value: stats.total, icon: Users },
            { label: 'Active', value: stats.active, icon: CheckCircle2 },
            { label: 'Blocked', value: stats.blocked, icon: Ban },
            { label: 'Registered Devices', value: stats.devices, icon: Laptop },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <div key={item.label} className="glass-surface rounded-2xl p-4">
                <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-[12px]">
                  <span>{item.label}</span>
                  <Icon className="w-3.5 h-3.5" />
                </div>
                <div className="text-[24px] font-semibold tracking-tight text-slate-900 dark:text-white mt-1 tabular-nums">
                  {item.value}
                </div>
              </div>
            );
          })}
        </div>

        {/* Filter Bar */}
        <div className="flex flex-col sm:flex-row gap-2.5">
          <div className="relative flex-1 min-w-0">
            <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by name, email, or device..."
              className="w-full pl-10 pr-3.5 py-2 rounded-xl text-[13px] glass-surface text-slate-900 dark:text-white placeholder:text-slate-400 outline-none"
            />
          </div>
          <div className="inline-flex items-center gap-1 p-1 rounded-xl glass-surface shrink-0">
            {(['all', 'active', 'blocked'] as const).map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setStatusFilter(f)}
                className={`px-3 py-1.5 rounded-lg text-[12.5px] font-medium capitalize cursor-pointer transition-colors ${
                  statusFilter === f
                    ? 'glass-active text-slate-900 dark:text-white'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {f}
              </button>
            ))}
          </div>
        </div>

        {error && (
          <div className="glass-surface rounded-2xl p-4 border border-rose-500/25 text-[13px] text-rose-600 dark:text-rose-400">
            {error}
          </div>
        )}

        {/* User List */}
        {loading ? (
          <div className="glass-surface rounded-2xl p-10 flex items-center justify-center gap-2 text-[13.5px] text-slate-500 dark:text-slate-400">
            <Loader2 className="w-4 h-4 animate-spin" />
            <span>Loading registered accounts...</span>
          </div>
        ) : filtered.length === 0 ? (
          <div className="glass-surface rounded-2xl p-10 text-center text-[13.5px] text-slate-500 dark:text-slate-400">
            No matching registered users found.
          </div>
        ) : (
          <div className="space-y-3">
            {filtered.map((u) => {
              const isSelf = u.uid === user?.uid;
              const isBootstrappedAdmin =
                u.email.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase();
              const isExpanded = expandedUid === u.uid;
              const devList = devicesByUser[u.uid] ?? [];
              const loadingDev = loadingDevicesFor === u.uid;

              return (
                <div key={u.uid} className="glass-surface rounded-2xl overflow-hidden">
                  <div className="p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-[14.5px] font-semibold text-slate-900 dark:text-white truncate">
                          {u.displayName}
                        </span>
                        {isBootstrappedAdmin && (
                          <span className="text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
                            Admin
                          </span>
                        )}
                        <span
                          className={`text-[11.5px] font-medium ${
                            u.status === 'blocked'
                              ? 'text-rose-600 dark:text-rose-400'
                              : 'text-emerald-600 dark:text-emerald-400'
                          }`}
                        >
                          {u.status === 'blocked' ? 'Blocked' : 'Active'}
                        </span>
                      </div>
                      <div className="text-[13px] text-slate-600 dark:text-slate-300 break-all">
                        {u.email}
                      </div>
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11.5px] text-slate-500 dark:text-slate-400">
                        <span>Devices: {u.deviceCount}</span>
                        <span>Last device: {u.lastDeviceLabel}</span>
                        <span>Joined: {formatDate(u.createdAt)}</span>
                        <span>Last seen: {formatDate(u.lastSeenAt)}</span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => void toggleDevices(u.uid)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[12.5px] font-medium glass-surface glass-surface-interactive text-slate-800 dark:text-slate-100 cursor-pointer"
                      >
                        <Laptop className="w-3.5 h-3.5" />
                        <span>Devices ({u.deviceCount})</span>
                        {isExpanded ? (
                          <ChevronUp className="w-3.5 h-3.5" />
                        ) : (
                          <ChevronDown className="w-3.5 h-3.5" />
                        )}
                      </button>

                      {!isSelf && (
                        <button
                          type="button"
                          disabled={busyUid === u.uid}
                          onClick={() => void handleToggleBlock(u)}
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[12.5px] font-medium cursor-pointer disabled:opacity-50 transition-colors ${
                            u.status === 'blocked'
                              ? 'glass-btn-primary'
                              : 'glass-surface text-rose-600 dark:text-rose-400 hover:bg-rose-500/12'
                          }`}
                        >
                          {busyUid === u.uid ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : u.status === 'blocked' ? (
                            <CheckCircle2 className="w-3.5 h-3.5" />
                          ) : (
                            <Ban className="w-3.5 h-3.5" />
                          )}
                          <span>{u.status === 'blocked' ? 'Unblock' : 'Block'}</span>
                        </button>
                      )}
                    </div>
                  </div>

                  {isExpanded && (
                    <div className="border-t border-slate-900/6 dark:border-white/7 px-4 py-3.5 bg-slate-950/[0.025] dark:bg-black/20">
                      {loadingDev ? (
                        <div className="flex items-center gap-2 text-[12.5px] text-slate-500 dark:text-slate-400">
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          <span>Loading registered devices...</span>
                        </div>
                      ) : devList.length === 0 ? (
                        <div className="text-[12.5px] text-slate-500 dark:text-slate-400">
                          No device records stored yet for this user.
                        </div>
                      ) : (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                          {devList.map((dev) => (
                            <div
                              key={dev.deviceId}
                              className="rounded-xl glass-surface p-3 space-y-1 text-[12px]"
                            >
                              <div className="font-medium text-slate-900 dark:text-white flex items-center gap-1.5">
                                <Laptop className="w-3.5 h-3.5 text-slate-400" />
                                <span>{dev.label || `${dev.browser} on ${dev.platform}`}</span>
                              </div>
                              <div className="text-slate-600 dark:text-slate-300">
                                {dev.platform} · {dev.browser} · {dev.screen}
                              </div>
                              <div className="text-slate-500 dark:text-slate-400">
                                Timezone: {dev.timezone || '—'}
                              </div>
                              <div className="text-slate-500 dark:text-slate-400 truncate" title={dev.userAgentSummary}>
                                {dev.userAgentSummary}
                              </div>
                              <div className="text-[11px] text-slate-400 pt-0.5">
                                First seen: {formatDate(dev.createdAt)} · Last seen: {formatDate(dev.lastSeenAt)}
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
