import fs from "fs";
import { PDFParse } from "pdf-parse";
import { PdfPage } from "../../types/PdfPage";

export class PdfExtractor {

    /**
     * Limpieza quirúrgica: elimina artefactos de PDF pero preserva
     * saltos de línea estructurales que separan specs, tablas y secciones.
     */
    private clean(text: string): string {
        return text
            // Normalizar saltos de línea de Windows
            .replace(/\r\n/g, "\n")
            .replace(/\r/g, "\n")

            // Eliminar líneas que son solo números de página o guiones
            .replace(/^\s*\d+\s*$/gm, "")
            .replace(/^\s*[-–—]+\s*$/gm, "")

            // Colapsar más de 2 saltos de línea seguidos en exactamente 2
            // (preserva separación de secciones sin exceso de espacio en blanco)
            .replace(/\n{3,}/g, "\n\n")

            // Eliminar espacios múltiples dentro de una misma línea
            .replace(/[ \t]{2,}/g, " ")

            // Eliminar espacios al inicio y fin de cada línea
            .replace(/^[ \t]+|[ \t]+$/gm, "")

            .trim();
    }

    /**
     * Detecta si una página es estructuralmente vacía o irrelevante
     * (portada, página en blanco, solo logos, etc.)
     */
    private isUsefulPage(text: string): boolean {
        const cleaned = text.trim();

        // Ignorar páginas con menos de 80 caracteres útiles
        if (cleaned.length < 80) return false;

        // Ignorar páginas que son solo números, URLs o copyright boilerplate
        const boilerplate = /^[\d\s\.\-\/\(\)©®™]+$/.test(cleaned);
        if (boilerplate) return false;

        return true;
    }

    public async extract(filePath: string): Promise<PdfPage[]> {

        const buffer = fs.readFileSync(filePath);

        const parser = new PDFParse({ data: buffer });

        const result = await parser.getText();

        const pages: PdfPage[] = result.pages
            .map((page: any, index: number) => ({
                page: index + 1,
                text: this.clean(page.text)
            }))
            .filter((page: PdfPage) => this.isUsefulPage(page.text));

        await parser.destroy();

        return pages;
    }
}