import axios from "axios";
import { PromptBuilder } from "./PromptBuilder";
import { RetrievalService } from "../retrieval/RetrievalService";

export class ChatService {

    private retrieval = new RetrievalService();
    private promptBuilder = new PromptBuilder();

    private url = "http://192.168.0.71:11434/api/chat";
    private model = "qwen3-vl:32b-instruct";

    public async ask(question: string) {

        const results = await this.retrieval.search(question, 5);

        const contexts = (results.documents?.[0] ?? [])
            .filter((t: any) => typeof t === "string");

        const prompt = this.promptBuilder.build(question, contexts);

        const body = {
            model: this.model,
            messages: [
                {
                    role: "system",
                    content: "Eres un asistente técnico experto en fichas de productos industriales."
                },
                {
                    role: "user",
                    content: prompt
                }
            ],
            temperature: 0.0,
            stream: false,
            keep_alive: "1440m",
            thinking: false
        };

        const response = await axios.post(this.url, body);

        return response.data.message.content;
    }
}