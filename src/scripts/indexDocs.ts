import { DocumentExplorer } from "../services/ingestion/DocumentExplorer";
import { PdfExtractor } from "../services/ingestion/PdfExtractor";
import { Chunker } from "../services/ingestion/Chunker";
import { EmbeddingService } from "../services/ai/EmbeddingService";
import { VectorStore } from "../services/vector/VectorStore";

async function run() {

    const explorer = new DocumentExplorer();
    const extractor = new PdfExtractor();
    const chunker = new Chunker();
    const embedder = new EmbeddingService();
    const store = new VectorStore();

    const docs = explorer.scan();

    for (const doc of docs) {

        console.log("Indexando:", doc.model);

        const pages = await extractor.extract(doc.path);

        const chunks = chunker.chunk(pages, {
            brand: doc.brand,
            category: doc.category,
            model: doc.model,
            document: doc.document
        });

        const embeddings = [];

        for (const chunk of chunks) {
            const vector = await embedder.embed(chunk.text);
            embeddings.push(vector);
        }

        await store.addChunks(chunks, embeddings);
    }

    console.log("Indexación completa");
}

run();