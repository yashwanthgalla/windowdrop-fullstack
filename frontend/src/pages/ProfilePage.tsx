import React, { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  User as UserIcon,
  Mail,
  Calendar,
  ShieldCheck,
  AlertCircle,
  ArrowUpFromLine,
  ArrowDownToLine,
  HardDrive,
  Edit3,
  CheckCircle2,
  Clock,
  Folder,
  File,
  X,
  RefreshCw,
} from 'lucide-react';
import { apiClient, type ProfileResponse, type HistoryEntry } from '../api/client';
import { useAuthStore } from '../store/useAuthStore';
import { useToastStore } from '../store/useToastStore';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { Skeleton } from '../components/ui/Skeleton';
import { formatBytes } from '../utils/fileHelpers';

export const ProfilePage: React.FC = () => {
  const navigate = useNavigate();
  const { user, isLoading: authLoading } = useAuthStore();
  const showToast = useToastStore((state) => state.showToast);

  const [profile, setProfile] = useState<ProfileResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [historyRole, setHistoryRole] = useState<'sent' | 'received'>('sent');
  const [historyEntries, setHistoryEntries] = useState<HistoryEntry[]>([]);
  const [historyLoading, setHistoryLoading] = useState<boolean>(true);

  // Edit modal
  const [editOpen, setEditOpen] = useState(false);
  const [editDisplayName, setEditDisplayName] = useState('');
  const [editUsername, setEditUsername] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  // Authentication check
  useEffect(() => {
    if (!authLoading && !user) {
      navigate('/auth?next=/profile');
    }
  }, [user, authLoading, navigate]);

  const loadProfile = useCallback(async () => {
    try {
      setLoading(true);
      const data = await apiClient.getProfile();
      setProfile(data);
      setEditDisplayName(data.displayName || '');
      setEditUsername(data.username || '');
    } catch (err) {
      console.error('Failed to load profile:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  const loadHistory = useCallback(async (role: 'sent' | 'received') => {
    try {
      setHistoryLoading(true);
      const res = await apiClient.getHistory(role, undefined, 20);
      setHistoryEntries(res.entries);
    } catch (err) {
      console.error('Failed to load history:', err);
      setHistoryEntries([]);
    } finally {
      setHistoryLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!user) return;
    let active = true;
    apiClient
      .getProfile()
      .then((data) => {
        if (!active) return;
        setProfile(data);
        setEditDisplayName(data.displayName || '');
        setEditUsername(data.username || '');
        setLoading(false);
      })
      .catch((err) => {
        console.error('Failed to load profile:', err);
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [user]);

  useEffect(() => {
    if (!user) return;
    let active = true;
    apiClient
      .getHistory(historyRole, undefined, 20)
      .then((res) => {
        if (!active) return;
        setHistoryEntries(res.entries);
        setHistoryLoading(false);
      })
      .catch((err) => {
        console.error('Failed to load history:', err);
        if (active) {
          setHistoryEntries([]);
          setHistoryLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, [user, historyRole]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setIsSaving(true);
      const updated = await apiClient.updateProfile({
        displayName: editDisplayName,
        username: editUsername,
      });
      setProfile(updated);
      setEditOpen(false);
      showToast('Profile updated successfully', 'success');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to update profile';
      showToast(msg, 'error');
    } finally {
      setIsSaving(false);
    }
  };

  useEffect(() => {
    if (!editOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setEditOpen(false);
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [editOpen]);

  if (authLoading || (loading && !profile)) {
    return (
      <div className="w-full py-8 space-y-6">
        <div className="h-48 rounded-[24px] bg-black/[0.04] dark:bg-white/[0.04] animate-pulse" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <Skeleton key={i} className="h-28 rounded-2xl" />
          ))}
        </div>
      </div>
    );
  }

  const memberSince = profile?.createdAt
    ? new Date(profile.createdAt).toLocaleDateString('en-US', {
        month: 'short',
        year: 'numeric',
      })
    : 'Recently';

  return (
    <div className="w-full py-6 space-y-8 animate-fadeIn">
      {/* Profile Header Glass Banner */}
      <div className="relative overflow-hidden rounded-[28px] border border-black/[0.08] dark:border-white/[0.12] bg-white/70 dark:bg-[#151C2D]/70 backdrop-blur-xl p-6 sm:p-10 shadow-apple-card">
        {/* Glow backdrop */}
        <div className="absolute -top-24 -right-24 w-80 h-80 rounded-full bg-gradient-to-br from-[#4858C9]/20 to-[#16845C]/15 blur-3xl pointer-events-none" />

        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          {/* Avatar and Info */}
          <div className="flex items-center gap-5">
            <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-3xl bg-gradient-to-tr from-[#4858C9] to-[#6375E8] text-white flex items-center justify-center text-3xl font-bold shadow-lg shadow-[#4858C9]/25 flex-shrink-0">
              {profile?.displayName ? (
                profile.displayName.charAt(0).toUpperCase()
              ) : (
                <UserIcon className="w-10 h-10" />
              )}
            </div>

            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="text-2xl sm:text-3xl font-bold text-[#182238] dark:text-[#F1F4FA] tracking-tight">
                  {profile?.displayName}
                </h1>
                {profile?.username && (
                  <span className="px-2.5 py-0.5 rounded-full text-xs font-mono font-medium bg-black/[0.05] dark:bg-white/[0.08] text-[#4858C9] dark:text-[#6375E8]">
                    @{profile.username}
                  </span>
                )}
                {profile?.emailVerified ? (
                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#16845C] bg-[#16845C]/10 px-2 py-0.5 rounded-full">
                    <ShieldCheck className="w-3.5 h-3.5" /> Verified
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-500 bg-amber-500/10 px-2 py-0.5 rounded-full">
                    <AlertCircle className="w-3.5 h-3.5" /> Unverified
                  </span>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-4 text-xs sm:text-sm text-[#526079] dark:text-[#A4B0C8]">
                <span className="flex items-center gap-1.5">
                  <Mail className="w-4 h-4" /> {profile?.email}
                </span>
                <span>•</span>
                <span className="flex items-center gap-1.5">
                  <Calendar className="w-4 h-4" /> Joined {memberSince}
                </span>
              </div>
            </div>
          </div>

          {/* Action buttons */}
          <div className="flex items-center gap-3">
            <Button
              type="button"
              variant="secondary"
              size="md"
              leftIcon={<RefreshCw className="w-4 h-4" />}
              onClick={() => {
                loadProfile();
                loadHistory(historyRole);
              }}
            >
              Refresh
            </Button>
            <Button
              type="button"
              variant="secondary"
              size="md"
              leftIcon={<Edit3 className="w-4 h-4" />}
              onClick={() => setEditOpen(true)}
            >
              Edit Profile
            </Button>
            <Button
              type="button"
              variant="primary"
              size="md"
              leftIcon={<ArrowUpFromLine className="w-4 h-4" />}
              onClick={() => navigate('/')}
            >
              Transfer Hub
            </Button>
          </div>
        </div>
      </div>

      {/* Grid: Plan Badge & Stats Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Account Status Card */}
        <Card className="p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-semibold uppercase tracking-wider text-[#526079] dark:text-[#A4B0C8]">
              Account Status
            </span>
            <div className="w-8 h-8 rounded-xl bg-[#16845C]/10 text-[#16845C] flex items-center justify-center">
              <ShieldCheck className="w-4 h-4" />
            </div>
          </div>
          <div>
            <h4 className="text-xl font-bold text-[#182238] dark:text-[#F1F4FA]">
              {profile?.emailVerified ? 'Verified Account' : 'Standard Account'}
            </h4>
            <p className="text-xs text-[#526079] dark:text-[#A4B0C8] mt-1">
              {profile?.username ? `@${profile.username}` : 'Active member'}
            </p>
          </div>
          <div className="mt-4 pt-3 border-t border-[#DCE3EF] dark:border-[#2A354C] text-xs text-[#16845C] font-medium">
            Joined {memberSince}
          </div>
        </Card>

        {/* Sent Transfers */}
        <Card className="p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-semibold uppercase tracking-wider text-[#526079] dark:text-[#A4B0C8]">
              Total Sent
            </span>
            <div className="w-8 h-8 rounded-xl bg-blue-500/10 text-blue-500 flex items-center justify-center">
              <ArrowUpFromLine className="w-4 h-4" />
            </div>
          </div>
          <div>
            <h4 className="text-2xl font-bold text-[#182238] dark:text-[#F1F4FA]">
              {profile?.stats.sentCount || 0}
            </h4>
            <p className="text-xs text-[#526079] dark:text-[#A4B0C8] mt-1">
              Packages created and shared
            </p>
          </div>
          <div className="mt-4 pt-3 border-t border-black/[0.05] dark:border-white/[0.05] text-xs text-[#526079] dark:text-[#A4B0C8]">
            Payloads auto-purged on receipt
          </div>
        </Card>

        {/* Received Transfers */}
        <Card className="p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-semibold uppercase tracking-wider text-[#526079] dark:text-[#A4B0C8]">
              Total Received
            </span>
            <div className="w-8 h-8 rounded-xl bg-[#16845C]/10 text-[#16845C] flex items-center justify-center">
              <ArrowDownToLine className="w-4 h-4" />
            </div>
          </div>
          <div>
            <h4 className="text-2xl font-bold text-[#182238] dark:text-[#F1F4FA]">
              {profile?.stats.receivedCount || 0}
            </h4>
            <p className="text-xs text-[#526079] dark:text-[#A4B0C8] mt-1">
              Single-use packages decrypted
            </p>
          </div>
          <div className="mt-4 pt-3 border-t border-black/[0.05] dark:border-white/[0.05] text-xs text-[#526079] dark:text-[#A4B0C8]">
            Decrypted directly in transit
          </div>
        </Card>

        {/* Total Bandwidth */}
        <Card className="p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-semibold uppercase tracking-wider text-[#526079] dark:text-[#A4B0C8]">
              Data Transferred
            </span>
            <div className="w-8 h-8 rounded-xl bg-purple-500/10 text-purple-500 flex items-center justify-center">
              <HardDrive className="w-4 h-4" />
            </div>
          </div>
          <div>
            <h4 className="text-2xl font-bold text-[#182238] dark:text-[#F1F4FA]">
              {formatBytes((profile?.stats.totalSentBytes || 0) + (profile?.stats.totalReceivedBytes || 0))}
            </h4>
            <p className="text-xs text-[#526079] dark:text-[#A4B0C8] mt-1">
              Combined upload & download
            </p>
          </div>
          <div className="mt-4 pt-3 border-t border-black/[0.05] dark:border-white/[0.05] text-xs text-[#526079] dark:text-[#A4B0C8]">
            Zero permanent storage
          </div>
        </Card>
      </div>

      {/* Embedded Activity & Transfer History Section */}
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-black/[0.06] dark:border-white/[0.08]">
          <div>
            <h3 className="text-xl font-bold text-[#182238] dark:text-[#F1F4FA] tracking-tight">
              Transfer Audit Log
            </h3>
            <p className="text-xs text-[#526079] dark:text-[#A4B0C8]">
              File names and metadata retained for audit. Payload contents are destroyed immediately.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex rounded-[12px] bg-black/[0.04] dark:bg-white/[0.06] p-1 border border-black/[0.05] dark:border-white/[0.08]">
              <button
                type="button"
                onClick={() => setHistoryRole('sent')}
                className={`px-3 py-1.5 rounded-[9px] text-xs font-semibold transition-all ${
                  historyRole === 'sent'
                    ? 'bg-white dark:bg-[#202A40] shadow-sm text-[#4858C9] dark:text-[#6375E8]'
                    : 'text-[#526079] dark:text-[#A4B0C8] hover:text-[#182238]'
                }`}
              >
                Sent History
              </button>
              <button
                type="button"
                onClick={() => setHistoryRole('received')}
                className={`px-3 py-1.5 rounded-[9px] text-xs font-semibold transition-all ${
                  historyRole === 'received'
                    ? 'bg-white dark:bg-[#202A40] shadow-sm text-[#4858C9] dark:text-[#6375E8]'
                    : 'text-[#526079] dark:text-[#A4B0C8] hover:text-[#182238]'
                }`}
              >
                Received History
              </button>
            </div>

            <Button
              type="button"
              variant="secondary"
              size="sm"
              leftIcon={<RefreshCw className="w-3.5 h-3.5" />}
              onClick={() => loadHistory(historyRole)}
            >
              Refresh
            </Button>
          </div>
        </div>

        {/* History List */}
        {historyLoading ? (
          <div className="space-y-3">
            {[1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-20 rounded-2xl" />
            ))}
          </div>
        ) : historyEntries.length === 0 ? (
          <Card className="p-12 text-center">
            <Clock className="w-10 h-10 text-[#526079] mx-auto mb-3 opacity-60" />
            <h4 className="text-base font-semibold text-[#182238] dark:text-[#F1F4FA]">
              No {historyRole} transfers recorded
            </h4>
            <p className="text-xs text-[#526079] dark:text-[#A4B0C8] mt-1 max-w-sm mx-auto">
              {historyRole === 'sent'
                ? 'Packages you upload and seal with an 8-character single-use code will appear here.'
                : 'Packages you claim and download using a transfer code will appear here.'}
            </p>
          </Card>
        ) : (
          <div className="space-y-3">
            {historyEntries.map((entry) => (
              <Card key={entry.id} className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1.5 min-w-0 flex-1">
                  <div className="flex items-center gap-2.5">
                    <span className="font-semibold text-sm text-[#182238] dark:text-[#F1F4FA]">
                      {entry.counterpartName ? `${entry.counterpartName}` : 'Anonymous Peer'}
                    </span>
                    <span
                      className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full ${
                        entry.state === 'delivered'
                          ? 'bg-[#16845C]/10 text-[#16845C]'
                          : entry.state === 'expired'
                          ? 'bg-black/[0.06] dark:bg-white/[0.08] text-[#526079]'
                          : 'bg-[#4858C9]/10 text-[#4858C9]'
                      }`}
                    >
                      {entry.state}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 text-xs text-[#526079] dark:text-[#A4B0C8]">
                    {entry.items && entry.items.length > 0 ? (
                      entry.items.slice(0, 3).map((item, idx) => (
                        <span key={idx} className="inline-flex items-center gap-1 bg-black/[0.03] dark:bg-white/[0.05] px-2 py-0.5 rounded-md">
                          {item.path.includes('/') ? (
                            <Folder className="w-3 h-3 text-[#4858C9]" />
                          ) : (
                            <File className="w-3 h-3" />
                          )}
                          {item.name}
                        </span>
                      ))
                    ) : (
                      <span>Transfer payload</span>
                    )}
                    {entry.items && entry.items.length > 3 && (
                      <span className="text-[11px] font-semibold">+{entry.items.length - 3} more</span>
                    )}
                  </div>
                </div>

                <div className="flex items-center justify-between sm:justify-end gap-5 text-right flex-shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-black/[0.04] dark:border-white/[0.06]">
                  <div>
                    <span className="text-sm font-bold text-[#182238] dark:text-[#F1F4FA] block">
                      {formatBytes(entry.totalBytes)}
                    </span>
                    <span className="text-xs text-[#526079] dark:text-[#A4B0C8]">
                      {new Date(entry.createdAt).toLocaleDateString()}
                    </span>
                  </div>
                  {entry.state === 'delivered' && (
                    <CheckCircle2 className="w-5 h-5 text-[#16845C]" />
                  )}
                </div>
              </Card>
            ))}
          </div>
        )}
      </div>

      {/* Edit Profile Modal */}
      {editOpen && (
        <dialog
          open
          aria-labelledby="edit-profile-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 dark:bg-black/75 backdrop-blur-md w-full h-full max-w-none max-h-none border-0 m-0"
        >
          <button
            type="button"
            className="fixed inset-0 w-full h-full cursor-default bg-transparent"
            onClick={() => setEditOpen(false)}
            aria-label="Close edit profile dialog"
          />
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="relative z-10 w-full max-w-md p-6 sm:p-8 rounded-[24px] bg-white dark:bg-[#151C2D] border border-black/10 dark:border-white/10 shadow-2xl space-y-5"
          >
            <div className="flex items-center justify-between">
              <h3 id="edit-profile-title" className="text-xl font-bold text-[#182238] dark:text-[#F1F4FA]">
                Edit Profile
              </h3>
              <button
                type="button"
                onClick={() => setEditOpen(false)}
                className="p-1 rounded-lg text-[#526079] hover:text-[#182238] transition-colors"
                aria-label="Close"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveProfile} className="space-y-4">
              <div>
                <label
                  htmlFor="profile-display-name"
                  className="block text-xs font-semibold uppercase tracking-wider text-[#526079] dark:text-[#A4B0C8] mb-1.5"
                >
                  Full Name
                </label>
                <input
                  id="profile-display-name"
                  type="text"
                  required
                  value={editDisplayName}
                  onChange={(e) => setEditDisplayName(e.target.value)}
                  className="w-full h-11 px-3.5 rounded-[14px] bg-black/[0.04] dark:bg-white/[0.06] border border-black/[0.08] dark:border-white/[0.12] text-sm outline-none focus:border-[#4858C9]"
                />
              </div>

              <div>
                <label
                  htmlFor="profile-username"
                  className="block text-xs font-semibold uppercase tracking-wider text-[#526079] dark:text-[#A4B0C8] mb-1.5"
                >
                  Username (@)
                </label>
                <div className="relative">
                  <span className="absolute left-3.5 top-3 text-[#526079] font-mono text-sm">@</span>
                  <input
                    id="profile-username"
                    type="text"
                    required
                    pattern="^[a-zA-Z0-9_]{3,30}$"
                    title="3-30 alphanumeric characters or underscore"
                    value={editUsername}
                    onChange={(e) => setEditUsername(e.target.value.toLowerCase().trim())}
                    className="w-full h-11 pl-8 pr-3.5 rounded-[14px] bg-black/[0.04] dark:bg-white/[0.06] border border-black/[0.08] dark:border-white/[0.12] text-sm font-mono outline-none focus:border-[#4858C9]"
                  />
                </div>
                <p className="text-[11px] text-[#526079] dark:text-[#A4B0C8] mt-1">
                  Alphanumeric and underscores only (3-30 characters)
                </p>
              </div>

              <div className="flex gap-3 pt-3">
                <Button
                  type="button"
                  variant="secondary"
                  size="md"
                  onClick={() => setEditOpen(false)}
                  className="flex-1"
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  variant="primary"
                  size="md"
                  isLoading={isSaving}
                  className="flex-1"
                >
                  Save Changes
                </Button>
              </div>
            </form>
          </motion.div>
        </dialog>
      )}
    </div>
  );
};
