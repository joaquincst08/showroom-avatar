import { DocumentExplorer } from "../services/document/DocumentExplorer";

const explorer = new DocumentExplorer();

const documents = explorer.scan();

console.table(documents);