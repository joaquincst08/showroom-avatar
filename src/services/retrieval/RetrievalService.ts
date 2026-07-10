import { ChromaClient } from "chromadb";
import { EmbeddingService } from "../ai/EmbeddingService";
import { IntentClassifier, QueryFilters } from "../llm/Intentclassifier";
import { DocumentExplorer } from "../ingestion/DocumentExplorer";

export interface RetrievalResult {
    documents: string[];
    metadatas: any[];
    intent: "LISTING" | "SPECIFIC";
    filters: QueryFilters;
}

export class RetrievalService {

    private client = new ChromaClient({ host: "localhost", port: 8000 });
    private embeddingService = new EmbeddingService();
    private intentClassifier = new IntentClassifier();
    private collectionName = "device_docs";
    private validModels: string[] = [];

    constructor() {
        try {
            const explorer = new DocumentExplorer();
            const docs = explorer.scan();
            this.validModels = Array.from(new Set(docs.map(d => d.model)));
            console.log("Modelos válidos cargados en RetrievalService:", this.validModels);
        } catch (e) {
            console.warn("No se pudieron cargar los modelos del disco para la búsqueda directa:", e);
        }
    }

    private async getCollection() {
        return await this.client.getCollection({ name: this.collectionName });
    }

    public async search(query: string, topK = 10): Promise<RetrievalResult> {

        const { intent, filters, reason } = this.intentClassifier.classify(query);

        console.log("\n================ RETRIEVAL DEBUG ================");
        console.log("QUERY:  ", query);
        console.log("INTENT: ", intent);
        console.log("REASON: ", reason);

        if (intent === "LISTING") {
            return await this.searchSummaries();
        } else {
            return await this.searchBySimilarity(query, topK, filters);
        }
    }

    /**
     * LISTING — Trae todos los summaries de Chroma.
     * Los summaries ya tienen la información estructurada de cada producto.
     * No necesita embeddings ni filtros por atributos inexistentes.
     */
    private async searchSummaries(): Promise<RetrievalResult> {

        const collection = await this.getCollection();

        const raw = await collection.get({
            where: { type: { $eq: "summary" } },
            include: ["documents", "metadatas"]
        });

        const documents = (raw.documents ?? []).filter(
            (d): d is string => typeof d === "string"
        );

        const metadatas = raw.metadatas ?? [];

        console.log(`STRATEGY: summaries → ${documents.length} productos encontrados`);
        metadatas.forEach((meta: any) => {
            console.log(`  • ${meta?.brand ?? ""} ${meta?.model ?? ""}`);
        });
        console.log("=================================================\n");

        return { documents, metadatas, intent: "LISTING", filters: {} };
    }

    /**
     * SPECIFIC — Búsqueda semántica con filtro por modelo si se detecta uno.
     */
    private readonly excludedModelTerms = new Set([
        "usb", "wifi", "wlan", "bt", "dpi", "pdf", "ram", "cpu", "ips", "sdk",
        "lan", "led", "vga", "hdmi", "rag", "ollama", "chat", "para", "todo",
        "las", "los", "que", "con", "sin", "por", "del", "mas", "web",
        "cual", "cuales", "peso", "marca", "modelo", "tipo", "linea", "subtipo",
        "como", "donde", "cuando", "quien", "quienes", "es", "son", "el", "la",
        "un", "una", "unos", "unas", "de", "al", "sobre", "bajo", "desde", "hasta",
        "hacia", "entre", "este", "esta", "estos", "estas", "ese", "esa", "esos",
        "esas", "aquel", "aquella", "aquellos", "aquellas", "mi", "mis", "tu", "tus",
        "su", "sus", "nuestro", "nuestra", "nuestros", "nuestras", "yo", "ella",
        "nosotros", "nosotras", "ellos", "ellas", "me", "te", "se", "nos", "le", "les",
        "lo", "conmigo", "contigo", "consigo", "impresora", "lector", "scanner", "pda",
        "terminal", "balanza", "bascula", "etiquetadora", "computadora", "pantalla",
        "teclado", "mouse", "raton", "cable", "conexion", "puerto", "especificaciones",
        "caracteristicas", "datasheet", "manual", "guia", "ficha", "tecnica", "rapida",
        "usuario", "instalacion", "configuracion", "soporte", "servicio", "garantia",
        "precio", "costo", "valor", "comprar", "adquirir", "venta", "distribuidor",
        "proveedor", "fabricante", "origen", "serie", "version", "edicion", "lote",
        "fecha", "año", "mes", "dia", "hora", "minuto", "segundo", "velocidad",
        "ancho", "alto", "profundidad", "largo", "dimensiones", "medidas", "tamaño",
        "capacidad", "memoria", "resolucion", "tecnologia", "interfaz", "conectividad",
        "bateria", "alimentacion", "voltaje", "corriente", "potencia", "consumo",
        "temperatura", "humedad", "resistencia", "proteccion", "certificacion", "norma",
        "estandar", "compatibilidad", "sistema", "operativo", "software", "driver",
        "controlador", "aplicacion", "programa", "herramienta", "utilidad", "libreria",
        "api", "desarrollo", "integracion", "ejemplo", "codigo", "fuente", "documentacion",
        "ayuda", "preguntas", "frecuentes", "faq", "error", "problema", "solucion"
    ]);

    private async searchBySimilarity(
        query: string,
        topK: number,
        filters: QueryFilters
    ): Promise<RetrievalResult> {

        const collection = await this.getCollection();
        const queryEmbedding = await this.embeddingService.embed(query, "query");

        // Extrae modelo de la query y filtra por él en Chroma
        const model = this.extractModel(query);

        const queryParams: any = {
            queryEmbeddings: [queryEmbedding],
            nResults: topK,
            include: ["documents", "metadatas", "distances"]
        };

        if (model) {
            queryParams.where = {
                $and: [
                    { model: { $eq: model } },
                    { type: { $eq: "chunk" } }
                ]
            };
        } else {
            queryParams.where = { type: { $eq: "chunk" } };
        }

        const result = await collection.query(queryParams);

        const rawDocs = result.documents?.[0] ?? [];
        const rawMetas = result.metadatas?.[0] ?? [];
        const rawDistances = result.distances?.[0] ?? [];

        const documents: string[] = [];
        const metadatas: any[] = [];
        const distances: number[] = [];

        // Filtro relativo: se descartan chunks cuya distancia supera en más
        // de un 40% la distancia del mejor resultado. Esto evita umbrales absolutos
        // que varían según el modelo de embedding y el idioma de la consulta.
        const minDist = rawDistances.length > 0
            ? Math.min(...rawDistances.filter((d: any): d is number => typeof d === "number"))
            : 0;
        const maxAllowedDistance = minDist * 1.4;

        for (let i = 0; i < rawDocs.length; i++) {
            const dist = rawDistances[i];
            const withinThreshold = dist === undefined || dist === null || dist <= maxAllowedDistance;
            if (withinThreshold) {
                if (typeof rawDocs[i] === "string") {
                    documents.push(rawDocs[i] as string);
                    metadatas.push(rawMetas[i]);
                    distances.push(dist ?? 0);
                }
            }
        }

        console.log(`STRATEGY: semantic search → top ${documents.length} chunks (from ${rawDocs.length}, bestDist=${minDist.toFixed(4)}, maxAllowed=${maxAllowedDistance.toFixed(4)})`);
        if (model) console.log(`MODEL FILTER: ${model}`);
        documents.forEach((doc: string, i: number) => {
            console.log(`\n  [${i}] DIST: ${distances[i]?.toFixed(4)}`);
            console.log(`  DOC: ${doc.slice(0, 120)}...`);
        });
        console.log("=================================================\n");

        return { documents, metadatas, intent: "SPECIFIC", filters };
    }

    /**
     * Extrae el modelo de la query (ej: "Z120T", "Z411T", "z411t") en minúsculas,
     * excluyendo términos de red o interfaces comunes.
     */
    private extractModel(query: string): string | undefined {
        // Normalizar acentos y tildes antes de buscar modelos para capturar palabras clave correctamente
        const normalizedQuery = query
            .toLowerCase()
            .normalize("NFD")
            .replace(/[\u0300-\u036f]/g, "");

        // 1. Intentar coincidir con los modelos reales conocidos del disco (case-insensitive)
        for (const model of this.validModels) {
            const normalizedModel = model.toLowerCase();
            if (normalizedQuery.includes(normalizedModel)) {
                return model; // Devuelve el modelo con su casing original (ej: "Z120T")
            }
        }

        // 2. Fallback de extracción de palabras clave si no hay coincidencia directa
        const matches = normalizedQuery.match(/\b([a-z0-9\-]{2,})\b/g);
        if (!matches) return undefined;

        for (const match of matches) {
            if (!this.excludedModelTerms.has(match)) {
                return match;
            }
        }
        return undefined;
    }
}