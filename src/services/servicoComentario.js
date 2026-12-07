import { executar } from "../db/conexao.js";

export async function listarComentariosPorEvento(eventoId) {
    const eid = Number(eventoId);
    if (!eid) {
        throw new Error("Identificador do evento não informado.");
    }

    const eventoExiste = await executar(
        `SELECT eventoId FROM Evento WHERE eventoId = ?`,
        [eid]
    );
    if (eventoExiste.length === 0) {
        throw new Error("Evento não encontrado.");
    }

    const comentarios = await executar(
        `SELECT c.comentarioId, c.texto, c.dataCriacao, c.usuarioId, c.eventoId,
                u.nome AS nomeUsuario
         FROM Comentario c
         INNER JOIN Usuario u ON c.usuarioId = u.usuarioId
         WHERE c.eventoId = ?
         ORDER BY c.comentarioId DESC`,
        [eid]
    );

    return comentarios;
}

export async function criarComentario(dados, usuario) {
    const eid = Number(dados?.eventoId);
    const texto = String(dados?.texto || "").trim();

    if (!eid) {
        throw new Error("Identificador do evento é obrigatório.");
    }
    if (!texto) {
        throw new Error("Escreva um comentário antes de enviar.");
    }
    if (texto.length > 1000) {
        throw new Error("O comentário deve ter no máximo 1000 caracteres.");
    }

    const eventoExiste = await executar(
        `SELECT eventoId FROM Evento WHERE eventoId = ?`,
        [eid]
    );
    if (eventoExiste.length === 0) {
        throw new Error("Evento não encontrado.");
    }

    const resultado = await executar(
        `INSERT INTO Comentario (texto, usuarioId, eventoId) VALUES (?, ?, ?)`,
        [texto, Number(usuario.usuarioId), eid]
    );

    return {
        comentarioId: resultado.insertId,
        texto,
        dataCriacao: new Date().toISOString(),
        usuarioId: Number(usuario.usuarioId),
        eventoId: eid,
        nomeUsuario: usuario.nome || "Usuário SEAC"
    };
}
