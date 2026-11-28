import React, { useEffect, useState } from 'react';
import { Shield, UserPlus, X } from 'lucide-react';
import { apiFetch } from '../../lib/api';
import { useAuth } from '../../context/AuthContext';
import type { StaffRole, StaffUser } from '../../shared/types';

export default function AdminStaff() {
  const { can, status } = useAuth();
  const [staff, setStaff] = useState<StaffUser[]>([]);
  const [logs, setLogs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<StaffRole>('RECEPTIONIST');
  const [resetTargetId, setResetTargetId] = useState<number | null>(null);
  const [resetPwValue, setResetPwValue] = useState('');

  const load = async () => {
    setLoading(true);
    try {
      const [sRes, lRes] = await Promise.all([
        apiFetch<{ staff: StaffUser[] }>('/api/admin/staff'),
        can('audit:read') ? apiFetch<{ logs: any[] }>('/api/admin/audit-logs') : Promise.resolve({ logs: [] }),
      ]);
      setStaff(sRes.staff);
      setLogs(lRes.logs);
    } catch (err: any) {
      setFeedback({ type: 'err', text: err.message });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const createStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/admin/staff', {
        method: 'POST',
        body: JSON.stringify({ name: name.trim(), email: email.trim(), password, role }),
      });
      setName('');
      setEmail('');
      setPassword('');
      setFeedback({ type: 'ok', text: `Staff account created with role ${role}.` });
      await load();
    } catch (err: any) {
      setFeedback({ type: 'err', text: err.message });
    }
  };

  const updateStaff = async (id: number, patch: { role?: StaffRole; is_active?: number; password?: string }) => {
    try {
      await apiFetch(`/api/admin/staff/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(patch),
      });
      setFeedback({ type: 'ok', text: patch.password ? 'Staff password updated cleanly.' : 'Staff permissions updated.' });
      setResetTargetId(null);
      setResetPwValue('');
      await load();
    } catch (err: any) {
      setFeedback({ type: 'err', text: err.message });
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-semibold text-[#1F2421]">Staff Accounts, RBAC & Audit Logs</h2>
        <p className="text-xs text-[#6B706B] mt-0.5">
          Manage property staff roles (Owner, Manager, Receptionist, Content Manager) and inspect the immutable security
          audit log.
        </p>
      </div>

      {feedback && (
        <div
          className={`px-4 py-3 text-xs border flex items-center justify-between ${
            feedback.type === 'ok'
              ? 'bg-[#ECFDF5] border-[#A7F3D0] text-[#065F46]'
              : 'bg-[#FEF2F2] border-[#FECACA] text-[#991B1B]'
          }`}
        >
          <span>{feedback.text}</span>
          <button type="button" onClick={() => setFeedback(null)} className="cursor-pointer">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Create Staff Form */}
      {can('staff:write') && (
        <form onSubmit={createStaff} className="bg-white border border-[#E4E6E3] p-5 space-y-4 text-xs">
          <div className="flex items-center gap-2 text-sm font-semibold text-[#1F2421]">
            <UserPlus className="w-4 h-4 text-[#293B32]" />
            Invite / Create Staff User
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end">
            <div>
              <label className="block text-[#6B706B] mb-1">Full Name</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full h-9 px-2.5 border border-[#D4D8D2]"
              />
            </div>
            <div>
              <label className="block text-[#6B706B] mb-1">Email</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full h-9 px-2.5 border border-[#D4D8D2]"
              />
            </div>
            <div>
              <label className="block text-[#6B706B] mb-1">Initial Password (8+ chars)</label>
              <input
                type="password"
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full h-9 px-2.5 border border-[#D4D8D2]"
              />
            </div>
            <div>
              <label className="block text-[#6B706B] mb-1">Role</label>
              <select
                value={role}
                onChange={(e) => setRole(e.target.value as StaffRole)}
                className="w-full h-9 px-2.5 bg-white border border-[#D4D8D2]"
              >
                <option value="OWNER">Owner (Full Access)</option>
                <option value="MANAGER">Manager (Ops & Rates)</option>
                <option value="RECEPTIONIST">Receptionist (Front Desk)</option>
                <option value="CONTENT_MANAGER">Content Manager (CMS & Media)</option>
              </select>
            </div>
            <button
              type="submit"
              className="h-9 px-4 bg-[#293B32] text-white font-medium hover:bg-[#1F2E27] cursor-pointer"
            >
              Create Account
            </button>
          </div>
        </form>
      )}

      {/* Staff List */}
      <div className="bg-white border border-[#E4E6E3] overflow-x-auto">
        {loading ? (
          <div className="p-8 text-center text-xs text-[#6B706B]">Loading staff roster…</div>
        ) : (
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[#ECEEEB] bg-[#FAFBF9] text-[#6B706B]">
                <th className="py-3 px-4 font-medium">Staff Member</th>
                <th className="py-3 px-4 font-medium">Role</th>
                <th className="py-3 px-4 font-medium">Status</th>
                <th className="py-3 px-4 font-medium">Last Login</th>
                {can('staff:write') && <th className="py-3 px-4 font-medium text-right">Manage</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F2F4F1]">
              {staff.map((u) => (
                <tr key={u.id}>
                  <td className="py-3 px-4">
                    <div className="font-medium text-[#1F2421]">
                      {u.name} {u.id === status.staff?.id ? '(You)' : ''}
                    </div>
                    <div className="text-[11px] text-[#6B706B]">{u.email}</div>
                  </td>
                  <td className="py-3 px-4">
                    {can('staff:write') && u.id !== status.staff?.id ? (
                      <select
                        value={u.role}
                        onChange={(e) => updateStaff(u.id, { role: e.target.value as StaffRole })}
                        className="h-8 px-2 bg-white border border-[#D4D8D2] text-xs"
                      >
                        <option value="OWNER">OWNER</option>
                        <option value="MANAGER">MANAGER</option>
                        <option value="RECEPTIONIST">RECEPTIONIST</option>
                        <option value="CONTENT_MANAGER">CONTENT_MANAGER</option>
                      </select>
                    ) : (
                      <span className="font-mono text-[11px] text-[#293B32]">{u.role}</span>
                    )}
                  </td>
                  <td className="py-3 px-4">
                    <span
                      className={`inline-block px-2 py-0.5 text-[11px] border ${
                        u.is_active
                          ? 'bg-[#ECFDF5] text-[#065F46] border-[#A7F3D0]'
                          : 'bg-[#FEF2F2] text-[#991B1B] border-[#FECACA]'
                      }`}
                    >
                      {u.is_active ? 'Active' : 'Disabled'}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-[#6B706B] tabular-nums">{u.last_login_at || 'Never'}</td>
                  {can('staff:write') && (
                    <td className="py-3 px-4 text-right space-x-2 whitespace-nowrap">
                      {resetTargetId === u.id ? (
                        <span className="inline-flex items-center gap-1.5">
                          <input
                            type="password"
                            minLength={8}
                            value={resetPwValue}
                            onChange={(e) => setResetPwValue(e.target.value)}
                            placeholder="New 8+ char pw"
                            className="h-7 px-2 border border-[#D4D8D2] text-xs w-32"
                          />
                          <button
                            type="button"
                            onClick={() => updateStaff(u.id, { password: resetPwValue })}
                            disabled={resetPwValue.length < 8}
                            className="px-2 py-1 bg-[#293B32] text-white text-[11px] disabled:opacity-40 cursor-pointer"
                          >
                            Save
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setResetTargetId(null);
                              setResetPwValue('');
                            }}
                            className="px-2 py-1 border border-[#D4D8D2] text-[11px] cursor-pointer"
                          >
                            Cancel
                          </button>
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            setResetTargetId(u.id);
                            setResetPwValue('');
                          }}
                          className="px-2.5 py-1 border border-[#D4D8D2] hover:border-[#293B32] cursor-pointer"
                        >
                          Reset Password
                        </button>
                      )}
                      {u.id !== status.staff?.id && (
                        <button
                          type="button"
                          onClick={() => updateStaff(u.id, { is_active: u.is_active ? 0 : 1 })}
                          className="px-2.5 py-1 border border-[#D4D8D2] hover:border-[#293B32] cursor-pointer"
                        >
                          {u.is_active ? 'Deactivate' : 'Reactivate'}
                        </button>
                      )}
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Audit Log */}
      <div className="bg-white border border-[#E4E6E3] p-5 space-y-3">
        <h3 className="text-sm font-semibold text-[#1F2421] flex items-center gap-2">
          <Shield className="w-4 h-4 text-[#293B32]" />
          Recent Security & Operations Audit Log ({logs.length})
        </h3>
        <div className="overflow-x-auto max-h-96 overflow-y-auto">
          <table className="w-full text-left text-xs tabular-nums">
            <thead>
              <tr className="border-b border-[#ECEEEB] text-[#6B706B]">
                <th className="py-2 pr-4 font-medium">Timestamp</th>
                <th className="py-2 pr-4 font-medium">Actor</th>
                <th className="py-2 pr-4 font-medium">Action</th>
                <th className="py-2 pr-4 font-medium">Entity</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F2F4F1]">
              {logs.map((l) => (
                <tr key={l.id}>
                  <td className="py-2 pr-4 text-[#6B706B] whitespace-nowrap">{l.created_at}</td>
                  <td className="py-2 pr-4 text-[#1F2421] whitespace-nowrap">{l.actor_email || l.actor_type}</td>
                  <td className="py-2 pr-4 font-mono text-[11px] text-[#293B32] whitespace-nowrap">{l.action}</td>
                  <td className="py-2 pr-4 text-[#6B706B]">
                    {l.entity_type} #{l.entity_id}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
