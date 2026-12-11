import { Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { CurrencyPipe } from '@angular/common';
import { catchError, map, of, switchMap } from 'rxjs';
import { ProductService } from '@src/app/shared/services/product.service';
import { CategoryService } from '@src/app/shared/services/category.service';
import { CatalogFilterService } from '@src/app/shared/services/catalog-filter.service';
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
    getPrice,
    hasValidDiscount,
    isVariantAvailable,
} from '@src/app/shared/utils/product.utils';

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

    /** Filtros con los que se dejó el catálogo, para volver a él igual. */
    readonly lastCatalogParams = inject(CatalogFilterService).lastParams;

    product = signal<Product | null>(null);
    categoryName = signal('');
    selectedImageIndex = signal(0);
    selectedVariant = signal<ProductVariant | null>(null);
    loading = signal(true);

    private categories: Category[] = [];

    readonly variantTypeLabel: Record<ProductVariantType, string> = {
        color: 'Color',
        style: 'Estilo',
    };

    ngOnInit(): void {
        // Escucha cambios del :id y cancela la suscripción anterior (switchMap)
        // y todas al salir de la página (takeUntilDestroyed).
        this.route.paramMap
            .pipe(
                map((params) => params.get('id')),
                switchMap((id) => {
                    this.loading.set(true);
                    // Cada producto se abre desde arriba (el catálogo pudo quedar scrolleado).
                    window.scrollTo({ top: 0, behavior: 'instant' });
                    if (!id) return of(undefined);
                    return this.productService.getProductById(id).pipe(
                        catchError((err) => {
                            console.error('Error cargando el producto', err);
                            return of(undefined);
                        }),
                    );
                }),
                takeUntilDestroyed(this.destroyRef),
            )
            .subscribe((product) => this.setProduct(product ?? null));

        this.categoryService
            .getCategories()
            .pipe(
                catchError((err) => {
                    console.error('Error cargando categorías', err);
                    return of([]);
                }),
                takeUntilDestroyed(this.destroyRef),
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
        if (!product) return;

        // Mantener la variante elegida si el producto solo se actualizó en tiempo real.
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
