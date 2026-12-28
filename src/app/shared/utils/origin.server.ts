/**
 * Dominio con el que se publican los enlaces. Netlify define URL con el dominio principal, así
 * las vistas previas también apuntan al sitio real. En local se usa el de la petición.
 */
export function publicOrigin(requestUrl?: string): string {
    const siteUrl = process.env['URL'];
    if (siteUrl && siteUrl !== 'undefined') return withHttps(new URL(siteUrl));
    return requestUrl ? new URL(requestUrl).origin : '';
}

/** Netlify puede dar URL con http:// aunque el sitio se sirva por https://. */
function withHttps(url: URL): string {
    return url.hostname === 'localhost' ? url.origin : `https://${url.host}`;
}
