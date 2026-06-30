import { DocumentExplorer } from "../services/ingestion/DocumentExplorer";

const explorer = new DocumentExplorer();

const documents = explorer.scan();

console.table(documents);