import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_')
  const api = new URL(env.VITE_API_BASE || '/api', 'http://localhost:4000')
  const apiPath = api.pathname.replace(/\/$/, '')

  return {
    plugins: [react()],
    server: {
      proxy: {
        '^/api(?:/|$|\\?)': {
          target: api.origin,
          changeOrigin: true,
          rewrite: path => apiPath + path.slice('/api'.length),
          cookieDomainRewrite: '',
          cookiePathRewrite: '/api/auth',
          configure(proxy) {
            proxy.on('proxyReq', (upstream, req) => {
              // Other localhost apps can have cookies on the same host.
              const refresh = req.headers.cookie?.split(/;\s*/).find(cookie => cookie.startsWith('refreshToken='))
              if (refresh) upstream.setHeader('cookie', refresh)
              else upstream.removeHeader('cookie')
            })
          },
        },
      },
    },
  }
})
