import { Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { catchError, of } from 'rxjs';
import { Hero } from '@src/app/features/home/components/hero/hero';
import { Contact } from '@src/app/features/home/components/contact/contact';
import { CategoryShowcase } from '@src/app/features/home/components/category-showcase/category-showcase';
import { NewArrivals } from '@src/app/features/home/components/new-arrivals/new-arrivals';
import { ProductService } from '@src/app/shared/services/product.service';
import { CategoryService } from '@src/app/shared/services/category.service';
import { Product } from '@src/app/shared/interfaces/product.interface';
import { SeoService } from '@src/app/shared/services/seo.service';
import { SITE } from '@src/app/shared/config/site.config';
import { storeSchema } from '@src/app/shared/utils/schema.utils';
import { Category } from '@src/app/shared/interfaces/category.interface';

/** Resultado de una carga: undefined mientras carga, null si falló. */
type LoadResult<T> = T[] | null | undefined;

@Component({
    selector: 'app-home',
    imports: [Hero, Contact, CategoryShowcase, NewArrivals],
    templateUrl: './home.html',
})
export class Home {
    private readonly productService = inject(ProductService);
    private readonly categoryService = inject(CategoryService);

    private readonly seo = inject(SeoService);

    constructor() {
        this.seo.setPage({
            title: 'Joyas y accesorios en Ambato',
            description: SITE.description,
            path: '/',
            jsonLd: [storeSchema(this.seo.absoluteUrl(''))],
        });
    }

    // Se cargan una sola vez y se comparten entre las dos secciones.
    private readonly productsResult = toSignal<LoadResult<Product>>(
        this.productService.getActiveProducts().pipe(
            catchError((err) => {
                console.error('Error cargando productos', err);
                this.seo.preventCaching();
                return of(null);
            })
        )
    );

    private readonly categoriesResult = toSignal<LoadResult<Category>>(
        this.categoryService.getCategories().pipe(
            catchError((err) => {
                console.error('Error cargando categorías', err);
                this.seo.preventCaching();
                return of(null);
            })
        )
    );

    loading = computed(
        () => this.productsResult() === undefined || this.categoriesResult() === undefined
    );
    products = computed(() => this.productsResult() ?? []);
    categories = computed(() => this.categoriesResult() ?? []);
}
