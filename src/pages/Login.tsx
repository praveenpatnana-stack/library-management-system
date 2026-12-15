import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Database, RefreshCw, ShieldCheck, AlertTriangle, Eye, EyeOff } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { LibVaultLogo } from '../components/common/LibVaultLogo';
import { getErrorMessage } from '../services/api';

export function Login() {
  const { systemStatus, loadingStatus, refreshStatus, login, setupInitialAdmin } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);

  // First-run Super Admin setup fields
  const [setupUsername, setSetupUsername] = useState('');
  const [setupEmail, setSetupEmail] = useState('');
  const [setupFullName, setSetupFullName] = useState('');
  const [setupPassword, setSetupPassword] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setSubmitting(true);
    try {
      await login(identifier, password);
      showToast('Signed in to LibVault.', 'success');
      navigate('/');
    } catch (err) {
      setFormError(getErrorMessage(err, 'Invalid credentials.'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleSetup = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setSubmitting(true);
    try {
      await setupInitialAdmin({
        username: setupUsername,
        email: setupEmail,
        fullName: setupFullName,
        password: setupPassword,
      });
      showToast('Initial Super Admin account created. Welcome to LibVault.', 'success');
      navigate('/');
    } catch (err) {
      setFormError(getErrorMessage(err, 'Failed to create Super Admin account.'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleRetest = async () => {
    try {
      const status = await refreshStatus();
      if (status.connected) {
        showToast('Connected to TiDB Cloud successfully.', 'success');
      } else {
        showToast(status.error || 'TiDB Cloud connection not available.', 'error');
      }
    } catch {
      showToast('Failed to reach backend health endpoint.', 'error');
    }
  };

  return (
    <div className="min-h-screen grid lg:grid-cols-2 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      <div className="relative hidden lg:flex flex-col justify-between overflow-hidden bg-slate-900 p-10 text-white">
        <img
          src="/src/assets/images/login_vault_hero_1797313725251.jpg"
          alt="LibVault modern library archive hall"
          referrerPolicy="no-referrer"
          className="absolute inset-0 h-full w-full object-cover opacity-55"
        />
        <div
          className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/55 to-slate-950/40"
          aria-hidden="true"
        />

        <div className="relative z-10 flex items-center gap-3">
          <LibVaultLogo size={36} />
          <span className="font-display text-2xl font-bold tracking-tight">LibVault</span>
        </div>

        <div className="relative z-10 max-w-md space-y-4">
          <h2 className="font-display text-3xl font-semibold leading-tight text-balance">
            Your Books. Your Knowledge. One Vault.
          </h2>
          <p className="text-sm text-slate-300 leading-relaxed">
            Centralized circulation control, member registries, fine ledger accounting, and
            live archival analytics backed by TiDB Cloud.
          </p>
        </div>
      </div>

      <div className="flex flex-col justify-between p-6 sm:p-10 lg:p-14">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5 lg:hidden">
            <LibVaultLogo size={30} />
            <span className="font-display text-xl font-bold">LibVault</span>
          </div>
        </div>

        <div className="mx-auto w-full max-w-md my-auto py-8">
          {loadingStatus ? (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 text-center">
              <RefreshCw className="mx-auto h-6 w-6 animate-spin text-slate-400" />
              <p className="mt-3 text-sm text-slate-600 dark:text-slate-400">
                Checking TiDB Cloud database connectivity...
              </p>
            </div>
          ) : !systemStatus?.connected ? (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-8 space-y-5">
              <div className="flex items-start gap-3">
                <div className="rounded-lg bg-amber-50 dark:bg-amber-950/40 p-2.5 text-amber-600 dark:text-amber-400">
                  <Database className="h-5 w-5" />
                </div>
                <div>
                  <h1 className="font-display text-xl font-semibold">
                    TiDB Cloud Configuration Required
                  </h1>
                  <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                    LibVault uses TiDB Cloud as its sole database. Configure the required
                    environment variables on the server before signing in.
                  </p>
                </div>
              </div>

              {systemStatus?.error && (
                <div className="rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/30 p-3 text-xs text-red-700 dark:text-red-300 flex items-start gap-2">
                  <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                  <span>{systemStatus.error}</span>
                </div>
              )}

              <div className="space-y-2 text-xs text-slate-600 dark:text-slate-300">
                <p className="font-medium text-slate-800 dark:text-slate-100">
                  Required server environment variables:
                </p>
                <div className="rounded-lg bg-slate-900 text-slate-100 p-3.5 font-mono leading-relaxed overflow-x-auto">
                  <div>TIDB_HOST=gateway01.us-west-2.prod.aws.tidbcloud.com</div>
                  <div>TIDB_PORT=4000</div>
                  <div>TIDB_USER=your_cluster_user.root</div>
                  <div>TIDB_PASSWORD=your_tidb_password</div>
                  <div>TIDB_DATABASE=libvault</div>
                </div>
                <p className="text-slate-500 dark:text-slate-400 pt-1">
                  Add these values in your server Secrets / <code className="font-mono">.env</code>{' '}
                  file. Once connected, LibVault automatically initializes the{' '}
                  <code className="font-mono">libvault</code> schema over TLS.
                </p>
              </div>

              <button
                type="button"
                onClick={handleRetest}
                className="flex w-full items-center justify-center gap-2 rounded-lg bg-slate-900 dark:bg-blue-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-slate-800 dark:hover:bg-blue-700 transition-colors"
              >
                <RefreshCw className="h-4 w-4" />
                <span>Test TiDB Connection</span>
              </button>
            </div>
          ) : systemStatus.needsInitialSetup ? (
            <div className="space-y-6">
              <div>
                <div className="inline-flex items-center gap-2 text-xs font-medium text-emerald-700 dark:text-emerald-400 mb-2">
                  <ShieldCheck className="h-4 w-4" />
                  <span>TiDB Cloud Connected · First-Run Setup</span>
                </div>
                <h1 className="font-display text-2xl font-bold tracking-tight">
                  Create Super Admin Account
                </h1>
                <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
                  No administrator accounts exist in TiDB yet. Provision the initial Super Admin
                  to unlock LibVault.
                </p>
              </div>

              {formError && (
                <div className="rounded-lg border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 px-4 py-3 text-sm text-red-700 dark:text-red-300">
                  {formError}
                </div>
              )}

              <form onSubmit={handleSetup} className="space-y-4">
                <div>
                  <label className="block text-sm font-medium mb-1.5">Full Name</label>
                  <input
                    type="text"
                    required
                    value={setupFullName}
                    onChange={(e) => setSetupFullName(e.target.value)}
                    placeholder="e.g. Dr. Ananya Deshmukh"
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2.5 text-sm focus:border-blue-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1.5">Username</label>
                  <input
                    type="text"
                    required
                    value={setupUsername}
                    onChange={(e) => setSetupUsername(e.target.value)}
                    placeholder="e.g. superadmin"
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2.5 text-sm focus:border-blue-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1.5">Email Address</label>
                  <input
                    type="email"
                    required
                    value={setupEmail}
                    onChange={(e) => setSetupEmail(e.target.value)}
                    placeholder="admin@libvault.in"
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2.5 text-sm focus:border-blue-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1.5">Password (min 8 chars)</label>
                  <div className="relative">
                    <input
                      type={showPass ? 'text' : 'password'}
                      required
                      minLength={8}
                      value={setupPassword}
                      onChange={(e) => setSetupPassword(e.target.value)}
                      placeholder="Create a strong password"
                      className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2.5 pr-10 text-sm focus:border-blue-500 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPass((s) => !s)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                      aria-label="Toggle password visibility"
                    >
                      {showPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>
                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full rounded-lg bg-slate-900 dark:bg-blue-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-slate-800 dark:hover:bg-blue-700 transition-colors disabled:opacity-50"
                >
                  {submitting ? 'Creating Account...' : 'Complete Initial Setup'}
                </button>
              </form>
            </div>
          ) : (
            <div className="space-y-6">
              <div>
                <h1 className="font-display text-2xl font-bold tracking-tight">
                  Administrator Sign In
                </h1>
                <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
                  Sign in with your LibVault staff username or email address.
                </p>
              </div>

              {formError && (
                <div className="rounded-lg border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 px-4 py-3 text-sm text-red-700 dark:text-red-300">
                  {formError}
                </div>
              )}

              <form onSubmit={handleLogin} className="space-y-4">
                <div>
                  <label className="block text-sm font-medium mb-1.5">Username or Email</label>
                  <input
                    type="text"
                    required
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    placeholder="username or email@libvault.in"
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2.5 text-sm focus:border-blue-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1.5">Password</label>
                  <div className="relative">
                    <input
                      type={showPass ? 'text' : 'password'}
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Enter your password"
                      className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2.5 pr-10 text-sm focus:border-blue-500 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPass((s) => !s)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                      aria-label="Toggle password visibility"
                    >
                      {showPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>
                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full rounded-lg bg-slate-900 dark:bg-blue-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-slate-800 dark:hover:bg-blue-700 transition-colors disabled:opacity-50"
                >
                  {submitting ? 'Signing In...' : 'Sign In to LibVault'}
                </button>
              </form>
            </div>
          )}
        </div>

        <p className="text-xs text-slate-400 dark:text-slate-500">
          LibVault Smart Library Management System · TiDB Cloud
        </p>
      </div>
    </div>
  );
}
