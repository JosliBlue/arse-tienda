import { Component, computed, input } from '@angular/core';
import { Params, RouterLink } from '@angular/router';

type PageItem = number | 'ellipsis';

@Component({
    selector: 'app-pagination',
    imports: [RouterLink],
    templateUrl: './pagination.html',
})
export class Pagination {
    currentPage = input.required<number>();
    totalPages = input.required<number>();

    /** Ej.: 1 2 3 … 9  |  1 … 4 5 6 … 9  |  1 … 7 8 9 */
    pages = computed<PageItem[]>(() => {
        const total = this.totalPages();
        const current = this.currentPage();

        // Ventana de 3 páginas alrededor de la actual (pegada a los extremos).
        const start = Math.max(1, Math.min(current - 1, total - 2));
        const end = Math.min(total, Math.max(current + 1, 3));

        const numbers = new Set<number>([1, total]);
        for (let page = start; page <= end; page++) numbers.add(page);

        const sorted = [...numbers].sort((a, b) => a - b);
        const items: PageItem[] = [];
        sorted.forEach((page, i) => {
            const previous = sorted[i - 1];
            if (previous !== undefined && page - previous === 2) {
                items.push(previous + 1); // Hueco de una sola página: se muestra el número.
            } else if (previous !== undefined && page - previous > 2) {
                items.push('ellipsis');
            }
            items.push(page);
        });
        return items;
    });

    /** Son enlaces reales para que los buscadores lleguen a todas las páginas. */
    pageParams(page: number): Params {
        return { page: page > 1 ? page : null };
    }
}
