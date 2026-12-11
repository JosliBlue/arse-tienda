import { Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ProductCard } from '@src/app/features/catalog/components/product-card/product-card';
import { Category } from '@src/app/shared/interfaces/category.interface';
import { Product } from '@src/app/shared/interfaces/product.interface';
import { isProductAvailable } from '@src/app/shared/utils/product.utils';

@Component({
    selector: 'app-new-arrivals',
    imports: [RouterLink, ProductCard],
    templateUrl: './new-arrivals.html',
    styleUrl: './new-arrivals.css',
})
export class NewArrivals {
    categories = input.required<Category[]>();
    /** Productos activos, ya ordenados del más nuevo al más antiguo (created_at desc). */
    products = input.required<Product[]>();
    loading = input(false);

    /** Una sola fila: 4 productos. */
    readonly limit = 4;
    readonly skeletons = [1, 2, 3, 4];

    newest = computed(() => this.products().filter(isProductAvailable).slice(0, this.limit));

    private readonly categoryNames = computed(
        () => new Map(this.categories().map((c) => [c.id, c.name])),
    );

    getCategoryName(categoryId: string | null): string {
        return categoryId ? (this.categoryNames().get(categoryId) ?? '') : '';
    }
}
