import { Component, DestroyRef, OnInit, inject, signal, computed } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Params, Router } from '@angular/router';
import { ProductService } from '@src/app/shared/services/product.service';
import { CategoryService } from '@src/app/shared/services/category.service';
import { CatalogFilterService } from '@src/app/shared/services/catalog-filter.service';
import { Product } from '@src/app/shared/interfaces/product.interface';
import { Category } from '@src/app/shared/interfaces/category.interface';
import { ProductCard } from '@src/app/features/catalog/components/product-card/product-card';
import { isProductAvailable } from '@src/app/shared/utils/product.utils';

@Component({
    selector: 'app-catalog',
    imports: [ProductCard],
    templateUrl: './catalog.html',
    styleUrl: './catalog.css',
})
export class Catalog implements OnInit {
    private readonly productService = inject(ProductService);
    private readonly categoryService = inject(CategoryService);
    private readonly destroyRef = inject(DestroyRef);
    private readonly route = inject(ActivatedRoute);
    private readonly router = inject(Router);
    private readonly catalogFilter = inject(CatalogFilterService);

    products = signal<Product[]>([]);
    categories = signal<Category[]>([]);
    selectedCategoryId = signal<string | null>(null);
    searchQuery = signal('');
    loading = signal(true);
    error = signal(false);

    filteredProducts = computed(() => {
        let result = this.products();
        const catId = this.selectedCategoryId();
        const query = this.searchQuery().toLowerCase().trim();

        if (catId) {
            result = result.filter((p) => p.category_id === catId);
        }

        if (query) {
            result = result.filter(
                (p) =>
                    p.name.toLowerCase().includes(query) ||
                    p.tags?.some((t) => t.toLowerCase().includes(query)),
            );
        }

        return result.filter(isProductAvailable);
    });

    ngOnInit(): void {
        // Los filtros viven en la URL (?cat=...&q=...) para que al volver atrás se conserven.
        this.route.queryParamMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((params) => {
            this.selectedCategoryId.set(params.get('cat'));
            this.searchQuery.set(params.get('q') ?? '');
            this.catalogFilter.lastParams.set(this.buildQueryParams());
        });

        this.productService
            .getActiveProducts()
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe({
                next: (products) => {
                    this.products.set(products);
                    this.error.set(false);
                    this.loading.set(false);
                },
                error: (err) => {
                    console.error('Error cargando productos', err);
                    this.error.set(true);
                    this.loading.set(false);
                },
            });

        this.categoryService
            .getCategories()
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe({
                next: (categories) => this.categories.set(categories),
                error: (err) => console.error('Error cargando categorías', err),
            });
    }

    selectCategory(categoryId: string | null): void {
        this.selectedCategoryId.set(categoryId);
        this.syncFiltersToUrl();
    }

    onSearch(event: Event): void {
        const value = (event.target as HTMLInputElement).value;
        this.searchQuery.set(value);
        this.syncFiltersToUrl();
    }

    getCategoryName(categoryId: string | null): string {
        if (!categoryId) return '';
        const cat = this.categories().find((c) => c.id === categoryId);
        return cat?.name ?? '';
    }

    private buildQueryParams(): Params {
        const params: Params = {};
        const cat = this.selectedCategoryId();
        // Sin trim: si no, al escribir un espacio el input lo borraría al releer la URL.
        const q = this.searchQuery();
        if (cat) params['cat'] = cat;
        if (q.trim()) params['q'] = q;
        return params;
    }

    private syncFiltersToUrl(): void {
        const params = this.buildQueryParams();
        this.catalogFilter.lastParams.set(params);
        this.router.navigate([], {
            relativeTo: this.route,
            queryParams: { cat: params['cat'] ?? null, q: params['q'] ?? null },
            replaceUrl: true,
        });
    }
}
