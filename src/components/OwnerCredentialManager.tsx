import React, { useState } from 'react';
import {
  Check,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  LogOut,
  RefreshCw,
  ShieldCheck,
  Unlock,
  X,
} from 'lucide-react';
import type { OwnerAuthStatus } from '../types/atelier';

interface OwnerAuthGateCardProps {
  sectionTitle: string;
  sectionHint: string;
  authStatus: OwnerAuthStatus | null;
  onLogin: (email: string, password: string) => Promise<void>;
  onSetup: (email: string, password: string) => Promise<void>;
}

export const OwnerAuthGateCard: React.FC<OwnerAuthGateCardProps> = ({
  sectionTitle,
  sectionHint,
  authStatus,
  onLogin,
  onSetup,
}) => {
  const ownerEmail = authStatus?.ownerEmail || 'khansamuel678@gmail.com';
  const needsSetup = Boolean(authStatus?.needsSetup);

  const [email, setEmail] = useState(ownerEmail);
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  // Forgot-password state (used when a password already exists)
  const [forgotMode, setForgotMode] = useState(false);
  const [resetRequested, setResetRequested] = useState(false);
  const [resetInfo, setResetInfo] = useState('');
  const [resetCode, setResetCode] = useState('');
  const [resetNewPass, setResetNewPass] = useState('');
  const [resetConfirmPass, setResetConfirmPass] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (email.trim().toLowerCase() !== ownerEmail.toLowerCase()) {
      setError(`Access is restricted strictly to ${ownerEmail}.`);
      return;
    }
    if (!password) {
      setError('Please enter your owner password.');
      return;
    }
    if (needsSetup) {
      if (password.length < 8) {
        setError('Please choose a password of at least 8 characters.');
        return;
      }
      if (password !== confirmPassword) {
        setError('Passwords do not match.');
        return;
      }
    }

    setSubmitting(true);
    try {
      if (needsSetup) {
        await onSetup(email.trim(), password);
      } else {
        await onLogin(email.trim(), password);
      }
      setPassword('');
      setConfirmPassword('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to verify owner credentials.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRequestReset = async () => {
    setError('');
    setResetInfo('');
    setSubmitting(true);
    try {
      const res = await fetch('/api/auth/request-reset', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim() }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        emailed?: boolean;
        message?: string;
        error?: string;
      };
      if (!res.ok) {
        setError(data.error || 'Could not start password reset.');
        return;
      }
      setResetInfo(
        data.message || `A 6-digit reset code was sent to ${ownerEmail}. Enter it below with your new password.`
      );
      if (data.emailed) {
        setResetRequested(true);
      }
    } catch {
      setError('Network error while requesting password reset.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!resetCode.trim()) {
      setError('Please enter the 6-digit reset code.');
      return;
    }
    if (resetNewPass.length < 8) {
      setError('New password must be at least 8 characters.');
      return;
    }
    if (resetNewPass !== resetConfirmPass) {
      setError('New passwords do not match.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/auth/confirm-reset', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: email.trim(),
          code: resetCode.trim(),
          newPassword: resetNewPass,
        }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok) {
        setError(data.error || 'Invalid or expired reset code.');
        return;
      }
      await onLogin(email.trim(), resetNewPass);
      setForgotMode(false);
      setResetRequested(false);
      setResetCode('');
      setResetNewPass('');
      setResetConfirmPass('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to confirm password reset.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mt-8 rounded-xl border border-[#CEC7BA] bg-white p-6 shadow-xs sm:p-8">
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-center">
        <div className="space-y-3 lg:col-span-6">
          <div className="inline-flex items-center gap-2 rounded-lg border border-[#1B271F]/25 bg-[#F5F3F0] px-3 py-1.5 text-xs font-semibold text-[#1B271F]">
            <Lock className="h-3.5 w-3.5" />
            <span>Owner Credential Manager · Restricted</span>
          </div>
          <h3 className="font-display text-2xl font-semibold text-[#141916] sm:text-3xl">
            {sectionTitle}
          </h3>
          <p className="text-xs leading-relaxed text-[#474D48] sm:text-sm">
            {sectionHint}
          </p>
          <div className="rounded-lg border border-[#DCD6CC] bg-[#F5F3F0] p-3.5 text-xs text-[#474D48]">
            <p className="font-semibold text-[#141916]">Authorized Owner Account</p>
            <p className="font-mono-tabular mt-0.5 text-[#1B271F]">{ownerEmail}</p>
            <p className="mt-1 text-[11px] text-[#59605A]">
              {needsSetup
                ? 'No password has been created or saved yet. Choose a new password (8+ characters) on the right to save your credential and unlock now.'
                : authStatus?.usingEnvPasscode
                  ? 'Protected by server OWNER_PASSCODE secret. Enter your owner passcode to view measurements and live order tracking.'
                  : 'Enter your saved owner password to unlock client fit blocks at measurement time and manage orders.'}
            </p>
          </div>
        </div>

        {forgotMode && !needsSetup && !authStatus?.usingEnvPasscode ? (
          <form
            onSubmit={handleConfirmReset}
            className="space-y-4 rounded-xl border border-[#DCD6CC] bg-[#F5F3F0] p-5 lg:col-span-6 sm:p-6"
          >
            <div className="flex items-center justify-between border-b border-[#DCD6CC] pb-3">
              <span className="text-xs font-semibold text-[#141916]">
                Reset Owner Password ({ownerEmail})
              </span>
              <button
                type="button"
                onClick={() => {
                  setForgotMode(false);
                  setError('');
                  setResetInfo('');
                }}
                className="text-xs font-medium text-[#1B271F] hover:underline"
              >
                Back to Sign In
              </button>
            </div>

            {!resetRequested && (
              <button
                type="button"
                disabled={submitting}
                onClick={handleRequestReset}
                className="w-full rounded-lg border border-[#1B271F] bg-white px-4 py-2 text-xs font-semibold text-[#1B271F] hover:bg-[#ECE8E2] disabled:opacity-60"
              >
                {submitting ? 'Sending code...' : `Email 6-Digit Reset Code to ${ownerEmail}`}
              </button>
            )}

            {resetInfo && (
              <p className="rounded-lg border border-[#1B271F]/25 bg-white px-3 py-2 text-[11px] leading-relaxed text-[#141916]">
                {resetInfo}
              </p>
            )}

            {resetRequested && (
              <>
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#474D48]">6-Digit Reset Code</label>
                  <input
                    type="text"
                    required
                    value={resetCode}
                    onChange={(e) => setResetCode(e.target.value)}
                    placeholder="Enter 6-digit code from email"
                    className="h-10 w-full rounded-lg border border-[#CEC7BA] bg-white px-3 font-mono-tabular text-xs focus:border-[#1B271F] focus:outline-none"
                  />
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-[#474D48]">New Password</label>
                    <input
                      type="password"
                      required
                      value={resetNewPass}
                      onChange={(e) => setResetNewPass(e.target.value)}
                      placeholder="Min 8 chars"
                      className="h-10 w-full rounded-lg border border-[#CEC7BA] bg-white px-3 text-xs focus:border-[#1B271F] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-[#474D48]">Confirm Password</label>
                    <input
                      type="password"
                      required
                      value={resetConfirmPass}
                      onChange={(e) => setResetConfirmPass(e.target.value)}
                      placeholder="Re-enter"
                      className="h-10 w-full rounded-lg border border-[#CEC7BA] bg-white px-3 text-xs focus:border-[#1B271F] focus:outline-none"
                    />
                  </div>
                </div>
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#1B271F] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#27392D] disabled:opacity-60"
                >
                  <Unlock className="h-3.5 w-3.5" />
                  <span>{submitting ? 'Resetting...' : 'Reset Password & Unlock'}</span>
                </button>
              </>
            )}

            {error && (
              <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                {error}
              </p>
            )}
          </form>
        ) : (
          <form
            onSubmit={handleSubmit}
            className="space-y-4 rounded-xl border border-[#DCD6CC] bg-[#F5F3F0] p-5 lg:col-span-6 sm:p-6"
          >
            <div className="flex items-center justify-between border-b border-[#DCD6CC] pb-3">
              <div className="flex items-center gap-2">
                <KeyRound className="h-4 w-4 text-[#1B271F]" />
                <span className="text-xs font-semibold text-[#141916]">
                  {needsSetup ? 'Create Owner Password (First-Time Setup)' : 'Owner Sign In'}
                </span>
              </div>
              <span className="text-[11px] text-[#59605A]">Idrisian Bros</span>
            </div>

            {needsSetup && (
              <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] text-amber-900">
                No password was previously saved yet. Set your new 8+ character password below to create it and unlock right away.
              </div>
            )}

            <div>
              <label className="mb-1 block text-xs font-medium text-[#474D48]">Owner Email</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={ownerEmail}
                className="h-10 w-full rounded-lg border border-[#CEC7BA] bg-white px-3 text-xs text-[#141916] focus:border-[#1B271F] focus:outline-none"
              />
            </div>

            <div>
              <div className="mb-1 flex items-center justify-between">
                <label className="text-xs font-medium text-[#474D48]">
                  {needsSetup ? 'Create Owner Password (min 8 chars)' : 'Owner Password / Passcode'}
                </label>
                {!needsSetup && !authStatus?.usingEnvPasscode && (
                  <button
                    type="button"
                    onClick={() => {
                      setForgotMode(true);
                      setError('');
                    }}
                    className="text-[11px] font-medium text-[#1B271F] hover:underline"
                  >
                    Forgot password?
                  </button>
                )}
              </div>
              <div className="relative">
                <input
                  type={showPass ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={needsSetup ? 'At least 8 characters' : 'Enter password'}
                  className="h-10 w-full rounded-lg border border-[#CEC7BA] bg-white pr-10 pl-3 text-xs text-[#141916] focus:border-[#1B271F] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPass((v) => !v)}
                  aria-label={showPass ? 'Hide password' : 'Show password'}
                  className="absolute top-1/2 right-2.5 -translate-y-1/2 text-[#59605A] hover:text-[#141916]"
                >
                  {showPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            {needsSetup && (
              <div>
                <label className="mb-1 block text-xs font-medium text-[#474D48]">
                  Confirm Owner Password
                </label>
                <input
                  type={showPass ? 'text' : 'password'}
                  required
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter password"
                  className="h-10 w-full rounded-lg border border-[#CEC7BA] bg-white px-3 text-xs text-[#141916] focus:border-[#1B271F] focus:outline-none"
                />
              </div>
            )}

            {error && (
              <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#1B271F] px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#27392D] disabled:opacity-60"
            >
              <Unlock className="h-3.5 w-3.5" />
              <span>
                {submitting
                  ? 'Verifying...'
                  : needsSetup
                    ? 'Save Owner Credential & Unlock'
                    : 'Unlock Saved Fit Blocks & Ledger'}
              </span>
            </button>
          </form>
        )}
      </div>
    </div>
  );
};

interface OwnerSessionBarProps {
  ownerEmail: string;
  onOpenManager: () => void;
  onLockDesk: () => void;
}

export const OwnerSessionBar: React.FC<OwnerSessionBarProps> = ({
  ownerEmail,
  onOpenManager,
  onLockDesk,
}) => (
  <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#1B271F]/25 bg-white px-4 py-3 text-xs">
    <div className="flex items-center gap-2 text-[#141916]">
      <ShieldCheck className="h-4 w-4 text-[#1B271F] shrink-0" />
      <span>
        Owner Session Active · <strong className="font-mono-tabular text-[#1B271F]">{ownerEmail}</strong>
      </span>
    </div>
    <div className="flex flex-wrap items-center gap-2">
      <button
        type="button"
        onClick={onOpenManager}
        className="inline-flex items-center gap-1.5 rounded-lg border border-[#CEC7BA] bg-[#F5F3F0] px-3 py-1.5 font-semibold text-[#141916] hover:bg-[#ECE8E2]"
      >
        <KeyRound className="h-3.5 w-3.5 text-[#1B271F]" />
        <span>Credential Manager</span>
      </button>
      <button
        type="button"
        onClick={onLockDesk}
        className="inline-flex items-center gap-1.5 rounded-lg border border-[#CEC7BA] bg-white px-3 py-1.5 font-medium text-[#474D48] hover:bg-[#ECE8E2] hover:text-[#141916]"
      >
        <LogOut className="h-3.5 w-3.5" />
        <span>Lock &amp; Sign Out</span>
      </button>
    </div>
  </div>
);

interface OwnerCredentialModalProps {
  open: boolean;
  onClose: () => void;
  authStatus: OwnerAuthStatus | null;
  onChangePassword: (currentPassword: string, newPassword: string) => Promise<void>;
  onRevokeAllSessions: () => Promise<void>;
  onSignOut: () => void;
}

export const OwnerCredentialModal: React.FC<OwnerCredentialModalProps> = ({
  open,
  onClose,
  authStatus,
  onChangePassword,
  onRevokeAllSessions,
  onSignOut,
}) => {
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNew, setConfirmNew] = useState('');
  const [saving, setSaving] = useState(false);
  const [revoking, setRevoking] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  if (!open) return null;

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (newPassword.length < 8) {
      setError('New password must be at least 8 characters long.');
      return;
    }
    if (newPassword !== confirmNew) {
      setError('New passwords do not match.');
      return;
    }

    setSaving(true);
    try {
      await onChangePassword(currentPassword, newPassword);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmNew('');
      setSuccess('Owner password updated and previous tokens rotated.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update password.');
    } finally {
      setSaving(false);
    }
  };

  const handleRevoke = async () => {
    setRevoking(true);
    setError('');
    try {
      await onRevokeAllSessions();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to revoke sessions.');
    } finally {
      setRevoking(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="credential-manager-title"
    >
      <div className="w-full max-w-lg overflow-hidden rounded-xl border border-[#DCD6CC] bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-[#DCD6CC] bg-[#F5F3F0] px-6 py-4">
          <div className="flex items-center gap-2.5">
            <KeyRound className="h-4 w-4 text-[#1B271F]" />
            <h2 id="credential-manager-title" className="text-sm font-semibold text-[#141916]">
              Owner Credential Manager
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Credential Manager"
            className="inline-flex h-8 w-8 items-center justify-center rounded-md text-[#59605A] hover:bg-[#ECE8E2] hover:text-[#141916]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-5 p-6 text-xs">
          <div className="rounded-lg border border-[#DCD6CC] bg-[#F5F3F0] p-4 space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-[#141916]">Owner Email</span>
              <span className="font-mono-tabular font-semibold text-[#1B271F]">
                {authStatus?.ownerEmail || 'khansamuel678@gmail.com'}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[#59605A]">Credential Storage</span>
              <span className="font-medium text-[#141916]">
                {authStatus?.usingEnvPasscode
                  ? 'Environment Secret (OWNER_PASSCODE)'
                  : 'Encrypted Salted Hash (scrypt)'}
              </span>
            </div>
            {authStatus?.lastLoginAt && (
              <div className="flex items-center justify-between">
                <span className="text-[#59605A]">Last Verified Unlock</span>
                <span className="font-mono-tabular text-[#474D48]">
                  {new Date(authStatus.lastLoginAt).toLocaleString()}
                </span>
              </div>
            )}
            {authStatus?.updatedAt && (
              <div className="flex items-center justify-between">
                <span className="text-[#59605A]">Password Last Updated</span>
                <span className="font-mono-tabular text-[#474D48]">
                  {new Date(authStatus.updatedAt).toLocaleString()}
                </span>
              </div>
            )}
          </div>

          {authStatus?.usingEnvPasscode ? (
            <div className="rounded-lg border border-[#DCD6CC] bg-[#F5F3F0] p-4 text-[#474D48]">
              <p className="font-semibold text-[#141916]">Managed via Server Secrets</p>
              <p className="mt-1 leading-relaxed">
                An <code className="rounded bg-white px-1 py-0.5 text-[11px]">OWNER_PASSCODE</code> secret is active on the server. Update or remove it in Settings &rarr; Secrets to change the passcode.
              </p>
            </div>
          ) : (
            <form onSubmit={handlePasswordChange} className="space-y-3 border-t border-[#ECE8E2] pt-4">
              <p className="font-semibold text-[#141916]">Rotate Owner Password</p>
              <div>
                <label className="mb-1 block text-[#474D48]">Current Password</label>
                <input
                  type="password"
                  required
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  className="h-9 w-full rounded-lg border border-[#CEC7BA] px-3 text-xs focus:border-[#1B271F] focus:outline-none"
                />
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-[#474D48]">New Password (min 8 chars)</label>
                  <input
                    type="password"
                    required
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    className="h-9 w-full rounded-lg border border-[#CEC7BA] px-3 text-xs focus:border-[#1B271F] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[#474D48]">Confirm New Password</label>
                  <input
                    type="password"
                    required
                    value={confirmNew}
                    onChange={(e) => setConfirmNew(e.target.value)}
                    className="h-9 w-full rounded-lg border border-[#CEC7BA] px-3 text-xs focus:border-[#1B271F] focus:outline-none"
                  />
                </div>
              </div>

              {error && (
                <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-red-700">
                  {error}
                </p>
              )}
              {success && (
                <p className="flex items-center gap-1.5 rounded-lg border border-[#1B271F]/30 bg-[#F5F3F0] px-3 py-2 font-medium text-[#1B271F]">
                  <Check className="h-3.5 w-3.5" />
                  <span>{success}</span>
                </p>
              )}

              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#1B271F] px-4 py-2 font-semibold text-white hover:bg-[#27392D] disabled:opacity-60"
              >
                <KeyRound className="h-3.5 w-3.5" />
                <span>{saving ? 'Updating...' : 'Update Owner Password'}</span>
              </button>
            </form>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#ECE8E2] pt-4">
            <button
              type="button"
              onClick={handleRevoke}
              disabled={revoking}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#CEC7BA] bg-white px-3 py-2 font-medium text-[#474D48] hover:bg-red-50 hover:border-red-200 hover:text-red-700"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>{revoking ? 'Revoking...' : 'Revoke All Sessions'}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                onSignOut();
                onClose();
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#CEC7BA] bg-[#F5F3F0] px-3.5 py-2 font-semibold text-[#141916] hover:bg-[#ECE8E2]"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Lock Desk Now</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
