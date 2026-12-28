import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { SITE } from '@src/app/shared/config/site.config';
import { SeoService } from '@src/app/shared/services/seo.service';

@Component({
    selector: 'app-not-found',
    imports: [RouterLink],
    templateUrl: './not-found.html',
})
export class NotFound {
    constructor() {
        const seo = inject(SeoService);
        seo.setPage({
            title: 'Página no encontrada',
            description: SITE.description,
            path: '/',
            noindex: true,
        });
        seo.setStatus(404);
    }
}
