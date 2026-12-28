import { RenderMode, ServerRoute } from '@angular/ssr';

/** Todo se genera al pedirlo: precios y stock cambian sin volver a publicar el sitio. */
export const serverRoutes: ServerRoute[] = [{ path: '**', renderMode: RenderMode.Server }];
