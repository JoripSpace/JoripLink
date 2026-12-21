import test from 'node:test'
import assert from 'node:assert/strict'
import app from '../cms/extensions/preview.ts'
import { memoryD1 } from './support/sqlite.ts'
import { midnight } from '../cms/extensions/preview-config.ts'
import { ASSETS } from '../frontend/generated.ts'

test('체험판: 읽기 전용 관리자, 링크 이동, 통계 화면, 자정 세션 정리', async () => {
  const { db, sqlite, close } = memoryD1(true)
  const env = { DB: db, SESSION_HASH_SALT: crypto.randomUUID(), DATA_ENCRYPTION_KEY: crypto.randomUUID() }
  const ctx = { waitUntil() {} }
  const origin = 'https://example.test'
  let cookie = ''
  const call = (path: string, body?: unknown) => app.request(origin + path, { method: body ? 'POST' : 'GET', headers: { Origin: origin, Cookie: cookie, 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined, redirect: 'manual' }, env, ctx)
  try {
    const login = await call('/admin', {})
    assert.equal(login.status, 303)
    cookie = login.headers.get('set-cookie')!.split(';')[0]
    assert.equal((sqlite.prepare('SELECT role FROM admin_accounts').get() as { role: string }).role, 'viewer')
    assert.equal((await call('/api/admin/modules')).status, 404)

    for (const key of ['profile', 'notice', 'links', 'picks']) {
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
    assert.equal(go.headers.get('location'), 'https://smartstore.naver.com/')

    const stats = await call('/admin/link-stats')
    assert.equal(stats.status, 200)
    assert.match(await stats.text(), /온라인 스토어/)

    sqlite.prepare('UPDATE admin_sessions SET expires_at=1').run()
    const reset = await app.request('https://joripspace-cron.internal/jobs/cleanup', { method: 'POST' }, env, ctx)
    assert.equal(reset.status, 200)
    assert.equal((sqlite.prepare('SELECT count(*) n FROM admin_sessions').get() as { n: number }).n, 0)
    assert.equal(midnight(Date.parse('2026-12-14T15:00:00Z')), Date.parse('2026-12-14T15:00:00Z'))
  } finally { close() }
})
