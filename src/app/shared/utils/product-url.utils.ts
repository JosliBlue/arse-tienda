import { Product } from '@src/app/shared/interfaces/product.interface';
import { slugify } from '@src/app/shared/utils/text.utils';

/** Parte final de la URL: "nombre-del-producto-ID". */
export function productSlug(product: Pick<Product, 'id' | 'name'>): string {
    const name = slugify(product.name);
    return name ? `${name}-${product.id}` : product.id;
}

/** El id va siempre después del último guion; así los enlaces antiguos (solo id) siguen valiendo. */
export function productIdFromSlug(slug: string): string {
    return slug.slice(slug.lastIndexOf('-') + 1);
}
