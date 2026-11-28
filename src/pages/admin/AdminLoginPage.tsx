import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, KeyRound, Lock, ShieldCheck } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useSite } from '../../context/SiteContext';

export default function AdminLoginPage() {
  const { status, login, bootstrapOwner } = useAuth();
  const { settings } = useSite();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [bootstrapToken, setBootstrapToken] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isBootstrap = status.needsBootstrap;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (isBootstrap) {
      if (password.length < 8) {
        setError('Password must be at least 8 characters long.');
        return;
      }
      if (password !== confirmPassword) {
        setError('Passwords do not match.');
        return;
      }
    }

    setSubmitting(true);
    try {
      if (isBootstrap) {
        await bootstrapOwner({
          name: name.trim(),
          email: email.trim(),
          password,
          bootstrapToken: status.bootstrapTokenRequired ? bootstrapToken.trim() : undefined,
        });
      } else {
        await login(email.trim(), password);
      }
    } catch (err: any) {
      setError(err.message || 'Authentication failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="admin-shell min-h-screen bg-[#F7F8F7] text-[#1F2421] flex flex-col justify-between p-6">
      <div className="max-w-md w-full mx-auto pt-4">
        <Link
          to="/"
          className="inline-flex items-center gap-2 text-xs uppercase tracking-[0.14em] text-[#6B706B] hover:text-[#293B32] transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Back to {settings.hotel_name}
        </Link>
      </div>

      <div className="max-w-md w-full mx-auto my-8">
        <div className="bg-white border border-[#E4E6E3] p-8 shadow-xs">
          <div className="flex items-center gap-2.5 text-xs uppercase tracking-[0.18em] text-[#293B32] font-medium mb-3">
            {isBootstrap ? <ShieldCheck className="w-4 h-4" /> : <Lock className="w-4 h-4" />}
            <span>{settings.hotel_name} · Operations</span>
          </div>

          <h1 className="text-2xl font-semibold tracking-tight text-[#1F2421]">
            {isBootstrap ? 'Create First Owner Account' : 'Hotel Management Sign In'}
          </h1>
          <p className="mt-2 text-sm text-[#6B706B] leading-relaxed">
            {isBootstrap
              ? 'No staff accounts exist yet. Set up the primary Property Owner account to unlock reservations, inventory, pricing, and CMS controls. No default passwords are shipped.'
              : 'Sign in with your assigned hotel staff credentials to access reservations, inventory, pricing, and website administration.'}
          </p>

          {error && (
            <div className="mt-5 p-3 bg-[#FEF2F2] border border-[#FECACA] text-xs text-[#991B1B] leading-relaxed">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            {isBootstrap && (
              <div>
                <label className="block text-xs font-medium text-[#3F4541] mb-1.5" htmlFor="admin-name">
                  Full Name
                </label>
                <input
                  id="admin-name"
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g., Tariq Mir"
                  className="w-full h-10 px-3 text-sm bg-white border border-[#D4D8D2] focus:border-[#293B32] focus:outline-none"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-[#3F4541] mb-1.5" htmlFor="admin-email">
                Work Email
              </label>
              <input
                id="admin-email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="owner@kashmirhotel.in"
                className="w-full h-10 px-3 text-sm bg-white border border-[#D4D8D2] focus:border-[#293B32] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#3F4541] mb-1.5" htmlFor="admin-password">
                Password
              </label>
              <input
                id="admin-password"
                type="password"
                required
                autoComplete={isBootstrap ? 'new-password' : 'current-password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={isBootstrap ? 'Minimum 8 characters' : 'Enter your password'}
                className="w-full h-10 px-3 text-sm bg-white border border-[#D4D8D2] focus:border-[#293B32] focus:outline-none"
              />
            </div>

            {isBootstrap && (
              <div>
                <label className="block text-xs font-medium text-[#3F4541] mb-1.5" htmlFor="admin-confirm-password">
                  Confirm Password
                </label>
                <input
                  id="admin-confirm-password"
                  type="password"
                  required
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter password"
                  className="w-full h-10 px-3 text-sm bg-white border border-[#D4D8D2] focus:border-[#293B32] focus:outline-none"
                />
              </div>
            )}

            {isBootstrap && status.bootstrapTokenRequired && (
              <div>
                <label className="block text-xs font-medium text-[#3F4541] mb-1.5" htmlFor="admin-bootstrap-token">
                  Bootstrap Token
                </label>
                <div className="relative">
                  <KeyRound className="w-4 h-4 text-[#6B706B] absolute left-3 top-3" />
                  <input
                    id="admin-bootstrap-token"
                    type="password"
                    required
                    value={bootstrapToken}
                    onChange={(e) => setBootstrapToken(e.target.value)}
                    placeholder="ADMIN_BOOTSTRAP_TOKEN from server env"
                    className="w-full h-10 pl-9 pr-3 text-sm bg-white border border-[#D4D8D2] focus:border-[#293B32] focus:outline-none"
                  />
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full h-10 bg-[#293B32] hover:bg-[#1F2E27] text-white text-xs uppercase tracking-[0.16em] font-medium transition-colors disabled:opacity-50 cursor-pointer"
            >
              {submitting
                ? isBootstrap
                  ? 'Creating Owner Account…'
                  : 'Signing In…'
                : isBootstrap
                ? 'Initialize Owner Account'
                : 'Sign In to Dashboard'}
            </button>
          </form>

          <div className="mt-6 pt-5 border-t border-[#ECEEEB] text-xs text-[#6B706B] space-y-1">
            <p>Session authentication uses signed HttpOnly cookies and salted scrypt hashes.</p>
            <p>All administrative mutations are recorded in the Staff Audit Log.</p>
          </div>
        </div>
      </div>

      <div className="max-w-md w-full mx-auto text-center text-[11px] text-[#8C8A81] pb-2">
        {settings.hotel_name} Property Management System · {settings.city}, {settings.region}
      </div>
    </div>
  );
}
