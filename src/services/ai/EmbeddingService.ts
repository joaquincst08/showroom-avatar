import axios from "axios";

export class EmbeddingService {

    private url = "http://192.168.0.71:11435/api/embeddings";
    private model = "nomic-embed-text";

    public async embed(text: string): Promise<number[]> {

        const res = await axios.post(this.url, {
            model: this.model,
            prompt: text
        });

        return res.data.embedding;
    }
}