import test from 'node:test'
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import app from '../cms/extensions/preview.ts'
import { memoryD1 } from './support/sqlite.ts'
import { midnight } from '../cms/extensions/preview-config.ts'
import { ASSETS } from '../frontend/generated.ts'

test('체험판: 읽기 전용 관리자, 사이트 안 예약·주문·신청, 자정 정리', async () => {
  const { db, sqlite, close } = memoryD1(true)
  sqlite.exec(readFileSync('cms/extensions/preview.sql', 'utf8'))
  const env = { DB: db, SESSION_HASH_SALT: crypto.randomUUID(), DATA_ENCRYPTION_KEY: crypto.randomUUID() }
  const ctx = { waitUntil() {} }
  const origin = 'https://example.test'
  let cookie = ''
  const call = (path: string, body?: unknown) => app.request(origin + path, { method: body ? 'POST' : 'GET', headers: { Origin: origin, Cookie: cookie, 'Content-Type': 'application/json', 'Idempotency-Key': crypto.randomUUID() }, body: body ? JSON.stringify(body) : undefined, redirect: 'manual' }, env, ctx)
  try {
    const login = await call('/admin', {})
    assert.equal(login.status, 303)
    cookie = login.headers.get('set-cookie')!.split(';')[0]
    assert.equal((sqlite.prepare('SELECT role FROM admin_accounts').get() as { role: string }).role, 'viewer')
    assert.equal((await call('/api/admin/modules')).status, 404)

    for (const key of ['profile', 'notice', 'links']) {
      const list = await call('/api/cms/v1/boards/' + key + '/posts')
      assert.equal(list.status, 200, key)
      assert.equal((await call('/admin/boards/' + key)).status, 200, key)
    }
    assert.equal((await call('/api/cms/v1/boards/other/posts')).status, 404)
    // 공개 페이지가 쓰는 이미지·스크립트는 체험판에서도 모두 열려야 한다
    for (const path of Object.keys(ASSETS)) assert.equal((await call(path)).status, 200, path)

    const link = sqlite.prepare("SELECT id FROM posts WHERE board='links' AND slug='store'").get() as { id: number }
    const go = await call('/go/' + link.id)
    assert.equal(go.status, 302)
    assert.equal(go.headers.get('location'), '/#link-' + link.id)
    assert.equal((await call('/go/' + link.id, {})).status, 204)

    // 예약: 방문자 정보 없이 체험 고객으로 접수
    const booking = await (await call('/api/cms/v1/bookings')).json() as { data: { products: { version: number }[]; settings: { open: boolean }; today: string } }
    assert.equal(booking.data.settings.open, true)
    const month = booking.data.today.slice(0, 7)
    const avail = await (await call('/api/cms/v1/bookings/products/one-day/availability?month=' + month)).json() as { data: { days: { date: string; slots: { time: string; state: string }[] }[] } }
    let day = avail.data.days.find(d => d.slots.some(s => s.state === 'open'))
    if (!day) {
      const next = new Date(Date.UTC(+month.slice(0, 4), +month.slice(5), 1)).toISOString().slice(0, 7)
      day = ((await (await call('/api/cms/v1/bookings/products/one-day/availability?month=' + next)).json()) as typeof avail).data.days.find(d => d.slots.some(s => s.state === 'open'))
    }
    assert.ok(day)
    const booked = await call('/api/cms/v1/bookings', { product: 'one-day', version: booking.data.products[0].version, date: day.date, time: '14:00', quantity: 2, consent: true, customer: { name: '실제 이름', phone: '010-9999-9999' } })
    assert.equal(booked.status, 201)
    assert.equal((await call('/api/cms/v1/bookings', { product: 'one-day', version: booking.data.products[0].version, date: day.date, time: '14:00', quantity: 9, consent: true })).status, 400)

    assert.deepEqual(await (await call('/api/store-status')).json(), { data: { open: true } })
    // 작품 주문: 판매 작품만 체험 주문 가능
    assert.equal((await call('/api/preview/order', { items: [{ productId: '2'.repeat(32), quantity: 1 }] })).status, 201)
    assert.equal((await call('/api/preview/order', { items: [{ productId: '1'.repeat(32), quantity: 1 }] })).status, 400)
    assert.equal(((sqlite.prepare('SELECT count(*) n FROM preview_orders').get()) as { n: number }).n, 2)
    const stored = JSON.stringify(sqlite.prepare('SELECT * FROM orders').all())
    assert.doesNotMatch(stored, /실제 이름|9999/)

    // 신청서: 고르는 항목만 있고 바로 접수
    const form = await (await call('/api/cms/v1/forms/regular')).json() as { data: { version: number; fields: { key: string; type: string }[] } }
    assert.ok(form.data.fields.every(f => f.type === 'select'))
    assert.equal((await call('/api/cms/v1/forms/regular/submissions', { version: form.data.version, consent: true, values: { name: '수강생 A', start: '이번 달', level: '처음이에요' } })).status, 201)
    assert.equal((await call('/api/cms/v1/forms/other/submissions', { version: 1, consent: true, values: {} })).status, 404)
    const legacyList=await call('/admin/forms/regular/submissions')
    assert.equal(legacyList.status,302)
    assert.equal(legacyList.headers.get('location'),'/admin/forms/submissions?form=regular')
    for (const page of ['/admin/shop/orders', '/admin/shop/bookings/schedule', '/admin/forms/submissions?form=regular']) { const r = await call(page); assert.equal(r.status, 200, page + ' ' + r.headers.get('location') + (await r.text()).slice(0, 300)) }

    const stats = await call('/admin/link-stats')
    assert.equal(stats.status, 200)
    assert.match(await stats.text(), /원데이 물레 클래스/)

    sqlite.prepare('UPDATE admin_sessions SET expires_at=1').run()
    const reset = await app.request('https://joripspace-cron.internal/jobs/cleanup', { method: 'POST' }, env, ctx)
    assert.equal(reset.status, 200)
    assert.equal((sqlite.prepare('SELECT count(*) n FROM admin_sessions').get() as { n: number }).n, 0)
    sqlite.prepare('UPDATE preview_orders SET created_at=1').run()
    sqlite.prepare('UPDATE form_submissions SET created_at=1').run()
    await app.request('https://joripspace-cron.internal/jobs/cleanup', { method: 'POST' }, env, ctx)
    for (const table of ['orders', 'preview_orders', 'form_submissions']) assert.equal((sqlite.prepare('SELECT count(*) n FROM ' + table).get() as { n: number }).n, 0, table)
    assert.equal(midnight(Date.parse('2026-12-14T15:00:00Z')), Date.parse('2026-12-14T15:00:00Z'))
  } finally { close() }
})
