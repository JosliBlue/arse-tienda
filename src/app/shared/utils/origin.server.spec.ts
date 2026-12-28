import { publicOrigin } from '@src/app/shared/utils/origin.server';

describe('publicOrigin', () => {
    afterEach(() => vi.unstubAllEnvs());

    it('publica siempre con https aunque Netlify dé la dirección con http', () => {
        vi.stubEnv('URL', 'http://tienda.netlify.app');
        expect(publicOrigin('https://vista-previa.netlify.app/catalog')).toBe(
            'https://tienda.netlify.app'
        );
    });

    it('sin la variable de Netlify usa el dominio de la petición', () => {
        vi.stubEnv('URL', 'undefined');
        expect(publicOrigin('http://localhost:4200/catalog')).toBe('http://localhost:4200');
    });
});
