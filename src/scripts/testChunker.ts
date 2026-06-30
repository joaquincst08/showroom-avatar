import path from "path";
import { DocumentExplorer } from "../services/ingestion/DocumentExplorer";
import { PdfExtractor } from "../services/ingestion/PdfExtractor";
import { Chunker } from "../services/ingestion/Chunker";

async function run() {

    const explorer = new DocumentExplorer();
    const extractor = new PdfExtractor();
    const chunker = new Chunker();

    const docs = explorer.scan();

    const doc = docs[0];

    const pages = await extractor.extract(doc.path);

    const chunks = chunker.chunk(pages, {
        brand: doc.brand,
        category: doc.category,
        model: doc.model,
        document: doc.document
    });

    console.log(chunks.slice(0, 3));
}

run();