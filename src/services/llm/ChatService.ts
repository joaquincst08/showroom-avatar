import axios from "axios";
import { PromptBuilder } from "./PromptBuilder";
import { RetrievalService } from "../retrieval/RetrievalService";
import { env } from "../../config/env";

export class ChatService {

    private retrieval = new RetrievalService();
    private promptBuilder = new PromptBuilder();

    private url = `${env.OLLAMA_URL}/api/chat`;
    private model = env.CHAT_MODEL || "qwen3:8b";

    private systemPrompt = `Eres un asistente técnico experto en fichas de productos industriales.
Responde usando ÚNICAMENTE la información del contexto entregado por el usuario.
Al responder, indica siempre al final de tu respuesta el modelo de producto y página de donde proviene la información usando el formato del contexto (ej: [Fuente: Brand Model - p. X]).
Si la pregunta menciona un tipo específico de producto (impresoras, lectores, pads de firma, etc.), responde SOLO con productos de ese tipo exacto.
Si el contexto contiene la información, respóndela directamente y con precisión.
Solo di "no tengo información suficiente" si el dato realmente no aparece en ninguna parte del contexto.
Responde en texto plano, sin markdown, sin negritas, sin asteriscos.
Escribe SOLO la respuesta final y su correspondiente fuente. Nunca escribas razonamientos, notas, aclaraciones ni pasos intermedios en tu respuesta.`;

    public async ask(question: string): Promise<string> {

        const retrieval = await this.retrieval.search(question, 10);
        const prompt = this.promptBuilder.build(question, retrieval);

        const response = await axios.post(this.url, {
            model: this.model,
            messages: [
                { role: "system", content: this.systemPrompt },
                { role: "user", content: prompt }
            ],
            temperature: 0.0,
            stream: false,
            keep_alive: "1440m",
            thinking: false
        });

        return response.data.message.content;
    }
}