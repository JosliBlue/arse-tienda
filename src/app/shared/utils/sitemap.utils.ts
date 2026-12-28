import { Category } from '@src/app/shared/interfaces/category.interface';
import { Product } from '@src/app/shared/interfaces/product.interface';
import { productSlug } from '@src/app/shared/utils/product-url.utils';

export function buildSitemap(origin: string, products: Product[], categories: Category[]): string {
    const withProducts = new Set(products.map((product) => product.category_id));
    const paths = [
        '/',
        '/catalog',
        ...categories
            .filter((category) => withProducts.has(category.id))
            .map((category) => `/catalog?cat=${encodeURIComponent(category.id)}`),
        ...products.map((product) => `/catalog/${productSlug(product)}`),
    ];
    const urls = paths.map((path) => `    <url><loc>${origin}${path}</loc></url>`).join('\n');
    return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls}
</urlset>
`;
}

export function buildRobots(origin: string): string {
    return `User-agent: *\nAllow: /\n\nSitemap: ${origin}/sitemap.xml\n`;
}
