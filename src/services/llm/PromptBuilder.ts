import { RetrievalResult } from "../retrieval/RetrievalService";

export class PromptBuilder {

    public build(query: string, retrieval: RetrievalResult): string {

        if (retrieval.intent === "LISTING") {
            return this.buildListingPrompt(query, retrieval.documents, retrieval.metadatas);
        } else {
            return this.buildSpecificPrompt(query, retrieval.documents, retrieval.metadatas);
        }
    }

    /**
     * Template para preguntas de listado/catálogo.
     */
    private buildListingPrompt(query: string, documents: string[], metadatas: any[]): string {

        const context = documents.map((doc, i) => {
            const meta = metadatas[i];
            const source = meta ? `[Fuente: ${meta.brand} ${meta.model} - p. ${meta.page}]` : `[Fuente: Documento ${i + 1}]`;
            return `${source}\n${doc}`;
        }).join("\n\n---\n\n");

        return `PRODUCTOS DISPONIBLES EN EL CATÁLOGO:
${context}

CONSULTA:
${query}`;
    }

    /**
     * Template para preguntas técnicas puntuales.
     */
    private buildSpecificPrompt(query: string, documents: string[], metadatas: any[]): string {

        const context = documents.map((doc, i) => {
            const meta = metadatas[i];
            const source = meta ? `[Fuente: ${meta.brand} ${meta.model} - p. ${meta.page}]` : `[Fuente: Documento ${i + 1}]`;
            return `${source}\n${doc}`;
        }).join("\n\n---\n\n");

        return `CONTEXTO TÉCNICO:
${context}

PREGUNTA:
${query}`;
    }
}