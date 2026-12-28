import { Product } from '@src/app/shared/interfaces/product.interface';
import { productDescription, productSchema } from '@src/app/shared/utils/schema.utils';
import { buildSitemap } from '@src/app/shared/utils/sitemap.utils';

const base = {
    id: 'p1',
    name: 'Collar',
    description: 'Bonito.',
    price: 10,
    discount_price: null,
    category_id: 'c1',
    is_stock: false,
    stock_quantity: null,
    images: [{ url: 'https://x/a.webp', public_id: 'a' }],
    variants: [],
} as unknown as Product;
const variant = { id: 'v', type: 'color', name: 'A', discount_price: null, is_stock: false };

it('usa Offer con un solo precio y AggregateOffer con varios', () => {
    expect(productSchema(base, 'u', '')).toMatchObject({
        offers: { '@type': 'Offer', price: '10.00', priceCurrency: 'USD' },
    });
    const variants = [
        { ...variant, price: 5 },
        { ...variant, price: 8 },
    ] as Product['variants'];
    expect(productSchema({ ...base, variants }, 'u', '')).toMatchObject({
        offers: { '@type': 'AggregateOffer', lowPrice: '5.00', highPrice: '8.00', offerCount: 2 },
    });
});

it('completa las descripciones cortas y respeta las largas', () => {
    expect(productDescription(base, 'Joyas')).toBe(
        'Bonito. Por $10.00 en Joyas. Pídelo por WhatsApp a Arse Accesorios.'
    );
    const long = 'palabra '.repeat(40);
    const result = productDescription({ ...base, description: long }, '');
    expect(result.startsWith('palabra')).toBe(true);
    expect(result.length).toBeLessThanOrEqual(155);
});

it('el sitemap incluye productos y solo categorías con productos', () => {
    const xml = buildSitemap(
        'https://x.com',
        [base],
        [
            { id: 'c1', name: 'A', created_at: '' },
            { id: 'vacia', name: 'B', created_at: '' },
        ]
    );
    expect(xml).toContain('<loc>https://x.com/catalog/collar-p1</loc>');
    expect(xml).toContain('cat=c1');
    expect(xml).not.toContain('vacia');
});
