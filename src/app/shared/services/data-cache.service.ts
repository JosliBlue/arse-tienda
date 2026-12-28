import {
    Injectable,
    PLATFORM_ID,
    PendingTasks,
    TransferState,
    inject,
    makeStateKey,
} from '@angular/core';
import { isPlatformServer } from '@angular/common';
import { Observable, from, of } from 'rxjs';

interface CacheEntry {
    value: unknown;
    expiresAt: number;
}

const BROWSER_TTL_MS = 5 * 60_000;
const SERVER_TTL_MS = 60_000;

/** En el servidor se comparte entre visitas. Solo guarda datos públicos del catálogo. */
const serverCache = new Map<string, CacheEntry>();

/**
 * Evita pedir lo mismo dos veces: guarda las respuestas en memoria y reutiliza en el navegador
 * los datos que el servidor ya usó para generar la página.
 */
@Injectable({ providedIn: 'root' })
export class DataCacheService {
    private readonly transferState = inject(TransferState);
    private readonly pendingTasks = inject(PendingTasks);
    readonly isServer = isPlatformServer(inject(PLATFORM_ID));
    private readonly cache = this.isServer ? serverCache : new Map<string, CacheEntry>();
    private readonly inFlight = new Map<string, Promise<unknown>>();

    /** Emite al instante si ya hay datos; si no, los pide. Los errores no se guardan. */
    load<T>(key: string, fetcher: () => Promise<T>): Observable<T> {
        const cached = this.peek<T>(key);
        if (cached !== undefined) {
            if (this.isServer) this.transferState.set(makeStateKey<T>(key), cached);
            return of(cached);
        }

        const existing = this.inFlight.get(key) as Promise<T> | undefined;
        if (existing) return from(existing);

        const request = fetcher().then((value) => {
            this.store(key, value);
            if (this.isServer) this.transferState.set(makeStateKey<T>(key), value);
            return value;
        });
        this.inFlight.set(key, request);

        // El servidor espera a que termine la tarea antes de enviar el HTML. El setTimeout da
        // tiempo a que los componentes reciban el dato.
        const done = this.pendingTasks.add();
        const finish = () => {
            this.inFlight.delete(key);
            setTimeout(done);
        };
        request.then(finish, finish);
        return from(request);
    }

    /** Dato vigente ya cargado, o undefined. */
    peek<T>(key: string): T | undefined {
        const stateKey = makeStateKey<T>(key);
        if (!this.isServer && this.transferState.hasKey(stateKey)) {
            const value = this.transferState.get(stateKey, undefined as T);
            this.transferState.remove(stateKey);
            this.store(key, value);
        }
        const entry = this.cache.get(key);
        return entry && entry.expiresAt > Date.now() ? (entry.value as T) : undefined;
    }

    private store(key: string, value: unknown): void {
        // En el servidor no se guardan los "no existe": cualquiera podría llenar la memoria
        // pidiendo productos inventados.
        if (this.isServer && value === null) return;
        const ttl = this.isServer ? SERVER_TTL_MS : BROWSER_TTL_MS;
        this.cache.set(key, { value, expiresAt: Date.now() + ttl });
    }
}
