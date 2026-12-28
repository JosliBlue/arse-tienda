import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { Category } from '@src/app/shared/interfaces/category.interface';
import { DataCacheService } from '@src/app/shared/services/data-cache.service';
import { fetchCollection } from '@src/app/shared/utils/firestore-rest';

@Injectable({ providedIn: 'root' })
export class CategoryService {
    private readonly dataCache = inject(DataCacheService);

    getCategories(): Observable<Category[]> {
        return this.dataCache.load('categories', () => fetchCollection<Category>('categories'));
    }
}
