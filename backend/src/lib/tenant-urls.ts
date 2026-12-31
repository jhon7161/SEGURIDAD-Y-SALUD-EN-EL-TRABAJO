import { env } from '../config/env.js';

// El portal y el acceso viven en el mismo origen de la aplicación.
// El subdominio reservado no es un requisito para crear una empresa.
export function tenantUrls(slug: string) {
  const base = env.APP_PUBLIC_URL.replace(/\/+$/, '');
  const path = `/empresa/${encodeURIComponent(slug)}`;
  return {
    public_url: base + path,
    login_url: base + path + '/login',
    local_public_path: path,
    local_login_path: path + '/login',
  };
}
