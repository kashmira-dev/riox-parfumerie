import { useEffect, useRef, useState } from 'react';
import {
  signInWithEmailAndPassword,
  onAuthStateChanged,
  signOut,
  type User,
} from 'firebase/auth';
import { Mail, Lock, Loader2, LogOut, LayoutDashboard } from 'lucide-react';
import { auth } from '@/firebase';

export default function AdminGate({ children }: { children: (user: User) => React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [checking, setChecking] = useState(true);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    const unsub = onAuthStateChanged(auth!, (u) => {
      if (mounted.current) {
        setUser(u);
        setChecking(false);
      }
    });
    return () => {
      mounted.current = false;
      unsub();
    };
  }, []);

  if (!auth) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-obsidian px-4">
        <div className="max-w-md w-full rounded-2xl bg-charcoal border border-[#D4AF37]/20 p-8 text-center space-y-4">
          <LayoutDashboard className="mx-auto text-gold" size={36} strokeWidth={1.4} />
          <h1 className="font-serif text-2xl text-champagne">Atelier Console</h1>
          <p className="text-sm text-[#F8F6F0]/75 leading-relaxed">
            Firebase is not connected yet. Paste your Firebase keys in
            <span className="text-champagne"> src/firebase.ts</span> (or set the
            VITE_FIREBASE_* environment variables) to activate the admin console
            and cloud order storage.
          </p>
          <p className="text-xs text-ivory/40">
            Until then, the storefront runs in local preview mode.
          </p>
        </div>
      </div>
    );
  }

  if (checking) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-obsidian">
        <Loader2 className="animate-spin text-gold" size={28} />
      </div>
    );
  }

  if (user) return <>{children(user)}</>;

  const signIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await signInWithEmailAndPassword(auth!, email.trim(), password);
    } catch (err) {
      const code = (err as { code?: string }).code ?? '';
      setError(
        code.includes('invalid-credential') || code.includes('wrong-password') || code.includes('user-not-found')
          ? 'Invalid email or password.'
          : 'Sign-in failed. Please try again.'
      );
    } finally {
      setBusy(false);
    }
  };

  const inputCls =
    'w-full rounded-lg border border-[#D4AF37]/25 bg-obsidian/60 px-4 py-2.5 text-sm text-ivory placeholder:text-ivory/30 focus:border-gold transition-colors';

  return (
    <div className="min-h-screen flex items-center justify-center bg-obsidian px-4">
      <form
        onSubmit={signIn}
        className="w-full max-w-sm rounded-2xl bg-charcoal border border-[#D4AF37]/20 p-8 space-y-5 animate-fade-in-up"
      >
        <div className="text-center space-y-2">
          <p className="font-serif text-2xl tracking-[0.2em] text-gold-shimmer">RIOX</p>
          <h1 className="font-serif text-xl text-champagne">Atelier Console</h1>
          <p className="text-[11px] uppercase tracking-[0.25em] text-ivory/40">Private Access</p>
        </div>
        <div className="space-y-3">
          <div className="relative">
            <Mail size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-ivory/30" />
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Owner email"
              required
              className={`${inputCls} pl-10`}
            />
          </div>
          <div className="relative">
            <Lock size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-ivory/30" />
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Password"
              required
              className={`${inputCls} pl-10`}
            />
          </div>
        </div>
        {error && <p className="text-xs text-red-400 text-center">{error}</p>}
        <button
          type="submit"
          disabled={busy}
          className="w-full flex items-center justify-center gap-2 rounded-full bg-gold py-3 text-sm font-semibold text-obsidian hover:bg-champagne transition-colors disabled:opacity-50"
        >
          {busy && <Loader2 size={15} className="animate-spin" />} Enter Console
        </button>
      </form>
    </div>
  );
}

export { signOut };
