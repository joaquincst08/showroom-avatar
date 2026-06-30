import fs from "fs";
import { PDFParse } from "pdf-parse";
import { PdfPage } from "../../types/PdfPage";

export class PdfExtractor {

    private clean(text: string) {
        return text
            .replace(/\n/g, " ")
            .replace(/\s+/g, " ")
            .replace(/I{2,}/g, "I")
            .trim();
    }

    public async extract(filePath: string): Promise<PdfPage[]> {

        const buffer = fs.readFileSync(filePath);

        const parser = new PDFParse({ data: buffer });

        const result = await parser.getText();

        const pages: PdfPage[] = result.pages.map((page: any, index: number) => ({
            page: index + 1,
            text: this.clean(page.text)
        }));

        await parser.destroy();

        return pages;
    }
}