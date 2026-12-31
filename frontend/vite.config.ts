import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'

const baseSecurityHeaders = {
  'X-Frame-Options': 'DENY',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
}

function toOrigin(value: string | undefined): string {
  if (!value) return ''
  try {
    return new URL(value).origin
  } catch {
    return ''
  }
}

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_')
  const supabaseOrigin =
    toOrigin(env.VITE_SUPABASE_URL) || 'https://*.supabase.co'
  const apiOrigin = toOrigin(env.VITE_API_URL)
  const previewConnect = ["'self'", supabaseOrigin, apiOrigin]
    .filter(Boolean)
    .join(' ')
  const devConnect = [
    "'self'",
    'http://localhost:*',
    'ws://localhost:*',
    supabaseOrigin,
    apiOrigin,
  ]
    .filter(Boolean)
    .join(' ')

  // El servidor de desarrollo necesita eval, estilos inline y el websocket de
  // HMR. En preview (build de producción) se elimina eval y el script inline.
  const devSecurityHeaders = {
    ...baseSecurityHeaders,
    'Content-Security-Policy': [
      "default-src 'self'",
      "script-src 'self' 'unsafe-inline' 'unsafe-eval'",
      "style-src 'self' 'unsafe-inline'",
      "img-src 'self' data: blob:",
      "font-src 'self' data:",
      `connect-src ${devConnect}`,
      "frame-ancestors 'none'",
      "base-uri 'self'",
      "form-action 'self'",
    ].join('; '),
  }

  const previewSecurityHeaders = {
    ...baseSecurityHeaders,
    'Content-Security-Policy': [
      "default-src 'self'",
      "script-src 'self'",
      "style-src 'self' 'unsafe-inline'",
      "img-src 'self' data: blob:",
      "font-src 'self' data:",
      `connect-src ${previewConnect}`,
      "frame-ancestors 'none'",
      "base-uri 'self'",
      "form-action 'self'",
    ].join('; '),
  }

  return {
    plugins: [react()],
    build: {
      rolldownOptions: {
        output: {
          codeSplitting: {
            groups: [
              {
                name: 'react-vendor',
                test: /node_modules[\\/](react|react-dom|scheduler|react-router|react-router-dom)[\\/]/,
              },
              {
                name: 'supabase-vendor',
                test: /node_modules[\\/]@supabase[\\/]/,
              },
              {
                name: 'redux-vendor',
                test: /node_modules[\\/](@reduxjs|redux|react-redux|immer|reselect)[\\/]/,
              },
            ],
          },
        },
      },
    },
    server: { headers: devSecurityHeaders },
    preview: { headers: previewSecurityHeaders },
  }
})
