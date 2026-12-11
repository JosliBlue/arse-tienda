import { Product, ProductVariant } from '@src/app/shared/interfaces/product.interface';

/**
 * Regla única de stock para toda la tienda:
 * - Si no se controla stock (is_stock = false), siempre está disponible.
 * - Si se controla stock, necesita una cantidad mayor a 0 (null cuenta como 0).
 */
function hasStock(isStock: boolean, quantity: number | null): boolean {
    return !isStock || (quantity ?? 0) > 0;
}

export function isVariantAvailable(variant: ProductVariant): boolean {
    return hasStock(variant.is_stock, variant.stock_quantity);
}

export function isProductAvailable(product: Product): boolean {
    if (product.variants?.length) {
        return product.variants.some(isVariantAvailable);
    }
    return hasStock(product.is_stock, product.stock_quantity);
}

/** Primera variante con stock, o la primera variante si todas están agotadas. */
export function getDefaultVariant(product: Product): ProductVariant | null {
    const variants = product.variants ?? [];
    return variants.find(isVariantAvailable) ?? variants[0] ?? null;
}

export function getPrice(product: Product, variant: ProductVariant | null): number {
    return variant?.price ?? product.price;
}

/**
 * Si la variante tiene precio propio, solo cuenta su propio descuento.
 * Si usa el precio del producto, hereda también el descuento del producto.
 */
export function getDiscountPrice(product: Product, variant: ProductVariant | null): number | null {
    if (variant && variant.price !== null) {
        return variant.discount_price;
    }
    return variant?.discount_price ?? product.discount_price;
}

export function hasValidDiscount(price: number, discountPrice: number | null): boolean {
    return discountPrice !== null && discountPrice < price;
}
