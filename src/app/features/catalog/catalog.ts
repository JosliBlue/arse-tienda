import { Component, DestroyRef, OnInit, inject, signal, computed } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Params, Router } from '@angular/router';
import { ProductService } from '@src/app/shared/services/product.service';
import { CategoryService } from '@src/app/shared/services/category.service';
import { CatalogFilterService } from '@src/app/shared/services/catalog-filter.service';
import { Product } from '@src/app/shared/interfaces/product.interface';
import { Category } from '@src/app/shared/interfaces/category.interface';
import { ProductCard } from '@src/app/features/catalog/components/product-card/product-card';
import { Pagination } from '@src/app/features/catalog/components/pagination/pagination';
import { isProductAvailable } from '@src/app/shared/utils/product.utils';

@Component({
    selector: 'app-catalog',
    imports: [ProductCard, Pagination],
    templateUrl: './catalog.html',
    styleUrl: './catalog.css',
})
export class Catalog implements OnInit {
    readonly pageSize = 18;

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
    /** Página pedida en la URL (entero >= 1); se ajusta al rango real en currentPage. */
    page = signal(1);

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

    totalPages = computed(() =>
        Math.max(1, Math.ceil(this.filteredProducts().length / this.pageSize)),
    );

    currentPage = computed(() => Math.min(this.page(), this.totalPages()));

    paginatedProducts = computed(() => {
        const start = (this.currentPage() - 1) * this.pageSize;
        return this.filteredProducts().slice(start, start + this.pageSize);
    });

    ngOnInit(): void {
        // Los filtros viven en la URL (?cat=...&q=...&page=...) para que al volver atrás se conserven.
        this.route.queryParamMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((params) => {
            this.selectedCategoryId.set(params.get('cat'));
            this.searchQuery.set(params.get('q') ?? '');
            this.page.set(this.parsePage(params.get('page')));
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
        this.page.set(1);
        this.syncFiltersToUrl();
    }

    onSearch(event: Event): void {
        const value = (event.target as HTMLInputElement).value;
        this.searchQuery.set(value);
        this.page.set(1);
        this.syncFiltersToUrl();
    }

    goToPage(page: number): void {
        this.page.set(page);
        this.syncFiltersToUrl();
        window.scrollTo({ top: 0, behavior: 'smooth' });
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
        if (this.page() > 1) params['page'] = this.page();
        return params;
    }

    private syncFiltersToUrl(): void {
        const params = this.buildQueryParams();
        this.catalogFilter.lastParams.set(params);
        this.router.navigate([], {
            relativeTo: this.route,
            queryParams: {
                cat: params['cat'] ?? null,
                q: params['q'] ?? null,
                page: params['page'] ?? null,
            },
            replaceUrl: true,
        });
    }

    /** Valores inválidos (texto, 0, negativos, decimales) cuentan como página 1. */
    private parsePage(value: string | null): number {
        const page = Number(value);
        return Number.isInteger(page) && page > 0 ? page : 1;
    }
}
