import type { HttpClient } from '../core/http.js'
import type { ApiResponse } from '../types/common/api.js'
import type { WebhookUrlUpdateRequest, WebhookUrlUpdateResponse } from '../types/webhook.js'

export class WebhookResource {
	constructor(private http: HttpClient) {}

	/**
	 * Set the URL iyzico sends webhook notifications to for this merchant.
	 *
	 * @remarks
	 * This changes a merchant-level setting: every webhook for the account goes to the new URL.
	 * Verify incoming notifications with {@link verifyWebhookSignature}.
	 *
	 * @example
	 * ```ts
	 * const res = await iyzipay.webhook.updateUrl({ webhookUrl: 'https://shop.example.com/iyzico/webhook' })
	 * console.log(res.merchantNotificationUpdateStatus) // 'UPDATED'
	 * ```
	 *
	 * Not in iyzico's public docs, which describe setting the URL in the merchant panel
	 * (Ayarlar > Firma Ayarları > İşyeri Bildirimleri). The URL must be HTTPS.
	 */
	async updateUrl(request: WebhookUrlUpdateRequest): Promise<ApiResponse<WebhookUrlUpdateResponse>> {
		return this.http.post('/payment/notification/update', request)
	}
}
