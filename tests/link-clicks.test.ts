import test from 'node:test'
import assert from 'node:assert/strict'
import { createHmac, randomBytes } from 'node:crypto'
import worker from '../src/index.ts'
import { memoryD1 } from './support/sqlite.ts'
import { kstDay, periodRange } from '../cms/extensions/link-clicks.ts'

const origin = 'https://links.example.test'

test('링크 이동은 원래 주소로 보내고, 사이트 안 기능 링크는 페이지 안으로 보내며 날짜별 클릭을 센다', async () => {
  const { db, sqlite, close } = memoryD1(true)
  const env = { DB: db, SESSION_HASH_SALT: 'salt', DATA_ENCRYPTION_KEY: 'key' }
  const call = (path: string, headers: Record<string, string> = {}) => worker.request(origin + path, { headers: { 'CF-Connecting-IP': '203.0.113.7', ...headers } }, env)
  try {
    const link = sqlite.prepare("SELECT id FROM posts WHERE board='links' AND slug='instagram'").get() as { id: number }
    const res = await call('/go/' + link.id)
    assert.equal(res.status, 302)
    assert.equal(res.headers.get('location'), 'https://www.instagram.com/')
    assert.equal(res.headers.get('cache-control'), 'no-store')
    await call('/go/' + link.id)
    await call('/go/' + link.id, { 'Sec-Purpose': 'prefetch' })
    const row = sqlite.prepare('SELECT day,clicks FROM link_click_daily WHERE post_id=?').get(link.id) as { day: number; clicks: number }
    assert.equal(row.clicks, 2)
    assert.equal(row.day, kstDay(Date.now()))

    for (let i = 0; i < 25; i++) await call('/go/' + link.id)
    assert.equal((sqlite.prepare('SELECT clicks FROM link_click_daily WHERE post_id=?').get(link.id) as { clicks: number }).clicks, 20)

    const booking = sqlite.prepare("SELECT id FROM posts WHERE board='links' AND slug='one-day'").get() as { id: number }
    const inside = await call('/go/' + booking.id)
    assert.equal(inside.status, 302)
    assert.equal(inside.headers.get('location'), '/#link-' + booking.id)
    const post = (headers: Record<string, string>) => worker.request(origin + '/go/' + booking.id, { method: 'POST', headers: { 'CF-Connecting-IP': '203.0.113.8', ...headers } }, env)
    assert.equal((await post({ Origin: 'https://evil.example' })).status, 403)
    assert.equal((await post({ Origin: origin })).status, 204)
    assert.equal((sqlite.prepare('SELECT clicks FROM link_click_daily WHERE post_id=?').get(booking.id) as { clicks: number }).clicks, 2)
    const external = sqlite.prepare("SELECT id FROM posts WHERE board='links' AND slug='youtube'").get() as { id: number }

    const profile = sqlite.prepare("SELECT id FROM posts WHERE board='profile'").get() as { id: number }
    assert.equal((await call('/go/' + profile.id)).status, 404)
    sqlite.prepare("UPDATE posts SET status='draft' WHERE id=?").run(link.id)
    assert.equal((await call('/go/' + link.id)).status, 404)
    sqlite.prepare("UPDATE post_field_values SET value_text='javascript:alert(1)' WHERE post_id=?").run(external.id)
    assert.equal((await call('/go/' + external.id)).status, 404)
    assert.equal((await call('/go/999999')).status, 404)
  } finally { close() }
})

test('관리자 통계 화면은 로그인한 관리자에게 기간별 클릭 수를 보여 준다', async () => {
  const { db, sqlite, close } = memoryD1(true)
  const env = { DB: db, SESSION_HASH_SALT: 'salt', DATA_ENCRYPTION_KEY: 'key' }
  try {
    const now = Date.now()
    const link = sqlite.prepare("SELECT id FROM posts WHERE board='links' AND slug='store'").get() as { id: number }
    sqlite.prepare('INSERT INTO link_click_daily(post_id,day,clicks) VALUES(?,?,?)').run(link.id, kstDay(now), 7)
    sqlite.prepare('INSERT INTO link_click_daily(post_id,day,clicks) VALUES(?,?,?)').run(link.id, periodRange('month', now).from - 86_400_000, 100)

    const anonymous = await worker.request(origin + '/admin/link-stats', {}, env)
    assert.equal(anonymous.status, 302)

    sqlite.prepare("INSERT INTO admin_accounts(username,password_salt,password_hash,updated_at,role,display_name,status,setup_completed,created_at) VALUES('owner','s','h',?,'super_admin','운영자','active',1,?)").run(now, now)
    const token = randomBytes(32).toString('hex')
    sqlite.prepare('INSERT INTO admin_sessions(session_hash,expires_at,created_at,admin_username) VALUES(?,?,?,?)').run(createHmac('sha256', 'salt').update(token).digest('hex'), now + 60_000, now, 'owner')
    const page = await worker.request(origin + '/admin/link-stats', { headers: { Cookie: '__Host-admin_session=' + token } }, env)
    assert.equal(page.status, 200)
    const html = await page.text()
    assert.match(html, /링크 클릭 통계/)
    assert.match(html, /온라인 스토어/)
    assert.match(html, /admin-count">7</)
    assert.match(html, /href="\/admin\/link-stats" aria-current="page"/)

    const lastMonth = await (await worker.request(origin + '/admin/link-stats?period=last-month', { headers: { Cookie: '__Host-admin_session=' + token } }, env)).text()
    assert.match(lastMonth, /admin-count">100</)
  } finally { close() }
})

test('기간 계산은 한국 시간 자정과 월 경계를 따른다', () => {
  const now = Date.parse('2026-03-01T00:30:00+09:00')
  assert.equal(kstDay(now), Date.parse('2026-03-01T00:00:00+09:00'))
  assert.deepEqual(periodRange('month', now), { from: Date.parse('2026-03-01T00:00:00+09:00'), to: Date.parse('2026-03-02T00:00:00+09:00') })
  assert.deepEqual(periodRange('last-month', now), { from: Date.parse('2026-02-01T00:00:00+09:00'), to: Date.parse('2026-03-01T00:00:00+09:00') })
  assert.equal(periodRange('7d', now).from, Date.parse('2026-02-23T00:00:00+09:00'))
})
