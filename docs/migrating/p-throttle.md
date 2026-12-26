# Migrating from `p-throttle` to `throttlePromise`

[`p-throttle`](https://github.com/sindresorhus/p-throttle#api) can start several
calls in one interval. [`throttlePromise`](../API.md#throttlepromise) spaces
starts one window apart. For an API that accepts two requests per second,
decide whether your first two requests need to start together.

## Before and after

With `p-throttle`, the first two requests can start together. The third waits
for the next interval.

```js
import pThrottle from "p-throttle";

const throttle = pThrottle({ limit: 2, interval: 1000 });
const getUser = throttle(async (id) => {
  const response = await fetch(`https://api.example.com/users/${id}`);
  return response.json();
});

const users = await Promise.all([getUser(1), getUser(2), getUser(3)]);
```

For evenly spaced requests, use `Math.ceil(interval / limit)` milliseconds
between starts. In this example, the requests start around 0, 500 and 1000 ms.
Each call still returns its own promise. This version works in CommonJS.

```js
const { throttlePromise } = require("@alsoftworks/temporize");

const getUser = throttlePromise(async (id) => {
  const response = await fetch(`https://api.example.com/users/${id}`);
  return response.json();
}, 500);

Promise.all([getUser(1), getUser(2), getUser(3)]).then(console.log);
```

Create the wrapper once and share it across calls so they use the same queue.

## Options and controls

| `p-throttle`         | `throttlePromise`                                                                                                                            |
| -------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| `limit: 1, interval` | Pass `interval` as the second argument, `wait`.                                                                                              |
| `limit > 1`          | Use the spacing calculation above if the API allows a steady pace. Keep `p-throttle` if you need bursts.                                     |
| `strict`             | No switch for rolling quotas. The queue spaces successive starts by `wait`.                                                                  |
| `signal`             | Pass `{ signal }` as the third argument. Aborting rejects queued and future calls. To stop an active fetch, also pass the signal to `fetch`. |
| `weight`, `onDelay`  | No direct equivalents. Each queued call takes one slot.                                                                                      |
| `queueSize`          | Call `getUser.queued()` to count waiting calls.                                                                                              |

The first call starts immediately by default. Pass `{ leading: false }` to
delay it by one window. Avoid `flush()` when enforcing a rate limit because
it starts the next queued call immediately.

## What if requests are slow?

A request can still be in flight when the next one starts. To cap both the
start rate and the number of outstanding requests, wrap the throttled function
with [`concurrencyLimit`](../API.md#concurrencylimit).

```js
const { concurrencyLimit } = require("@alsoftworks/temporize");

const getUserLimited = concurrencyLimit(getUser, 2);
```

Here at most two calls can be waiting inside `getUser` or fetching data.
If both requests are slow, a third waits for a slot and may start later than
1000 ms. A concurrency limit alone frees a slot whenever a request settles,
so it cannot enforce a quota of two starts per second.
