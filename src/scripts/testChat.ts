import { ChatService } from "../services/llm/ChatService";

const preguntas = {
    // Z120T
    1: "¿Cuál es la velocidad de impresión de la Z120T?",
    2: "¿Qué interfaz de comunicación tiene la Z120T?",
    3: "¿Cuánta memoria RAM tiene la Z120T?",
    4: "¿Cuál es el peso de la z120t?",
    5: "¿Qué sistemas operativos soporta el driver de la Z120T?",

    // Z220T
    6: "¿Cuál es la resolución de impresión de la Z220T?",
    7: "¿Qué tipos de cinta soporta la Z220T?",
    8: "¿Cuál es el consumo eléctrico de la Z220T?",
    9: "¿Qué temperatura de operación soporta la Z220T?",
    10: "¿Cuál es el peso de la Z220T?",

    // Z411T
    11: "¿Cuál es la velocidad máxima de impresión de la Z411T?",
    12: "¿Qué puertos de comunicación tiene la Z411T?",
    13: "¿Cuánta memoria RAM tiene la Z411T?",
    14: "¿Qué lenguajes de impresión soporta la Z411T?",
    15: "¿Cuál es la longitud máxima de la cinta de la Z411T?",

    // Mixtas
    16: "¿Qué impresoras tienes disponibles?",
    17: "¿Cuáles impresoras son industriales?",
    18: "¿Cuáles impresoras no son industriales?",
    19: "¿Qué productos de la marca Barpos tienes?",
    20: "¿Cuáles impresoras tienen WiFi?",
}

async function run() {

    const chat = new ChatService();

    const indicePregunta = 16;

    const answer = await chat.ask(
        preguntas[indicePregunta]
    );

    console.log(`Pregunta: ${preguntas[indicePregunta]}`);
    console.log(`Respuesta IA: ${answer}`);
}

run();