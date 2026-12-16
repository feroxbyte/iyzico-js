import { formatPrice } from './format.js'

/**
 * A money amount as a decimal string, e.g. `'10.5'` or `'1250.0'`.
 *
 * Non-negative, with at most 8 decimal places. iyzico takes amounts as strings so that
 * no precision is lost to floating point; build them with {@link fromKurus} rather than
 * from JavaScript numbers.
 */
export type Amount = `${number}`

/** Most decimal places an {@link Amount} may have. */
const MAX_DECIMALS = 8
const SCALE = 10n ** BigInt(MAX_DECIMALS)
const UNITS_PER_KURUS = SCALE / 100n
const AMOUNT_PATTERN = new RegExp(`^\\d+(?:\\.\\d{1,${MAX_DECIMALS}})?$`)

/** True if `value` is a valid {@link Amount}: a non-negative decimal string with at most 8 decimals. */
export function isAmount(value: unknown): value is Amount {
	return typeof value === 'string' && AMOUNT_PATTERN.test(value)
}

/**
 * Converts a number or string to an {@link Amount}, checking it on the way.
 *
 * Use it for amounts that come back from iyzico as JSON numbers, such as an item's
 * `paidPrice` when refunding it.
 *
 * @example
 * ```ts
 * toAmount(1.5)     // '1.5'
 * toAmount('10.50') // '10.50'
 * await iyzipay.refund.create({ paymentTransactionId, price: toAmount(item.paidPrice) })
 * ```
 * @throws RangeError if the value is negative, not finite, or has more than 8 decimals.
 */
export function toAmount(value: number | string): Amount {
	const text = typeof value === 'number' ? numberToDecimal(value) : value
	if (!isAmount(text)) throw new RangeError(`not a valid amount: ${JSON.stringify(value)}`)
	return text
}

/**
 * `String(n)` uses exponent notation below 1e-6; write those out in full.
 * A value that needs more than 8 decimals is returned as-is, so it fails validation instead of being rounded.
 */
function numberToDecimal(value: number): string {
	const text = String(value)
	if (!text.includes('e')) return text
	const fixed = value.toFixed(MAX_DECIMALS)
	return Number(fixed) === value ? fixed : text
}

/**
 * The exact value of a valid amount, scaled by 10^8, so amounts can be compared and summed
 * without floating-point error (`'0.1' + '0.2'` is exactly `'0.3'`).
 */
export function amountToUnits(amount: Amount): bigint {
	const [int = '0', frac = ''] = amount.split('.')
	return BigInt(int + frac.padEnd(MAX_DECIMALS, '0'))
}

/**
 * Converts a whole number of kuruş (1/100 lira) to an {@link Amount}.
 *
 * @example
 * ```ts
 * fromKurus(1050)  // '10.5'
 * fromKurus(100)   // '1.0'
 * fromKurus(5)     // '0.05'
 * ```
 * @throws RangeError if `kurus` is negative, not an integer, or (as a number) above `Number.MAX_SAFE_INTEGER`.
 */
export function fromKurus(kurus: number | bigint): Amount {
	if (typeof kurus === 'number' && !Number.isSafeInteger(kurus)) {
		throw new RangeError(`kuruş must be a safe integer, got ${kurus}`)
	}
	const value = BigInt(kurus)
	if (value < 0n) throw new RangeError(`kuruş must not be negative, got ${kurus}`)

	const lira = value / 100n
	const rest = (value % 100n).toString().padStart(2, '0')
	return formatPrice(`${lira}.${rest}`) as Amount
}

/**
 * Converts an {@link Amount} to a whole number of kuruş (1/100 lira).
 *
 * @example
 * ```ts
 * toKurus('10.5')   // 1050
 * toKurus('0.05')   // 5
 * toKurus('10.505') // throws: not a whole number of kuruş
 * ```
 * @throws RangeError if `amount` is not a valid Amount, has fractions of a kuruş,
 * or is above `Number.MAX_SAFE_INTEGER` kuruş.
 */
export function toKurus(amount: Amount): number {
	if (!isAmount(amount)) throw new RangeError(`not a valid amount: ${JSON.stringify(amount)}`)

	const units = amountToUnits(amount)
	if (units % UNITS_PER_KURUS !== 0n) {
		throw new RangeError(`${amount} is not a whole number of kuruş`)
	}
	const kurus = units / UNITS_PER_KURUS
	if (kurus > BigInt(Number.MAX_SAFE_INTEGER)) {
		throw new RangeError(`${amount} is too large to express as a number of kuruş`)
	}
	return Number(kurus)
}
