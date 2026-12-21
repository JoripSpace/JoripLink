import { bodyLimit } from 'hono/body-limit'
import type { Context, Hono } from 'hono'
import type { AppEnv } from '../../src/types.ts'
import { consumeRateLimit, isSameOrigin, rateLimitKey } from '../../src/security.ts'
import { createCheckout } from '../../src/modules/shop/service.ts'
import { createBookingOrder } from '../../src/modules/shop/booking/service.ts'

// 체험판 주문·예약은 방문자 정보 대신 체험 고객으로 접수하고 자정에 지운다.
const customer = { name: '체험 고객', phone: '01000000000', postalCode: '00000', address: '체험 주소', addressDetail: '배송 없음' }
const goods = /^(2{32}|3{32}|(23){16})$/

async function remember(db: D1Database, body: unknown) {
  const { orderId } = body as { orderId?: string }
  if (!orderId) return false
  await db.prepare('INSERT OR IGNORE INTO preview_orders(order_id,created_at) SELECT id,created_at FROM orders WHERE id=?').bind(orderId).run()
  return true
}

async function guard(c: Context<AppEnv>) {
  if (!isSameOrigin(c) || c.req.header('Content-Type') !== 'application/json') return null
  if (!await consumeRateLimit(c.env.DB, await rateLimitKey(c, 'preview-order'), 12, 900000)) return null
  return await c.req.json().catch(() => null)
}

export function registerStorePreview(app: Hono<AppEnv>) {
  app.post('/api/cms/v1/bookings', bodyLimit({ maxSize: 4096 }), async c => {
    const input = await guard(c), key = c.req.header('Idempotency-Key')
    if (!input || !key) return c.json({ ok: false }, 400)
    const quantity = Number(input.quantity)
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 4) return c.json({ ok: false }, 400)
    const result = await createBookingOrder(c.env, { product: 'one-day', version: input.version, date: input.date, time: input.time, quantity, customer, consent: input.consent === true }, key)
    if (result.status < 300 && await remember(c.env.DB, result.body)) return c.json({ ok: true }, 201)
    return c.json(result.body, result.status === 409 ? 409 : 400)
  })
  app.post('/api/preview/order', bodyLimit({ maxSize: 4096 }), async c => {
    const input = await guard(c), key = c.req.header('Idempotency-Key')
    if (!input || !key || !Array.isArray(input.items) || input.items.length !== 1) return c.json({ ok: false }, 400)
    const [{ productId, quantity }] = input.items
    if (typeof productId !== 'string' || !goods.test(productId) || !Number.isInteger(quantity) || quantity < 1 || quantity > 10) return c.json({ ok: false }, 400)
    const result = await createCheckout(c.env, null, { items: [{ productId, quantity }], customer, paymentProvider: 'manual' }, key, 'preview-' + key)
    if (result.status < 300 && await remember(c.env.DB, result.body)) return c.json({ ok: true }, 201)
    return c.json({ ok: false }, 409)
  })
}

export async function clearPreviewOrders(db: D1Database, start: number) {
  const ids = 'SELECT order_id FROM preview_orders WHERE created_at<?'
  await db.batch([
    db.prepare("UPDATE inventory_reservations SET status='expired',updated_at=? WHERE status='active' AND order_id IN (" + ids + ')').bind(Date.now(), start),
    ...['inventory_reservations', 'order_item_bookings', 'order_status_history', 'payments', 'order_items'].map(table =>
      db.prepare('DELETE FROM ' + table + ' WHERE order_id IN (' + ids + ')').bind(start)),
    db.prepare('DELETE FROM orders WHERE id IN (' + ids + ')').bind(start),
  ])
}
