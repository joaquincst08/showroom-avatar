import { DocumentExplorer } from "../services/ingestion/DocumentExplorer";
import { PdfExtractor } from "../services/ingestion/PdfExtractor";
import { Chunker } from "../services/ingestion/Chunker";
import { EmbeddingService } from "../services/ai/EmbeddingService";
import { VectorStore } from "../services/vector/VectorStore";
import { AttributeExtractor } from "../services/ingestion/Attributeextractor";

async function run() {

    const explorer = new DocumentExplorer();
    const extractor = new PdfExtractor();
    const attributes = new AttributeExtractor();
    const chunker = new Chunker();
    const embedder = new EmbeddingService();
    const store = new VectorStore();

    const docs = explorer.scan();

    console.log(`\nDocumentos encontrados: ${docs.length}`);

    for (const doc of docs) {

        console.log(`\n──────────────────────────────`);
        console.log(`Indexando: ${doc.brand} ${doc.model}`);

        // 1. Extraer texto del PDF (ahora con estructura preservada)
        console.log("  [1/4] Extrayendo texto...");
        const pages = await extractor.extract(doc.path);
        console.log(`         ${pages.length} páginas útiles extraídas`);

        // 2. Extraer atributos estructurados con LLM (una sola llamada por doc)
        console.log("  [2/4] Extrayendo atributos con LLM...");
        const productAttributes = await attributes.extract(pages, {
            brand: doc.brand,
            category: doc.category,
            model: doc.model
        });
        console.log(`         Tipo: ${productAttributes.product_type} | Confianza: ${productAttributes.extraction_confidence}`);
        console.log(`         Color: ${productAttributes.has_color} | Industrial: ${productAttributes.is_industrial} | Wireless: ${productAttributes.is_wireless}`);
        console.log(`         Conectividad: ${productAttributes.connectivity.join(", ") || "—"}`);

        // 3. Chunking semántico con atributos incluidos en cada chunk
        console.log("  [3/4] Generando chunks...");
        const chunks = chunker.chunk(
            pages,
            {
                brand: doc.brand,
                category: doc.category,
                model: doc.model,
                document: doc.document
            },
            productAttributes     // 👈 nuevo: se aplana a metadata de cada chunk
        );
        console.log(`         ${chunks.length} chunks generados`);

        // 3.5 Deduplicación: Borrar chunks previos de este documento para evitar duplicidad
        console.log("  [3.5/4] Borrando chunks previos para deduplicar...");
        await store.deleteDocumentChunks(doc.model, doc.document);

        // 4. Embeddings y almacenamiento en lotes paralelos para mayor rapidez
        console.log("  [4/4] Generando embeddings y almacenando...");
        const embeddings: number[][] = [];
        const batchSize = 5;

        for (let i = 0; i < chunks.length; i += batchSize) {
            const batch = chunks.slice(i, i + batchSize);
            const promises = batch.map(chunk => embedder.embed(chunk.text));
            const results = await Promise.all(promises);
            embeddings.push(...results);

            process.stdout.write(`\r         ${Math.min(i + batchSize, chunks.length)}/${chunks.length} embeddings`);
        }

        console.log();

        await store.addChunks(chunks, embeddings);
        console.log(`  ✓ ${doc.brand} ${doc.model} indexado correctamente`);
    }

    console.log(`\n══════════════════════════════`);
    console.log(`Indexación completa. ${docs.length} documentos procesados.`);
    console.log(`══════════════════════════════\n`);
}

run().catch(err => {
    console.error("Error en indexación:", err);
    process.exit(1);
});