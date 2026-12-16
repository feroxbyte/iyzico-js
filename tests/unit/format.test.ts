import * as fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import { formatPrice, stripTrailingZeros } from '../../src/lib/format.js'

describe('stripTrailingZeros', () => {
	it('should return integer strings unchanged', () => {
		expect(stripTrailingZeros('10')).toBe('10')
	})

	it('should strip ".0" entirely', () => {
		expect(stripTrailingZeros('10.0')).toBe('10')
	})

	it('should keep significant decimal digits', () => {
		expect(stripTrailingZeros('10.5')).toBe('10.5')
	})

	it('should strip one trailing zero', () => {
		expect(stripTrailingZeros('10.50')).toBe('10.5')
	})

	it('should strip multiple trailing zeros', () => {
		expect(stripTrailingZeros('10.510')).toBe('10.51')
	})

	it('should preserve all significant digits', () => {
		expect(stripTrailingZeros('10.5105')).toBe('10.5105')
	})

	it('should strip trailing zeros after significant digits', () => {
		expect(stripTrailingZeros('10.51050')).toBe('10.5105')
	})

	it('should strip many trailing zeros', () => {
		expect(stripTrailingZeros('1.000000')).toBe('1')
	})

	// Number inputs
	it('should handle number input with no decimals', () => {
		expect(stripTrailingZeros(10)).toBe('10')
	})

	it('should handle number input with trailing zero', () => {
		// JS number 10.0 becomes "10" via String(), no dot
		expect(stripTrailingZeros(10.0)).toBe('10')
	})

	it('should handle number input with significant decimals', () => {
		expect(stripTrailingZeros(10.5)).toBe('10.5')
	})

	it('should handle number input with multiple decimals', () => {
		expect(stripTrailingZeros(10.51)).toBe('10.51')
	})
})

describe('formatPrice', () => {
	it('should add .0 to integers', () => {
		expect(formatPrice('22')).toBe('22.0')
	})

	it('should keep at least one decimal when all zeros', () => {
		expect(formatPrice('22.00')).toBe('22.0')
	})

	it('should strip trailing zeros but keep significant digits', () => {
		expect(formatPrice('15.340000')).toBe('15.34')
	})

	it('should preserve all significant digits', () => {
		expect(formatPrice('23.00450067')).toBe('23.00450067')
	})

	it('should keep single significant decimal', () => {
		expect(formatPrice('10.5')).toBe('10.5')
	})

	it('should strip one trailing zero', () => {
		expect(formatPrice('10.50')).toBe('10.5')
	})

	it('should keep .0 when input is X.0', () => {
		expect(formatPrice('1.0')).toBe('1.0')
	})

	it('should handle many trailing zeros after dot', () => {
		expect(formatPrice('1.000000')).toBe('1.0')
	})
})

// ═══════════════════════════════════════════════════════════════
//  formatPrice — properties (fast-check)
// ═══════════════════════════════════════════════════════════════

/** A decimal string as callers write it: optional sign, no leading zeros, any number of trailing zeros. */
const decimalString = fc
	.tuple(
		fc.boolean(),
		fc.stringMatching(/^(0|[1-9]\d{0,20})$/),
		fc.option(fc.stringMatching(/^\d{0,12}$/), { nil: undefined }),
	)
	.map(([negative, int, frac]) => `${negative ? '-' : ''}${int}${frac === undefined ? '' : `.${frac}`}`)
	.filter((s) => !s.endsWith('.'))

/** Exact value of a decimal string as a BigInt scaled by 10^24, so no precision is lost. */
function scaled(value: string): bigint {
	const negative = value.startsWith('-')
	const [int = '0', frac = ''] = value.replace('-', '').split('.')
	const result = BigInt(int + frac.padEnd(24, '0'))
	return negative ? -result : result
}

describe('formatPrice — properties', () => {
	it('should never change the value', () => {
		fc.assert(fc.property(decimalString, (input) => scaled(formatPrice(input)) === scaled(input)))
	})

	it('should always return a canonical decimal with at least one fractional digit', () => {
		fc.assert(fc.property(decimalString, (input) => /^-?\d+\.(0|\d*[1-9])$/.test(formatPrice(input))))
	})

	it('should be idempotent', () => {
		fc.assert(fc.property(decimalString, (input) => formatPrice(formatPrice(input)) === formatPrice(input)))
	})

	it('should agree with stripTrailingZeros, adding ".0" only when no decimals remain', () => {
		fc.assert(
			fc.property(decimalString, (input) => {
				const stripped = stripTrailingZeros(input)
				return formatPrice(input) === (stripped.includes('.') ? stripped : `${stripped}.0`)
			}),
		)
	})
})
