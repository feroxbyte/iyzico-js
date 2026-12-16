# AGENTS.md

Guidance for coding agents working in this repository.

## Project Overview

**iyzico-js** is an unofficial TypeScript client for the iyzico payment API. It has zero runtime dependencies: it uses only `fetch` and the Web Crypto API, so it runs on Node.js 22+, Deno, Bun and Cloudflare Workers.

- It is unofficial. Don't describe it as an iyzico SDK, borrow iyzico's branding, or name things after iyzico's own SDKs.
- Keep the library and its CI light. Don't add runtime dependencies, and don't add structure (folders, abstractions, tooling) that the task didn't ask for.
- Confirm iyzico's behaviour against the sandbox before encoding it: error codes, field shapes, what can be deleted. iyzico's docs are incomplete, and some endpoints aren't in them at all.

## Commands

- `pnpm check`: type check (`tsc --noEmit` for `src/` and for the tests)
- `pnpm lint`: oxlint, then `oxfmt --check`; this is what CI runs
- `pnpm lint:fix`: fix lint issues, then format
- `pnpm format`: format only (oxfmt)
- `pnpm test`: unit tests (Vitest)
- `pnpm test:watch`: unit tests in watch mode
- `pnpm test -- tests/unit/cancel.test.ts`: one test file
- `pnpm test:integration`: sandbox tests (needs network)
- `pnpm test:e2e`: browser tests of the 3DS and checkout form flows (needs network, and `pnpm exec playwright install chromium` once)
- `pnpm fixtures:record`: re-record the sandbox response fixtures in `tests/fixtures/responses/` (needs network)
- `pnpm build`: build with tsdown (ESM and CJS, each with type declarations)

Run `pnpm check && pnpm lint && pnpm test` before committing.

## Architecture

```
src/
├── types/                     # Request + response interfaces, one file per domain
│   ├── common/                # Base types, enums, shared sub-objects, V1/V2 response envelopes
│   └── payment/, subscription/, cancel.ts, ...
├── resources/                 # One class per API area, nested like iyzico's docs
│   ├── payment/               # Non-3DS, 3DS, Checkout Form, Pay with iyzico
│   ├── marketplace/           # subMerchant, approval
│   ├── subscription/          # product, pricingPlan, customer, subscriptions
│   └── bin.ts, cancel.ts, refund.ts, iyzilink.ts, reporting.ts, ...
├── core/
│   ├── http.ts                # fetch client: signing, timeout, parsing, throws IyzipayApiError
│   ├── errors.ts              # IyzipayError and its subclasses
│   └── validate-amounts.ts    # Format check for amounts in requests
├── lib/                       # Standalone utilities, exported for advanced use
│   ├── auth.ts                # IYZWSv2 HMAC-SHA256 auth header
│   ├── crypto.ts              # Web Crypto primitives (cached HMAC keys)
│   ├── money.ts               # Amount type, toAmount, fromKurus, toKurus
│   ├── signature.ts           # Response and callback signature checks
│   └── webhook.ts, format.ts, query-string.ts
├── client.ts                  # Iyzipay class: options, namespaces
└── index.ts                   # Public exports
```

### Key Patterns

- **Client instance:** `const iyzipay = new Iyzipay(options); await iyzipay.payment.create(req)`. `new Iyzipay` validates its options and throws `IyzipayConfigError`.
- **Nested namespaces:** `iyzipay.payment.threeds.initialize(req)`, `iyzipay.marketplace.subMerchant.create(req)`.
- **Resource classes** take `HttpClient` in their constructor and expose async methods.
- **One auth scheme:** every endpoint is signed with IYZWSv2 (HMAC-SHA256).
- **Types are interfaces,** not classes, so they cost nothing at runtime.
- **Crypto uses Web Crypto** (`crypto.subtle`) only. Never use Node's `crypto` module.
- **API errors throw.** `HttpClient` throws `IyzipayApiError` unless the response body has `status: 'success'`, so methods return only success data. V2 methods unwrap `data` (`Promise<X>`), paginated ones return `ResponsePaginatedDataV2<X>`, and methods with no data return `Promise<void>`. All errors the client throws extend `IyzipayError`, except a malformed amount, which is a plain `TypeError`.

### Request Flow

`Iyzipay` → resource (e.g. `PaymentNamespace`) → `HttpClient.post()` → `generateAuthHeader()` signs the request → `fetch` → the parsed body is returned, or `IyzipayApiError` is thrown.

`extractUriPath()` in `core/http.ts` signs the full request pathname without the query string, as iyzico's .NET and Node SDKs do. Never search for `/v2` inside the URL: `/payment/v2/3dsecure/auth` must be signed in full, or iyzico rejects it with error 11.

## Code Style

- **Linter:** oxlint (`.oxlintrc.json`). **Formatter:** oxfmt (`.oxfmtrc.json`). Not Biome, ESLint or Prettier.
- **Tabs** for indentation, **120** character lines.
- **Single quotes**, semicolons only where needed (ASI). oxfmt sorts imports, with no blank lines between groups.
- **ESM source:** every import uses a `.js` extension (`import { x } from './foo.js'`).
- `verbatimModuleSyntax` is on: use `import type` for type-only imports.
- `typescript/no-non-null-assertion` is off. `typescript/no-explicit-any` and `no-console` are errors (`no-console` is off in `examples/`).
- Suppress a rule only for one line, with a reason: `// oxlint-disable-next-line <rule> -- <why>`.
- oxfmt doesn't format Markdown (`**/*.md` is ignored).
- Every resource method has an `@example`, and either an `@see` link to the docs.iyzico.com page for its endpoint or the line "Not in iyzico's public docs" saying how it was verified. Never link a page that doesn't document the endpoint.

## Dependencies

- Install dev dependencies at their latest version: check `npm view <pkg> version`, then `pnpm add -D <pkg>@latest`. Don't add a package pinned to an old major.
- Development needs Node 22.12+ (Vitest 5's minimum). `engines` allows Node 22+, since `src/` uses only `fetch` and Web Crypto.
- `@types/node` tracks the Node major used for development (currently 26). It types the tests only; `src/` must not use Node APIs.
- pnpm is pinned in `packageManager` in `package.json`, and CI reads it from there. To upgrade pnpm, change that field.
- pnpm 12 runs a package's build scripts only if `allowBuilds` in `pnpm-workspace.yaml` approves it (the old `onlyBuiltDependencies` is ignored).
- Playwright is a dev dependency used only by `tests/e2e/`. It isn't in `allowBuilds`, so installing it downloads no browser.

## Testing

- **Runner:** Vitest.
- **Locations:** `tests/unit/` (unit), `tests/integration/` (sandbox), `tests/e2e/` (sandbox through a browser).
- **Unit tests mock `fetch`** through the `IyzipayOptions.fetch` option, using `createMockClient()`.
- **Sandbox tests** use iyzico's shared public sandbox keys from `tests/helpers.ts`. The sandbox account is a marketplace merchant.
- **Helpers:** request builders (`buildPaymentRequest`, `buildBuyer`, ...) are in `tests/helpers.ts`. Mock clients, response factories (`mockSuccessResponse`, `mockDataResponse`, `mockPaginatedResponse`, `mockErrorResponse`) and `expectApiError` are in `tests/test-utils.ts`. Reuse them; don't write new fetch-capturing helpers.
- **Response fixtures** in `tests/fixtures/responses/` are real sandbox responses, each ending in `satisfies <ResponseType>`, so `pnpm check` fails when a response type drifts from what iyzico returns. When a fixture fails, fix the type, not the fixture. Re-record after changing response types; never edit fixtures by hand.

### Test conventions

- Titles are `it('should …')`, grouped by `describe('<resource>.<method>')` (or the function name for `src/lib` utilities), with `// ═══` banner comments between sections. Add a variant after ` — ` (`'bin.check — commercial card'`); join methods tested together with ` + `.
- Methods return success data, so assert on it directly. Test failures with `expectApiError(call)`, which asserts the rejection and returns the `IyzipayApiError` for `errorCode` checks. `vitest/no-conditional-expect` is on: don't wrap `expect` in `if` or `try`/`catch` (for other error classes, use `await call.catch((e: unknown) => e)`).
- A test that can't run in the shared sandbox is `it.skip` with an `oxlint-disable-next-line vitest/no-disabled-tests -- <reason>` comment.
- Tests ported from iyzico's SDKs cite the source: repository, commit and upstream test name (e.g. `// dotnet: Should_Cancel_Fraudulent_PaymentAsync`). Keep only assertions that hold in any sandbox account.
- A known gap we intend to close is an `it.fails` test with a comment saying what will fix it, so it flags itself when it starts passing.
- Chained sandbox tests share reference codes through module-level `let`s. A test that needs one asserts it (`expect(ref, 'set by an earlier test in this file').toBeTruthy()`), never `if (!ref) return`, which would pass without testing anything.
- Sandbox tests delete what they create, also when a test fails partway (`afterAll`, or Vitest's `onTestFinished` / `onTestFailed`). iyzico can't delete sub-merchants, payments, an upgraded subscription's plan and product, or customers that had a subscription; create as few of those as the test needs.
- Browser tests use `tests/e2e/browser.ts`: `captureCallback` intercepts the POST to the merchant callback URL, and `answerMock3ds` answers iyzico's mock 3DS page with the SMS code it prints.

## Build Output

- **Bundler:** tsdown (Rolldown).
- **Output:** `dist/index.mjs` (ESM) and `dist/index.cjs` (CommonJS), with `dist/index.d.mts` and `dist/index.d.cts` declarations.
- **Validation:** `publint` runs in `prepublishOnly`.
- JSDoc is stripped from the JS (`comments.jsdoc: false` in `tsdown.config.ts`) and kept in the declaration files, where editors read it. No source maps are published, since `dist/` ships without `src/`. CI fails if `dist/index.mjs` exceeds 40 KB.
- `"sideEffects": false`: nothing in `src/` may run code with side effects at import time.
- No Node-specific APIs in the output: no `require()`, no `node:crypto`.

## CI and Releases

- **`main` is protected.** Changes go through PRs, which are squash-merged with the PR title as the commit message. The `ci` and `pr-title` checks are required.
- **PR titles are Conventional Commits** (`feat:`, `fix:`, `docs:`, `refactor:`, `test:`, `chore:`, …). Add `!` for a breaking change (`feat!:`).
- **Workflows:**
  - `ci.yml`: every PR
  - `pr-title.yml`: checks the title
  - `weekly.yml`: sandbox and browser tests, Mondays
  - `release.yml`: release-please and npm publish
- **Releases:** release-please keeps a `chore(main): release X.Y.Z` PR up to date with the version bump and `CHANGELOG.md`. Merging it tags the release, and the same workflow publishes to npm through trusted publishing with provenance. No npm token is stored.
  - `fix` bumps the patch version, `feat` the minor version, and `!` the major version.
  - The release PR shows no checks, because GitHub doesn't run workflows for PRs opened with the built-in token. An admin merges it with the PR-only bypass.
  - GitHub releases are immutable. If publishing fails after the tag exists, re-run the publish job instead of editing the release.
  - npm's trusted publisher is tied to the file name `release.yml`. Renaming the file breaks publishing until it is updated on npmjs.com.
- **Workflow actions are pinned** to commit SHAs in `.github/workflows/actions.lock`, generated by `gh actions-lock` (gh extension `github/gh-actions-lock`). Never edit it by hand. After changing a `uses:` line, run `gh actions-lock` and commit the lockfile. Keep setup steps inline in each workflow: the lockfile can't cover actions used inside a local `./` composite action.
- **CI uses Node 26 only.** Workflows set read-only `permissions` unless a job needs more, and every job has a `timeout-minutes`.

## Common Pitfalls

- The V2 test vector from iyzico's Node SDK uses `JSON.stringify("body")` (= `'"body"'`), not raw `"body"`: the auth functions take pre-serialized JSON.
- iyzico accepts unformatted amounts (`"1"`, `"1.50"`, even `"001.0"`), so requests are sent as the caller wrote them. `formatPrice` gives canonical output (used by `fromKurus`), and `stripTrailingZeros` normalizes response prices for signature checks.
- `core/validate-amounts.ts` checks only the format of amounts (a `TypeError` naming the field). Don't add business rules (positive prices, basket totals, installment counts, upper limits): iyzico enforces those and they can change, so they are left to `IyzipayApiError`.
- The 3DS auth response has no `paymentStatus`; `payment.retrieve` returns it. When a shopper cancels at the bank, iyzico's callback carries an empty `paymentId`.
