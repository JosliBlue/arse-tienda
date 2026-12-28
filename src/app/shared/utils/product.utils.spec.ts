import { Product, ProductVariant } from '@src/app/shared/interfaces/product.interface';
import {
    getDefaultVariant,
    getDiscountPercentage,
    getEffectivePrice,
    getProductPricing,
    isProductAvailable,
} from '@src/app/shared/utils/product.utils';

const variant = (data: Partial<ProductVariant> = {}): ProductVariant => ({
    id: 'v1',
    type: 'color',
    name: 'Rojo',
    price: null,
    discount_price: null,
    is_stock: false,
    stock_quantity: null,
    ...data,
});

const product = (data: Partial<Product> = {}): Product => ({
    id: 'p1',
    name: 'Collar',
    description: '',
    price: 10,
    discount_price: null,
    category_id: null,
    is_stock: false,
    stock_quantity: null,
    facebook_link: null,
    tags: [],
    is_active: true,
    images: [],
    created_at: '2026-01-01',
    ...data,
});

describe('disponibilidad', () => {
    it('está disponible si no se controla el stock', () => {
        expect(isProductAvailable(product())).toBe(true);
    });

    it('con control de stock, 0 y null cuentan como agotado', () => {
        expect(isProductAvailable(product({ is_stock: true, stock_quantity: 0 }))).toBe(false);
        expect(isProductAvailable(product({ is_stock: true, stock_quantity: null }))).toBe(false);
        expect(isProductAvailable(product({ is_stock: true, stock_quantity: 1 }))).toBe(true);
    });

    it('con variantes, basta con que una tenga stock', () => {
        const soldOut = variant({ id: 'a', is_stock: true, stock_quantity: 0 });
        const available = variant({ id: 'b' });
        expect(isProductAvailable(product({ variants: [soldOut] }))).toBe(false);
        expect(isProductAvailable(product({ variants: [soldOut, available] }))).toBe(true);
        expect(getDefaultVariant(product({ variants: [soldOut, available] }))?.id).toBe('b');
        expect(getDefaultVariant(product({ variants: [soldOut] }))?.id).toBe('a');
    });
});

describe('precios', () => {
    it('la variante sin precio hereda precio y descuento del producto', () => {
        const pricing = getProductPricing(product({ discount_price: 8, variants: [variant()] }));
        expect(pricing).toMatchObject({ price: 10, effectivePrice: 8, discountPercentage: 20 });
    });

    it('la variante con precio propio ignora el descuento del producto', () => {
        const item = product({ discount_price: 8, variants: [variant({ price: 12 })] });
        expect(getProductPricing(item)).toMatchObject({ effectivePrice: 12, hasDiscount: false });
    });

    it('un descuento igual o mayor al precio no es válido', () => {
        expect(getEffectivePrice(10, 10)).toBe(10);
        expect(getEffectivePrice(10, 15)).toBe(10);
        expect(getDiscountPercentage(0, 0)).toBe(0);
    });
});
