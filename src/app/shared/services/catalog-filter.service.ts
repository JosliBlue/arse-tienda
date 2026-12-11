import { Injectable, signal } from '@angular/core';
import { Params } from '@angular/router';

/** Recuerda los últimos filtros y el scroll del catálogo para poder volver a él igual. */
@Injectable({ providedIn: 'root' })
export class CatalogFilterService {
    readonly lastParams = signal<Params>({});

    private savedScroll: { key: string; y: number } | null = null;

    /** key identifica los filtros con los que se dejó el catálogo. */
    saveScroll(key: string, y: number): void {
        this.savedScroll = { key, y };
    }

    /** Devuelve la posición guardada si es de los mismos filtros, y la olvida. */
    takeScroll(key: string): number | null {
        const saved = this.savedScroll;
        this.savedScroll = null;
        return saved && saved.key === key ? saved.y : null;
    }
}
