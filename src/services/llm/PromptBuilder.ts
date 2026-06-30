export class PromptBuilder {

    public build(query: string, contexts: string[]) {

        return `
Eres un experto técnico en equipos industriales.

Responde SOLO usando el contexto entregado.
Si no está en el contexto, di "no tengo información suficiente".

---

CONTEXTO:
${contexts.join("\n\n")}

---

PREGUNTA:
${query}

---

RESPUESTA:
`;
    }
}