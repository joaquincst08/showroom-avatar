import { ChatService } from "../services/llm/ChatService";

async function run() {

    const chat = new ChatService();

    const answer = await chat.ask(
        "Es a color la z411t?"
    );

    console.log("\nRESPUESTA IA:\n");
    console.log(answer);
}

run();