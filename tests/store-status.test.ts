import assert from 'node:assert/strict'
import test from 'node:test'
import app from '../src/index.ts'
import { memoryD1 } from './support/sqlite.ts'

test('작품 주문: 설정 전에는 닫혀 있고, 결제수단을 설정하면 비회원이 주문을 마칠 수 있다', async () => {
  const { db, sqlite, close } = memoryD1(true)
  const env = { DB: db, SESSION_HASH_SALT: crypto.randomUUID(), DATA_ENCRYPTION_KEY: crypto.randomUUID() }
  const ctx = { waitUntil() {}, passThroughOnException() {} }
  const origin = 'https://example.test'
  let cookie = ''
  const call = async (path: string, form?: Record<string, string>) => {
    const response = await app.fetch(new Request(origin + path, {
      method: form ? 'POST' : 'GET', redirect: 'manual', headers: { Origin: origin, Cookie: cookie },
      body: form ? new URLSearchParams(form) : undefined,
    }), env as never, ctx as never)
    const set = response.headers.getSetCookie().find(value => value.startsWith('jorip_guest_cart='))
    if (set) cookie = set.split(';')[0]
    return response
  }
  const open = async () => ((await (await call('/api/store-status')).json()) as { data: { open: boolean } }).data.open
  try {
    assert.equal(await open(), false)
    sqlite.exec(`INSERT INTO shop_payment_provider_configs(provider,display_name,enabled,status,created_at,updated_at) VALUES('manual','무통장입금',1,'configured',1,1);
      INSERT INTO site_settings(setting_key,setting_value,updated_at) VALUES('shop_bank_name','은행',1),('shop_bank_account','000-000',1),('shop_bank_holder','공방',1)`)
    assert.equal(await open(), false)
    sqlite.exec("INSERT INTO site_settings(setting_key,setting_value,updated_at) VALUES('shop_operating_status','open',1)")
    assert.equal(await open(), true)

    const added = await call('/cart/items', { productId: '2'.repeat(32), quantity: '1' })
    assert.equal(added.status, 303)
    assert.equal(added.headers.get('location'), '/cart')
    const cart = await (await call('/cart')).text()
    assert.match(cart, /물레 머그/)
    const key = cart.match(/name="idempotencyKey" value="?([a-f0-9]+)/)![1]
    const ordered = await call('/shop/checkout', { idempotencyKey: key, name: '구매자', phone: '010-0000-0000', postalCode: '04790', address: '서울시 성동구', addressDetail: '', paymentProvider: 'manual' })
    const body = await ordered.text()
    assert.ok(ordered.status < 400, ordered.status + ' ' + body.replace(/<[^>]+>/g, ' ').slice(0, 400))
    assert.equal((sqlite.prepare('SELECT count(*) n FROM orders').get() as { n: number }).n, 1)
    const detail = await (await call(ordered.headers.get('location')!)).text()
    assert.match(detail, /입금 안내/)
    assert.match(detail, /38,000원/)
  } finally { close() }
})
