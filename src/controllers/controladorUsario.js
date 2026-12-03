import { cadastrar, listarUsuarios, removerUsuario } from "../services/servicoUsuario.js";
import { exigirAutenticacao, obterUsuarioOpcional } from "../services/servicoAutenticacao.js";

export async function Cadastrar(requisicao, resposta) {
    try {
        const usuarioAutenticado = await obterUsuarioOpcional(requisicao);
        const usuario = await cadastrar(requisicao.body, usuarioAutenticado);

        return resposta.status(201).json({
            mensagem: "Usuário cadastrado com sucesso",
            usuario
        });

    } catch (erro) {
        const status = erro.message.includes("já está") ? 409 : 400;
        return resposta.status(status).json({
            mensagem: erro.message
        });
    }
}

export async function ListarUsuarios(requisicao, resposta) {
    try {
        await exigirAutenticacao(requisicao, { admin: true });
        const usuarios = await listarUsuarios();

        return resposta.status(200).json({
            mensagem: "Usuários listados com sucesso",
            usuarios
        });
    } catch (erro) {
        return resposta.status(erro.status || 400).json({
            mensagem: erro.message
        });
    }
}

export async function RemoverUsuario(requisicao, resposta) {
    try {
        const admin = await exigirAutenticacao(requisicao, { admin: true });
        const idUsuario = Number(requisicao.params.id);
        await removerUsuario(idUsuario, admin.usuarioId);

        return resposta.status(200).json({
            mensagem: "Usuário removido com sucesso"
        });
    } catch (erro) {
        const status = erro.status || (erro.message.includes("não encontrado") ? 404 : 400);
        return resposta.status(status).json({
            mensagem: erro.message
        });
    }
}