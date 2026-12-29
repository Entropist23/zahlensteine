let wanted = false;
let lock: WakeLockSentinel | null = null;

async function request(): Promise<void> {
  if (!wanted || lock || document.visibilityState !== 'visible') return;
  try {
    const next = await navigator.wakeLock.request('screen');
    next.addEventListener('release', () => {
      if (lock === next) lock = null;
    });
    if (wanted) lock = next;
    else void next.release();
  } catch {
    // Manche Geräte können oder erlauben das nicht, etwa im Stromsparmodus.
  }
}

document.addEventListener('visibilitychange', () => void request());

/** Hält den Bildschirm an. Android gibt die Sperre beim App-Wechsel frei, danach wird sie neu geholt. */
export function keepAwake(on: boolean): void {
  if (on === wanted) return;
  wanted = on;
  if (on) void request();
  else {
    void lock?.release();
    lock = null;
  }
}
