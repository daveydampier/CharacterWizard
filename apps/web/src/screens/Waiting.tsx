import { useEffect, useState } from 'react';
import { useStore } from '../store';

const PRIMARY = 'min-h-11 rounded-lg bg-slate-900 px-4 py-2 font-medium text-white disabled:opacity-60';
const SECONDARY = 'min-h-11 rounded-lg border border-slate-300 px-4 py-2';

/** How long the screen shows nothing while the account has not yet said who the player is. */
const QUIET_MS = 1000;

/**
 * All that a signed-in player sees until a table admin has approved them, or, before that, until
 * the account has said who they are.
 */
export function WaitingScreen() {
  const profile = useStore((s) => s.session?.profile ?? null);
  const sessionEnded = useStore((s) => s.syncState === 'signin');
  const syncNow = useStore((s) => s.syncNow);
  const signOut = useStore((s) => s.signOut);
  const [busy, setBusy] = useState(false);
  /** What the last "Check again" found: whether the account answered. Null before one, and during one. */
  const [answered, setAnswered] = useState<boolean | null>(null);
  /** False for the first second, so that an ordinary sign-in does not flash "Checking your account". */
  const [quietOver, setQuietOver] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setQuietOver(true), QUIET_MS);
    return () => clearTimeout(timer);
  }, []);

  async function check(): Promise<void> {
    setBusy(true);
    setAnswered(null);
    const reached = await syncNow();
    setBusy(false);
    setAnswered(reached);
  }

  // A device used before accounts existed may hold characters the account has never been sent,
  // and an unapproved player cannot send them. Signing out would remove them, so it asks first.
  async function leaveNow(): Promise<void> {
    if (await signOut()) return;
    if (window.confirm("Some changes haven't synced yet. Sign out and discard them?")) await signOut(true);
  }

  const leave = (style: string) => (
    <button type="button" onClick={() => void leaveNow()} className={style}>Sign out</button>
  );

  if (!profile && sessionEnded) {
    // Trying again cannot help: only signing in again will get an answer from the account.
    return (
      <main className="mx-auto max-w-md p-4">
        <h1 className="mt-6 text-xl font-semibold">Sign in again</h1>
        <p className="mt-2 text-sm text-slate-600">
          Your sign-in ended before your account could be checked. Sign out, then sign in again.
        </p>
        <div className="mt-6 flex gap-3">{leave(PRIMARY)}</div>
      </main>
    );
  }

  if (!profile) {
    if (!quietOver) return <main className="mx-auto max-w-md p-4" />;
    return (
      <main className="mx-auto max-w-md p-4">
        <h1 className="mt-6 text-xl font-semibold">Checking your account</h1>
        <p className="mt-2 text-sm text-slate-600">This needs a connection.</p>
        <div className="mt-6 flex gap-3">
          <button type="button" onClick={() => void check()} disabled={busy} className={PRIMARY}>Try again</button>
          {leave(SECONDARY)}
        </div>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-md p-4">
      <h1 className="mt-6 text-xl font-semibold">Waiting for your DM to approve you</h1>
      <p className="mt-2 text-sm text-slate-600">Signed in as {profile.displayName}.</p>
      <div className="mt-6 flex gap-3">
        <button type="button" onClick={() => void check()} disabled={busy} className={PRIMARY}>Check again</button>
        {leave(SECONDARY)}
      </div>
      {answered !== null && !busy ? (
        <p role="status" className="mt-3 text-sm text-slate-700">
          {answered ? 'Still waiting.' : "Couldn't reach your account. Try again."}
        </p>
      ) : null}
    </main>
  );
}
