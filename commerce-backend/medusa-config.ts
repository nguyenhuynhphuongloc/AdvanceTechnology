import { loadEnv } from '@medusajs/framework/utils'
import { withMercur } from '@mercurjs/core'
loadEnv(process.env.NODE_ENV || 'development', process.cwd())
module.exports = withMercur({
  projectConfig: {
    databaseUrl: process.env.DATABASE_URL,
    ...(process.env.DATABASE_SSL === 'false' ? { databaseDriverOptions: { connection: { ssl: false } } } : {}),
    redisUrl: process.env.REDIS_URL,
    http: {
      storeCors: process.env.STORE_CORS!, adminCors: process.env.ADMIN_CORS!,
      vendorCors: process.env.VENDOR_CORS!, authCors: process.env.AUTH_CORS!,
      jwtSecret: process.env.JWT_SECRET!, cookieSecret: process.env.COOKIE_SECRET!,
    },
  },
  admin: { disable: true },
  modules: [
    { resolve: '@mercurjs/core/modules/admin-ui', options: { disable: true, appDir: '.', path: '/dashboard' } },
    { resolve: '@mercurjs/core/modules/vendor-ui', options: { disable: true, appDir: '.', path: '/seller' } },
    { resolve: '@medusajs/medusa/file', options: { providers: [{ resolve: process.env.COMMERCE_FILE_PROVIDER || '@medusajs/file-local', id: 'commerce-media', options: { upload_dir: process.env.COMMERCE_MEDIA_DIR || '/app/static', backend_url: process.env.COMMERCE_MEDIA_URL || 'http://localhost:19000/static' } }] } },
  ],
  featureFlags: { seller_registration: true },
})
