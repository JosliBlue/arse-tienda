import { Injectable, inject } from '@angular/core';
import { Observable, of } from 'rxjs';
import { Product } from '@src/app/shared/interfaces/product.interface';
import { DataCacheService } from '@src/app/shared/services/data-cache.service';
import { fetchCollection, fetchDocument } from '@src/app/shared/utils/firestore-rest';

const PRODUCTS_KEY = 'products';

@Injectable({ providedIn: 'root' })
export class ProductService {
    private readonly dataCache = inject(DataCacheService);

    /** Productos activos, del más nuevo al más antiguo. */
    getActiveProducts(): Observable<Product[]> {
        return this.dataCache.load(PRODUCTS_KEY, () => fetchCollection<Product>('products', true));
    }

    /** Devuelve null si el producto no existe o está inactivo; falla si no hay conexión. */
    getProductById(id: string): Observable<Product | null> {
        // En el navegador, si ya se cargó el catálogo no hace falta otra petición.
        const loaded = this.dataCache.isServer
            ? undefined
            : this.dataCache.peek<Product[]>(PRODUCTS_KEY)?.find((p) => p.id === id);
        if (loaded) return of(loaded);

        return this.dataCache.load(`product:${id}`, async () => {
            const product = await fetchDocument<Product>('products', id);
            return product?.is_active ? product : null;
        });
    }
}
