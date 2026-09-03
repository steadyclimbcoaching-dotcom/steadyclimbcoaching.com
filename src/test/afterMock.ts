// next/server's after() throws "called outside a request scope" when a
// route handler is invoked directly (confirmed empirically) rather than
// through Next's own server — which is exactly how these integration tests
// call POST()/etc. Route test files mock next/server's `after` export to
// this instead: it still fires the callback (so side effects genuinely
// run), but queues its promise so the test can deterministically wait for
// it via flushAfterCallbacks() before asserting, rather than depending on
// the real "after the response is sent" timing that only exists in a real
// server.
const pending: Promise<unknown>[] = [];

export function mockAfter(callback: () => unknown) {
  pending.push(Promise.resolve().then(callback));
}

export async function flushAfterCallbacks() {
  const toAwait = pending.splice(0, pending.length);
  await Promise.all(toAwait);
}
