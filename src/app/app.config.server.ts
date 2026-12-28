import { ApplicationConfig, REQUEST, inject, mergeApplicationConfig } from '@angular/core';
import { provideServerRendering, withRoutes } from '@angular/ssr';
import { appConfig } from '@src/app/app.config';
import { serverRoutes } from '@src/app/app.routes.server';
import { SERVER_ORIGIN } from '@src/app/shared/services/seo.service';
import { publicOrigin } from '@src/app/shared/utils/origin.server';

const serverConfig: ApplicationConfig = {
    providers: [
        provideServerRendering(withRoutes(serverRoutes)),
        {
            provide: SERVER_ORIGIN,
            useFactory: () => publicOrigin(inject(REQUEST, { optional: true })?.url),
        },
    ],
};

export const config = mergeApplicationConfig(appConfig, serverConfig);
