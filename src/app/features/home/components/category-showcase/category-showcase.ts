import {
    Component,
    DestroyRef,
    ElementRef,
    TransferState,
    afterNextRender,
    computed,
    inject,
    input,
    makeStateKey,
    viewChild,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { Category } from '@src/app/shared/interfaces/category.interface';
import { Product } from '@src/app/shared/interfaces/product.interface';

interface CategoryCard {
    id: string;
    name: string;
    image: string | null;
}

/** Cada cuánto avanza solo el carrusel. */
const AUTO_SCROLL_MS = 3500;
/** Tiempo sin avanzar después de que el usuario lo mueve (dedo, flechas, foco). */
const RESUME_AFTER_MS = 4000;

/** El servidor elige el número al azar y el navegador lo reutiliza, para que la foto no cambie. */
const SEED_KEY = makeStateKey<number>('category-showcase-seed');

@Component({
    selector: 'app-category-showcase',
    imports: [RouterLink],
    templateUrl: './category-showcase.html',
    styleUrl: './category-showcase.css',
})
export class CategoryShowcase {
    categories = input.required<Category[]>();
    /** Productos activos, ya ordenados del más nuevo al más antiguo. */
    products = input.required<Product[]>();
    loading = input(false);

    private readonly destroyRef = inject(DestroyRef);
    private readonly track = viewChild<ElementRef<HTMLElement>>('track');

    /**
     * Producto elegido al azar para cada categoría sin foto propia (id categoría → id producto).
     * Se elige una vez por carga de página, así la foto no cambia con cada actualización.
     */
    private readonly randomProductByCategory = new Map<string, string>();
    private readonly seed = this.getSeed();

    /**
     * Foto de cada categoría: SIEMPRE la propia de la categoría si la tiene; si no, la primera
     * foto de un producto al azar de esa categoría; si no hay ninguno, se muestra un ícono.
     */
    cards = computed<CategoryCard[]>(() => {
        const products = this.products();
        const cards = this.categories().map((category) => ({
            id: category.id,
            name: category.name,
            image: category.image_url || this.randomProductImage(category.id, products),
        }));
        // Las que no tienen foto van al final.
        return [...cards.filter((c) => c.image), ...cards.filter((c) => !c.image)];
    });

    readonly skeletons = [1, 2, 3, 4];

    // Estado del avance automático.
    private hovering = false;
    private focusInside = false;
    private touching = false;
    private pausedUntil = 0;

    constructor() {
        // Solo en el navegador (afterNextRender no corre en el servidor).
        // La app es zoneless, así que un setInterval normal no dispara detección de cambios.
        afterNextRender(() => {
            const id = setInterval(() => this.autoAdvance(), AUTO_SCROLL_MS);
            this.destroyRef.onDestroy(() => clearInterval(id));
        });
    }

    onMouseEnter(): void {
        this.hovering = true;
    }

    onMouseLeave(): void {
        this.hovering = false;
    }

    onTouchStart(): void {
        this.touching = true;
    }

    onTouchEnd(): void {
        this.touching = false;
        this.pauseForAWhile();
    }

    onFocusIn(): void {
        this.focusInside = true;
    }

    onFocusOut(): void {
        this.focusInside = false;
    }

    /** Flechas de escritorio. */
    scrollStep(direction: 1 | -1): void {
        const el = this.track()?.nativeElement;
        if (!el) return;
        this.pauseForAWhile();
        const max = el.scrollWidth - el.clientWidth;
        if (direction === 1 && el.scrollLeft >= max - 4) {
            el.scrollTo({ left: 0, behavior: 'smooth' });
        } else if (direction === -1 && el.scrollLeft <= 4) {
            el.scrollTo({ left: max, behavior: 'smooth' });
        } else {
            el.scrollBy({ left: direction * this.stepSize(el), behavior: 'smooth' });
        }
    }

    private autoAdvance(): void {
        const el = this.track()?.nativeElement;
        if (!el || document.hidden) return;
        if (this.hovering || this.touching || this.focusInside) return;
        if (Date.now() < this.pausedUntil) return;
        if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

        const max = el.scrollWidth - el.clientWidth;
        if (max <= 4) return; // Todas caben: no hace falta moverlo.

        if (el.scrollLeft >= max - 4) {
            el.scrollTo({ left: 0, behavior: 'smooth' }); // Al final, vuelve al inicio.
        } else {
            el.scrollBy({ left: this.stepSize(el), behavior: 'smooth' });
        }
    }

    /** Ancho de una tarjeta más el espacio entre tarjetas. */
    private stepSize(el: HTMLElement): number {
        const first = el.children[0] as HTMLElement | undefined;
        if (!first) return el.clientWidth;
        const gap = parseFloat(getComputedStyle(el).columnGap) || 0;
        return first.getBoundingClientRect().width + gap;
    }

    private pauseForAWhile(): void {
        this.pausedUntil = Date.now() + RESUME_AFTER_MS;
    }

    private getSeed(): number {
        const transferState = inject(TransferState);
        const seed = transferState.get(SEED_KEY, Math.random());
        transferState.set(SEED_KEY, seed);
        return seed;
    }

    private randomProductImage(categoryId: string, products: Product[]): string | null {
        const candidates = products.filter(
            (p) => p.category_id === categoryId && p.images?.[0]?.url
        );
        if (candidates.length === 0) return null;

        // Reusa el elegido antes si sigue existiendo; si no, elige uno nuevo.
        const chosenId = this.randomProductByCategory.get(categoryId);
        let chosen = candidates.find((p) => p.id === chosenId);
        if (!chosen) {
            chosen = candidates[Math.floor(this.seed * candidates.length)];
            this.randomProductByCategory.set(categoryId, chosen.id);
        }
        return chosen.images[0].url;
    }
}
