import type { Hono } from 'hono'
import type { AppEnv } from '../../src/types.ts'
import { listCheckoutPaymentMethods } from '../../src/modules/shop/service.ts'
import { readShopSettings } from '../../src/modules/shop/settings.ts'

export const STORE_STATUS_PATH = '/api/store-status'

// 주문을 끝까지 마칠 수 있을 때만 공개 페이지에 주문 버튼을 보여 준다.
export function registerStoreStatus(app: Hono<AppEnv>) {
  app.get(STORE_STATUS_PATH, async c => {
    const [settings, methods] = await Promise.all([readShopSettings(c.env.DB), listCheckoutPaymentMethods(c.env)])
    c.header('Cache-Control', 'no-store')
    return c.json({ data: { open: settings.operatingStatus === 'open' && methods.length > 0 } })
  })
}
