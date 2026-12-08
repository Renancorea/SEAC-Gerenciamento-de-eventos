import "dotenv/config";
import express from "express";
import path from "path";
import { fileURLToPath } from "url";

import Conexao, { aguardarConexaoInicial, verificarSaudeBanco } from "./db/conexao.js";
import Tabelas from "./db/tabelas.js";

import rotaUsuario from "./routes/rotaUsuario.js";
import rotaAutenticacao from "./routes/rotaAutenticacao.js";
import rotaEvento from "./routes/rotaEvento.js";
import rotaInscricao from "./routes/rotaInscricao.js";
import rotaCertificado from "./routes/rotaCertificado.js";
import rotaRelatorio from "./routes/rotaRelatorio.js";
import rotaAcao from "./routes/rotaAcao.js";
import rotaComentario from "./routes/rotaComentario.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();

// Necessário atrás de proxies reversos HTTPS (Render, Railway, Nginx)
app.set("trust proxy", 1);

// Cabeçalhos básicos de segurança HTTP
app.use((requisicao, resposta, next) => {
    resposta.setHeader("X-Content-Type-Options", "nosniff");
    resposta.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
    next();
});

// Configuração de CORS para produção (frontend e backend em domínios separados) e desenvolvimento local
const origensPermitidas = new Set(
    String(process.env.CORS_ORIGINS || "")
        .split(",")
        .map((origem) => origem.trim().replace(/\/+$/, ""))
        .filter(Boolean)
);

function origemEhPermitida(origin) {
    if (!origin) return false;
    const limpa = origin.replace(/\/+$/, "");
    if (origensPermitidas.has(limpa)) return true;
    return /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(limpa);
}

app.use((requisicao, resposta, next) => {
    const origin = requisicao.headers.origin;
    if (origin && origemEhPermitida(origin)) {
        resposta.setHeader("Access-Control-Allow-Origin", origin);
        resposta.setHeader("Vary", "Origin");
        resposta.setHeader("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS");
        resposta.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");
    }

    if (requisicao.method === "OPTIONS") {
        return resposta.sendStatus(origin && !origemEhPermitida(origin) ? 403 : 204);
    }

    next();
});

app.use(express.json({ limit: "5mb" }));

// Rotas da API REST
app.use("/api/usuarios", rotaUsuario);
app.use("/api/auth", rotaAutenticacao);
app.use("/api/eventos", rotaEvento);
app.use("/api/inscricoes", rotaInscricao);
app.use("/api/certificados", rotaCertificado);
app.use("/api/relatorios", rotaRelatorio);
app.use("/api/acoes", rotaAcao);
app.use("/api/comentarios", rotaComentario);

app.get("/api", (requisicao, resposta) => {
    resposta.json({ mensagem: "API do SEAC funcionando!", status: "online" });
});

app.get("/api/health", async (requisicao, resposta) => {
    try {
        const db = await verificarSaudeBanco();
        return resposta.status(200).json({ status: "ok", database: db });
    } catch (erro) {
        return resposta.status(503).json({
            status: "erro",
            mensagem: "Falha ao comunicar com o banco de dados MySQL."
        });
    }
});

// Arquivos estáticos e páginas do frontend
app.get("/", (requisicao, resposta) => {
    resposta.redirect("/inicio/");
});

const pastaUploads = process.env.UPLOADS_DIR
    ? path.resolve(process.env.UPLOADS_DIR)
    : path.join(__dirname, "../uploads");

app.use("/uploads", express.static(pastaUploads));
app.use("/certificados", express.static(path.join(__dirname, "../certificados")));
app.use("/relatorios", express.static(path.join(__dirname, "../relatorios")));
app.use(express.static(path.join(__dirname, "../pages")));

// Tratamento global de erros sem vazar detalhes internos em produção
app.use((erro, requisicao, resposta, next) => {
    console.error("[SEAC] Erro não tratado:", erro?.message || erro);
    if (resposta.headersSent) return next(erro);
    return resposta.status(erro?.status || 500).json({
        mensagem: "Erro interno no servidor."
    });
});

const porta = process.env.PORT || 3000;

aguardarConexaoInicial()
    .then(() => Tabelas.initialize(Conexao))
    .finally(() => {
        app.listen(porta, "0.0.0.0", () => {
            console.log(`Servidor SEAC rodando em http://0.0.0.0:${porta}`);
        });
    });
