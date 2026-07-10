import { ChromaClient, EmbeddingFunction } from "chromadb";

class NoOpEmbeddingFunction implements EmbeddingFunction {
    public name = "noop-external-embeddings";

    async generate(texts: string[]): Promise<number[][]> {
        throw new Error("EmbeddingFunction disabled - los embeddings se generan externamente con Ollama");
    }
}

export class VectorStore {

    private client = new ChromaClient({
        host: "localhost",
        port: 8000,
        ssl: false
    });

    private collectionName = "device_docs";

    private collection: any;

    public async init() {
        this.collection = await this.client.getOrCreateCollection({
            name: this.collectionName,
            embeddingFunction: new NoOpEmbeddingFunction()
        });
    }

    public async addChunks(chunks: any[], embeddings: number[][]) {

        if (!this.collection) await this.init();

        await this.collection.add({
            ids: chunks.map(c => c.id),
            embeddings,
            documents: chunks.map(c => c.text),
            metadatas: chunks.map(c => this.buildMetadata(c))
        });
    }

    /**
     * Consulta semántica estándar — para preguntas puntuales.
     * Devuelve los k chunks más similares, con filtro opcional por metadata.
     */
    public async query(
        embedding: number[],
        k = 5,
        where?: Record<string, any>
    ) {
        if (!this.collection) await this.init();

        const params: any = {
            queryEmbeddings: [embedding],
            nResults: k,
            include: ["documents", "metadatas", "distances"]
        };

        if (where) params.where = where;

        return this.collection.query(params);
    }

    /**
     * Consulta por metadata pura — para preguntas de listado/enumeración.
     * No usa embeddings: filtra directamente por atributos estructurados.
     * Devuelve un chunk por documento (el más representativo = página 1).
     */
    public async queryByMetadata(
        where: Record<string, any>,
        limit = 50
    ) {
        if (!this.collection) await this.init();

        return this.collection.get({
            where,
            limit,
            include: ["metadatas", "documents"]
        });
    }

    /**
     * Construye el objeto de metadata para ChromaDB.
     * Incluye los campos base más todos los atributos attr_* si están presentes.
     * ChromaDB solo acepta string, number y boolean como valores.
     */
    private buildMetadata(chunk: any): Record<string, string | number | boolean> {
        const base: Record<string, string | number | boolean> = {
            type: "chunk",
            brand: chunk.brand ?? "",
            category: chunk.category ?? "",
            model: chunk.model ?? "",
            document: chunk.document ?? "",
            page: chunk.page ?? 0,
            index: chunk.index ?? 0
        };

        // Agregar todos los atributos enriquecidos (attr_*) si existen en el chunk
        for (const key of Object.keys(chunk)) {
            if (key.startsWith("attr_")) {
                const val = chunk[key];
                if (
                    typeof val === "string" ||
                    typeof val === "number" ||
                    typeof val === "boolean"
                ) {
                    base[key] = val;
                }
            }
        }

        return base;
    }

    public async deleteDocumentChunks(model: string, document: string) {
        if (!this.collection) await this.init();
        await this.collection.delete({
            where: {
                $and: [
                    { model: { $eq: model } },
                    { document: { $eq: document } }
                ]
            }
        });
    }
}