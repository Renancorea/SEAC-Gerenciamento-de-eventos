import bcrypt from "bcryptjs";
import { executar } from "../db/conexao.js";
import {
    validarEmailUsuario,
    validarMatricula,
    validarNomeUsuario,
    validarSenhaCadastro,
    validarSiape
} from "../utils/validacao.js";

export async function cadastrar(dados, usuarioAutenticado = null) {
    const {
        nome,
        matricula,
        email,
        tipo,
        siape,
        senha,
        adm
    } = dados;

    const tipoNumerico = Number(tipo);

    if (tipo === undefined || tipo === "" || (tipoNumerico !== 0 && tipoNumerico !== 1)) {
        throw new Error("Tipo de usuário inválido. Informe 0 para Organizador ou 1 para Participante.");
    }

    if (!nome || String(nome).trim() === "" || !email || !senha) {
        throw new Error("Nome, e-mail e senha são obrigatórios.");
    }

    const nomeLimpo = validarNomeUsuario(nome);
    const emailNormalizado = validarEmailUsuario(email);
    validarSenhaCadastro(senha);

    // Validação de e-mail duplicado comum a todos os usuários
    const emailResultado = await executar(
        "SELECT usuarioId FROM Usuario WHERE email = ?",
        [emailNormalizado]
    );

    if (emailResultado.length > 0) {
        throw new Error("Este e-mail já está cadastrado.");
    }

    let matriculaFinal = null;
    let siapeFinal = null;
    let admFinal = false;

    if (tipoNumerico === 0) {
        // Organizador: SIAPE tratado como string de exatamente 8 dígitos numéricos
        siapeFinal = validarSiape(siape);

        const siapeResultado = await executar(
            "SELECT usuarioId FROM Usuario WHERE siape = ?",
            [siapeFinal]
        );

        if (siapeResultado.length > 0) {
            throw new Error("Este SIAPE já está cadastrado.");
        }

        // Apenas um administrador autenticado pode conceder permissão administrativa no cadastro
        admFinal = Boolean(adm) && Boolean(usuarioAutenticado?.adm);
    } else {
        // Participante
        matriculaFinal = validarMatricula(matricula);

        const matriculaResultado = await executar(
            "SELECT usuarioId FROM Usuario WHERE matricula = ?",
            [matriculaFinal]
        );

        if (matriculaResultado.length > 0) {
            throw new Error("Esta matrícula já está cadastrada.");
        }

        // Participante NUNCA pode ser administrador ou organizador
        admFinal = false;
    }

    const senhaHash = await bcrypt.hash(String(senha), 10);

    const resultadoInsert = await executar(
        `INSERT INTO Usuario
        (nome, matricula, email, tipo, siape, senha, adm)
        VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [nomeLimpo, matriculaFinal, emailNormalizado, tipoNumerico, siapeFinal, senhaHash, admFinal ? 1 : 0]
    );

    return {
        usuarioId: resultadoInsert.insertId,
        nome: String(nome).trim(),
        email: emailNormalizado,
        tipo: tipoNumerico,
        matricula: matriculaFinal,
        siape: siapeFinal,
        adm: admFinal
    };
}

export async function listarUsuarios() {
    const [usuarios, inscricoes] = await Promise.all([
        executar("SELECT usuarioId, nome, email, matricula, siape, tipo, adm FROM Usuario ORDER BY nome ASC"),
        executar("SELECT usuarioId FROM Inscricao")
    ]);

    const contagemInscricoes = new Map();
    for (const ins of inscricoes) {
        const uid = Number(ins.usuarioId);
        contagemInscricoes.set(uid, (contagemInscricoes.get(uid) || 0) + 1);
    }

    return usuarios.map(u => ({
        usuarioId: u.usuarioId,
        nome: u.nome,
        email: u.email,
        matricula: u.matricula || null,
        siape: u.siape || null,
        tipo: Number(u.tipo),
        adm: Number(u.tipo) === 0 ? Boolean(u.adm) : false,
        totalInscricoes: contagemInscricoes.get(Number(u.usuarioId)) || 0
    }));
}

export async function removerUsuario(idUsuario, idSolicitante) {
    const uid = Number(idUsuario);
    if (!uid) {
        throw new Error("Identificador do usuário não informado.");
    }

    if (Number(idSolicitante) === uid) {
        throw new Error("Não é possível remover o próprio usuário administrador autenticado.");
    }

    const resultado = await executar(
        "SELECT usuarioId, nome, tipo, adm FROM Usuario WHERE usuarioId = ?",
        [uid]
    );

    if (!resultado || resultado.length === 0) {
        throw new Error("Usuário não encontrado.");
    }

    const alvo = resultado[0];
    if (Number(alvo.tipo) === 0 && Boolean(alvo.adm)) {
        throw new Error("Não é permitido remover uma conta com permissão de administrador.");
    }

    const eventosDoUsuario = await executar(
        "SELECT eventoId FROM Evento WHERE idOrganizador = ?",
        [uid]
    );

    if (eventosDoUsuario.length > 0) {
        throw new Error("Não é possível remover este organizador enquanto ele possuir eventos cadastrados.");
    }

    await executar("DELETE FROM Comentario WHERE usuarioId = ?", [uid]);
    await executar("DELETE FROM Certificado WHERE usuarioId = ?", [uid]);
    await executar("DELETE FROM Inscricao WHERE usuarioId = ?", [uid]);
    await executar("DELETE FROM Usuario WHERE usuarioId = ?", [uid]);

    return { mensagem: "Usuário removido com sucesso." };
}