/**
 * Dominio con el que se publican los enlaces. Netlify define URL con el dominio principal, así
 * las vistas previas también apuntan al sitio real. En local se usa el de la petición.
 */
export function publicOrigin(requestUrl?: string): string {
    const url = process.env['URL'];
    if (url && url !== 'undefined') return new URL(url).origin;
    return requestUrl ? new URL(requestUrl).origin : '';
}
