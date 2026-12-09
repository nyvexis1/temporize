# Applying to Claude for Open Source: temporize

This is a working draft based on the repo as of 2026-12-09 and the program
terms at <https://www.anthropic.com/claude-for-oss-terms>. Fill in every
`[[...]]` with a real, checkable number before you submit. Anthropic checks the
claims against your GitHub account, and inflated or "manipulated" metrics can
get you disqualified (Terms s.7).

---

## 1. The program at a glance

| | |
| --- | --- |
| **Benefit** | 6 months of Claude Ultra at no cost. No auto-renewal. Overages are billed. |
| **Apply at** | <https://claude.com/open-source-max> (sign in with GitHub) |
| **Review** | Rolling. Anthropic emails only approved applicants; a denial gets no reply. |
| **Activation** | You get an email link and have 90 days to use it. If you already pay for Claude, your billing pauses for those 6 months. |
| **Cap** | Up to 10,000 recipients. The program can close at any time without notice. |
| **Resubmitting** | Apply **once**. A second application doesn't speed things up and may be thrown out as a duplicate. |

### Two ways to qualify

**Maintainer Track.** You need to meet **at least one** of these:

1. Projects you maintain have **≥ 500 dependent repos** or **≥ 100 dependent packages** in total.
2. Packages you maintain have **≥ 200,000 monthly downloads** in total, on any public registry.
3. You're a listed committer or maintainer of a recognized foundation or language project (Node.js TSC, Apache PMC, CNCF and similar).
4. You've had **≥ 100 merged PRs** in other people's public repos in the last 12 months.
5. A repo you maintain had **≥ 20 unique external contributors** with merged PRs in the last 12 months.
6. A repo you maintain has an **OpenSSF criticality score ≥ 0.4**.

**Ecosystem Impact Track (discretionary).** This is for people who meet none of
the above but maintain something the ecosystem meaningfully depends on. You
explain why it matters in your written answer.

**Everyone must also meet all of these:**

- You're an individual aged 18 or older, in a country where Claude.ai is offered.
- Your GitHub account is **at least 2 years old** and in good standing.
- You have public open-source activity in the **last 90 days**.
- You maintain or contribute to at least one OSI-licensed project.

---

## 2. Where temporize stands today

What I could verify from the repo and the GitHub API:

| Signal | temporize | Threshold | Status |
| --- | --- | --- | --- |
| License | MIT (OSI-approved) | OSI license | ✅ |
| Activity in the last 90 days | Commits on Dec 1 and Dec 3, 2026; v0.4.2 released Oct 20 | Some activity in the last 90 days | ✅ |
| External contributors with merged PRs (12 mo) | 3 (`rdxrahul12`, `victorvlr`, `zbrvvk`) | ≥ 20 | ❌ |
| Stars / forks | 20 / 3 | (no stars threshold) | n/a |
| Repo age | Created 2026-08-01 (about 4 months old) | n/a | n/a |
| npm monthly downloads | [[check npmjs.com/package/@alsoftworks/temporize]] | ≥ 200,000 | ❓ |
| Dependent repos / packages | [[check GitHub → Insights → Dependency graph → Dependents]] | ≥ 500 / ≥ 100 | ❓ |
| OpenSSF criticality score | [[check github.com/ossf/criticality_score]] | ≥ 0.4 | ❓ |
| GitHub account age (`nyvexis1`) | [[check your profile]] | ≥ 2 years | ❓ |

**My honest read:** temporize on its own probably doesn't meet a Maintainer
Track threshold yet. It's young, and external contributions are just starting.
Your realistic options:

- **Count your other work.** The download and dependent thresholds are summed
  across *every* package you maintain, and track 4 counts PRs you've had merged
  in other people's repos. If your wider open-source work clears a bar, lead
  with that, and mention temporize as current activity.
- **Apply under the Ecosystem Impact Track.** Only do this if you can show real
  downstream use, such as named dependents or download numbers. Make the case
  with facts, not adjectives.
- **Wait and grow.** temporize already has what it takes to attract
  contributors: `good first issue` labels, a contributor guide, issue templates
  and a StackBlitz playground. Twenty external contributors in 12 months is a
  bar you can reach. Since denials are silent and resubmitting is discouraged,
  applying once with a strong case beats applying now with a weak one.

---

## 3. Draft answers for the form

### "How do you plan to use the subscription?"

> I'd use Claude mainly on temporize, a dependency-free TypeScript library of
> promise-aware timing and concurrency utilities (debounce, throttle, retry,
> timeout, poll, concurrencyLimit, batch, and others), with React and Vue
> adapters. These are the jobs I'd give it:
>
> - **Test coverage for timing edge cases.** Async timing code fails in subtle
>   ways. Recent releases fixed timer overflow above 2³¹−1 ms, `retry` with
>   `attempts: NaN`, and promises that stayed pending forever when both
>   `leading` and `trailing` were false. I want to work through the remaining
>   branches, cancellation and abort paths, and fake-timer interactions in a
>   systematic way.
> - **Reviewing contributor PRs.** temporize is starting to get outside
>   contributions, and I've promised first-time contributors a reply within a
>   few days. Help with review lets me keep that promise.
> - **Keeping the size budget honest.** Every export must stay under 1 kB
>   gzipped with full type inference. I'd use Claude to explore smaller
>   implementations and to check type behavior across ESM, CommonJS and
>   `node10` resolution.
> - **Docs and the road to 1.0:** API docs, migration notes, and an API review
>   before the library promises stability.

### "Why do you qualify?" (500 words max)

Pick the version that matches what you verified in section 2.

**Version A: you meet a Maintainer Track threshold**

> I qualify under the Maintainer Track, criterion [[number and name, e.g. "2.1(b):
> aggregate monthly downloads"]]. The packages I maintain, [[list them]], have
> [[N]] [[monthly downloads / dependent repos / dependent packages]] in total.
> You can check this at [[links to npm or the dependency graph]].
>
> My most recent project is temporize (`@alsoftworks/temporize`, MIT). It
> replaces the usual stack of `p-debounce`, `p-limit`, `p-retry` and
> `p-timeout` with one zero-dependency, tree-shakeable package. Each function
> keeps its argument and return types, can be cancelled with `AbortSignal`, and
> stays under 1 kB gzipped. It ships ESM and CommonJS builds with correct type
> declarations for both, plus optional React and Vue adapters. CI runs on Node
> 18, 20, 22 and 24.
>
> I maintain it actively. Since August 2026 I've shipped four releases with a
> Keep a Changelog history. I also run a contributor program with
> `good first issue` labels, issue templates, a security policy with private
> advisory reporting, and a StackBlitz playground. In the last month,
> first-time contributors added test coverage for `poll`, the Vue `useThrottle`
> composable and the React `useRafThrottle` hook.

**Version B: Ecosystem Impact Track**

> I'm applying under the Ecosystem Impact Track. I maintain temporize
> (`@alsoftworks/temporize`, MIT), a zero-dependency TypeScript library of
> promise-aware timing and concurrency primitives: debounce, throttle, retry,
> timeout, poll, concurrency limits, batching and idle scheduling.
>
> **Why it matters:** these primitives sit underneath search boxes, API
> clients, upload queues and job pollers. Older tools like `lodash.debounce`
> lose the promise result, so teams end up combining several single-purpose
> packages. temporize gives every call a typed, cancellable result. When it
> gets this wrong, the bugs are silent: stale responses overwrite fresh ones,
> and promises never resolve. Several of my fixes were exactly that kind of
> bug, including timer overflow past 2³¹−1 ms and handlers that never fired
> with both edges disabled.
>
> **Adoption:** [[concrete evidence only: monthly downloads, named dependent
> projects or packages, notable users. Leave out anything you can't link to.]]
>
> **My role:** I'm the sole maintainer and wrote the original design and every
> release so far (v0.1 to v0.4.2, August to October 2026). I keep strict
> quality rules: under 1 kB per export, zero runtime dependencies, full type
> inference, correct CommonJS and ESM types, and CI on Node 18 to 24. I'm now
> building a contributor base through `good first issue` labels, issue
> templates, a security policy and a browser playground. Three external
> contributors had their first PRs merged in the past month.
>
> [[Optional: other OSS work, e.g. merged PRs in other projects, with links.]]

---

## 4. Checklist before you click submit

- [ ] Your GitHub account is at least 2 years old.
- [ ] You've filled in every `[[...]]` with numbers you can link to.
- [ ] Your claims match what Anthropic will see on GitHub and npm.
- [ ] The "why I qualify" answer is under 500 words.
- [ ] Your GitHub account's email is one you check. The activation link goes there.
- [ ] You're applying once, and you'll check your inbox. Silence means no
      decision has been announced, or a denial.
- [ ] You're OK with Anthropic naming you publicly as a recipient (Terms s.5).

Sources: [program page](https://claude.com/open-source-max),
[terms and conditions](https://www.anthropic.com/claude-for-oss-terms).
