import { Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Product } from '@src/app/shared/interfaces/product.interface';
import { CurrencyPipe } from '@angular/common';
import {
    getDefaultVariant,
    getDiscountPrice,
    getPrice,
    hasValidDiscount,
    isProductAvailable,
} from '@src/app/shared/utils/product.utils';
import { productSlug } from '@src/app/shared/utils/product-url.utils';

@Component({
    selector: 'app-product-card',
    imports: [RouterLink, CurrencyPipe],
    templateUrl: './product-card.html',
    styleUrl: './product-card.css',
})
export class ProductCard {
    product = input.required<Product>();
    categoryName = input<string>('');

    get slug(): string {
        return productSlug(this.product());
    }

    get currentVariant() {
        return getDefaultVariant(this.product());
    }

    get currentVariantType(): string {
        return this.currentVariant?.type === 'color' ? 'Color' : 'Estilo';
    }

    get shouldShowVariantLabel(): boolean {
        const firstVariant = this.product().variants?.[0];
        return !!this.currentVariant && this.currentVariant.id !== firstVariant?.id;
    }

    get currentPrice(): number {
        return getPrice(this.product(), this.currentVariant);
    }

    get currentDiscountPrice(): number | null {
        return getDiscountPrice(this.product(), this.currentVariant);
    }

    get isOutOfStock(): boolean {
        return !isProductAvailable(this.product());
    }

    get hasDiscount(): boolean {
        return hasValidDiscount(this.currentPrice, this.currentDiscountPrice);
    }
}
