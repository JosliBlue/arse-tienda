import { productIdFromSlug, productSlug } from '@src/app/shared/utils/product-url.utils';
import { matchesSearch, normalizeText, slugify, truncate } from '@src/app/shared/utils/text.utils';

describe('búsqueda', () => {
    const text = normalizeText('Pulsera Hello Kitty ✨ Corazón pañuelo Joyeria');

    it('ignora tildes, eñes y mayúsculas en ambos lados', () => {
        for (const query of ['corazon', 'CORAZÓN', 'panuelo', 'Pañuelo', 'joyería']) {
            expect(matchesSearch(text, query), query).toBe(true);
        }
    });

    it('encuentra palabras sueltas en cualquier orden, pero exige todas', () => {
        expect(matchesSearch(text, '  kitty   pulsera ')).toBe(true);
        expect(matchesSearch(text, 'pulsera marvel')).toBe(false);
    });
});

describe('URL de producto', () => {
    it('usa el nombre y permite recuperar el id', () => {
        const slug = productSlug({ id: '01c76e3a', name: 'Collar Concha & Perla 🩷' });
        expect(slug).toBe('collar-concha-perla-01c76e3a');
        expect(productIdFromSlug(slug)).toBe('01c76e3a');
    });

    it('acepta los enlaces antiguos y los nombres sin letras', () => {
        expect(productIdFromSlug('01c76e3a')).toBe('01c76e3a');
        expect(productSlug({ id: 'abc', name: '✨' })).toBe('abc');
        expect(slugify('  ¡Niña!  ')).toBe('nina');
    });
});

it('truncate corta por palabra completa', () => {
    expect(truncate('uno dos  tres', 20)).toBe('uno dos tres');
    expect(truncate('uno dos tres', 10)).toBe('uno dos…');
});
