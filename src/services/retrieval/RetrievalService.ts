import { ChromaClient } from "chromadb";
import { EmbeddingService } from "../ai/EmbeddingService";

export class RetrievalService {

    private client = new ChromaClient({
        host: "localhost",
        port: 8000
    });

    private embeddingService = new EmbeddingService();

    private collectionName = "device_docs";

    private async getCollection() {
        return await this.client.getCollection({
            name: this.collectionName
        });
    }

    public async search(query: string, topK: number = 5) {

        const collection = await this.getCollection();

        const queryEmbedding = await this.embeddingService.embed(query);

        const result = await collection.query({
            queryEmbeddings: [queryEmbedding],
            nResults: topK,
            include: ["documents", "metadatas", "distances"]
        });

        // 🔥 DEBUG IMPORTANTE
        console.log("\n================ RETRIEVAL DEBUG ================");
        console.log("QUERY:", query);

        result.documents?.[0]?.forEach((doc: any, i: number) => {
            console.log(`\n[${i}]`);
            console.log("DOC:", doc);
            console.log("DIST:", result.distances?.[0]?.[i]);
        });

        console.log("=================================================\n");

        return result;
    }
}