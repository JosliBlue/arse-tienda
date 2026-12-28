/**
 * Lectura de Firestore por su API REST, sin el SDK de Firebase.
 * Pesa mucho menos, funciona igual en el navegador y en el servidor, y falla con un error
 * cuando no hay conexión (el SDK devuelve una lista vacía).
 */
const DOCUMENTS_URL =
    'https://firestore.googleapis.com/v1/projects/arse-tienda/databases/(default)/documents';
const TIMEOUT_MS = 10_000;

export interface FirestoreValue {
    nullValue?: null;
    booleanValue?: boolean;
    integerValue?: string;
    doubleValue?: number | string;
    stringValue?: string;
    timestampValue?: string;
    arrayValue?: { values?: FirestoreValue[] };
    mapValue?: { fields?: Record<string, FirestoreValue> };
}

export interface FirestoreDocument {
    name: string;
    fields?: Record<string, FirestoreValue>;
}

function decodeValue(value: FirestoreValue): unknown {
    if (value.integerValue !== undefined) return Number(value.integerValue);
    if (value.doubleValue !== undefined) return Number(value.doubleValue);
    if (value.arrayValue) return (value.arrayValue.values ?? []).map(decodeValue);
    if (value.mapValue) return decodeFields(value.mapValue.fields);
    return value.stringValue ?? value.booleanValue ?? value.timestampValue ?? null;
}

function decodeFields(fields: Record<string, FirestoreValue> = {}): Record<string, unknown> {
    return Object.fromEntries(
        Object.entries(fields).map(([key, value]) => [key, decodeValue(value)])
    );
}

export function decodeDocument<T>(document: FirestoreDocument): T {
    const id = document.name.slice(document.name.lastIndexOf('/') + 1);
    return { ...decodeFields(document.fields), id } as T;
}

/** Documentos de una colección; `onlyActive` filtra en el servidor por is_active. */
export async function fetchCollection<T extends { created_at: string }>(
    collectionId: string,
    onlyActive = false
): Promise<T[]> {
    const where = {
        fieldFilter: {
            field: { fieldPath: 'is_active' },
            op: 'EQUAL',
            value: { booleanValue: true },
        },
    };
    const response = await fetch(`${DOCUMENTS_URL}:runQuery`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            structuredQuery: { from: [{ collectionId }], ...(onlyActive ? { where } : {}) },
        }),
        signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!response.ok) throw new Error(`Firestore respondió ${response.status} (${collectionId})`);

    const rows = (await response.json()) as Array<{ document?: FirestoreDocument }>;
    // Se ordena aquí: filtrar y ordenar en Firestore exigiría crear un índice compuesto.
    return rows
        .flatMap((row) => (row.document ? [decodeDocument<T>(row.document)] : []))
        .sort((a, b) => (b.created_at ?? '').localeCompare(a.created_at ?? ''));
}

/** null si el documento no existe o las reglas no permiten verlo (p. ej. producto inactivo). */
export async function fetchDocument<T>(collectionId: string, id: string): Promise<T | null> {
    const response = await fetch(`${DOCUMENTS_URL}/${collectionId}/${encodeURIComponent(id)}`, {
        signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (response.status === 404 || response.status === 403) return null;
    if (!response.ok) throw new Error(`Firestore respondió ${response.status} (${collectionId})`);
    return decodeDocument<T>((await response.json()) as FirestoreDocument);
}
