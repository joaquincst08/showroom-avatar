// src/scripts/checkChunks.ts
import { ChromaClient } from "chromadb";

async function run() {
    const client = new ChromaClient({ host: "localhost", port: 8000 });
    const collection = await client.getCollection({ name: "device_docs" });

    const result = await collection.get({
        where: { model: { $eq: "Z120T" } },
        include: ["metadatas"],
        limit: 5
    });

    console.log("Total encontrados:", result.metadatas?.length);
    console.log("Primer meta:", result.metadatas?.[0]);
}

run();