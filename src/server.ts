import { AngularAppEngine, createRequestHandler } from '@angular/ssr';
import {
    getAllowedHosts,
    getContext,
    getTrustProxyHeaders,
} from '@netlify/angular-runtime/app-engine.js';
import { Category } from '@src/app/shared/interfaces/category.interface';
import { Product } from '@src/app/shared/interfaces/product.interface';
import { fetchCollection } from '@src/app/shared/utils/firestore-rest';
import { publicOrigin } from '@src/app/shared/utils/origin.server';
import { buildRobots, buildSitemap } from '@src/app/shared/utils/sitemap.utils';

const angularAppEngine = new AngularAppEngine({
    allowedHosts: getAllowedHosts(),
    trustProxyHeaders: getTrustProxyHeaders(),
});

/**
 * La CDN guarda cada página 5 minutos. Al vencer se genera de nuevo antes de entregarla: no se usa
 * stale-while-revalidate para no mostrar precios o stock antiguos.
 */
const CDN_CACHE = 'public, durable, s-maxage=300';

function withCacheHeaders(response: Response): Response {
    const headers = new Headers(response.headers);
    if (response.status === 200 && headers.get('Cache-Control') !== 'no-store') {
        headers.set('Cache-Control', 'public, max-age=0, must-revalidate');
        headers.set('Netlify-CDN-Cache-Control', CDN_CACHE);
        // Solo estos parámetros cambian la página; otros (fbclid, utm…) comparten copia.
        headers.set('Netlify-Vary', 'query=cat|q|sort|page');
    } else {
        headers.set('Cache-Control', 'no-store');
    }
    return new Response(response.body, { status: response.status, headers });
}

async function sitemap(origin: string): Promise<Response> {
    try {
        const [products, categories] = await Promise.all([
            fetchCollection<Product>('products', true),
            fetchCollection<Category>('categories'),
        ]);
        return new Response(buildSitemap(origin, products, categories), {
            headers: { 'Content-Type': 'application/xml; charset=utf-8' },
        });
    } catch (error) {
        console.error('Error generando el sitemap', error);
        return new Response('Sitemap no disponible', { status: 503 });
    }
}

// Netlify busca esta función por su nombre.
export async function netlifyAppEngineHandler(request: Request): Promise<Response> {
    const { pathname } = new URL(request.url);
    const origin = publicOrigin(request.url);

    if (pathname === '/robots.txt') {
        return withCacheHeaders(
            new Response(buildRobots(origin), {
                headers: { 'Content-Type': 'text/plain; charset=utf-8' },
            })
        );
    }
    if (pathname === '/sitemap.xml') return withCacheHeaders(await sitemap(origin));

    const response = await angularAppEngine.handle(request, getContext());
    return response ? withCacheHeaders(response) : new Response('No encontrado', { status: 404 });
}

/** Lo usa Angular CLI en desarrollo y al compilar. */
export const reqHandler = createRequestHandler(netlifyAppEngineHandler);
