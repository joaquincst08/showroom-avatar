import { EmbeddingService } from "../services/ai/EmbeddingService";

async function run() {
    const service = new EmbeddingService();
    const vector = await service.embed("Z411T impresora industrial");
    console.log(vector.length);
}

run();