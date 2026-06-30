import fs from "fs";
import path from "path";

import { DocumentFile } from "../../types/DocumentFile";

export class DocumentExplorer {

    private readonly docsFolder = path.resolve("docs");

    public scan(): DocumentFile[] {

        const documents: DocumentFile[] = [];

        if (!fs.existsSync(this.docsFolder)) {
            return documents;
        }

        const brands = fs.readdirSync(this.docsFolder);

        for (const brand of brands) {

            const brandPath = path.join(this.docsFolder, brand);

            if (!fs.statSync(brandPath).isDirectory()) {
                continue;
            }

            const categories = fs.readdirSync(brandPath);

            for (const category of categories) {

                const categoryPath = path.join(brandPath, category);

                if (!fs.statSync(categoryPath).isDirectory()) {
                    continue;
                }

                const models = fs.readdirSync(categoryPath);

                for (const model of models) {

                    const modelPath = path.join(categoryPath, model);

                    if (!fs.statSync(modelPath).isDirectory()) {
                        continue;
                    }

                    const files = fs.readdirSync(modelPath);

                    for (const file of files) {

                        const filePath = path.join(modelPath, file);

                        if (!fs.statSync(filePath).isFile()) {
                            continue;
                        }

                        const extension = path.extname(file);

                        if (extension.toLowerCase() !== ".pdf") {
                            continue;
                        }

                        documents.push({
                            brand,
                            category,
                            model,

                            document: path.basename(file, extension),

                            filename: file,
                            extension,

                            path: filePath
                        });

                    }

                }

            }

        }

        return documents;

    }

}