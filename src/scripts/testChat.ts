import { ChatService } from "../services/llm/ChatService";

const preguntas = {
    // Z120T
    1: "¿Cuál es la velocidad de impresión de la Z120T?",
    2: "¿Qué interfaz de comunicación tiene la Z120T?",
    3: "¿Cuánta memoria RAM tiene la Z120T?",
    4: "¿Cuál es el peso de la z120t?",
    5: "¿Qué sistemas operativos soporta el driver de la Z120T?",
    6: "¿La impresora Z120T es industrial?",
    7: "¿La impresora Z120T es de escritorio?",
    8: "¿La impresora Z120T tiene WiFi?",

    // Z220T
    9: "¿Cuál es la resolución de impresión de la Z220T?",
    10: "¿Qué tipos de cinta soporta la Z220T?",
    11: "¿Cuál es el consumo eléctrico de la Z220T?",
    12: "¿Qué temperatura de operación soporta la Z220T?",
    13: "¿Cuál es el peso de la Z220T?",
    14: "¿La impresora Z220T es industrial?",

    // Z411T
    15: "¿Cuál es la velocidad máxima de impresión de la Z411T?",
    16: "¿Qué puertos de comunicación tiene la Z411T?",
    17: "¿Cuánta memoria RAM tiene la Z411T?",
    18: "¿Qué lenguajes de impresión soporta la Z411T?",
    19: "¿Cuál es la longitud máxima de la cinta de la Z411T?",

    // Mixtas
    20: "¿Qué impresoras tienes disponibles?",
    21: "¿Cuáles impresoras son industriales?",
    22: "¿Cuáles impresoras no son industriales?",
    23: "¿Qué productos de la marca Barpos tienes?",
    24: "¿Cuáles impresoras tienen WiFi?",
}

async function run() {
    const chat = new ChatService();

    const indicePregunta = 14;

    const answer = await chat.ask(
        preguntas[indicePregunta]
    );

    console.log(`Pregunta: ${preguntas[indicePregunta]}`);
    console.log(`Respuesta IA: ${answer}`);
}

run();