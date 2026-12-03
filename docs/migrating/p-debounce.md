# Migrating from `p-debounce` to `debounceAsync`

[`p-debounce`](https://www.npmjs.com/package/p-debounce) is ESM-only in recent
versions. `debounceAsync` covers the same ground and works with `require()` too.
The two disagree on what happens when an async call is still running, so check
the `overlap` section before you swap the import.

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

`p-debounce` has a single option, `before`:

| `p-debounce`          | `debounceAsync`                              |
| --------------------- | -------------------------------------------- |
| `wait`                | `wait`, the second argument                  |
| `before: false`       | default (`leading: false`, `trailing: true`) |
| `before: true`        | `{ leading: true, trailing: true }`          |
| `pDebounce.promise()` | no direct equivalent; see below              |

Full options are in the [`debounceAsync` API section](../API.md#debounceasync).

## What debounceAsync adds

- **`overlap`**: `"queue"` (the default) runs the call after the active one
  settles, `"drop"` shares the active promise, and `"cancel-previous"` aborts the
  active call through an `AbortSignal` that temporize supplies. Declare the
  signal as the wrapped function's final required parameter; it is hidden from
  the returned signature. Cancellation is cooperative: the operation must
  observe the signal.
- **`.cancel()`** rejects scheduled and queued work with a `TemporizeAbortError`.
  It does not stop the call already running.
- **`.flush()`** runs pending trailing work immediately and returns its promise.
  **`.pending()`** only reports trailing work waiting to run, not in-flight or
  queued overlap jobs.
- **`maxWait`** caps how long repeated calls can postpone the invocation, and
  **`signal`** rejects pending and future calls when your own `AbortSignal`
  aborts.

## What p-debounce does that temporize doesn't

- **`pDebounce.promise()` is single-flight, not debounced.** It returns the
  promise of an already running call and never delays the first one. The closest
  temporize shape is `debounceAsync(fn, 0, { leading: true, overlap: "drop" })`.
- **`p-debounce` lets async calls overlap by default**, even past the quiet
  window. `debounceAsync` defaults to `queue`; pass `"drop"` or
  `"cancel-previous"` to allow or abort overlap again.
- **`before: true` gives trailing callers the leading result.** In temporize the
  trailing edge runs with the latest arguments, and each caller gets the result
  of the invocation it belongs to.
