import axios from "axios";
import { env } from "../../config/env";

export class EmbeddingService {

    private url = `${env.OLLAMA_URL}/api/embeddings`;
    private model = env.EMBEDDING_MODEL || "nomic-embed-text";

    public async embed(text: string, type: "document" | "query" = "document"): Promise<number[]> {

        const prompt = type === "query"
            ? `search_query: ${text}`
            : `search_document: ${text}`;

        const res = await axios.post(this.url, {
            model: this.model,
            prompt,
            keep_alive: "1440m"
        });

        return res.data.embedding;
    }
}