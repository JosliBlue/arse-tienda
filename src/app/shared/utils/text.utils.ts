/** Minúsculas y sin tildes: "Corazón" → "corazon", "Pañuelo" → "panuelo". */
export function normalizeText(text: string): string {
    return text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();
}

/** true si el texto contiene todas las palabras de la búsqueda, en cualquier orden. */
export function matchesSearch(normalizedText: string, query: string): boolean {
    return normalizeText(query)
        .split(/\s+/)
        .every((word) => normalizedText.includes(word));
}

/** "Pulsera Hello Kitty ✨🩷" → "pulsera-hello-kitty" */
export function slugify(text: string): string {
    return normalizeText(text)
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '');
}

/** Recorta por palabra completa para las descripciones de los buscadores. */
export function truncate(text: string, maxLength: number): string {
    const clean = text.replace(/\s+/g, ' ').trim();
    if (clean.length <= maxLength) return clean;
    const cut = clean.slice(0, maxLength - 1);
    const lastSpace = cut.lastIndexOf(' ');
    return `${cut.slice(0, lastSpace > 0 ? lastSpace : cut.length)}…`;
}
