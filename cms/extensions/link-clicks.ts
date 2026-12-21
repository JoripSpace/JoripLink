import type { Context, Hono } from 'hono'
import type { AppEnv } from '../../src/types.ts'
import { adminHtml as html, withAdminLocale } from '../../src/admin/locale.ts'
import { adminLayout, renderAdminPage } from '../../src/admin/ui.ts'
import { requireModulePage } from '../../src/admin/access.ts'
import { consumeRateLimit, isSameOrigin, rateLimitKey } from '../../src/security.ts'

/** 클릭을 집계하는 게시판. 각 게시판에는 field_key가 url인 입력 항목이 있어야 한다. */
export const LINK_BOARDS = ['links'] as const
export const LINK_STATS_PATH = '/admin/link-stats'
/** 링크의 '사이트 안 기능' 값. 이 값이면 외부 주소 대신 페이지 안에서 처리한다. */
export const INSIDE_ACTIONS = ['예약', '신청서', '스토어']
const DAY = 86_400_000
const KST = 9 * 3_600_000
const CLICK_LIMIT = 20
const CLICK_WINDOW = 10 * 60_000
const MAX_LINKS = 200

export const kstDay = (time: number) => Math.floor((time + KST) / DAY) * DAY - KST

export type StatsPeriod = 'month' | 'last-month' | '7d' | '30d'
export const periodLabels: Record<StatsPeriod, string> = {
  month: '이번 달', 'last-month': '지난 달', '7d': '최근 7일', '30d': '최근 30일',
}

/** 기간 [from, to)를 한국 시간 자정 기준 밀리초로 계산한다. */
export function periodRange(period: StatsPeriod, now = Date.now()) {
  const today = kstDay(now)
  const local = new Date(now + KST)
  const monthStart = (year: number, month: number) => Date.UTC(year, month, 1) - KST
  if (period === 'month') return { from: monthStart(local.getUTCFullYear(), local.getUTCMonth()), to: today + DAY }
  if (period === 'last-month') {
    const end = monthStart(local.getUTCFullYear(), local.getUTCMonth())
    return { from: monthStart(local.getUTCFullYear(), local.getUTCMonth() - 1), to: end }
  }
  const days = period === '7d' ? 7 : 30
  return { from: today - (days - 1) * DAY, to: today + DAY }
}

function safeUrl(value: unknown) {
  if (typeof value !== 'string') return ''
  try {
    const url = new URL(value)
    return ['http:', 'https:'].includes(url.protocol) ? url.href : ''
  } catch { return '' }
}

const isPrefetch = (c: Context<AppEnv>) =>
  /prefetch|prerender/i.test(c.req.header('Sec-Purpose') || c.req.header('Purpose') || '')

/** 링크를 찾아 클릭을 센다. 사이트 안 기능(action)이 있으면 외부 주소 대신 페이지 안 위치를 돌려준다. */
async function resolveLink(c: Context<AppEnv>, id: number) {
  const now = Date.now()
  const placeholders = LINK_BOARDS.map(() => '?').join(',')
  const field = (key: string) => `(SELECT v.value_text FROM board_fields f JOIN post_field_values v ON v.field_id=f.id AND v.post_id=p.id
      WHERE f.board_slug=p.board AND f.field_key='${key}' AND f.enabled=1)`
  const row = await c.env.DB.prepare(
    `SELECT ${field('url')} url,${field('action')} action FROM posts p
     WHERE p.id=? AND p.board IN (${placeholders}) AND p.deleted_at IS NULL AND p.approval_status='approved'
       AND p.visibility='public'
       AND ((p.status='published' AND (p.published_at IS NULL OR p.published_at<=?)) OR (p.status='scheduled' AND p.scheduled_at<=?))`,
  ).bind(id, ...LINK_BOARDS, now, now).first<{ url: string | null; action: string | null }>()
  const target = INSIDE_ACTIONS.includes(row?.action?.trim() ?? '') ? `/#link-${id}` : safeUrl(row?.url)
  if (!target) return ''
  if (!isPrefetch(c) && await consumeRateLimit(c.env.DB, await rateLimitKey(c, `link-click-${id}`), CLICK_LIMIT, CLICK_WINDOW)) {
    await c.env.DB.prepare(
      `INSERT INTO link_click_daily(post_id,day,clicks) VALUES(?,?,1)
       ON CONFLICT(post_id,day) DO UPDATE SET clicks=clicks+1`,
    ).bind(id, kstDay(now)).run()
  }
  return target
}

/** 공개 링크 이동. CMS 공통 미들웨어보다 먼저 등록한다. */
export function registerLinkRedirect(app: Hono<AppEnv>) {
  app.get('/go/:id{[0-9]{1,12}}', async c => {
    const target = await resolveLink(c, Number(c.req.param('id')))
    if (!target) return c.text('링크를 찾을 수 없습니다.', 404, { 'Cache-Control': 'no-store' })
    c.header('Cache-Control', 'no-store')
    c.header('Referrer-Policy', 'strict-origin-when-cross-origin')
    return c.redirect(target, 302)
  })
  // 페이지 안에서 바로 여는 링크(예약·신청서·스토어)는 이동 없이 클릭만 센다.
  app.post('/go/:id{[0-9]{1,12}}', async c => {
    if (!isSameOrigin(c)) return c.text('', 403)
    const target = await resolveLink(c, Number(c.req.param('id')))
    return c.body(null, target ? 204 : 404, { 'Cache-Control': 'no-store' })
  })
}

const navIcon = '<svg class="admin-nav-icon" viewBox="0 0 20 20" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><path d="M4 16V9M10 16V4M16 16v-5"/></svg>'

type Locale = 'ko' | 'en'
const messages = {
  ko: {
    title: '링크 클릭 통계', menu: '사이트 통계',
    description: '방문자가 링크를 누른 횟수입니다. 예약·신청서·스토어처럼 페이지 안에서 여는 링크도 함께 셉니다. 같은 사람이 10분 안에 같은 링크를 20번 넘게 누르면 더 세지 않습니다.',
    period: '기간', submit: '조회', total: (n: string) => `전체 ${n}회`, link: '링크', board: '게시판', clicks: '클릭', share: '비율',
    emptyTitle: '등록된 링크가 없습니다.', emptyBody: '링크 게시판에 글을 추가하면 클릭 수를 볼 수 있습니다.',
    daily: '날짜별 클릭', date: '날짜', bar: '막대', noClicks: '이 기간에는 클릭 기록이 없습니다.',
    periods: periodLabels, boards: { links: '링크' } as Record<string, string>,
  },
  en: {
    title: 'Link clicks', menu: 'Site statistics',
    description: 'How many times visitors opened each link, including in-page booking, forms and store. Repeated clicks above 20 per visitor and link within 10 minutes are not counted.',
    period: 'Period', submit: 'Apply', total: (n: string) => `${n} clicks in total`, link: 'Link', board: 'Board', clicks: 'Clicks', share: 'Share',
    emptyTitle: 'No links yet.', emptyBody: 'Add posts to the links board to see click counts.',
    daily: 'Clicks by date', date: 'Date', bar: 'Bar', noClicks: 'No clicks in this period.',
    periods: { month: 'This month', 'last-month': 'Last month', '7d': 'Last 7 days', '30d': 'Last 30 days' } as Record<StatsPeriod, string>,
    boards: { links: 'Links' } as Record<string, string>,
  },
}
const localeOf = (c: Context<AppEnv>): Locale => c.get('adminLocale') === 'en' ? 'en' : 'ko'

/** 관리자 왼쪽 메뉴에 통계 링크를 붙인다. 공통 메뉴가 다시 그려진 뒤에 실행되도록 가장 먼저 등록한다. */
export function registerLinkStatsMenu(app: Hono<AppEnv>) {
  app.use('/admin/*', async (c, next) => {
    await next()
    if (!c.res.headers.get('content-type')?.includes('text/html')) return
    const body = await c.res.text()
    const marker = '<div class="admin-side-footer">'
    const t = messages[localeOf(c)]
    const active = new URL(c.req.url).pathname === LINK_STATS_PATH
    const link = `<nav class="admin-nav" aria-label="${t.menu}"><div class="admin-nav-group" data-admin-nav-group data-module-id="posts"><a class="admin-nav-parent${active ? ' is-active' : ''}" data-admin-nav-link data-module-id="posts" href="${LINK_STATS_PATH}"${active ? ' aria-current="page"' : ''}>${navIcon}<span>${t.title}</span></a></div></nav>`
    const rewritten = body.includes('data-admin-server-navigation') && body.includes(marker)
      ? body.replace(marker, link + marker) : body
    const headers = new Headers(c.res.headers)
    headers.delete('content-length')
    c.res = new Response(rewritten, { status: c.res.status, headers })
  })
}

type LinkRow = { id: number; board: string; title: string; category: string; status: string }

export async function readLinkStats(db: D1Database, period: StatsPeriod, now = Date.now()) {
  const { from, to } = periodRange(period, now)
  const placeholders = LINK_BOARDS.map(() => '?').join(',')
  const [links, totals, daily] = await Promise.all([
    db.prepare(`SELECT id,board,title,category,status FROM posts
      WHERE board IN (${placeholders}) AND deleted_at IS NULL ORDER BY board,display_order,id LIMIT ?`)
      .bind(...LINK_BOARDS, MAX_LINKS).all<LinkRow>(),
    db.prepare('SELECT post_id,SUM(clicks) clicks FROM link_click_daily WHERE day>=? AND day<? GROUP BY post_id')
      .bind(from, to).all<{ post_id: number; clicks: number }>(),
    db.prepare('SELECT day,SUM(clicks) clicks FROM link_click_daily WHERE day>=? AND day<? GROUP BY day ORDER BY day DESC')
      .bind(from, to).all<{ day: number; clicks: number }>(),
  ])
  const counts = new Map(totals.results.map(row => [Number(row.post_id), Number(row.clicks)]))
  const rows = links.results
    .map(link => ({ ...link, clicks: counts.get(Number(link.id)) ?? 0 }))
    .sort((a, b) => b.clicks - a.clicks)
  const total = rows.reduce((sum, row) => sum + row.clicks, 0)
  return { from, to, rows, total, daily: daily.results.map(row => ({ day: Number(row.day), clicks: Number(row.clicks) })) }
}

const dateLabel = (time: number) => {
  const date = new Date(time + KST)
  return `${date.getUTCFullYear()}.${String(date.getUTCMonth() + 1).padStart(2, '0')}.${String(date.getUTCDate()).padStart(2, '0')}`
}
const share = (value: number, total: number) => total ? Math.round((value / total) * 1000) / 10 : 0

function statsPage(locale: Locale, period: StatsPeriod, stats: Awaited<ReturnType<typeof readLinkStats>>) {
  const t = messages[locale]
  const number = (value: number) => value.toLocaleString(locale === 'en' ? 'en-US' : 'ko-KR')
  const max = Math.max(1, ...stats.daily.map(row => row.clicks))
  const range = `${dateLabel(stats.from)} ~ ${dateLabel(Math.min(stats.to, kstDay(Date.now()) + DAY) - DAY)}`
  return html`
    <div class="admin-page-heading"><div><div class="admin-list-title"><h2>${t.title}</h2><span class="admin-count">${stats.total}</span></div><p class="muted">${t.description}</p></div></div>
    <form class="panel" method="get" action="${LINK_STATS_PATH}">
      <label>${t.period}<select name="period">${(Object.keys(periodLabels) as StatsPeriod[]).map(key => html`<option value="${key}"${key === period ? html` selected` : ''}>${t.periods[key]}</option>`)}</select></label>
      <button class="button ghost" type="submit">${t.submit}</button>
      <p class="muted">${range} · ${t.total(number(stats.total))}</p>
    </form>
    <section class="panel admin-list-panel">
      ${stats.rows.length ? html`<div class="admin-table-wrap"><table class="admin-table">
        <thead><tr><th class="admin-title-cell">${t.link}</th><th>${t.board}</th><th>${t.clicks}</th><th>${t.share}</th></tr></thead>
        <tbody>${stats.rows.map(row => html`<tr>
          <td data-label="${t.link}" class="admin-title-cell"><a class="table-title" href="/admin/boards/${row.board}/${row.id}"><strong>${row.title}</strong>${row.category ? html`<small>${row.category}</small>` : ''}</a></td>
          <td data-label="${t.board}">${t.boards[row.board] ?? row.board}</td>
          <td data-label="${t.clicks}">${number(row.clicks)}</td>
          <td data-label="${t.share}">${share(row.clicks, stats.total)}%</td>
        </tr>`)}</tbody></table></div>` : html`<div class="empty admin-empty"><strong>${t.emptyTitle}</strong><p>${t.emptyBody}</p></div>`}
    </section>
    <section class="panel admin-list-panel">
      <h3>${t.daily}</h3>
      ${stats.daily.length ? html`<div class="admin-table-wrap"><table class="admin-table">
        <thead><tr><th>${t.date}</th><th>${t.clicks}</th><th><span class="skip">${t.bar}</span></th></tr></thead>
        <tbody>${stats.daily.map(row => html`<tr><td data-label="${t.date}">${dateLabel(row.day)}</td><td data-label="${t.clicks}">${number(row.clicks)}</td><td aria-hidden="true"><meter min="0" max="${max}" value="${row.clicks}"></meter></td></tr>`)}</tbody>
      </table></div>` : html`<p class="muted">${t.noClicks}</p>`}
    </section>`
}

/** 관리자 통계 화면. CMS 공통 미들웨어 뒤에 등록해야 세션과 메뉴가 적용된다. */
export function registerLinkStatsAdmin(app: Hono<AppEnv>) {
  app.get(LINK_STATS_PATH, async c => {
    const denied = await requireModulePage(c, 'posts')
    if (denied) return denied
    const requested = c.req.query('period') || 'month'
    const period: StatsPeriod = Object.hasOwn(periodLabels, requested) ? requested as StatsPeriod : 'month'
    const stats = await readLinkStats(c.env.DB, period)
    const locale = localeOf(c)
    c.header('Cache-Control', 'private, no-store')
    return c.html(withAdminLocale(c.get('adminLocale'), () => renderAdminPage(c.get('enabledModuleIds'),
      () => adminLayout(messages[locale].title, statsPage(locale, period, stats), LINK_STATS_PATH))))
  })
}
