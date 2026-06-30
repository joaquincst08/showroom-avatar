import express from "express";

const app = express();

app.use(express.json());

app.get("/", (_, res) => {
    res.json({
        status: "ok",
        message: "AI Knowledge Server"
    });
});

export default app;