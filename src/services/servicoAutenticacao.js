import crypto from "crypto";
import bcrypt from "bcryptjs";
import { executar } from "../db/conexao.js";
import { LIMITES, validarMatricula, validarSiape } from "../utils/validacao.js";

// Segredo de assinatura de sessão (em produção, configure SESSION_SECRET no ambiente)
const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString("hex");
const DURACAO_SESSAO_MS = 7 * 24 * 60 * 60 * 1000;
const tokensRevogados = new Set();

function gerarTokenAssinado(usuarioId) {
    const payload = Buffer.from(
        JSON.stringify({
            uid: Number(usuarioId),
            exp: Date.now() + DURACAO_SESSAO_MS,
            jti: crypto.randomBytes(8).toString("hex")
        }),
        "utf8"
    ).toString("base64url");

    const assinatura = crypto
        .createHmac("sha256", SESSION_SECRET)
        .update(payload)
        .digest("base64url");

    return `${payload}.${assinatura}`;
}

function validarTokenAssinado(token) {
    if (!token || typeof token !== "string" || !token.includes(".")) return null;
    if (tokensRevogados.has(token)) return null;

    const partes = token.split(".");
    if (partes.length !== 2) return null;

    const [payloadB64, assinaturaB64] = partes;
    const assinaturaEsperada = crypto
        .createHmac("sha256", SESSION_SECRET)
        .update(payloadB64)
        .digest("base64url");

    const bufRecebida = Buffer.from(assinaturaB64);
    const bufEsperada = Buffer.from(assinaturaEsperada);
    if (bufRecebida.length !== bufEsperada.length || !crypto.timingSafeEqual(bufRecebida, bufEsperada)) {
        return null;
    }

    try {
        const dados = JSON.parse(Buffer.from(payloadB64, "base64url").toString("utf8"));
        if (!dados || !dados.uid || !dados.exp || Date.now() > Number(dados.exp)) {
            return null;
        }
        return dados;
    } catch {
        return null;
    }
}

export async function login(dados) {
    const {
        identificador,
        senha,
        tipo
    } = dados;

    if (!identificador || !senha || tipo === undefined) {
        throw new Error("Identificador (matrícula ou SIAPE), senha e tipo devem ser preenchidos.");
    }

    const tipoNumerico = Number(tipo);
    if (tipoNumerico !== 0 && tipoNumerico !== 1) {
        throw new Error("Tipo de usuário inválido. Informe 0 para Organizador ou 1 para Participante.");
    }

    if (typeof senha !== "string" || senha.length === 0) {
        throw new Error("Identificador (matrícula ou SIAPE), senha e tipo devem ser preenchidos.");
    }

    if (senha.length > LIMITES.USUARIO_SENHA_MAX) {
        throw new Error(`A senha deve ter no máximo ${LIMITES.USUARIO_SENHA_MAX} caracteres.`);
    }

    let resultado;

    if (tipoNumerico === 0) {
        // Organizador busca exclusivamente por SIAPE (exatamente 8 dígitos numéricos, preservando zeros à esquerda)
        const siapeValidado = validarSiape(identificador);
        resultado = await executar(
            `SELECT * FROM Usuario
             WHERE siape = ? AND tipo = 0`,
            [siapeValidado]
        );
    } else {
        // Participante busca exclusivamente por matrícula
        const matriculaValidada = validarMatricula(identificador);
        resultado = await executar(
            `SELECT * FROM Usuario
             WHERE matricula = ? AND tipo = 1`,
            [matriculaValidada]
        );
    }

    if (!resultado || resultado.length === 0) {
        throw new Error("Credenciais inválidas. Verifique o número de identificação e senha informados.");
    }

    const usuario = resultado[0];

    // Impedimento de que participante seja tratado como organizador ou vice-versa
    if (Number(usuario.tipo) !== tipoNumerico) {
        throw new Error("O tipo de usuário informado não corresponde ao cadastro.");
    }

    const senhaValida = await bcrypt.compare(senha, usuario.senha);

    if (!senhaValida) {
        throw new Error("Credenciais inválidas. Verifique o número de identificação e senha informados.");
    }

    // Criar token assinado para sessão persistente entre reinicializações
    const token = gerarTokenAssinado(usuario.usuarioId);
    const usuarioLimpo = {
        usuarioId: usuario.usuarioId,
        nome: usuario.nome,
        email: usuario.email,
        matricula: usuario.matricula,
        siape: usuario.siape,
        tipo: Number(usuario.tipo),
        adm: Number(usuario.tipo) === 0 ? Boolean(usuario.adm) : false
    };

    return {
        token,
        usuario: usuarioLimpo
    };
}

export async function logout(token) {
    if (token) {
        tokensRevogados.add(token);
    }
    return true;
}

export async function verificarSessao(token) {
    const dadosToken = validarTokenAssinado(token);
    if (!dadosToken) return null;

    // Revalida o usuário no banco para não confiar em cache desatualizado
    const resultado = await executar(
        `SELECT usuarioId, nome, email, matricula, siape, tipo, adm
         FROM Usuario
         WHERE usuarioId = ?`,
        [Number(dadosToken.uid)]
    );

    if (!resultado || resultado.length === 0) {
        return null;
    }

    const u = resultado[0];
    return {
        usuarioId: u.usuarioId,
        nome: u.nome,
        email: u.email,
        matricula: u.matricula,
        siape: u.siape,
        tipo: Number(u.tipo),
        adm: Number(u.tipo) === 0 ? Boolean(u.adm) : false
    };
}

export function extrairToken(requisicao) {
    const authHeader = requisicao.headers?.authorization;
    if (authHeader && authHeader.startsWith("Bearer ")) {
        return authHeader.substring(7).trim();
    }
    if (requisicao.query?.token) {
        return String(requisicao.query.token).trim();
    }
    return null;
}

export async function exigirAutenticacao(requisicao, opcoes = {}) {
    const token = extrairToken(requisicao);
    if (!token) {
        const erro = new Error("Autenticação necessária. Faça login para continuar.");
        erro.status = 401;
        throw erro;
    }

    const usuario = await verificarSessao(token);
    if (!usuario) {
        const erro = new Error("Sessão inválida ou expirada. Faça login novamente.");
        erro.status = 401;
        throw erro;
    }

    if (opcoes.organizador && Number(usuario.tipo) !== 0) {
        const erro = new Error("Acesso restrito a organizadores.");
        erro.status = 403;
        throw erro;
    }

    if (opcoes.admin && (Number(usuario.tipo) !== 0 || !usuario.adm)) {
        const erro = new Error("Acesso restrito a administradores.");
        erro.status = 403;
        throw erro;
    }

    return usuario;
}

export async function obterUsuarioOpcional(requisicao) {
    const token = extrairToken(requisicao);
    if (!token) return null;
    return await verificarSessao(token).catch(() => null);
}