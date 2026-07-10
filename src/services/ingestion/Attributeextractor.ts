import axios from "axios";
import { PdfPage } from "../../types/PdfPage";
import { env } from "../../config/env";

/**
 * Atributos estructurados extraídos de un datasheet.
 * Estos se almacenan como metadata en cada chunk del documento,
 * habilitando filtros precisos en ChromaDB sin depender de similaridad semántica.
 */
export interface ProductAttributes {
    // Clasificación
    product_type: string;           // "impresora", "scanner", "lector_codigo_barras", etc.
    product_subtype: string;        // "industrial", "escritorio", "portatil", "tarjetas", etc.
    product_line: string;           // Línea o familia del producto (ej: "ZT Series", "ZD Series")

    // Capacidades clave — booleanos para filtrado directo
    has_color: boolean;             // Imprime/muestra en color
    is_industrial: boolean;         // Apto para entornos industriales
    is_portable: boolean;           // Portátil / handheld
    is_wireless: boolean;           // Tiene conectividad inalámbrica (WiFi, BT, etc.)

    // Conectividad — array para filtrado con $contains
    connectivity: string[];         // ["USB", "Ethernet", "WiFi", "Bluetooth", "RS-232"]

    // Specs técnicas clave (string para máxima flexibilidad)
    resolution: string;             // Ej: "300 DPI", "203 dpi / 300 dpi"
    print_speed: string;            // Ej: "200 mm/s", "hasta 6 ips"
    media_width: string;            // Ancho máximo de papel/etiqueta
    operating_temp: string;         // Rango de temperatura operativa

    // Industrias o casos de uso mencionados
    use_cases: string[];            // ["logística", "manufactura", "salud", "retail"]

    // Confianza de la extracción (para debugging)
    extraction_confidence: "high" | "medium" | "low";
}

export class AttributeExtractor {

    private url: string;
    private model: string;

    constructor(
        ollamaUrl = `${env.OLLAMA_URL}/api/chat`,
        model = env.CHAT_MODEL || "qwen3:8b"
    ) {
        this.url = ollamaUrl;
        this.model = model;
    }

    /**
     * Toma las primeras N páginas del documento (donde están los specs principales)
     * y extrae atributos estructurados con una sola llamada al LLM.
     */
    public async extract(
        pages: PdfPage[],
        meta: { brand: string; category: string; model: string }
    ): Promise<ProductAttributes> {

        // Usamos las primeras 4 páginas: en datasheets industriales,
        // la información clave siempre está al inicio
        const contextPages = pages.slice(0, 4);
        const contextText = contextPages
            .map(p => `[Página ${p.page}]\n${p.text}`)
            .join("\n\n");

        const prompt = this.buildPrompt(contextText, meta);

        try {
            const raw = await this.callLLM(prompt);
            const attributes = this.parseResponse(raw);
            return attributes;
        } catch (err) {
            console.warn(`[AttributeExtractor] Error extrayendo atributos para ${meta.model}:`, err);
            // Fallback: atributos mínimos derivados de los metadatos que ya tenemos
            return this.fallbackAttributes(meta);
        }
    }

    private buildPrompt(
        contextText: string,
        meta: { brand: string; category: string; model: string }
    ): string {
        return `Eres un experto en productos industriales y tecnología de identificación automática.
Analizá el siguiente fragmento de un datasheet del producto "${meta.brand} ${meta.model}" (categoría: ${meta.category}).

Tu tarea es extraer atributos estructurados del producto. Respondé ÚNICAMENTE con un objeto JSON válido, sin texto adicional, sin bloques de código markdown, sin explicaciones.

Si un dato no está disponible en el texto, usá "" para strings, [] para arrays, y false para booleanos.

Esquema requerido:
{
  "product_type": "tipo principal del producto en español, ej: impresora, scanner, lector",
  "product_subtype": "subtipo, ej: industrial, escritorio, portatil, tarjetas",
  "product_line": "línea o familia del producto si se menciona",
  "has_color": true/false,
  "is_industrial": true/false,
  "is_portable": true/false,
  "is_wireless": true/false,
  "connectivity": ["lista", "de", "interfaces"],
  "resolution": "resolución en DPI si aplica",
  "print_speed": "velocidad de impresión si aplica",
  "media_width": "ancho máximo de media si aplica",
  "operating_temp": "rango de temperatura operativa",
  "use_cases": ["casos", "de", "uso", "mencionados"],
  "extraction_confidence": "high/medium/low según cuánta info encontraste"
}

DATASHEET:
${contextText}

JSON:`;
    }

    private async callLLM(prompt: string): Promise<string> {
        const res = await axios.post(
            this.url,
            {
                model: this.model,
                messages: [{ role: "user", content: prompt }],
                stream: false,
                options: {
                    temperature: 0.1,   // Baja temperatura para extracción precisa
                    num_predict: 600
                }
            },
            { timeout: 60000 }
        );

        return res.data.message?.content ?? "";
    }

    private parseResponse(raw: string): ProductAttributes {

        // Extraer JSON del response (puede venir con texto extra a pesar del prompt)
        const jsonMatch = raw.match(/\{[\s\S]*\}/);
        if (!jsonMatch) {
            throw new Error("No se encontró JSON en la respuesta del LLM");
        }

        const parsed = JSON.parse(jsonMatch[0]);

        // Normalizar y validar campos críticos
        return {
            product_type: this.sanitizeString(parsed.product_type),
            product_subtype: this.sanitizeString(parsed.product_subtype),
            product_line: this.sanitizeString(parsed.product_line),
            has_color: Boolean(parsed.has_color),
            is_industrial: Boolean(parsed.is_industrial),
            is_portable: Boolean(parsed.is_portable),
            is_wireless: Boolean(parsed.is_wireless),
            connectivity: this.sanitizeArray(parsed.connectivity),
            resolution: this.sanitizeString(parsed.resolution),
            print_speed: this.sanitizeString(parsed.print_speed),
            media_width: this.sanitizeString(parsed.media_width),
            operating_temp: this.sanitizeString(parsed.operating_temp),
            use_cases: this.sanitizeArray(parsed.use_cases),
            extraction_confidence: this.sanitizeConfidence(parsed.extraction_confidence)
        };
    }

    private sanitizeString(val: any): string {
        return typeof val === "string" ? val.trim().toLowerCase() : "";
    }

    private sanitizeArray(val: any): string[] {
        if (!Array.isArray(val)) return [];
        return val
            .filter(v => typeof v === "string" && v.trim().length > 0)
            .map(v => v.trim().toLowerCase());
    }

    private sanitizeConfidence(val: any): "high" | "medium" | "low" {
        if (val === "high" || val === "medium" || val === "low") return val;
        return "low";
    }

    private fallbackAttributes(
        meta: { brand: string; category: string; model: string }
    ): ProductAttributes {
        return {
            product_type: meta.category.toLowerCase(),
            product_subtype: "",
            product_line: "",
            has_color: false,
            is_industrial: false,
            is_portable: false,
            is_wireless: false,
            connectivity: [],
            resolution: "",
            print_speed: "",
            media_width: "",
            operating_temp: "",
            use_cases: [],
            extraction_confidence: "low"
        };
    }
}