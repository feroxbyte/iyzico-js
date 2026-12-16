import * as fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import { amountToUnits, fromKurus, isAmount, toAmount, toKurus } from '../../src/lib/money.js'
import type { Amount } from '../../src/lib/money.js'

// ═══════════════════════════════════════════════════════════════
//  isAmount
// ═══════════════════════════════════════════════════════════════

describe('isAmount', () => {
	it.each(['0', '1', '1.0', '10.5', '1250.75', '0.00000001', '123456789012.12345678'])(
		'should accept %s',
		(value) => {
			expect(isAmount(value)).toBe(true)
		},
	)

	it.each(['', '-1', '1.', '.5', '1,5', '1e5', ' 1', '1 ', '0x10', 'NaN', 'Infinity', '1.000000001'])(
		'should reject %j',
		(value) => {
			expect(isAmount(value)).toBe(false)
		},
	)

	it('should reject non-strings', () => {
		expect(isAmount(1.5)).toBe(false)
		expect(isAmount(null)).toBe(false)
	})
})

// ═══════════════════════════════════════════════════════════════
//  toAmount
// ═══════════════════════════════════════════════════════════════

describe('toAmount', () => {
	it.each([
		[1.5, '1.5'],
		[100, '100'],
		[0.1, '0.1'],
		[0.0000005, '0.00000050'],
		['10.50', '10.50'],
	] as const)('should convert %j to %j', (input, expected) => {
		expect(toAmount(input)).toBe(expected)
	})

	it.each([-1, Number.NaN, Number.POSITIVE_INFINITY, 1e21, 1e-9, 0.123456789, '1,5', '-1'])(
		'should reject %j',
		(value) => {
			expect(() => toAmount(value)).toThrow(RangeError)
		},
	)
})

// ═══════════════════════════════════════════════════════════════
//  fromKurus / toKurus
// ═══════════════════════════════════════════════════════════════

describe('fromKurus', () => {
	it.each([
		[0, '0.0'],
		[5, '0.05'],
		[50, '0.5'],
		[100, '1.0'],
		[1050, '10.5'],
		[123_456, '1234.56'],
	] as const)('should convert %j kuruş to %j', (kurus, expected) => {
		expect(fromKurus(kurus)).toBe(expected)
	})

	it.each([-1, 1.5, Number.NaN, Number.MAX_SAFE_INTEGER + 1])('should reject %j', (kurus) => {
		expect(() => fromKurus(kurus)).toThrow(RangeError)
	})
})

describe('fromKurus — bigint', () => {
	it('should convert kuruş given as a bigint, beyond Number.MAX_SAFE_INTEGER', () => {
		expect(fromKurus(10n ** 20n)).toBe('1000000000000000000.0')
	})

	it('should reject a negative bigint', () => {
		expect(() => fromKurus(-1n)).toThrow(RangeError)
	})
})

describe('toKurus', () => {
	it.each([
		['0', 0],
		['0.05', 5],
		['1', 100],
		['10.5', 1050],
		['10.50000000', 1050],
	] as const)('should convert %j to %j kuruş', (amount, expected) => {
		expect(toKurus(amount)).toBe(expected)
	})

	it('should reject fractions of a kuruş', () => {
		expect(() => toKurus('10.505')).toThrow('not a whole number of kuruş')
	})

	it('should reject an invalid amount', () => {
		expect(() => toKurus('1,5' as Amount)).toThrow(RangeError)
	})

	it('should reject amounts above Number.MAX_SAFE_INTEGER kuruş', () => {
		expect(() => toKurus('100000000000000.0')).toThrow('too large')
	})
})

describe('fromKurus + toKurus — properties', () => {
	it('should round-trip every safe kuruş value', () => {
		fc.assert(
			fc.property(
				fc.integer({ min: 0, max: Number.MAX_SAFE_INTEGER }),
				(kurus) => toKurus(fromKurus(kurus)) === kurus,
			),
		)
	})

	it('should always produce a valid, canonical Amount', () => {
		fc.assert(
			fc.property(fc.bigInt({ min: 0n, max: 10n ** 30n }), (kurus) => {
				const amount = fromKurus(kurus)
				return isAmount(amount) && /^\d+\.(0|\d*[1-9])$/.test(amount)
			}),
		)
	})
})

// ═══════════════════════════════════════════════════════════════
//  amountToUnits
// ═══════════════════════════════════════════════════════════════

describe('amountToUnits', () => {
	it('should add exactly where floating point does not', () => {
		expect(0.1 + 0.2).not.toBe(0.3)
		expect(amountToUnits('0.1') + amountToUnits('0.2')).toBe(amountToUnits('0.3'))
	})

	it('should treat trailing zeros as the same value', () => {
		expect(amountToUnits('1')).toBe(amountToUnits('1.00000000'))
	})
})
