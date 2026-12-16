import type { HttpClient } from '../core/http.js'
import { assertAmount } from '../core/validate-amounts.js'
import { buildQueryString } from '../lib/query-string.js'
import type { ResponseDataV2 } from '../types/common/v2.js'
import type {
	IyzilinkCreateOrUpdateData,
	IyzilinkCreateRequest,
	IyzilinkFastLinkCreateRequest,
	IyzilinkListData,
	IyzilinkListParams,
	IyzilinkProduct,
	IyzilinkProductStatus,
	IyzilinkQueryParams,
	IyzilinkUpdateRequest,
} from '../types/iyzilink.js'

export class IyzilinkResource {
	constructor(private http: HttpClient) {}

	/**
	 * Create a new iyzilink payment link.
	 *
	 * @remarks
	 * Creates a standard payment link with a product image. The `encodedImageFile`
	 * field must contain a base64-encoded image (PNG/JPG). Returns a token and the
	 * shareable payment URL.
	 *
	 * @example
	 * ```ts
	 * const res = await iyzipay.iyzilink.create({
	 *   name: 'Premium Widget',
	 *   description: 'High-quality widget',
	 *   price: '100.0',
	 *   currencyCode: 'TRY',
	 *   encodedImageFile: 'iVBORw0KGgo...', // base64 PNG
	 * })
	 * console.log(res.url) // shareable payment link
	 * ```
	 *
	 * @see {@link https://docs.iyzico.com/urunler/iyzico-link/iyzico-link-api#post-v2-iyzilink-products | iyzico Link API}
	 */
	async create(request: IyzilinkCreateRequest): Promise<IyzilinkCreateOrUpdateData> {
		assertAmount('price', request.price)
		const { data } = await this.http.post<ResponseDataV2<IyzilinkCreateOrUpdateData>>(
			'/v2/iyzilink/products',
			request,
		)
		return data
	}

	/**
	 * Create a fast link (quick payment link without image).
	 *
	 * @remarks
	 * Simplified link creation — requires only price and currency. No product image
	 * is needed. The merchant must have at least one approved standard iyzilink.
	 *
	 * @example
	 * ```ts
	 * const res = await iyzipay.iyzilink.createFastLink({
	 *   price: '50.0',
	 *   currencyCode: 'TRY',
	 * })
	 * ```
	 *
	 * @see {@link https://docs.iyzico.com/urunler/iyzico-link/iyzico-link-api#post-v2-iyzilink-fast-link-products | iyzico Link API}
	 */
	async createFastLink(request: IyzilinkFastLinkCreateRequest): Promise<IyzilinkCreateOrUpdateData> {
		assertAmount('price', request.price)
		const { data } = await this.http.post<ResponseDataV2<IyzilinkCreateOrUpdateData>>(
			'/v2/iyzilink/fast-link/products',
			request,
		)
		return data
	}

	/**
	 * List all iyzilink products with pagination.
	 *
	 * @example
	 * ```ts
	 * const res = await iyzipay.iyzilink.list({ page: 1, count: 10 })
	 * console.log(res.totalCount)
	 * res.items.forEach(p => console.log(p.name, p.url))
	 * ```
	 *
	 * @see {@link https://docs.iyzico.com/urunler/iyzico-link/iyzico-link-api#get-v2-iyzilink-products | iyzico Link API}
	 */
	async list(params?: IyzilinkListParams): Promise<IyzilinkListData> {
		const { data } = await this.http.get<ResponseDataV2<IyzilinkListData>>(
			`/v2/iyzilink/products${buildQueryString(params)}`,
		)
		return data
	}

	/**
	 * Retrieve a single iyzilink product by token.
	 *
	 * @example
	 * ```ts
	 * const res = await iyzipay.iyzilink.retrieve('product-token-123')
	 * console.log(res.name, res.price)
	 * ```
	 *
	 * @see {@link https://docs.iyzico.com/urunler/iyzico-link/iyzico-link-api#get-v2-iyzilink-products-token | iyzico Link API}
	 */
	async retrieve(token: string, params?: IyzilinkQueryParams): Promise<IyzilinkProduct> {
		const { data } = await this.http.get<ResponseDataV2<IyzilinkProduct>>(
			`/v2/iyzilink/products/${token}${buildQueryString(params)}`,
		)
		return data
	}

	/**
	 * Update an existing iyzilink product.
	 *
	 * @example
	 * ```ts
	 * const res = await iyzipay.iyzilink.update('product-token-123', {
	 *   name: 'Updated Widget',
	 *   description: 'Now even better',
	 *   price: '120.0',
	 *   currencyCode: 'TRY',
	 * })
	 * ```
	 *
	 * @see {@link https://docs.iyzico.com/urunler/iyzico-link/iyzico-link-api#put-v2-iyzilink-products-token | iyzico Link API}
	 */
	async update(token: string, request: IyzilinkUpdateRequest): Promise<IyzilinkCreateOrUpdateData> {
		assertAmount('price', request.price)
		const { data } = await this.http.put<ResponseDataV2<IyzilinkCreateOrUpdateData>>(
			`/v2/iyzilink/products/${token}`,
			request,
		)
		return data
	}

	/**
	 * Update the status of an iyzilink product (activate/deactivate).
	 *
	 * @example
	 * ```ts
	 * await iyzipay.iyzilink.updateStatus('product-token-123', 'PASSIVE')
	 * ```
	 *
	 * @see {@link https://docs.iyzico.com/urunler/iyzico-link/iyzico-link-api#patch-v2-iyzilink-products-token-status-status | iyzico Link API}
	 */
	async updateStatus(token: string, status: IyzilinkProductStatus, params?: IyzilinkQueryParams): Promise<void> {
		await this.http.patch(`/v2/iyzilink/products/${token}/status/${status}${buildQueryString(params)}`)
	}

	/**
	 * Delete an iyzilink product.
	 *
	 * @example
	 * ```ts
	 * await iyzipay.iyzilink.delete('product-token-123')
	 * ```
	 *
	 * @see {@link https://docs.iyzico.com/urunler/iyzico-link/iyzico-link-api#delete-v2-iyzilink-products-token | iyzico Link API}
	 */
	async delete(token: string, params?: IyzilinkQueryParams): Promise<void> {
		await this.http.delete(`/v2/iyzilink/products/${token}${buildQueryString(params)}`)
	}
}
