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
            metadatas: chunks.map(c => ({
                brand: c.brand,
                category: c.category,
                model: c.model,
                document: c.document,
                page: c.page
            }))
        });
    }
}