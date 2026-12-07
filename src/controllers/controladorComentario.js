import {
    listarComentariosPorEvento,
    criarComentario
} from "../services/servicoComentario.js";
import { exigirAutenticacao } from "../services/servicoAutenticacao.js";

export async function ListarComentarios(requisicao, resposta) {
    try {
        const eventoId = Number(requisicao.params.eventoId);
        const comentarios = await listarComentariosPorEvento(eventoId);
        return resposta.status(200).json({
            mensagem: "Comentários listados com sucesso",
            comentarios
        });
    } catch (erro) {
        const status = erro.message.includes("não encontrado") ? 404 : 400;
        return resposta.status(status).json({
            mensagem: erro.message
        });
    }
}

export async function CriarComentario(requisicao, resposta) {
    try {
        const usuario = await exigirAutenticacao(requisicao);
        const comentario = await criarComentario(requisicao.body, usuario);
        return resposta.status(201).json({
            mensagem: "Comentário publicado com sucesso",
            comentario
        });
    } catch (erro) {
        const status = erro.status || (erro.message.includes("não encontrado") ? 404 : 400);
        return resposta.status(status).json({
            mensagem: erro.message
        });
    }
}
