import path from "path";
import { PdfExtractor } from "../services/ingestion/PdfExtractor";

async function run() {

    const extractor = new PdfExtractor();

    const filePath = path.resolve(
        "docs/barpos/impresoras/z411t/datasheet.pdf"
    );

    const pages = await extractor.extract(filePath);

    console.log(pages);
}

run();