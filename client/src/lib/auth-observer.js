// Supabase auth callbacks run while the client holds its session lock.
export function observeAuthSession(auth, apply, onError) {
  let revision = 0;
  let timer;
  let disposed = false;
  const schedule = (event, session) => {
    if (disposed) return;
    const current = ++revision;
    const isCurrent = () => !disposed && current === revision;
    clearTimeout(timer);
    timer = setTimeout(async () => {
      try { await apply(session, event, isCurrent); }
      catch (error) { if (isCurrent()) onError(error); }
    }, 0);
  };
  const { data: { subscription } } = auth.onAuthStateChange(schedule);
  return () => {
    disposed = true;
    clearTimeout(timer);
    subscription.unsubscribe();
  };
}
