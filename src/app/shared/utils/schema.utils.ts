import { SITE } from '@src/app/shared/config/site.config';
import { Product } from '@src/app/shared/interfaces/product.interface';
import {
    getDefaultVariant,
    getProductPricing,
    isProductAvailable,
} from '@src/app/shared/utils/product.utils';
import { truncate } from '@src/app/shared/utils/text.utils';

const AVAILABLE = 'https://schema.org/InStock';
const SOLD_OUT = 'https://schema.org/OutOfStock';

/** Versión JPG de una foto de Cloudinary: Facebook y WhatsApp no siempre muestran WebP. */
export function socialImage(url: string): string {
    return url.replace('/image/upload/', '/image/upload/f_jpg,q_auto,c_limit,w_1200/');
}

/** Si la descripción es muy corta, la completa con categoría, precio y forma de pedido. */
export function productDescription(product: Product, categoryName: string): string {
    const own = product.description?.replace(/\s+/g, ' ').trim() ?? '';
    if (own.length >= 60) return truncate(own, 155);

    const price = getProductPricing(product, getDefaultVariant(product)).effectivePrice.toFixed(2);
    const category = categoryName ? ` en ${categoryName}` : '';
    const lead = truncate(own || product.name, 60).replace(/[.\s]+$/, '');
    return truncate(`${lead}. Por $${price}${category}. Pídelo por WhatsApp a ${SITE.name}.`, 155);
}

export function productSchema(product: Product, url: string, categoryName: string): object {
    const variants = product.variants ?? [];
    const prices = (variants.length ? variants : [null]).map(
        (variant) => getProductPricing(product, variant).effectivePrice
    );
    const low = Math.min(...prices);
    const high = Math.max(...prices);
    const common = {
        priceCurrency: 'USD',
        availability: isProductAvailable(product) ? AVAILABLE : SOLD_OUT,
        url,
    };

    return {
        '@context': 'https://schema.org',
        '@type': 'Product',
        name: product.name,
        description: product.description?.trim() || product.name,
        sku: product.id,
        image: product.images.map((image) => image.url),
        ...(categoryName ? { category: categoryName } : {}),
        offers:
            low === high
                ? { '@type': 'Offer', price: low.toFixed(2), ...common }
                : {
                      '@type': 'AggregateOffer',
                      lowPrice: low.toFixed(2),
                      highPrice: high.toFixed(2),
                      offerCount: prices.length,
                      ...common,
                  },
    };
}

export function breadcrumbSchema(items: Array<{ name: string; url: string }>): object {
    return {
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: items.map((item, index) => ({
            '@type': 'ListItem',
            position: index + 1,
            name: item.name,
            item: item.url,
        })),
    };
}

export function storeSchema(origin: string): object {
    return {
        '@context': 'https://schema.org',
        '@type': 'Store',
        name: SITE.name,
        description: SITE.description,
        url: `${origin}/`,
        logo: `${origin}${SITE.logo}`,
        image: `${origin}${SITE.socialImage}`,
        telephone: `+${SITE.phoneInternational}`,
        address: {
            '@type': 'PostalAddress',
            streetAddress: SITE.street,
            addressLocality: SITE.locality,
            addressCountry: SITE.country,
        },
        geo: { '@type': 'GeoCoordinates', latitude: SITE.latitude, longitude: SITE.longitude },
        openingHoursSpecification: {
            '@type': 'OpeningHoursSpecification',
            dayOfWeek: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'],
            opens: '07:00',
            closes: '17:00',
        },
    };
}
