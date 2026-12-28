import { fetchCollection, fetchDocument } from '@src/app/shared/utils/firestore-rest';

const doc = (id: string, createdAt: string) => ({
    document: {
        name: `projects/x/databases/(default)/documents/products/${id}`,
        fields: {
            created_at: { stringValue: createdAt },
            price: { integerValue: '5' },
            discount_price: { nullValue: null },
            is_active: { booleanValue: false },
            tags: { arrayValue: { values: [{ stringValue: 'mar' }] } },
            images: { arrayValue: {} },
            variants: {
                arrayValue: {
                    values: [{ mapValue: { fields: { price: { doubleValue: 2.5 } } } }],
                },
            },
        },
    },
});

const mockFetch = (body: unknown, status = 200) =>
    vi.stubGlobal(
        'fetch',
        vi.fn(async () => new Response(JSON.stringify(body), { status }))
    );

describe('firestore-rest', () => {
    afterEach(() => vi.unstubAllGlobals());

    it('convierte los tipos de Firestore y ordena del más nuevo al más antiguo', async () => {
        mockFetch([doc('viejo', '2026-01-01'), doc('nuevo', '2026-02-01'), { readTime: 'x' }]);
        const result = await fetchCollection<{ id: string; created_at: string }>('products');
        expect(result.map((item) => item.id)).toEqual(['nuevo', 'viejo']);
        expect(result[0]).toEqual({
            id: 'nuevo',
            created_at: '2026-02-01',
            price: 5,
            discount_price: null,
            is_active: false,
            tags: ['mar'],
            images: [],
            variants: [{ price: 2.5 }],
        });
    });

    it('distingue "no existe" de un fallo', async () => {
        mockFetch({}, 404);
        await expect(fetchDocument('products', 'x')).resolves.toBeNull();
        mockFetch({}, 500);
        await expect(fetchDocument('products', 'x')).rejects.toThrow('500');
        await expect(fetchCollection('products')).rejects.toThrow('500');
    });
});
