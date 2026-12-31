import { useState, type FormEvent } from 'react';
import { deleteDoc, doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { Mail, Plus, ShieldCheck, Trash2, UserCheck } from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../../lib/firebase';
import { adminEmailSchema, formatTimestamp, mapFirestoreError } from '../../lib/validation';
import { BOOTSTRAP_ADMIN_EMAIL, type AdminEmailInvite } from '../../types';

interface AdminAccessTabProps {
  adminEmails: AdminEmailInvite[];
  currentUserUid: string;
  currentUserEmail: string;
  notify: (text: string, tone?: 'neutral' | 'success' | 'error') => void;
}

export function AdminAccessTab({
  adminEmails,
  currentUserUid,
  currentUserEmail,
  notify,
}: AdminAccessTabProps) {
  const [emailInput, setEmailInput] = useState('');
  const [labelInput, setLabelInput] = useState('');
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const primaryOwnerEmail = BOOTSTRAP_ADMIN_EMAIL.toLowerCase();

  const handleAdd = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    const parsed = adminEmailSchema.safeParse({
      email: emailInput,
      label: labelInput,
    });

    if (!parsed.success) {
      const msg = parsed.error.issues[0]?.message || 'Enter a valid email address.';
      setErrorMsg(msg);
      return;
    }

    const email = parsed.data.email;
    if (email === primaryOwnerEmail) {
      setErrorMsg('এই ইমেইলটি আগে থেকেই Primary Owner হিসেবে যুক্ত আছে।');
      return;
    }

    if (adminEmails.some((a) => a.email.toLowerCase() === email)) {
      setErrorMsg('এই ইমেইলটি আগে থেকেই Admin তালিকায় আছে।');
      return;
    }

    setSaving(true);
    try {
      await setDoc(doc(db, 'adminEmails', email), {
        email,
        label: parsed.data.label || 'Admin',
        addedAt: serverTimestamp(),
        addedBy: currentUserUid,
        addedByEmail: (currentUserEmail || '').slice(0, 200),
      });
      setEmailInput('');
      setLabelInput('');
      notify(`${email} এখন Admin Panel-এ ঢুকতে পারবে`, 'success');
    } catch (err) {
      const msg = mapFirestoreError(err, 'Could not grant admin access.');
      setErrorMsg(msg);
      notify(msg, 'error');
      handleFirestoreError(err, OperationType.WRITE, `adminEmails/${email}`);
    } finally {
      setSaving(false);
    }
  };

  const handleRemove = async (entry: AdminEmailInvite) => {
    const email = entry.email.toLowerCase();
    if (email === primaryOwnerEmail) return;

    setDeletingId(entry.id);
    try {
      await deleteDoc(doc(db, 'adminEmails', entry.id));
      setConfirmDeleteId(null);
      notify(`${entry.email}-এর Admin এক্সেস বাতিল হয়েছে`, 'neutral');
    } catch (err) {
      notify(mapFirestoreError(err, 'Could not remove admin access.'), 'error');
      handleFirestoreError(err, OperationType.DELETE, `adminEmails/${entry.id}`);
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div className="space-y-1">
        <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.08em] text-[#15803D]">
          <ShieldCheck className="w-4 h-4" />
          Admin Access Management
        </div>
        <h2 className="font-serif text-3xl text-[#0E241C]">Manage Admin Emails</h2>
        <p className="text-xs text-[#52665D] leading-relaxed">
          এখানে যে ইমেইল যোগ করবেন, সেই ইমেইল দিয়ে <span className="font-semibold text-[#0E241C]">Sign In with Google</span> করলে সরাসরি Admin Panel-এ প্রবেশ করতে পারবে।
        </p>
      </div>

      {/* Add Email Form */}
      <form
        onSubmit={handleAdd}
        className="bg-white border border-[#E6E6E2] soft-card-shadow p-6 space-y-4"
      >
        <h3 className="font-serif text-xl text-[#0E241C]">Add New Admin Email</h3>

        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3.5">
          <label className="sm:col-span-7 block space-y-1">
            <span className="text-xs font-semibold text-[#52665D]">Email Address *</span>
            <div className="relative">
              <Mail className="w-4 h-4 text-[#52665D] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="email"
                required
                maxLength={200}
                value={emailInput}
                onChange={(e) => {
                  setEmailInput(e.target.value);
                  if (errorMsg) setErrorMsg('');
                }}
                placeholder="example@gmail.com"
                className="w-full h-11 pl-10 pr-3.5 bg-[#F7F7F5] border border-[#E6E6E2] text-sm text-[#0E241C] focus:outline-none focus:border-[#16A34A] focus:bg-white transition-colors"
              />
            </div>
          </label>

          <label className="sm:col-span-5 block space-y-1">
            <span className="text-xs font-semibold text-[#52665D]">Name / Role (ঐচ্ছিক)</span>
            <input
              type="text"
              maxLength={80}
              value={labelInput}
              onChange={(e) => setLabelInput(e.target.value)}
              placeholder="উদাহরণ: Manager, Support"
              className="w-full h-11 px-3.5 bg-[#F7F7F5] border border-[#E6E6E2] text-sm text-[#0E241C] focus:outline-none focus:border-[#16A34A] focus:bg-white transition-colors"
            />
          </label>
        </div>

        {errorMsg && (
          <p className="text-xs font-medium text-[#9F3A2F] bg-[#FEF2F2] border border-[#FECACA] px-3.5 py-2.5">
            {errorMsg}
          </p>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <p className="text-[11px] text-[#52665D]">
            নিরাপত্তার জন্য নতুন Admin-কে অবশ্যই ওই ইমেইলে Google Sign-In করতে হবে (Verified Email)।
          </p>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#16A34A] hover:bg-[#15803D] text-white text-xs font-bold uppercase tracking-[0.05em] cursor-pointer disabled:opacity-50 transition-colors whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            {saving ? 'Adding...' : 'Give Admin Access'}
          </button>
        </div>
      </form>

      {/* Authorized List */}
      <div className="bg-white border border-[#E6E6E2] soft-card-shadow divide-y divide-[#E6E6E2]">
        <div className="px-6 py-4 flex items-center justify-between">
          <h3 className="font-serif text-xl text-[#0E241C]">Authorized Admins</h3>
          <span className="font-mono text-xs text-[#52665D]">
            {adminEmails.length + 1} total
          </span>
        </div>

        {/* Protected Primary Owner */}
        <div className="px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-[#F7F7F5]/60">
          <div className="flex items-center gap-3 min-w-0">
            <span className="w-9 h-9 bg-[#0F3A2B] text-white flex items-center justify-center shrink-0">
              <ShieldCheck className="w-4 h-4" />
            </span>
            <div className="min-w-0">
              <p className="text-sm font-bold text-[#0E241C] font-mono truncate">
                {BOOTSTRAP_ADMIN_EMAIL}
              </p>
              <p className="text-[11px] text-[#15803D] font-semibold">
                Primary Owner · Always Protected
              </p>
            </div>
          </div>
          <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#52665D] shrink-0">
            Locked
          </span>
        </div>

        {/* Added Emails */}
        {adminEmails.length === 0 ? (
          <div className="px-6 py-10 text-center space-y-1.5">
            <UserCheck className="w-7 h-7 text-[#16A34A]/50 mx-auto" strokeWidth={1.6} />
            <p className="text-xs font-semibold text-[#0E241C]">
              এখনো অতিরিক্ত কোনো ইমেইল যোগ করা হয়নি
            </p>
            <p className="text-[11px] text-[#52665D]">
              উপরের ফর্মে কারো Gmail ইমেইল যোগ করলে সাথে সাথে তাকে Admin Access দেওয়া হবে।
            </p>
          </div>
        ) : (
          adminEmails.map((entry) => {
            const isSelf = entry.email.toLowerCase() === currentUserEmail.toLowerCase();
            const isConfirming = confirmDeleteId === entry.id;
            const isDeleting = deletingId === entry.id;
            return (
              <div
                key={entry.id}
                className="px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="w-9 h-9 bg-[#ECFDF3] text-[#16A34A] border border-[#DCFCE7] flex items-center justify-center shrink-0">
                    <UserCheck className="w-4 h-4" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-[#0E241C] font-mono truncate">
                      {entry.email}
                      {isSelf && (
                        <span className="ml-2 font-sans text-[10px] font-semibold text-[#15803D] bg-[#ECFDF3] px-1.5 py-0.5 border border-[#DCFCE7] align-middle">
                          You
                        </span>
                      )}
                    </p>
                    <p className="text-[11px] text-[#52665D] truncate">
                      {entry.label || 'Admin'} · Added {formatTimestamp(entry.addedAt)}
                      {entry.addedByEmail ? ` by ${entry.addedByEmail}` : ''}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {isConfirming ? (
                    <>
                      <button
                        type="button"
                        disabled={isDeleting}
                        onClick={() => handleRemove(entry)}
                        className="px-3 py-1.5 bg-[#9F3A2F] hover:bg-[#842D23] text-white text-[11px] font-bold cursor-pointer disabled:opacity-50"
                      >
                        {isDeleting ? 'Removing...' : 'Confirm Remove'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="px-3 py-1.5 border border-[#E6E6E2] bg-white text-[11px] font-semibold text-[#52665D] cursor-pointer"
                      >
                        Cancel
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      disabled={isSelf}
                      onClick={() => setConfirmDeleteId(entry.id)}
                      title={isSelf ? 'You cannot remove your own active session' : `Remove ${entry.email}`}
                      aria-label={`Remove admin access for ${entry.email}`}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-[#E6E6E2] text-xs font-medium text-[#52665D] hover:text-[#9F3A2F] hover:border-[#9F3A2F] cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Remove
                    </button>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
