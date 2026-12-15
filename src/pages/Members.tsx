import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Users, Plus, Search, Eye, Power, Trash2 } from 'lucide-react';
import { memberService } from '../services/memberService';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { getErrorMessage } from '../services/api';
import type { Member, PaginationMeta } from '../types';
import { EmptyState } from '../components/common/EmptyState';
import { TableSkeleton } from '../components/common/TableSkeleton';
import { ConfirmDialog } from '../components/common/ConfirmDialog';

export function Members() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const canManage = user?.role === 'Super Admin' || user?.role === 'Librarian';

  const [members, setMembers] = useState<Member[]>([]);
  const [pagination, setPagination] = useState<PaginationMeta>({
    page: 1,
    limit: 12,
    total: 0,
    totalPages: 1,
  });
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [memberType, setMemberType] = useState('');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);

  const [deleteTarget, setDeleteTarget] = useState<Member | null>(null);
  const [deleting, setDeleting] = useState(false);

  const fetchMembers = async () => {
    setLoading(true);
    try {
      const res = await memberService.list({
        search,
        status,
        memberType,
        page,
        limit: 12,
      });
      setMembers(res.data);
      setPagination(res.pagination);
    } catch (err) {
      showToast(getErrorMessage(err, 'Failed to load members.'), 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchMembers();
  }, [search, status, memberType, page]);

  const toggleStatus = async (member: Member) => {
    const nextStatus = member.membership_status === 'Active' ? 'Inactive' : 'Active';
    try {
      await memberService.update(member.id, {
        fullName: member.full_name,
        profileImage: member.profile_image || '',
        email: member.email,
        phone: member.phone,
        address: member.address,
        memberType: member.member_type,
        registrationDate: member.registration_date,
        membershipExpiry: member.membership_expiry,
        membershipStatus: nextStatus,
      });
      showToast(`${member.full_name} is now ${nextStatus}.`, 'success');
      fetchMembers();
    } catch (err) {
      showToast(getErrorMessage(err, 'Failed to update member status.'), 'error');
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await memberService.remove(deleteTarget.id);
      showToast(`Removed ${deleteTarget.full_name}.`, 'success');
      setDeleteTarget(null);
      fetchMembers();
    } catch (err) {
      showToast(getErrorMessage(err, 'Unable to delete member.'), 'error');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold tracking-tight">Library Members</h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Manage member registrations, statuses, active loans, and fine balances.
          </p>
        </div>

        {canManage && (
          <Link
            to="/members/add"
            className="inline-flex items-center gap-2 rounded-lg bg-slate-900 dark:bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 dark:hover:bg-blue-700 transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="h-4 w-4" />
            <span>Register Member</span>
          </Link>
        )}
      </div>

      {/* Filters */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 grid grid-cols-1 sm:grid-cols-4 gap-3">
        <div className="sm:col-span-2 relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={search}
            onChange={(e) => {
              setPage(1);
              setSearch(e.target.value);
            }}
            placeholder="Search by name, member ID, phone, or email..."
            className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 pl-9 pr-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
          />
        </div>

        <select
          value={memberType}
          onChange={(e) => {
            setPage(1);
            setMemberType(e.target.value);
          }}
          className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 px-3 py-2 text-sm"
        >
          <option value="">All Member Types</option>
          <option value="Student">Student</option>
          <option value="Faculty">Faculty</option>
          <option value="Staff">Staff</option>
          <option value="General Member">General Member</option>
        </select>

        <select
          value={status}
          onChange={(e) => {
            setPage(1);
            setStatus(e.target.value);
          }}
          className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 px-3 py-2 text-sm"
        >
          <option value="">All Statuses</option>
          <option value="Active">Active</option>
          <option value="Inactive">Inactive</option>
          <option value="Suspended">Suspended</option>
        </select>
      </div>

      {loading ? (
        <TableSkeleton rows={6} cols={6} />
      ) : members.length === 0 ? (
        <EmptyState
          icon={Users}
          title="No members found"
          description="Try clearing search filters or register a new library member."
          actionLabel={canManage ? 'Register First Member' : undefined}
          onAction={canManage ? () => navigate('/members/add') : undefined}
        />
      ) : (
        <div className="overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400 bg-slate-50/60 dark:bg-slate-800/40">
                  <th className="py-3 px-4 font-medium">Member ID</th>
                  <th className="py-3 px-4 font-medium">Full Name</th>
                  <th className="py-3 px-4 font-medium">Type</th>
                  <th className="py-3 px-4 font-medium">Contact</th>
                  <th className="py-3 px-4 font-medium">Status</th>
                  <th className="py-3 px-4 font-medium text-right">Active Loans</th>
                  <th className="py-3 px-4 font-medium text-right">Unpaid Fines</th>
                  <th className="py-3 px-4 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {members.map((m) => (
                  <tr
                    key={m.id}
                    className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
                  >
                    <td className="py-3 px-4 font-mono text-xs text-slate-600 dark:text-slate-300 whitespace-nowrap">
                      {m.member_id}
                    </td>
                    <td className="py-3 px-4">
                      <button
                        type="button"
                        onClick={() => navigate(`/members/${m.id}`)}
                        className="font-medium text-slate-900 dark:text-slate-100 hover:text-blue-600 dark:hover:text-blue-400 text-left"
                      >
                        {m.full_name}
                      </button>
                      <div className="text-xs text-slate-500 dark:text-slate-400 font-mono">
                        Expires {m.membership_expiry}
                      </div>
                    </td>
                    <td className="py-3 px-4 text-slate-600 dark:text-slate-300 whitespace-nowrap">
                      {m.member_type}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600 dark:text-slate-300">
                      <div>{m.email}</div>
                      <div className="font-mono text-slate-400">{m.phone}</div>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <span
                        className={`text-xs font-medium ${
                          m.membership_status === 'Active'
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : m.membership_status === 'Suspended'
                            ? 'text-red-600 dark:text-red-400'
                            : 'text-slate-500 dark:text-slate-400'
                        }`}
                      >
                        {m.membership_status}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums">
                      {Number(m.active_borrowings || 0)}
                      {Number(m.overdue_count || 0) > 0 && (
                        <span className="ml-1.5 text-xs text-red-600 dark:text-red-400">
                          ({m.overdue_count} late)
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums">
                      ₹{Number(m.unpaid_fines || 0).toFixed(2)}
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => navigate(`/members/${m.id}`)}
                          className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white"
                          title="View Member Profile"
                        >
                          <Eye className="h-4 w-4" />
                        </button>
                        {canManage && (
                          <>
                            <button
                              type="button"
                              onClick={() => toggleStatus(m)}
                              className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-amber-600"
                              title={
                                m.membership_status === 'Active'
                                  ? 'Deactivate Member'
                                  : 'Reactivate Member'
                              }
                            >
                              <Power className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(m)}
                              className="p-1.5 rounded-lg text-slate-500 hover:bg-red-50 dark:hover:bg-red-950/40 hover:text-red-600"
                              title="Delete Member"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex items-center justify-between border-t border-slate-200 dark:border-slate-800 px-4 py-3 text-xs text-slate-500 dark:text-slate-400">
            <span className="tabular-nums">
              Page {pagination.page} of {pagination.totalPages} ({pagination.total} members)
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 disabled:opacity-40"
              >
                Previous
              </button>
              <button
                type="button"
                disabled={page >= pagination.totalPages}
                onClick={() => setPage((p) => p + 1)}
                className="rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 disabled:opacity-40"
              >
                Next
              </button>
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Remove Member"
        description={`Remove ${deleteTarget?.full_name} (${deleteTarget?.member_id})? Historical borrowing records remain intact, and deletion is blocked if the member currently holds unreturned books.`}
        confirmLabel="Remove Member"
        danger
        loading={deleting}
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
