/** Datos del negocio. Se usan en la página, en los metadatos y en los datos estructurados. */
export const SITE = {
    name: 'Arse Accesorios',
    description:
        'Joyas, accesorios, bolsas y regalos en Ambato, Ecuador. Descubre la colección de Arse Accesorios y haz tu pedido por WhatsApp.',
    phoneDisplay: '0993239185',
    /** Formato internacional sin "+", como lo pide wa.me. */
    phoneInternational: '593993239185',
    street: 'Av Bolivariana y marchena',
    locality: 'Ambato',
    country: 'EC',
    latitude: -1.25062,
    longitude: -78.618268,
    /** Imagen por defecto al compartir (1200x630). */
    socialImage: '/og-image.jpg',
    logo: '/ArseAccesorios.png',
} as const;

export function whatsappUrl(message: string): string {
    return `https://wa.me/${SITE.phoneInternational}?text=${encodeURIComponent(message)}`;
}
