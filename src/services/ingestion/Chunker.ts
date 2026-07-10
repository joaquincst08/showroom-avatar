import { PdfPage } from "../../types/PdfPage";
import { Chunk } from "../../types/Chunk";
import { ProductAttributes } from "./Attributeextractor";

interface TextBlock {
    text: string;
    page: number;
}

interface ChunkerResult {
    text: string;
    page: number;
}

export class Chunker {

    // Tamaño objetivo de chunk en caracteres
    private chunkSize = 800;

    // Overlap para no perder contexto entre chunks contiguos
    private overlap = 150;

    // Mínimo de caracteres para que un chunk valga la pena indexar
    private minChunkSize = 80;

    public chunk(
        pages: PdfPage[],
        meta: {
            brand: string;
            category: string;
            model: string;
            document: string;
        },
        attributes?: ProductAttributes   // Nuevo: atributos estructurados opcionales
    ): Chunk[] {

        const chunks: Chunk[] = [];
        let chunkIndex = 0;

        // 1. Recopilar bloques de todas las páginas para evitar boundaries de página duros
        const allBlocks: TextBlock[] = [];
        for (const page of pages) {
            const pageBlocks = this.splitIntoBlocks(page.text);
            for (const blockText of pageBlocks) {
                allBlocks.push({
                    text: blockText,
                    page: page.page
                });
            }
        }

        // 2. Agrupar bloques de forma contigua respetando el tamaño y asignando página de inicio
        const groupResults = this.groupBlocksIntoChunks(allBlocks);

        for (const result of groupResults) {
            if (result.text.length < this.minChunkSize) continue;

            chunks.push({
                id: `${meta.model}-${meta.document}-p${result.page}-${chunkIndex}`,

                // Metadatos base
                brand: meta.brand,
                category: meta.category,
                model: meta.model,
                document: meta.document,
                page: result.page,
                index: chunkIndex,

                // Atributos estructurados del producto (si están disponibles)
                // Se aplanan a strings/booleanos para compatibilidad con ChromaDB
                ...(attributes ? this.flattenAttributes(attributes) : {}),

                text: result.text
            });

            chunkIndex++;
        }

        return chunks;
    }

    /**
     * Divide el texto de una página en bloques semánticos.
     * Un bloque es una sección de texto separada por líneas en blanco,
     * que corresponde naturalmente a párrafos, tablas o grupos de specs.
     */
    private splitIntoBlocks(text: string): string[] {
        return text
            .split(/\n\n+/)
            .map(b => b.trim())
            .filter(b => b.length >= this.minChunkSize);
    }

    /**
     * Agrupa bloques en chunks del tamaño objetivo.
     * Si un bloque individual supera el tamaño máximo, lo subdivide
     * cortando en el salto de línea más cercano al límite (no en el carácter exacto).
     */
    private groupBlocksIntoChunks(blocks: TextBlock[]): ChunkerResult[] {
        const chunks: ChunkerResult[] = [];
        let currentText = "";
        let currentStartPage = -1;

        for (const block of blocks) {
            const blockPage = block.page;

            // Si el bloque solo ya supera el tamaño máximo, subdividirlo
            if (block.text.length > this.chunkSize) {
                // Primero guardar lo que teníamos acumulado
                if (currentText.trim().length >= this.minChunkSize) {
                    chunks.push({ text: currentText.trim(), page: currentStartPage });
                    currentText = "";
                    currentStartPage = -1;
                }
                // Subdividir el bloque grande respetando líneas
                const subchunks = this.splitLargeBlock(block.text);
                for (const sub of subchunks) {
                    chunks.push({ text: sub, page: blockPage });
                }
                continue;
            }

            // Si agregar este bloque supera el tamaño objetivo, cerrar chunk actual
            if (currentText.length + block.text.length + 2 > this.chunkSize && currentText.length > 0) {
                chunks.push({ text: currentText.trim(), page: currentStartPage });

                // Overlap: llevar el final del chunk anterior al inicio del siguiente alineado a líneas
                const overlapText = this.extractOverlap(currentText);
                currentText = overlapText + "\n\n" + block.text;
                currentStartPage = blockPage;
            } else {
                if (currentText.length === 0) {
                    currentStartPage = blockPage;
                    currentText = block.text;
                } else {
                    currentText += "\n\n" + block.text;
                }
            }
        }

        // Guardar el último chunk si tiene contenido suficiente
        if (currentText.trim().length >= this.minChunkSize) {
            chunks.push({ text: currentText.trim(), page: currentStartPage });
        }

        return chunks;
    }

    /**
     * Subdivide un bloque que supera el tamaño máximo de forma atómica por líneas.
     */
    private splitLargeBlock(block: string): string[] {
        const lines = block.split("\n").map(l => l.trim()).filter(l => l.length > 0);
        const subchunks: string[] = [];
        let currentLines: string[] = [];
        let currentLength = 0;

        for (const line of lines) {
            // Si una sola línea es extremadamente larga, la tratamos como un bloque indivisible
            if (line.length > this.chunkSize) {
                if (currentLines.length > 0) {
                    subchunks.push(currentLines.join("\n"));
                    currentLines = [];
                    currentLength = 0;
                }
                subchunks.push(line);
                continue;
            }

            if (currentLength + line.length + (currentLines.length > 0 ? 1 : 0) > this.chunkSize) {
                if (currentLines.length > 0) {
                    subchunks.push(currentLines.join("\n"));
                }
                
                // Calcular el overlap de líneas. Llevamos las últimas líneas completas sumando ~150 caracteres.
                const overlapLines: string[] = [];
                let overlapLength = 0;
                for (let i = currentLines.length - 1; i >= 0; i--) {
                    const l = currentLines[i];
                    if (overlapLength + l.length > this.overlap && overlapLines.length > 0) {
                        break;
                    }
                    overlapLines.unshift(l);
                    overlapLength += l.length + 1;
                }

                currentLines = [...overlapLines, line];
                currentLength = currentLines.reduce((sum, l) => sum + l.length + 1, 0) - 1;
            } else {
                currentLines.push(line);
                currentLength += line.length + (currentLines.length > 1 ? 1 : 0);
            }
        }

        if (currentLines.length > 0) {
            subchunks.push(currentLines.join("\n"));
        }

        return subchunks;
    }

    /**
     * Extrae las últimas líneas del chunk actual para usarlas
     * como contexto inicial del siguiente chunk, sin cortar palabras.
     */
    private extractOverlap(text: string): string {
        const lines = text.split("\n");
        const overlapLines: string[] = [];
        let overlapLength = 0;

        for (let i = lines.length - 1; i >= 0; i--) {
            const line = lines[i];
            if (overlapLength + line.length > this.overlap && overlapLines.length > 0) {
                break;
            }
            overlapLines.unshift(line);
            overlapLength += line.length + 1;
        }

        return overlapLines.join("\n");
    }

    /**
     * Aplana los ProductAttributes a un objeto compatible con ChromaDB metadata.
     * ChromaDB solo acepta string, number y boolean como valores de metadata.
     * Los arrays se convierten a strings separados por coma.
     */
    private flattenAttributes(attrs: ProductAttributes): Record<string, string | boolean | number> {
        return {
            attr_product_type: attrs.product_type,
            attr_product_subtype: attrs.product_subtype,
            attr_product_line: attrs.product_line,
            attr_has_color: attrs.has_color,
            attr_is_industrial: attrs.is_industrial,
            attr_is_portable: attrs.is_portable,
            attr_is_wireless: attrs.is_wireless,
            attr_connectivity: attrs.connectivity.join(", "),
            attr_resolution: attrs.resolution,
            attr_print_speed: attrs.print_speed,
            attr_media_width: attrs.media_width,
            attr_operating_temp: attrs.operating_temp,
            attr_use_cases: attrs.use_cases.join(", "),
            attr_confidence: attrs.extraction_confidence
        };
    }
}