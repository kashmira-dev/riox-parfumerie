
import { useEffect, useState, type ReactNode } from 'react';
import {
  onAuthStateChanged,
  getIdTokenResult,
  signOut,
  signInWithEmailAndPassword,
  type User,
} from 'firebase/auth';
import { auth } from '@/firebase';

const ADMIN_EMAIL = 'himashikashmira2003@gmail.com';
const ADMIN_UID = 'A0RlEeYYUeQIQdvvA34F6OHQDHE3';

export default function AdminGate({ children }: { children: (user: User) => ReactNode }) {
  const [status, setStatus] = useState<'loading' | 'denied' | 'allowed'>('loading');
  const [adminUser, setAdminUser] = useState<User | null>(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const firebaseAuth = auth;
    if (!firebaseAuth) {
      setStatus('denied');
      return;
    }

    const unsub = onAuthStateChanged(firebaseAuth, async (user) => {
      if (!user) {
        setAdminUser(null);
        setStatus('denied');
        return;
      }

      try {
        const token = await getIdTokenResult(user, true);
        const isAuthorized =
          token.claims.admin === true &&
          user.uid === ADMIN_UID &&
          user.email?.toLowerCase() === ADMIN_EMAIL;

        if (!isAuthorized) {
          await signOut(firebaseAuth);
          setAdminUser(null);
          setStatus('denied');
          setError('Access denied. This console is restricted to the authorized admin only.');
          return;
        }

        setAdminUser(user);
        setStatus('allowed');
      } catch {
        await signOut(firebaseAuth);
        setAdminUser(null);
        setStatus('denied');
        setError('Unable to verify admin privileges.');
      }
    });

    return () => unsub();
  }, []);

  async function handleAdminLogin(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    const firebaseAuth = auth;
    if (!firebaseAuth) return;

    const normalizedEmail = email.trim().toLowerCase();
    if (normalizedEmail !== ADMIN_EMAIL) {
      setError('Access denied. Authorized admin credentials only.');
      return;
    }

    setSubmitting(true);
    try {
      const cred = await signInWithEmailAndPassword(firebaseAuth, normalizedEmail, password);
      const token = await getIdTokenResult(cred.user, true);

      if (token.claims.admin !== true || cred.user.uid !== ADMIN_UID) {
        await signOut(firebaseAuth);
        setAdminUser(null);
        setStatus('denied');
        setError('Access denied. Admin privilege is not assigned to this account.');
        return;
      }

      setAdminUser(cred.user);
      setStatus('allowed');
    } catch {
      setError('Invalid admin credentials.');
    } finally {
      setSubmitting(false);
    }
  }

  if (status === 'loading') {
    return (
      <div className="min-h-screen bg-obsidian text-ivory/70 flex items-center justify-center text-sm">
        Verifying admin privileges...
      </div>
    );
  }

  if (status === 'allowed' && adminUser) {
    return <>{children(adminUser)}</>;
  }

  return (
    <div className="min-h-screen bg-obsidian flex items-center justify-center px-4">
      <form
        onSubmit={handleAdminLogin}
        className="w-full max-w-sm border border-[#D4AF37]/25 bg-charcoal/80 p-6 space-y-4"
      >
        <h1 className="font-serif text-xl tracking-[0.15em] text-gold-shimmer">
          RIOX ADMIN SIGN IN
        </h1>
        {error && <p className="text-xs text-red-400">{error}</p>}
        <input
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="Admin email"
          className="w-full bg-obsidian border border-[#D4AF37]/20 px-3 py-2 text-sm text-ivory"
        />
        <input
          type="password"
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="Password"
          className="w-full bg-obsidian border border-[#D4AF37]/20 px-3 py-2 text-sm text-ivory"
        />
        <button
          type="submit"
          disabled={submitting}
          className="w-full border border-gold py-2 text-xs uppercase tracking-wider text-champagne hover:bg-gold/10 disabled:opacity-50"
        >
          {submitting ? 'Verifying...' : 'Sign In'}
        </button>
      </form>
    </div>
  );
}
