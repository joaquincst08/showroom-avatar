/**
 * Tipos de intención detectados en la consulta del usuario.
 *
 * - LISTING : "listame todos los X", "qué impresoras tenés", "dame el catálogo de Y"
 * - SPECIFIC : "cuál es la velocidad de la Z411T", "temperatura máxima del modelo X"
 */
export type QueryIntent = "LISTING" | "SPECIFIC";

/**
 * Filtros ChromaDB inferidos de la consulta.
 * Solo se populan los campos que se pudieron detectar con confianza.
 */
export interface QueryFilters {
    attr_product_type?: string;
    attr_has_color?: boolean;
    attr_is_industrial?: boolean;
    attr_is_portable?: boolean;
    attr_is_wireless?: boolean;
    category?: string;
}

export interface ClassifiedQuery {
    intent: QueryIntent;
    filters: QueryFilters;
    reason: string;   // Para debugging
}

export class IntentClassifier {

    /**
     * Palabras clave que disparan intención LISTING.
     * Se evalúan contra la query normalizada (minúsculas, sin tildes).
     */
    private readonly listingTriggers = [
        "listame", "lista", "listar", "listado", "listados",
        "dame todos", "dame todas", "dame el catalogo", "ver catalogo", "ver catálogo",
        "que tienes", "que tenes", "qué tienes", "qué tenés",
        "cuales tienes", "cuáles tienes", "cuales tenés", "cuáles tenés",
        "mostrame", "muéstrame", "mostrar",
        "catalogo", "catálogo",
        "disponibles", "disponible",
        "todos los", "todas las",
        "que modelos", "qué modelos",
        "que equipos", "qué equipos",
        "que hay", "qué hay", "cuales hay", "cuáles hay",
        "hay alguna", "hay alguno", "hay algunas", "hay algunos",
        "que tipo de", "qué tipo de"
    ];

    /**
     * Mapeo de términos de usuario a valores de metadata en ChromaDB.
     * Las claves son regex para mayor flexibilidad.
     */
    private readonly productTypeMap: Array<{ pattern: RegExp; value: string }> = [
        { pattern: /impresora/i, value: "impresora" },
        { pattern: /scanner|escaner|escáner/i, value: "scanner" },
        { pattern: /lector|handheld|pistola/i, value: "lector_codigo_barras" },
        { pattern: /terminal|pda/i, value: "terminal" },
        { pattern: /balanza|bascula|báscula/i, value: "balanza" },
        { pattern: /etiquetadora/i, value: "etiquetadora" },
    ];

    private readonly categoryMap: Array<{ pattern: RegExp; value: string }> = [
        { pattern: /impresora/i, value: "impresoras" },
        { pattern: /scanner|escaner|escáner/i, value: "scanners" },
        { pattern: /lector/i, value: "lectores" },
    ];

    public classify(query: string): ClassifiedQuery {

        const normalized = this.normalize(query);

        const intent = this.detectIntent(normalized);

        const filters = intent === "LISTING"
            ? this.extractFilters(normalized)
            : {};

        const reason = intent === "LISTING"
            ? `Trigger de listado detectado. Filtros: ${JSON.stringify(filters)}`
            : "Consulta puntual — retrieval semántico";

        return { intent, filters, reason };
    }

    private detectIntent(normalized: string): QueryIntent {
        return this.listingTriggers.some(trigger => normalized.includes(trigger))
            ? "LISTING"
            : "SPECIFIC";
    }

    private extractFilters(normalized: string): QueryFilters {
        const filters: QueryFilters = {};

        // Tipo de producto
        for (const { pattern, value } of this.productTypeMap) {
            if (pattern.test(normalized)) {
                filters.attr_product_type = value;
                break;
            }
        }

        // Categoría (para filtro alternativo si attr_product_type no matchea)
        if (!filters.attr_product_type) {
            for (const { pattern, value } of this.categoryMap) {
                if (pattern.test(normalized)) {
                    filters.category = value;
                    break;
                }
            }
        }

        // Atributos booleanos
        if (/color|a color|color\b/i.test(normalized)) {
            filters.attr_has_color = true;
        }

        if (/industrial|industria/i.test(normalized)) {
            filters.attr_is_industrial = true;
        }

        if (/portatil|portátil|movil|móvil|handheld|inalambric/i.test(normalized)) {
            filters.attr_is_portable = true;
        }

        if (/wifi|wireless|inalambric|bluetooth/i.test(normalized)) {
            filters.attr_is_wireless = true;
        }

        return filters;
    }

    /**
     * Normaliza el texto: minúsculas y remueve tildes para comparación robusta.
     */
    private normalize(text: string): string {
        return text
            .toLowerCase()
            .normalize("NFD")
            .replace(/[\u0300-\u036f]/g, "");
    }
}