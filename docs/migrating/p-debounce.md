# Migrating from `p-debounce` to `debounceAsync`

Recent versions of [`p-debounce`](https://www.npmjs.com/package/p-debounce) are
ESM-only (6.0.0 requires Node.js 22), while `debounceAsync` works with
`require()` too. The two disagree on what happens when an async call is still
running, so check the `overlap` section before you swap the import.

## Before and after

A debounced async search with `p-debounce`:

```ts
import pDebounce from "p-debounce";

const search = pDebounce(async (query: string) => {
  const response = await fetch(`/api/search?q=${encodeURIComponent(query)}`);
  return response.json() as Promise<SearchResult[]>;
}, 250);

const results = await search("temporize");
```

The same search with `debounceAsync`, plus a built-in cancellation policy:

```ts
import { debounceAsync } from "@alsoftworks/temporize";

const search = debounceAsync(
  async (query: string, signal: AbortSignal) => {
    const response = await fetch(`/api/search?q=${encodeURIComponent(query)}`, {
      signal,
    });
    return response.json() as Promise<SearchResult[]>;
  },
  250,
  { overlap: "cancel-previous" },
);

const results = await search("temporize"); // the signal is supplied for you
```

`cancel-previous` aborts the request the previous call started, so a slow
response cannot overwrite a newer one. Without `overlap`, the latest call waits
for the active one to settle, then runs.

## Options

`p-debounce` 6.0.0 has two options, `before` and `signal`:

| `p-debounce`          | `debounceAsync`                              |
| --------------------- | -------------------------------------------- |
| `wait`                | `wait`, the second argument                  |
| `before: false`       | default (`leading: false`, `trailing: true`) |
| `before: true`        | `{ leading: true, trailing: false }`         |
| `signal`              | `signal`                                     |
| `pDebounce.promise()` | no direct equivalent; see below              |

`before: true` runs one call per quiet window and settles the other calls in the
window with the leading result, so the trailing edge must be off. If the leading
call fails, p-debounce resolves the rest with `undefined` while temporize rejects
them with the same error. `signal` maps across directly; both reject pending
calls when it aborts, but p-debounce rejects with the abort reason itself and
temporize with a `TemporizeAbortError` that keeps the reason on `.reason`. Full
options are in the [`debounceAsync` API section](../API.md#debounceasync).

## What debounceAsync adds

- **`overlap`**: `"queue"` (the default) runs the call after the active one
  settles, `"drop"` shares the active promise, and `"cancel-previous"` aborts the
  active call through an `AbortSignal` that temporize supplies and hides from
  the call signature. Cancellation is cooperative: the operation must observe
  the signal.
- **`.cancel()`**, **`.flush()`** and **`.pending()`**: cancel rejects scheduled
  and queued work, flush runs trailing work immediately, and pending reports
  whether trailing work is waiting (not in-flight or queued overlap jobs).
- **`maxWait`** caps how long repeated calls can postpone the invocation.

## What p-debounce does that temporize doesn't

- **`pDebounce.promise()` is single-flight, not debounced.** By default it
  returns the running call's promise; `after: true` also queues the latest
  arguments and reruns afterward. The nearest temporize shape for the default
  mode is `debounceAsync(fn, 0, { leading: true, overlap: "drop" })`, which is
  still debounced for a tick.
- **`p-debounce` lets async calls overlap by default**, even past the quiet
  window. `debounceAsync` defaults to `queue`; pass `"drop"` to resolve concurrent
  calls with the active one instead of queueing them, or `"cancel-previous"` to
  abort the active call when a new one arrives.
