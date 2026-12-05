import { loadEnv } from '@medusajs/framework/utils'
import { withMercur } from '@mercurjs/core'
loadEnv(process.env.NODE_ENV || 'development', process.cwd())
module.exports = withMercur({
  projectConfig: {
    databaseUrl: process.env.DATABASE_URL,
    databaseDriverOptions: { connection: { ssl: false } },
    redisUrl: process.env.REDIS_URL,
    http: {
      storeCors: process.env.STORE_CORS!, adminCors: process.env.ADMIN_CORS!,
      vendorCors: process.env.VENDOR_CORS!, authCors: process.env.AUTH_CORS!,
      jwtSecret: process.env.JWT_SECRET!, cookieSecret: process.env.COOKIE_SECRET!,
    },
  },
  admin: { disable: true },
  featureFlags: { seller_registration: true },
})
