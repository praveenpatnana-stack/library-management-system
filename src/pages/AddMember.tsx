import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { memberService, type MemberPayload } from '../services/memberService';
import { reportService } from '../services/reportService';
import { useToast } from '../context/ToastContext';
import { getErrorMessage } from '../services/api';

function addDays(isoDate: string, days: number) {
  const d = new Date(`${isoDate}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function AddMember() {
  const navigate = useNavigate();
  const { showToast } = useToast();

  const today = new Date().toISOString().slice(0, 10);

  const [form, setForm] = useState<MemberPayload>({
    fullName: '',
    profileImage: '',
    email: '',
    phone: '',
    address: '',
    memberType: 'Student',
    registrationDate: today,
    membershipExpiry: addDays(today, 365),
    membershipStatus: 'Active',
  });
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    reportService
      .getSettings()
      .then((s) => {
        setForm((prev) => ({
          ...prev,
          membershipExpiry: addDays(prev.registrationDate, s.membership_duration_days || 365),
        }));
      })
      .catch(() => {});
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const created = await memberService.create(form);
      showToast(`Member ${created.member_id} registered successfully.`, 'success');
      navigate(`/members/${created.id}`);
    } catch (err) {
      showToast(getErrorMessage(err, 'Failed to register member.'), 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-3xl space-y-6">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={() => navigate('/members')}
          className="rounded-lg border border-slate-200 dark:border-slate-800 p-2 hover:bg-slate-100 dark:hover:bg-slate-800"
        >
          <ArrowLeft className="h-4 w-4" />
        </button>
        <div>
          <h2 className="font-display text-2xl font-bold tracking-tight">Register New Member</h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Member ID is generated automatically upon registration.
          </p>
        </div>
      </div>

      <form
        onSubmit={handleSubmit}
        className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-5"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="sm:col-span-2">
            <label className="block text-sm font-medium mb-1">Full Name *</label>
            <input
              type="text"
              required
              value={form.fullName}
              onChange={(e) => setForm({ ...form, fullName: e.target.value })}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-sm font-medium mb-1">Email Address *</label>
            <input
              type="email"
              required
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-sm font-medium mb-1">Phone Number *</label>
            <input
              type="text"
              required
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent px-3 py-2 text-sm font-mono focus:border-blue-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-sm font-medium mb-1">Member Type *</label>
            <select
              value={form.memberType}
              onChange={(e) =>
                setForm({ ...form, memberType: e.target.value as MemberPayload['memberType'] })
              }
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm"
            >
              <option value="Student">Student</option>
              <option value="Faculty">Faculty</option>
              <option value="Staff">Staff</option>
              <option value="General Member">General Member</option>
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium mb-1">Membership Status *</label>
            <select
              value={form.membershipStatus}
              onChange={(e) =>
                setForm({
                  ...form,
                  membershipStatus: e.target.value as MemberPayload['membershipStatus'],
                })
              }
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm"
            >
              <option value="Active">Active</option>
              <option value="Inactive">Inactive</option>
              <option value="Suspended">Suspended</option>
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium mb-1">Registration Date *</label>
            <input
              type="date"
              required
              value={form.registrationDate}
              onChange={(e) => setForm({ ...form, registrationDate: e.target.value })}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent px-3 py-2 text-sm font-mono"
            />
          </div>

          <div>
            <label className="block text-sm font-medium mb-1">Membership Expiry Date *</label>
            <input
              type="date"
              required
              value={form.membershipExpiry}
              onChange={(e) => setForm({ ...form, membershipExpiry: e.target.value })}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent px-3 py-2 text-sm font-mono"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="block text-sm font-medium mb-1">Address *</label>
            <textarea
              rows={2}
              required
              value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
            />
          </div>
        </div>

        <div className="flex justify-end gap-3 pt-2">
          <button
            type="button"
            onClick={() => navigate('/members')}
            className="rounded-lg border border-slate-200 dark:border-slate-700 px-4 py-2 text-sm font-medium hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="rounded-lg bg-slate-900 dark:bg-blue-600 px-5 py-2 text-sm font-medium text-white hover:bg-slate-800 dark:hover:bg-blue-700 disabled:opacity-50"
          >
            {submitting ? 'Registering...' : 'Register Member'}
          </button>
        </div>
      </form>
    </div>
  );
}
