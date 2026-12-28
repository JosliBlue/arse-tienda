import { Routes } from '@angular/router';

export const routes: Routes = [
    {
        path: '',
        loadComponent: () => import('@src/app/features/home/home').then((m) => m.Home),
    },
    {
        path: 'catalog',
        loadComponent: () => import('@src/app/features/catalog/catalog').then((m) => m.Catalog),
    },
    {
        path: 'catalog/:id',
        loadComponent: () =>
            import('@src/app/features/catalog/components/product-detail/product-detail').then(
                (m) => m.ProductDetail
            ),
    },
    {
        path: '**',
        loadComponent: () =>
            import('@src/app/features/not-found/not-found').then((m) => m.NotFound),
    },
];
