import React, { useEffect, useState } from 'react';
import { Shield, UserPlus, KeyRound, Sliders } from 'lucide-react';
import { reportService } from '../services/reportService';
import { authService } from '../services/authService';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { getErrorMessage } from '../services/api';
import type { AdminAccount, AdminRole, LibrarySettings } from '../types';

export function Settings() {
  const { user } = useAuth();
  const { showToast } = useToast();

  const isSuperAdmin = user?.role === 'Super Admin';

  const [settings, setSettings] = useState<LibrarySettings | null>(null);
  const [savingSettings, setSavingSettings] = useState(false);

  // Change password state
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [changingPass, setChangingPass] = useState(false);

  // Admins state
  const [admins, setAdmins] = useState<AdminAccount[]>([]);
  const [newAdmin, setNewAdmin] = useState({
    username: '',
    email: '',
    fullName: '',
    password: '',
    role: 'Librarian' as AdminRole,
  });
  const [creatingAdmin, setCreatingAdmin] = useState(false);

  useEffect(() => {
    reportService
      .getSettings()
      .then((s) => setSettings(s))
      .catch((err) => showToast(getErrorMessage(err, 'Failed to load settings.'), 'error'));

    if (isSuperAdmin) {
      authService
        .listAdmins()
        .then(setAdmins)
        .catch(() => {});
    }
  }, [isSuperAdmin]);

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!settings) return;
    setSavingSettings(true);
    try {
      const updated = await reportService.updateSettings(settings);
      setSettings(updated);
      showToast('Library settings saved to TiDB.', 'success');
    } catch (err) {
      showToast(getErrorMessage(err, 'Failed to update settings.'), 'error');
    } finally {
      setSavingSettings(false);
    }
  };

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    setChangingPass(true);
    try {
      await authService.changePassword(currentPassword, newPassword);
      showToast('Password updated successfully.', 'success');
      setCurrentPassword('');
      setNewPassword('');
    } catch (err) {
      showToast(getErrorMessage(err, 'Unable to change password.'), 'error');
    } finally {
      setChangingPass(false);
    }
  };

  const handleCreateAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreatingAdmin(true);
    try {
      await authService.createAdmin(newAdmin);
      showToast(`Administrator ${newAdmin.username} created.`, 'success');
      setNewAdmin({ username: '', email: '', fullName: '', password: '', role: 'Librarian' });
      const list = await authService.listAdmins();
      setAdmins(list);
    } catch (err) {
      showToast(getErrorMessage(err, 'Failed to create administrator.'), 'error');
    } finally {
      setCreatingAdmin(false);
    }
  };

  const toggleAdminStatus = async (admin: AdminAccount) => {
    try {
      const next = admin.status === 'Active' ? 'Inactive' : 'Active';
      await authService.updateAdmin(admin.id, { status: next });
      showToast(`${admin.username} is now ${next}.`, 'success');
      setAdmins(await authService.listAdmins());
    } catch (err) {
      showToast(getErrorMessage(err, 'Failed to update administrator.'), 'error');
    }
  };

  return (
    <div className="space-y-6 max-w-5xl">
      <div>
        <h2 className="font-display text-2xl font-bold tracking-tight">System Settings</h2>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Configure library policies, circulation limits, fine rates, and administrator accounts.
        </p>
      </div>

      {/* Library Policies */}
      {settings && (
        <form
          onSubmit={handleSaveSettings}
          className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-5"
        >
          <div className="flex items-center gap-2.5 border-b border-slate-100 dark:border-slate-800 pb-3">
            <Sliders className="h-4 w-4 text-slate-500" />
            <h3 className="text-sm font-semibold">Library Policies & Configuration</h3>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium mb-1">Library Name</label>
              <input
                type="text"
                disabled={!isSuperAdmin}
                value={settings.library_name}
                onChange={(e) => setSettings({ ...settings, library_name: e.target.value })}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent px-3 py-2 text-sm disabled:opacity-60"
              />
            </div>

            <div>
              <label className="block text-xs font-medium mb-1">Contact Email</label>
              <input
                type="email"
                disabled={!isSuperAdmin}
                value={settings.library_email}
                onChange={(e) => setSettings({ ...settings, library_email: e.target.value })}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent px-3 py-2 text-sm disabled:opacity-60"
              />
            </div>

            <div>
              <label className="block text-xs font-medium mb-1">Library Phone</label>
              <input
                type="text"
                disabled={!isSuperAdmin}
                value={settings.library_phone}
                onChange={(e) => setSettings({ ...settings, library_phone: e.target.value })}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent px-3 py-2 text-sm font-mono disabled:opacity-60"
              />
            </div>

            <div>
              <label className="block text-xs font-medium mb-1">Library Address</label>
              <input
                type="text"
                disabled={!isSuperAdmin}
                value={settings.library_address}
                onChange={(e) => setSettings({ ...settings, library_address: e.target.value })}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent px-3 py-2 text-sm disabled:opacity-60"
              />
            </div>

            <div>
              <label className="block text-xs font-medium mb-1">Max Borrowing Limit (Books)</label>
              <input
                type="number"
                min={1}
                max={50}
                disabled={!isSuperAdmin}
                value={settings.max_borrow_limit}
                onChange={(e) =>
                  setSettings({ ...settings, max_borrow_limit: Number(e.target.value) })
                }
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent px-3 py-2 text-sm font-mono disabled:opacity-60"
              />
            </div>

            <div>
              <label className="block text-xs font-medium mb-1">Default Borrow Period (Days)</label>
              <input
                type="number"
                min={1}
                max={365}
                disabled={!isSuperAdmin}
                value={settings.default_borrow_days}
                onChange={(e) =>
                  setSettings({ ...settings, default_borrow_days: Number(e.target.value) })
                }
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent px-3 py-2 text-sm font-mono disabled:opacity-60"
              />
            </div>

            <div>
              <label className="block text-xs font-medium mb-1">Fine Per Overdue Day (₹)</label>
              <input
                type="number"
                step="0.50"
                min={0}
                disabled={!isSuperAdmin}
                value={settings.fine_per_day}
                onChange={(e) => setSettings({ ...settings, fine_per_day: Number(e.target.value) })}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent px-3 py-2 text-sm font-mono disabled:opacity-60"
              />
            </div>

            <div>
              <label className="block text-xs font-medium mb-1">
                Default Membership Duration (Days)
              </label>
              <input
                type="number"
                min={30}
                max={3650}
                disabled={!isSuperAdmin}
                value={settings.membership_duration_days}
                onChange={(e) =>
                  setSettings({ ...settings, membership_duration_days: Number(e.target.value) })
                }
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent px-3 py-2 text-sm font-mono disabled:opacity-60"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-medium mb-1">
                Default Book Categories (comma-separated)
              </label>
              <input
                type="text"
                disabled={!isSuperAdmin}
                value={settings.default_categories}
                onChange={(e) =>
                  setSettings({ ...settings, default_categories: e.target.value })
                }
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent px-3 py-2 text-sm disabled:opacity-60"
              />
            </div>

          </div>

          {isSuperAdmin && (
            <div className="flex justify-end">
              <button
                type="submit"
                disabled={savingSettings}
                className="rounded-lg bg-slate-900 dark:bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800"
              >
                {savingSettings ? 'Saving...' : 'Save Library Settings'}
              </button>
            </div>
          )}
        </form>
      )}

      {/* Password Change */}
      <form
        onSubmit={handlePasswordChange}
        className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4"
      >
        <div className="flex items-center gap-2.5 border-b border-slate-100 dark:border-slate-800 pb-3">
          <KeyRound className="h-4 w-4 text-slate-500" />
          <h3 className="text-sm font-semibold">
            Account Security ({user?.username} · {user?.role})
          </h3>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium mb-1">Current Password</label>
            <input
              type="password"
              required
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">New Password (min 8 chars)</label>
            <input
              type="password"
              required
              minLength={8}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent px-3 py-2 text-sm"
            />
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={changingPass}
            className="rounded-lg border border-slate-200 dark:border-slate-700 px-4 py-2 text-sm font-medium hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            {changingPass ? 'Updating...' : 'Update Password'}
          </button>
        </div>
      </form>

      {/* Admin Role Management (Super Admin only) */}
      {isSuperAdmin && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-5">
          <div className="flex items-center gap-2.5 border-b border-slate-100 dark:border-slate-800 pb-3">
            <Shield className="h-4 w-4 text-slate-500" />
            <h3 className="text-sm font-semibold">Administrator & Staff Accounts</h3>
          </div>

          <form onSubmit={handleCreateAdmin} className="grid grid-cols-1 sm:grid-cols-5 gap-3">
            <input
              type="text"
              required
              placeholder="Full Name"
              value={newAdmin.fullName}
              onChange={(e) => setNewAdmin({ ...newAdmin, fullName: e.target.value })}
              className="rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent px-3 py-2 text-sm"
            />
            <input
              type="text"
              required
              placeholder="Username"
              value={newAdmin.username}
              onChange={(e) => setNewAdmin({ ...newAdmin, username: e.target.value })}
              className="rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent px-3 py-2 text-sm"
            />
            <input
              type="email"
              required
              placeholder="Email"
              value={newAdmin.email}
              onChange={(e) => setNewAdmin({ ...newAdmin, email: e.target.value })}
              className="rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent px-3 py-2 text-sm"
            />
            <input
              type="password"
              required
              minLength={8}
              placeholder="Temp Password"
              value={newAdmin.password}
              onChange={(e) => setNewAdmin({ ...newAdmin, password: e.target.value })}
              className="rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent px-3 py-2 text-sm"
            />
            <div className="flex gap-2">
              <select
                value={newAdmin.role}
                onChange={(e) => setNewAdmin({ ...newAdmin, role: e.target.value as AdminRole })}
                className="flex-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-2 text-xs"
              >
                <option value="Librarian">Librarian</option>
                <option value="Assistant Librarian">Assistant Librarian</option>
                <option value="Super Admin">Super Admin</option>
              </select>
              <button
                type="submit"
                disabled={creatingAdmin}
                className="inline-flex items-center gap-1 rounded-lg bg-slate-900 dark:bg-blue-600 px-3 py-2 text-xs font-medium text-white shrink-0"
              >
                <UserPlus className="h-3.5 w-3.5" />
                <span>Add</span>
              </button>
            </div>
          </form>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500">
                  <th className="py-2 pr-4">Name</th>
                  <th className="py-2 pr-4">Username</th>
                  <th className="py-2 pr-4">Email</th>
                  <th className="py-2 pr-4">Role</th>
                  <th className="py-2 pr-4">Status</th>
                  <th className="py-2 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {admins.map((a) => (
                  <tr key={a.id}>
                    <td className="py-2.5 pr-4 font-medium">{a.full_name}</td>
                    <td className="py-2.5 pr-4 font-mono text-xs">{a.username}</td>
                    <td className="py-2.5 pr-4 text-xs text-slate-500">{a.email}</td>
                    <td className="py-2.5 pr-4 text-xs">{a.role}</td>
                    <td className="py-2.5 pr-4 text-xs font-medium">
                      <span
                        className={
                          a.status === 'Active'
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-slate-400'
                        }
                      >
                        {a.status}
                      </span>
                    </td>
                    <td className="py-2.5 text-right">
                      {a.id !== user?.id && (
                        <button
                          type="button"
                          onClick={() => toggleAdminStatus(a)}
                          className="text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline"
                        >
                          {a.status === 'Active' ? 'Deactivate' : 'Activate'}
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
