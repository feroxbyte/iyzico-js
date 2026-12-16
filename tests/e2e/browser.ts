import { chromium } from 'playwright'
import type { Browser, Page } from 'playwright'
import { afterAll, beforeAll } from 'vitest'

/**
 * The callback URL the tests give iyzico. Nothing listens there: {@link captureCallback} intercepts the
 * browser's POST to it, the way a merchant's callback route would receive it.
 */
export const CALLBACK_URL = 'https://merchant.test/callback'

/** Launches one headless Chromium for the test file and closes it afterwards. Returns a page factory. */
export function useBrowser(): () => Promise<Page> {
	let browser: Browser
	beforeAll(async () => {
		browser = await chromium.launch()
	})
	afterAll(async () => {
		await browser?.close()
	})
	return async () => (await browser.newContext()).newPage()
}

/**
 * Starts listening for the form iyzico's page posts to {@link CALLBACK_URL}. Call it before navigating;
 * the returned function waits for the POST and resolves with its fields, typed as `T`.
 */
export async function captureCallback<T extends Record<string, string> = Record<string, string>>(
	page: Page,
): Promise<() => Promise<T>> {
	let resolve: (fields: T) => void
	const fields = new Promise<T>((r) => (resolve = r))
	await page.route(`${CALLBACK_URL}**`, async (route) => {
		resolve(Object.fromEntries(new URLSearchParams(route.request().postData() ?? '')) as T)
		await route.fulfill({ contentType: 'text/plain', body: 'callback received' })
	})
	return () => fields
}

/**
 * Answers iyzico's sandbox 3DS page ("iyzico Mock Confirm 3D-Secure Processing Page"), which prints the SMS
 * code it expects. `cancel` presses Cancel instead, as a shopper abandoning the bank step would.
 */
export async function answerMock3ds(page: Page, { cancel = false } = {}): Promise<void> {
	const smsCode = page.locator('#smsCode')
	await smsCode.waitFor()
	if (cancel) {
		await page.locator('#cancelBtn').click()
		return
	}
	const help = await page.locator('.help-block').innerText()
	const code = /\((\d+)\)/.exec(help)?.[1]
	if (!code) throw new Error(`no SMS code on the sandbox 3DS page: ${help}`)
	await smsCode.fill(code)
	await page.locator('#submitBtn').click()
}
