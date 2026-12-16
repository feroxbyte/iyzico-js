import { isAmount } from '../lib/money.js'

/**
 * Throws a `TypeError` unless `value` is a decimal string with at most 8 decimals, e.g. `'10.5'`.
 *
 * This checks the format only. Business rules (amounts above zero, basket totals, installment counts)
 * are left to iyzico, which rejects a broken request with an `IyzipayApiError`.
 */
export function assertAmount(field: string, value: unknown): void {
	if (!isAmount(value)) {
		throw new TypeError(
			`${field} must be a decimal string with at most 8 decimals, e.g. '10.5' (got ${JSON.stringify(value)})`,
		)
	}
}

interface PaymentAmounts {
	price: unknown
	paidPrice: unknown
	basketItems: readonly { price: unknown; subMerchantPrice?: unknown }[]
}

/** Checks the format of every amount in a payment-creating request: `price`, `paidPrice` and the basket items. */
export function assertPaymentAmounts(request: PaymentAmounts): void {
	assertAmount('price', request.price)
	assertAmount('paidPrice', request.paidPrice)
	for (const [i, item] of request.basketItems.entries()) {
		assertAmount(`basketItems[${i}].price`, item.price)
		if (item.subMerchantPrice !== undefined)
			assertAmount(`basketItems[${i}].subMerchantPrice`, item.subMerchantPrice)
	}
}
