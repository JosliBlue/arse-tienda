import {
    Component,
    DestroyRef,
    ElementRef,
    Injector,
    OnInit,
    PLATFORM_ID,
    afterNextRender,
    computed,
    effect,
    inject,
    signal,
    viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { DOCUMENT, NgTemplateOutlet, isPlatformBrowser } from '@angular/common';
import { ActivatedRoute, NavigationStart, Params, Router } from '@angular/router';
import { Subscription, filter } from 'rxjs';
import { ProductService } from '@src/app/shared/services/product.service';
import { CategoryService } from '@src/app/shared/services/category.service';
import { CatalogFilterService } from '@src/app/shared/services/catalog-filter.service';
import { SeoService } from '@src/app/shared/services/seo.service';
import { Product } from '@src/app/shared/interfaces/product.interface';
import { Category } from '@src/app/shared/interfaces/category.interface';
import { ProductCard } from '@src/app/features/catalog/components/product-card/product-card';
import { Pagination } from '@src/app/features/catalog/components/pagination/pagination';
import {
    ProductPricing,
    getProductPricing,
    isProductAvailable,
} from '@src/app/shared/utils/product.utils';
import { matchesSearch, normalizeText } from '@src/app/shared/utils/text.utils';
import { SITE } from '@src/app/shared/config/site.config';

export type SortOption = 'newest' | 'price-asc' | 'price-desc';

interface PricedProduct {
    product: Product;
    pricing: ProductPricing;
    /** Nombre, etiquetas y categoría, sin tildes ni mayúsculas. */
    searchText: string;
}

const SORT_OPTIONS: Array<{ value: SortOption; label: string }> = [
    { value: 'newest', label: 'Recién llegados' },
    { value: 'price-asc', label: 'Precio: menor a mayor' },
    { value: 'price-desc', label: 'Precio: mayor a menor' },
];

@Component({
    selector: 'app-catalog',
    imports: [ProductCard, Pagination, NgTemplateOutlet],
    templateUrl: './catalog.html',
    styleUrl: './catalog.css',
    host: {
        '(document:keydown.escape)': 'closeFilters()',
        '(window:resize)': 'onResize()',
    },
})
export class Catalog implements OnInit {
    readonly pageSize = 18;
    readonly sortOptions = SORT_OPTIONS;

    private readonly productService = inject(ProductService);
    private readonly categoryService = inject(CategoryService);
    private readonly destroyRef = inject(DestroyRef);
    private readonly route = inject(ActivatedRoute);
    private readonly router = inject(Router);
    private readonly catalogFilter = inject(CatalogFilterService);
    private readonly injector = inject(Injector);
    private readonly seo = inject(SeoService);
    private readonly document = inject(DOCUMENT);
    private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
    private productsSubscription?: Subscription;

    private readonly filterPanel = viewChild<ElementRef<HTMLElement>>('filterPanel');
    private readonly filterButton = viewChild<ElementRef<HTMLElement>>('filterButton');

    products = signal<Product[]>([]);
    categories = signal<Category[]>([]);
    selectedCategoryId = signal<string | null>(null);
    searchQuery = signal('');
    sort = signal<SortOption>('newest');
    loading = signal(true);
    error = signal(false);
    /** Página pedida en la URL (entero >= 1); se ajusta al rango real en currentPage. */
    page = signal(1);
    /** Panel de filtros en celular. */
    filtersOpen = signal(false);

    /** Precio calculado una sola vez por producto (el mismo que muestra la tarjeta). */
    private readonly pricedProducts = computed<PricedProduct[]>(() =>
        this.products().map((product) => ({
            product,
            pricing: getProductPricing(product),
            searchText: normalizeText(
                [
                    product.name,
                    ...(product.tags ?? []),
                    this.getCategoryName(product.category_id),
                ].join(' ')
            ),
        }))
    );

    filteredProducts = computed(() => {
        const catId = this.selectedCategoryId();
        const query = this.searchQuery().trim();

        const result = this.pricedProducts().filter(({ product, searchText }) => {
            if (!isProductAvailable(product)) return false;
            if (catId && product.category_id !== catId) return false;
            return !query || matchesSearch(searchText, query);
        });

        // ProductService ya entrega los productos por created_at desc ("Recién llegados").
        // sort() es estable, así que los empates conservan ese orden.
        switch (this.sort()) {
            case 'price-asc':
                result.sort((a, b) => a.pricing.effectivePrice - b.pricing.effectivePrice);
                break;
            case 'price-desc':
                result.sort((a, b) => b.pricing.effectivePrice - a.pricing.effectivePrice);
                break;
        }

        return result.map(({ product }) => product);
    });

    totalPages = computed(() =>
        Math.max(1, Math.ceil(this.filteredProducts().length / this.pageSize))
    );

    currentPage = computed(() => Math.min(this.page(), this.totalPages()));

    paginatedProducts = computed(() => {
        const start = (this.currentPage() - 1) * this.pageSize;
        return this.filteredProducts().slice(start, start + this.pageSize);
    });

    /** Filtros del panel (sin contar la búsqueda), para el contador del botón "Filtrar". */
    activeFilterCount = computed(
        () => (this.selectedCategoryId() ? 1 : 0) + (this.sort() !== 'newest' ? 1 : 0)
    );

    hasActiveFilters = computed(
        () => this.activeFilterCount() > 0 || this.searchQuery().trim() !== ''
    );

    selectedCategoryName = computed(() => this.getCategoryName(this.selectedCategoryId()));

    /**
     * Solo se recupera el scroll al volver con "atrás" del navegador o con los enlaces del
     * detalle ("Colección" / "Volver al catálogo"). Desde el header se entra arriba del todo.
     */
    private restoreScroll = (() => {
        const nav = this.router.currentNavigation();
        return nav?.trigger === 'popstate' || !!nav?.extras.state?.['restoreScroll'];
    })();

    constructor() {
        // Guarda dónde estaba el usuario al empezar cualquier navegación (p. ej. a un producto).
        // Se hace en NavigationStart porque al destruir el componente la página ya se encogió
        // y window.scrollY vale 0.
        this.router.events
            .pipe(
                filter((event) => event instanceof NavigationStart),
                takeUntilDestroyed()
            )
            .subscribe(() => this.catalogFilter.saveScroll(this.scrollKey(), window.scrollY));

        // Bloquea el scroll de la página mientras el panel de filtros está abierto.
        effect(() => {
            this.document.body.style.overflow = this.filtersOpen() ? 'hidden' : '';
        });
        this.destroyRef.onDestroy(() => (this.document.body.style.overflow = ''));

        effect(() => this.updateSeo());
    }

    ngOnInit(): void {
        if (this.isBrowser && !this.restoreScroll) window.scrollTo({ top: 0, behavior: 'instant' });

        // Los filtros viven en la URL para que al volver atrás se conserven.
        this.route.queryParamMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((params) => {
            this.selectedCategoryId.set(params.get('cat'));
            this.searchQuery.set(params.get('q') ?? '');
            this.sort.set(this.parseSort(params.get('sort')));
            const page = this.parsePage(params.get('page'));
            const pageChanged = page !== this.page();
            this.page.set(page);
            // Al cambiar de página con los enlaces de la paginación (no en la carga inicial).
            if (this.isBrowser && pageChanged && !this.loading()) {
                window.scrollTo({ top: 0, behavior: 'smooth' });
            }
            this.catalogFilter.lastParams.set(this.buildQueryParams());
        });

        this.loadProducts();

        this.categoryService
            .getCategories()
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe({
                next: (categories) => this.categories.set(categories),
                error: (err) => {
                    console.error('Error cargando categorías', err);
                    this.seo.preventCaching();
                },
            });
    }

    /** También lo usa el botón "Reintentar". */
    loadProducts(): void {
        this.loading.set(true);
        this.error.set(false);
        this.productsSubscription?.unsubscribe();
        this.productsSubscription = this.productService
            .getActiveProducts()
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe({
                next: (products) => {
                    this.products.set(products);
                    this.loading.set(false);
                    this.restoreScrollOnce();
                },
                error: (err) => {
                    console.error('Error cargando productos', err);
                    this.error.set(true);
                    this.seo.setStatus(503);
                    this.loading.set(false);
                },
            });
    }

    selectCategory(categoryId: string | null): void {
        this.selectedCategoryId.set(categoryId);
        this.onFiltersChanged();
    }

    onSearch(event: Event): void {
        this.searchQuery.set((event.target as HTMLInputElement).value);
        this.onFiltersChanged();
    }

    onCategorySelect(event: Event): void {
        this.selectCategory((event.target as HTMLSelectElement).value || null);
    }

    onSortChange(event: Event): void {
        this.sort.set(this.parseSort((event.target as HTMLSelectElement).value));
        this.onFiltersChanged();
    }

    clearFilters(): void {
        this.selectedCategoryId.set(null);
        this.searchQuery.set('');
        this.sort.set('newest');
        this.onFiltersChanged();
    }

    openFilters(): void {
        this.filtersOpen.set(true);
        // Espera a que el panel deje de estar inert para poder enfocarlo.
        afterNextRender(() => this.filterPanel()?.nativeElement.focus(), {
            injector: this.injector,
        });
    }

    closeFilters(): void {
        if (!this.filtersOpen()) return;
        this.filtersOpen.set(false);
        this.filterButton()?.nativeElement.focus();
    }

    onResize(): void {
        // El panel solo existe en celular; si la ventana crece, se cierra.
        if (this.filtersOpen() && window.matchMedia('(min-width: 768px)').matches) {
            this.filtersOpen.set(false);
        }
    }

    /** Mismo estilo que los chips de categoría. */
    chipClass(active: boolean): string {
        return active
            ? 'text-white shadow-md'
            : 'bg-white text-gray-600 border border-gray-300 hover:border-gray-400';
    }

    getCategoryName(categoryId: string | null): string {
        if (!categoryId) return '';
        const cat = this.categories().find((c) => c.id === categoryId);
        return cat?.name ?? '';
    }

    /**
     * Los productos pueden llegar después de navegar, así que el scroll se recupera
     * cuando ya están pintados (si se hiciera antes, la página aún no tendría altura).
     */
    private restoreScrollOnce(): void {
        if (!this.restoreScroll) return;
        this.restoreScroll = false;
        const y = this.catalogFilter.takeScroll(this.scrollKey());
        if (y === null) return;
        afterNextRender(() => window.scrollTo({ top: y, behavior: 'instant' }), {
            injector: this.injector,
        });
    }

    private updateSeo(): void {
        const category = this.selectedCategoryName();
        const page = this.currentPage();
        const pageSuffix = page > 1 ? ` - Página ${page}` : '';

        // El orden no crea una página distinta para los buscadores; la búsqueda no se indexa.
        const params = new URLSearchParams();
        if (category) params.set('cat', this.selectedCategoryId()!);
        if (page > 1) params.set('page', String(page));
        const query = params.toString();

        this.seo.setPage({
            title: `${category || 'Colección de joyas y accesorios'}${pageSuffix}`,
            description: category
                ? `${category} en ${SITE.name}, Ambato. Mira precios y modelos disponibles y pide por WhatsApp.${pageSuffix}`
                : `Toda la colección de ${SITE.name}: collares, pulseras, anillos, bolsas y más. Mira precios y pide por WhatsApp.${pageSuffix}`,
            path: `/catalog${query ? `?${query}` : ''}`,
            noindex: this.searchQuery().trim() !== '',
        });
    }

    private scrollKey(): string {
        return JSON.stringify(this.buildQueryParams());
    }

    /** Cualquier cambio de filtro u orden vuelve a la página 1. */
    private onFiltersChanged(): void {
        this.page.set(1);
        this.syncFiltersToUrl();
    }

    private buildQueryParams(): Params {
        const params: Params = {};
        const cat = this.selectedCategoryId();
        // Sin trim: si no, al escribir un espacio el input lo borraría al releer la URL.
        const q = this.searchQuery();
        if (cat) params['cat'] = cat;
        if (q.trim()) params['q'] = q;
        if (this.sort() !== 'newest') params['sort'] = this.sort();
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
                sort: params['sort'] ?? null,
                page: params['page'] ?? null,
            },
            replaceUrl: true,
        });
    }

    private parseSort(value: string | null): SortOption {
        return SORT_OPTIONS.find((o) => o.value === value)?.value ?? 'newest';
    }

    /** Valores inválidos (texto, 0, negativos, decimales) cuentan como página 1. */
    private parsePage(value: string | null): number {
        const page = Number(value);
        return Number.isInteger(page) && page > 0 ? page : 1;
    }
}
