import { PdfPage } from "../../types/PdfPage";
import { Chunk } from "../../types/Chunk";

export class Chunker {

    private chunkSize = 800;
    private overlap = 150;

    public chunk(
        pages: PdfPage[],
        meta: {
            brand: string;
            category: string;
            model: string;
            document: string;
        }
    ): Chunk[] {

        const chunks: Chunk[] = [];

        let chunkIndex = 0;

        for (const page of pages) {

            const text = page.text;

            let start = 0;

            while (start < text.length) {

                const end = Math.min(start + this.chunkSize, text.length);

                const chunkText = text.slice(start, end).trim();

                if (chunkText.length > 0) {

                    chunks.push({
                        id: `${meta.model}-${meta.document}-p${page.page}-${chunkIndex}`,

                        brand: meta.brand,
                        category: meta.category,
                        model: meta.model,
                        document: meta.document,

                        page: page.page,

                        text: chunkText,

                        index: chunkIndex
                    });

                    chunkIndex++;
                }

                start += this.chunkSize - this.overlap;
            }
        }

        return chunks;
    }
}