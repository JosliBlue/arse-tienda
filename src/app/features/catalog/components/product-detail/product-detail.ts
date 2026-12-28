import { Component, DestroyRef, OnInit, PLATFORM_ID, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { CurrencyPipe, isPlatformBrowser } from '@angular/common';
import { BehaviorSubject, catchError, combineLatest, map, of, switchMap } from 'rxjs';
import { ProductService } from '@src/app/shared/services/product.service';
import { CategoryService } from '@src/app/shared/services/category.service';
import { CatalogFilterService } from '@src/app/shared/services/catalog-filter.service';
import { SeoService } from '@src/app/shared/services/seo.service';
import { SITE, whatsappUrl } from '@src/app/shared/config/site.config';
import { Category } from '@src/app/shared/interfaces/category.interface';
import {
    Product,
    ProductVariant,
    ProductVariantType,
} from '@src/app/shared/interfaces/product.interface';
import {
    getDefaultVariant,
    getDiscountPercentage,
    getDiscountPrice,
    getEffectivePrice,
    getPrice,
    hasValidDiscount,
    isVariantAvailable,
} from '@src/app/shared/utils/product.utils';
import { productIdFromSlug, productSlug } from '@src/app/shared/utils/product-url.utils';
import {
    breadcrumbSchema,
    productDescription,
    productSchema,
    socialImage,
} from '@src/app/shared/utils/schema.utils';

@Component({
    selector: 'app-product-detail',
    imports: [CurrencyPipe, RouterLink],
    templateUrl: './product-detail.html',
    styleUrl: './product-detail.css',
})
export class ProductDetail implements OnInit {
    private readonly route = inject(ActivatedRoute);
    private readonly productService = inject(ProductService);
    private readonly categoryService = inject(CategoryService);
    private readonly destroyRef = inject(DestroyRef);
    private readonly seo = inject(SeoService);
    private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
    private readonly retry$ = new BehaviorSubject<void>(undefined);

    /** Filtros con los que se dejó el catálogo, para volver a él igual. */
    readonly lastCatalogParams = inject(CatalogFilterService).lastParams;

    product = signal<Product | null>(null);
    categoryName = signal('');
    selectedImageIndex = signal(0);
    selectedVariant = signal<ProductVariant | null>(null);
    loading = signal(true);
    /** Falló la conexión (distinto de un producto que no existe). */
    error = signal(false);

    private categories: Category[] = [];

    readonly variantTypeLabel: Record<ProductVariantType, string> = {
        color: 'Color',
        style: 'Estilo',
    };

    ngOnInit(): void {
        // Escucha cambios del :id y cancela la suscripción anterior (switchMap)
        // y todas al salir de la página (takeUntilDestroyed).
        combineLatest([this.route.paramMap, this.retry$])
            .pipe(
                map(([params]) => productIdFromSlug(params.get('id') ?? '')),
                switchMap((id) => {
                    this.loading.set(true);
                    this.error.set(false);
                    // Cada producto se abre desde arriba (el catálogo pudo quedar scrolleado).
                    if (this.isBrowser) window.scrollTo({ top: 0, behavior: 'instant' });
                    if (!id) return of(null);
                    return this.productService.getProductById(id).pipe(
                        catchError((err) => {
                            console.error('Error cargando el producto', err);
                            this.error.set(true);
                            return of(null);
                        })
                    );
                }),
                takeUntilDestroyed(this.destroyRef)
            )
            .subscribe((product) => this.setProduct(product));

        this.categoryService
            .getCategories()
            .pipe(
                catchError((err) => {
                    console.error('Error cargando categorías', err);
                    this.seo.preventCaching();
                    return of([]);
                }),
                takeUntilDestroyed(this.destroyRef)
            )
            .subscribe((categories) => {
                this.categories = categories;
                this.updateCategoryName();
            });
    }

    private setProduct(product: Product | null): void {
        const previousId = this.product()?.id;
        this.product.set(product);
        this.loading.set(false);
        if (!product) {
            this.seo.setPage({
                title: this.error() ? 'No pudimos cargar el producto' : 'Producto no encontrado',
                description: SITE.description,
                path: '/catalog',
                noindex: !this.error(),
            });
            this.seo.setStatus(this.error() ? 503 : 404);
            return;
        }

        // Mantener la variante elegida si se volvió a cargar el mismo producto.
        const current = this.selectedVariant();
        const stillValid =
            previousId === product.id &&
            current &&
            product.variants?.find((v) => v.id === current.id && isVariantAvailable(v));
        this.selectedVariant.set(stillValid || getDefaultVariant(product));

        if (previousId !== product.id) this.selectedImageIndex.set(0);
        this.updateCategoryName();
    }

    private updateCategoryName(): void {
        const categoryId = this.product()?.category_id;
        const cat = this.categories.find((c) => c.id === categoryId);
        this.categoryName.set(cat?.name ?? '');
        this.updateSeo();
    }

    private updateSeo(): void {
        const product = this.product();
        if (!product) return;
        const path = `/catalog/${productSlug(product)}`;
        const image = product.images[0]?.url;
        this.seo.setPage({
            title: product.name,
            description: productDescription(product, this.categoryName()),
            path,
            type: 'product',
            image: image ? socialImage(image) : undefined,
            jsonLd: [
                productSchema(product, this.seo.absoluteUrl(path), this.categoryName()),
                breadcrumbSchema([
                    { name: 'Principal', url: this.seo.absoluteUrl('/') },
                    { name: 'Colección', url: this.seo.absoluteUrl('/catalog') },
                    { name: product.name, url: this.seo.absoluteUrl(path) },
                ]),
            ],
        });
    }

    retry(): void {
        this.retry$.next();
    }

    /** Chat de WhatsApp con el producto y la variante elegida ya escritos. */
    get whatsappLink(): string {
        const product = this.product();
        if (!product) return '';
        const variant = this.selectedVariant();
        const price = getEffectivePrice(this.currentPrice, this.currentDiscountPrice).toFixed(2);
        const url = this.seo.absoluteUrl(`/catalog/${productSlug(product)}`);
        return whatsappUrl(
            `Hola, me interesa este producto: ${product.name}` +
                `${variant ? ` (${variant.name})` : ''} - $${price}\n${url}`
        );
    }

    selectImage(index: number): void {
        this.selectedImageIndex.set(index);
    }

    selectVariant(variant: ProductVariant): void {
        if (this.isVariantOutOfStock(variant)) return;
        this.selectedVariant.set(variant);
    }

    isVariantOutOfStock(variant: ProductVariant): boolean {
        return !isVariantAvailable(variant);
    }

    get variantsByType(): Array<{ type: ProductVariantType; variants: ProductVariant[] }> {
        const variants = this.product()?.variants ?? [];
        return (['color', 'style'] as ProductVariantType[])
            .map((type) => ({
                type,
                variants: variants.filter((variant) => variant.type === type),
            }))
            .filter((group) => group.variants.length > 0);
    }

    get currentPrice(): number {
        const p = this.product();
        return p ? getPrice(p, this.selectedVariant()) : 0;
    }

    get currentDiscountPrice(): number | null {
        const p = this.product();
        return p ? getDiscountPrice(p, this.selectedVariant()) : null;
    }

    get currentStockControlled(): boolean {
        const variant = this.selectedVariant();
        return variant ? variant.is_stock : (this.product()?.is_stock ?? false);
    }

    get currentStockQuantity(): number | null {
        const variant = this.selectedVariant();
        return variant ? variant.stock_quantity : (this.product()?.stock_quantity ?? null);
    }

    get hasDiscount(): boolean {
        return hasValidDiscount(this.currentPrice, this.currentDiscountPrice);
    }

    get isOutOfStock(): boolean {
        // Misma regla que el catálogo: con control de stock, null cuenta como 0.
        return this.currentStockControlled && (this.currentStockQuantity ?? 0) <= 0;
    }

    get discountPercentage(): number {
        return getDiscountPercentage(this.currentPrice, this.currentDiscountPrice);
    }
}
