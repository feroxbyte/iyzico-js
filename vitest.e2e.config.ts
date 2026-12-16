import { defineConfig } from 'vitest/config'

// Browser tests against the iyzico sandbox. Needs network and a local Chromium:
// `pnpm exec playwright install chromium` once, then `pnpm test:e2e`.
export default defineConfig({
	test: {
		include: ['tests/e2e/**/*.test.ts'],
		testTimeout: 60_000,
		hookTimeout: 60_000,
	},
})
