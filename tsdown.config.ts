import { defineConfig } from 'tsdown'

export default defineConfig({
	entry: ['src/index.ts'],
	format: ['esm', 'cjs'],
	dts: true,
	clean: true,
	// JSDoc lives in the .d.mts/.d.cts files, where editors read it; in the JS it is about 70% of the size.
	outputOptions: { comments: { legal: true, annotation: true, jsdoc: false } },
})
