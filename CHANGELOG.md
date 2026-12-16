# Changelog

## [2.0.0](https://github.com/feroxbyte/iyzico-js/compare/v1.0.2...v2.0.0) (2026-12-16)


### ⚠ BREAKING CHANGES

* throw API errors, unwrap V2 responses, add amount helpers and browser tests
* **http:** API errors now throw IyzipayApiError instead of being returned, so results no longer need a status check. Subscription and iyzilink methods return the payload directly instead of a response with a data field. Price fields are typed as Amount strings and installment counts as numbers. Node.js 22 or later is required.

### Features

* throw API errors, unwrap V2 responses, add amount helpers and browser tests ([9ba79ae](https://github.com/feroxbyte/iyzico-js/commit/9ba79aec98be54aad383398d0d840ba75780bd63))


### Bug Fixes

* **http:** sign the full request pathname, as iyzico's .NET and Node SDKs do ([9ba79ae](https://github.com/feroxbyte/iyzico-js/commit/9ba79aec98be54aad383398d0d840ba75780bd63))

## [1.0.2](https://github.com/feroxbyte/iyzico-js/compare/v1.0.1...v1.0.2) (2026-03-02)


### Bug Fixes

* export missing payment type definitions from package entry point ([1e50cc2](https://github.com/feroxbyte/iyzico-js/commit/1e50cc293fe6117f6c89d7872b7ce918a27d92dc))

## [1.0.1](https://github.com/feroxbyte/iyzico-js/compare/v1.0.0...v1.0.1) (2026-02-27)


### Bug Fixes

* add CJS build output alongside ESM for CommonJS compatibility ([6e80232](https://github.com/feroxbyte/iyzico-js/commit/6e80232847eb247fb756afd7883d85d8f15c32df))

## 1.0.0 (2026-02-27)


### Bug Fixes

* add CJS build output alongside ESM for CommonJS compatibility ([6e80232](https://github.com/feroxbyte/iyzico-js/commit/6e80232847eb247fb756afd7883d85d8f15c32df))
