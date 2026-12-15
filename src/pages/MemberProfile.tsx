import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Mail, Phone, MapPin, Pencil, X } from 'lucide-react';
import { memberService, type MemberPayload, type MemberProfileData } from '../services/memberService';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { getErrorMessage } from '../services/api';

export function MemberProfile() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { showToast } = useToast();

  const canManage = user?.role === 'Super Admin' || user?.role === 'Librarian';

  const [profile, setProfile] = useState<MemberProfileData | null>(null);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(false);
  const [editForm, setEditForm] = useState<MemberPayload | null>(null);
  const [saving, setSaving] = useState(false);
  const [activeTab, setActiveTab] = useState<'current' | 'history' | 'fines'>('current');

  const loadProfile = async () => {
    if (!id) return;
    setLoading(true);
    try {
      const data = await memberService.getById(id);
      setProfile(data);
      setEditForm({
        fullName: data.member.full_name,
        profileImage: data.member.profile_image || '',
        email: data.member.email,
        phone: data.member.phone,
        address: data.member.address,
        memberType: data.member.member_type,
        registrationDate: data.member.registration_date,
        membershipExpiry: data.member.membership_expiry,
        membershipStatus: data.member.membership_status,
      });
    } catch (err) {
      showToast(getErrorMessage(err, 'Member not found.'), 'error');
      navigate('/members');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadProfile();
  }, [id]);

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!id || !editForm) return;
    setSaving(true);
    try {
      await memberService.update(id, editForm);
      showToast('Member details updated.', 'success');
      setEditing(false);
      await loadProfile();
    } catch (err) {
      showToast(getErrorMessage(err, 'Failed to update member.'), 'error');
    } finally {
      setSaving(false);
    }
  };

  if (loading || !profile) {
    return (
      <div className="h-96 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 animate-pulse" />
    );
  }

  const { member } = profile;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => navigate('/members')}
            className="rounded-lg border border-slate-200 dark:border-slate-800 p-2 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
          <div>
            <div className="font-mono text-xs text-slate-500">{member.member_id}</div>
            <h2 className="font-display text-2xl font-bold tracking-tight">{member.full_name}</h2>
          </div>
        </div>

        {canManage && (
          <button
            type="button"
            onClick={() => setEditing(true)}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2 text-sm font-medium hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            <Pencil className="h-4 w-4" />
            <span>Edit Member</span>
          </button>
        )}
      </div>

      {/* Member Info & Summary Metrics */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
          <div>
            <div className="font-semibold text-base">{member.full_name}</div>
            <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {member.member_type} ·{' '}
              <span
                className={
                  member.membership_status === 'Active'
                    ? 'text-emerald-600 dark:text-emerald-400 font-medium'
                    : 'text-red-600 dark:text-red-400 font-medium'
                }
              >
                {member.membership_status}
              </span>
            </div>
          </div>

          <div className="space-y-2.5 text-sm border-t border-slate-100 dark:border-slate-800 pt-4">
            <div className="flex items-center gap-2.5 text-slate-600 dark:text-slate-300">
              <Mail className="h-4 w-4 text-slate-400 shrink-0" />
              <span className="truncate">{member.email}</span>
            </div>
            <div className="flex items-center gap-2.5 text-slate-600 dark:text-slate-300">
              <Phone className="h-4 w-4 text-slate-400 shrink-0" />
              <span className="font-mono">{member.phone}</span>
            </div>
            <div className="flex items-start gap-2.5 text-slate-600 dark:text-slate-300">
              <MapPin className="h-4 w-4 text-slate-400 shrink-0 mt-0.5" />
              <span>{member.address}</span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 border-t border-slate-100 dark:border-slate-800 pt-4 text-xs">
            <div>
              <span className="text-slate-500">Registered</span>
              <div className="font-mono mt-0.5">{member.registration_date}</div>
            </div>
            <div>
              <span className="text-slate-500">Expires</span>
              <div className="font-mono mt-0.5">{member.membership_expiry}</div>
            </div>
          </div>
        </div>

        <div className="lg:col-span-2 space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
              <div className="text-xs text-slate-500">Currently Borrowed</div>
              <div className="mt-2 font-mono text-xl font-semibold tabular-nums">
                {profile.currentlyBorrowed.length}
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
              <div className="text-xs text-slate-500">Overdue Books</div>
              <div className="mt-2 font-mono text-xl font-semibold tabular-nums text-red-600 dark:text-red-400">
                {profile.overdueBooks.length}
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
              <div className="text-xs text-slate-500">Returned Total</div>
              <div className="mt-2 font-mono text-xl font-semibold tabular-nums">
                {profile.returnedHistory.length}
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
              <div className="text-xs text-slate-500">Outstanding Fines</div>
              <div className="mt-2 font-mono text-xl font-semibold tabular-nums text-amber-600 dark:text-amber-400">
                ₹{profile.outstandingFineTotal.toFixed(2)}
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
            <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg w-fit mb-4">
              <button
                type="button"
                onClick={() => setActiveTab('current')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
                  activeTab === 'current'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                Currently Borrowed ({profile.currentlyBorrowed.length})
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('history')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
                  activeTab === 'history'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                Full History ({profile.allTransactions.length})
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('fines')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
                  activeTab === 'fines'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                Fine Records ({profile.fines.length})
              </button>
            </div>

            {activeTab === 'current' && (
              <div className="overflow-x-auto">
                {profile.currentlyBorrowed.length === 0 ? (
                  <p className="py-8 text-center text-sm text-slate-400">
                    No active book loans for this member.
                  </p>
                ) : (
                  <table className="w-full text-left text-sm">
                    <thead>
                      <tr className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500">
                        <th className="py-2 pr-4">Txn ID</th>
                        <th className="py-2 pr-4">Book</th>
                        <th className="py-2 pr-4">Issued</th>
                        <th className="py-2 pr-4">Due</th>
                        <th className="py-2 text-right">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {profile.currentlyBorrowed.map((t) => (
                        <tr key={t.id}>
                          <td className="py-2.5 pr-4 font-mono text-xs">{t.transaction_id}</td>
                          <td className="py-2.5 pr-4 font-medium">{t.book_title}</td>
                          <td className="py-2.5 pr-4 font-mono text-xs">{t.issue_date}</td>
                          <td className="py-2.5 pr-4 font-mono text-xs">{t.due_date}</td>
                          <td className="py-2.5 text-right text-xs font-medium">
                            <span
                              className={
                                t.status === 'Overdue'
                                  ? 'text-red-600 dark:text-red-400'
                                  : 'text-blue-600 dark:text-blue-400'
                              }
                            >
                              {t.status}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            )}

            {activeTab === 'history' && (
              <div className="overflow-x-auto">
                {profile.allTransactions.length === 0 ? (
                  <p className="py-8 text-center text-sm text-slate-400">
                    No borrowing history yet.
                  </p>
                ) : (
                  <table className="w-full text-left text-sm">
                    <thead>
                      <tr className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500">
                        <th className="py-2 pr-4">Txn ID</th>
                        <th className="py-2 pr-4">Book</th>
                        <th className="py-2 pr-4">Issue</th>
                        <th className="py-2 pr-4">Due</th>
                        <th className="py-2 pr-4">Returned</th>
                        <th className="py-2 text-right">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {profile.allTransactions.map((t) => (
                        <tr key={t.id}>
                          <td className="py-2.5 pr-4 font-mono text-xs">{t.transaction_id}</td>
                          <td className="py-2.5 pr-4 font-medium">{t.book_title}</td>
                          <td className="py-2.5 pr-4 font-mono text-xs">{t.issue_date}</td>
                          <td className="py-2.5 pr-4 font-mono text-xs">{t.due_date}</td>
                          <td className="py-2.5 pr-4 font-mono text-xs">
                            {t.return_date || '—'}
                          </td>
                          <td className="py-2.5 text-right text-xs font-medium">{t.status}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            )}

            {activeTab === 'fines' && (
              <div className="overflow-x-auto">
                {profile.fines.length === 0 ? (
                  <p className="py-8 text-center text-sm text-slate-400">
                    No fine records for this member.
                  </p>
                ) : (
                  <table className="w-full text-left text-sm">
                    <thead>
                      <tr className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500">
                        <th className="py-2 pr-4">Txn</th>
                        <th className="py-2 pr-4">Book</th>
                        <th className="py-2 pr-4 text-right">Amount</th>
                        <th className="py-2 pr-4 text-right">Paid</th>
                        <th className="py-2 text-right">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {profile.fines.map((f) => (
                        <tr key={f.id}>
                          <td className="py-2.5 pr-4 font-mono text-xs">{f.txn_code}</td>
                          <td className="py-2.5 pr-4">{f.book_title}</td>
                          <td className="py-2.5 pr-4 text-right font-mono tabular-nums">
                            ₹{Number(f.fine_amount).toFixed(2)}
                          </td>
                          <td className="py-2.5 pr-4 text-right font-mono tabular-nums">
                            ₹{Number(f.paid_amount).toFixed(2)}
                          </td>
                          <td className="py-2.5 text-right text-xs font-medium">
                            {f.payment_status}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Edit Modal */}
      {editing && editForm && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-xl rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-xl">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-display text-lg font-bold">Edit Member Details</h3>
              <button
                type="button"
                onClick={() => setEditing(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveEdit} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium mb-1">Full Name</label>
                  <input
                    type="text"
                    required
                    value={editForm.fullName}
                    onChange={(e) => setEditForm({ ...editForm, fullName: e.target.value })}
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Email</label>
                  <input
                    type="email"
                    required
                    value={editForm.email}
                    onChange={(e) => setEditForm({ ...editForm, email: e.target.value })}
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Phone</label>
                  <input
                    type="text"
                    required
                    value={editForm.phone}
                    onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })}
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent px-3 py-2 text-sm font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Member Type</label>
                  <select
                    value={editForm.memberType}
                    onChange={(e) =>
                      setEditForm({
                        ...editForm,
                        memberType: e.target.value as MemberPayload['memberType'],
                      })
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
                  <label className="block text-xs font-medium mb-1">Status</label>
                  <select
                    value={editForm.membershipStatus}
                    onChange={(e) =>
                      setEditForm({
                        ...editForm,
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
                  <label className="block text-xs font-medium mb-1">Expiry Date</label>
                  <input
                    type="date"
                    required
                    value={editForm.membershipExpiry}
                    onChange={(e) =>
                      setEditForm({ ...editForm, membershipExpiry: e.target.value })
                    }
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent px-3 py-2 text-sm font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Address</label>
                  <input
                    type="text"
                    required
                    value={editForm.address}
                    onChange={(e) => setEditForm({ ...editForm, address: e.target.value })}
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setEditing(false)}
                  className="rounded-lg border border-slate-200 dark:border-slate-700 px-4 py-2 text-sm"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-lg bg-slate-900 dark:bg-blue-600 px-4 py-2 text-sm font-medium text-white"
                >
                  {saving ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
