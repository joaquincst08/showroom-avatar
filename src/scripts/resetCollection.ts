import { ChromaClient } from "chromadb";

async function reset() {
    const client = new ChromaClient({ path: "http://localhost:8000" });
    try {
        await client.deleteCollection({ name: "device_docs" });
        console.log("Colección eliminada");
    } catch (e) {
        console.log("No existía o no se pudo eliminar:", e);
    }
}

reset();