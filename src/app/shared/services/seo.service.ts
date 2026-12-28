import {
    DOCUMENT,
    Injectable,
    InjectionToken,
    RESPONSE_INIT,
    TransferState,
    inject,
    makeStateKey,
} from '@angular/core';
import { Meta, Title } from '@angular/platform-browser';
import { SITE } from '@src/app/shared/config/site.config';

export interface PageSeo {
    /** Sin el nombre de la tienda: se añade solo. */
    title: string;
    description: string;
    /** Ruta canónica, con "/" inicial. */
    path: string;
    type?: 'website' | 'product';
    image?: string;
    noindex?: boolean;
    jsonLd?: object[];
}

/** Dominio público. Solo lo define el servidor (ver app.config.server.ts). */
export const SERVER_ORIGIN = new InjectionToken<string>('SERVER_ORIGIN');
const ORIGIN_KEY = makeStateKey<string>('site-origin');

@Injectable({ providedIn: 'root' })
export class SeoService {
    private readonly document = inject(DOCUMENT);
    private readonly title = inject(Title);
    private readonly meta = inject(Meta);
    private readonly responseInit = inject(RESPONSE_INIT, { optional: true });
    private readonly origin = this.resolveOrigin();

    setPage(page: PageSeo): void {
        const title = `${page.title} | ${SITE.name}`;
        const url = this.absoluteUrl(page.path);
        const image = page.image ?? this.absoluteUrl(SITE.socialImage);

        this.title.setTitle(title);
        this.meta.updateTag({ name: 'description', content: page.description });
        this.meta.updateTag({ property: 'og:site_name', content: SITE.name });
        this.meta.updateTag({ property: 'og:locale', content: 'es_EC' });
        this.meta.updateTag({ property: 'og:type', content: page.type ?? 'website' });
        this.meta.updateTag({ property: 'og:title', content: title });
        this.meta.updateTag({ property: 'og:description', content: page.description });
        this.meta.updateTag({ property: 'og:url', content: url });
        this.meta.updateTag({ property: 'og:image', content: image });
        this.meta.updateTag({ name: 'twitter:card', content: 'summary_large_image' });

        if (page.noindex) this.meta.updateTag({ name: 'robots', content: 'noindex' });
        else this.meta.removeTag('name="robots"');

        this.setCanonical(page.noindex ? null : url);
        this.setJsonLd(page.jsonLd ?? []);
    }

    absoluteUrl(path: string): string {
        return `${this.origin}${path}`;
    }

    /** Código HTTP de la respuesta. En el navegador no hace nada. */
    setStatus(status: number): void {
        if (this.responseInit) this.responseInit.status = status;
    }

    /** Para páginas generadas con datos incompletos. En el navegador no hace nada. */
    preventCaching(): void {
        if (!this.responseInit) return;
        const headers = new Headers(this.responseInit.headers);
        headers.set('Cache-Control', 'no-store');
        this.responseInit.headers = headers;
    }

    private setCanonical(url: string | null): void {
        let link = this.document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
        if (!url) {
            link?.remove();
            return;
        }
        if (!link) {
            link = this.document.createElement('link');
            link.rel = 'canonical';
            this.document.head.appendChild(link);
        }
        link.href = url;
    }

    private setJsonLd(schemas: object[]): void {
        this.document.head
            .querySelectorAll('script[type="application/ld+json"]')
            .forEach((script) => script.remove());
        for (const schema of schemas) {
            const script = this.document.createElement('script');
            script.type = 'application/ld+json';
            // Escapar "<" impide que un texto de producto cierre la etiqueta script.
            script.textContent = JSON.stringify(schema).replace(/</g, '\\u003c');
            this.document.head.appendChild(script);
        }
    }

    private resolveOrigin(): string {
        const transferState = inject(TransferState);
        const serverOrigin = inject(SERVER_ORIGIN, { optional: true });
        if (serverOrigin) transferState.set(ORIGIN_KEY, serverOrigin);
        return transferState.get(ORIGIN_KEY, serverOrigin ?? this.document.location.origin);
    }
}
