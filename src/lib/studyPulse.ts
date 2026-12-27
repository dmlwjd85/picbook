import { deleteField, doc, runTransaction, serverTimestamp, Timestamp } from 'firebase/firestore'
import { getPicbookAuth, getPicbookFirestore } from './firebase'

// One short-lived signal per learning tab. No sentences, answers or typing data.
// Expiry also covers an abrupt close, loss of connectivity or a sign-out.
export function studyPulse(uid: string, reader: string) {
  const slot = 'p_' + crypto.getRandomValues(new Uint32Array(3)).join('_');
  let sent = 0, generation = 0;
  let pending = Promise.resolve();
  function queue(active: boolean) {
    const turn = ++generation;
    const started = Date.now();
    pending = pending.then(async () => {
      if (turn !== generation || !navigator.onLine) return;
      const db = await getPicbookFirestore();
      if (!db || getPicbookAuth()?.currentUser?.uid !== uid) return;
      const user = doc(db, 'users', uid);
      await runTransaction(db, async tx => {
        const snapshot = await tx.get(user);
        if (!snapshot.exists() || turn !== generation || getPicbookAuth()?.currentUser?.uid !== uid) return;
        if (active && (document.hidden || Date.now() - started > 15000)) return;
        const current = snapshot.get('studyNowV1') ?? {};
        if (!active && !Object.hasOwn(current, slot)) return;
        // Discard orphaned signals, preserving other children and concurrent tabs.
        const others = Object.entries(current as Record<string, { at?: Timestamp }>).filter(
          ([key, value]) => key !== slot && value?.at instanceof Timestamp &&
            value.at.toMillis() > Date.now() - 180000
        ).slice(-15);
        const next: Record<string, unknown> = Object.fromEntries(others);
        if (active) next[slot] = { reader, at: serverTimestamp() };
        // Keep a server timestamp for each of the last three reporting windows.
        // A new lesson after 21:00 must not erase the child's previous attendance.
        const activity: Record<string, unknown> = {};
        if (active && /^[a-f0-9]{32}$/.test(reader)) {
          const field = 'studyWindowsV1.' + reader;
          const last = snapshot.get(field);
          const windows = new Map<number, Timestamp>();
          for (const at of [last?.at, last?.previous, last?.older]) {
            if (!(at instanceof Timestamp)) continue;
            const key = Math.floor((at.toMillis() - 43200000) / 86400000);
            if (!windows.has(key)) windows.set(key, at);
          }
          const [previous, older] = windows.values();
          activity[field] = { at: serverTimestamp(), ...(previous && { previous }), ...(older && { older }) };
        }
        // A single indexed timestamp lets the master find active families
        // beyond the loaded page without scanning the entire directory.
        tx.update(user, {
          ...activity,
          studyNowV1: Object.keys(next).length ? next : deleteField(),
          ...(active ? { studyLastV1: serverTimestamp() } : {}),
        });
      }, { maxAttempts: 3 });
    }).catch(() => {
      if (turn === generation) sent = 0;
    });
  }
  function stop() {
    if (!sent) return;
    sent = 0;
    queue(false);
  }
  function touch() {
    if (document.hidden || !navigator.onLine || (sent && Date.now() - sent < 40000)) return;
    sent = Date.now();
    queue(true);
  }
  const hide = () => { if (document.hidden) stop(); };
  document.addEventListener('visibilitychange', hide);
  window.addEventListener('pagehide', stop);
  return {
    touch, stop,
    dispose() {
      document.removeEventListener('visibilitychange', hide);
      window.removeEventListener('pagehide', stop);
      stop();
    }
  };
}
