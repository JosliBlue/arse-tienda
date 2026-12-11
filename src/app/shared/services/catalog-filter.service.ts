import { Injectable, signal } from '@angular/core';
import { Params } from '@angular/router';

/** Recuerda los últimos filtros del catálogo para poder volver a él con ellos. */
@Injectable({ providedIn: 'root' })
export class CatalogFilterService {
    readonly lastParams = signal<Params>({});
}
