import dotenv from "dotenv";

dotenv.config();

export const env = {
    PORT: Number(process.env.PORT) || 3000,

    OLLAMA_URL: process.env.OLLAMA_URL!,

    CHAT_MODEL: process.env.CHAT_MODEL!,

    EMBEDDING_MODEL: process.env.EMBEDDING_MODEL!,
};