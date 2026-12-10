import {
    filtrarEventos,
    pesquisarEventos,
    cadastrarEvento,
    deletarEvento,
    editarEvento,
    listarDetalhesEvento,
    listarEventos,
    listarEventosPorOrganizador,
    salvarImagemEvento,
    removerImagemEvento,
    listarImagensEvento,
    buscarArquivoImagemEvento
} from "../services/servicoEvento.js";
import { exigirAutenticacao } from "../services/servicoAutenticacao.js";

export async function CadastrarEvento(requisicao, resposta) {
    try {
        const usuario = await exigirAutenticacao(requisicao, { organizador: true });
        const evento = await cadastrarEvento({
            ...requisicao.body,
            idOrganizador: usuario.usuarioId
        });

        return resposta.status(201).json({
            mensagem: "Evento cadastrado com sucesso",
            evento
        });

    } catch (erro) {
        return resposta.status(erro.status || 400).json({
            mensagem: erro.message
        });
    }
}

export async function ListarEventos(requisicao, resposta) {
    try {
        const { pesquisa, tipo, categoria, data, cargaHoraria } = requisicao.query;

        if (pesquisa || tipo || categoria || data || cargaHoraria) {
            const eventos = await filtrarEventos(requisicao.query);
            return resposta.status(200).json({
                mensagem: "Eventos listados com sucesso",
                eventos
            });
        }

        const eventos = await listarEventos();

        return resposta.status(200).json({
            mensagem: "Eventos listados com sucesso",
            eventos
        });

    } catch (erro) {
        return resposta.status(400).json({
            mensagem: erro.message
        });
    }
}

export async function ListarMeusEventos(requisicao, resposta) {
    try {
        const usuario = await exigirAutenticacao(requisicao, { organizador: true });
        const eventos = await listarEventosPorOrganizador(usuario.usuarioId);

        return resposta.status(200).json({
            mensagem: "Eventos do organizador listados com sucesso",
            eventos
        });
    } catch (erro) {
        return resposta.status(erro.status || 400).json({
            mensagem: erro.message
        });
    }
}

export async function ListarDetalhesEventos(requisicao, resposta) {
    try {
        const id = Number(requisicao.params.id || requisicao.query.id);
        const detalhesEventos = await listarDetalhesEvento(id);

        return resposta.status(200).json({
            mensagem: "Detalhes do evento listados com sucesso",
            detalhesEventos
        });

    } catch (erro) {
        const status = erro.message.includes("não encontrado") ? 404 : 400;
        return resposta.status(status).json({
            mensagem: erro.message
        });
    }
}

export async function EditarEvento(requisicao, resposta) {
    try {
        const usuario = await exigirAutenticacao(requisicao, { organizador: true });
        const idEvento = Number(requisicao.params.id);
        const eventoEditado = await editarEvento(idEvento, usuario.usuarioId, requisicao.body, Boolean(usuario.adm));

        return resposta.status(200).json({
            mensagem: "Evento editado com sucesso",
            eventoEditado
        });

    } catch (erro) {
        const status = erro.status || (erro.message.includes("não autorizado") ? 403 : (erro.message.includes("não encontrado") ? 404 : 400));
        return resposta.status(status).json({
            mensagem: erro.message
        });
    }
}

export async function DeletarEvento(requisicao, resposta) {
    try {
        const usuario = await exigirAutenticacao(requisicao, { organizador: true });
        const idEvento = Number(requisicao.params.id);

        await deletarEvento(idEvento, usuario.usuarioId, Boolean(usuario.adm));

        return resposta.status(200).json({
            mensagem: "Evento deletado com sucesso"
        });

    } catch (erro) {
        const status = erro.status || (erro.message.includes("não autorizado") ? 403 : (erro.message.includes("não encontrado") ? 404 : 400));
        return resposta.status(status).json({
            mensagem: erro.message
        });
    }
}

export async function PesquisarEventos(requisicao, resposta) {
    try {
        const pesquisa = requisicao.query.pesquisa || "";
        const eventosEncontrados = await pesquisarEventos(pesquisa);

        return resposta.status(200).json({
            mensagem: "Eventos encontrados com sucesso",
            eventosEncontrados
        });

    } catch (erro) {
        return resposta.status(400).json({
            mensagem: erro.message
        });
    }
}

export async function FiltrarEventos(requisicao, resposta) {
    try {
        const eventosFiltrados = await filtrarEventos(requisicao.query);

        return resposta.status(200).json({
            mensagem: "Eventos filtrados com sucesso",
            eventosFiltrados
        });

    } catch (erro) {
        return resposta.status(400).json({
            mensagem: erro.message
        });
    }
}

export async function UploadImagemEvento(requisicao, resposta) {
    try {
        const usuario = await exigirAutenticacao(requisicao, { organizador: true });
        const idEvento = Number(requisicao.params.id);
        const imagem = await salvarImagemEvento(
            idEvento,
            usuario.usuarioId,
            requisicao.body,
            Boolean(usuario.adm)
        );

        return resposta.status(201).json({
            mensagem: "Imagem enviada com sucesso",
            imagem
        });
    } catch (erro) {
        const status = erro.status || (erro.message.includes("não autorizado") ? 403 : (erro.message.includes("não encontrado") ? 404 : 400));
        return resposta.status(status).json({
            mensagem: erro.message
        });
    }
}

export async function DeletarImagemEvento(requisicao, resposta) {
    try {
        const usuario = await exigirAutenticacao(requisicao, { organizador: true });
        const idEvento = Number(requisicao.params.id);
        const resultado = await removerImagemEvento(
            idEvento,
            usuario.usuarioId,
            Boolean(usuario.adm)
        );

        return resposta.status(200).json(resultado);
    } catch (erro) {
        const status = erro.status || (erro.message.includes("não autorizado") ? 403 : (erro.message.includes("não encontrado") ? 404 : 400));
        return resposta.status(status).json({
            mensagem: erro.message
        });
    }
}

export async function ListarImagensEvento(requisicao, resposta) {
    try {
        const idEvento = Number(requisicao.params.id);
        const imagens = await listarImagensEvento(idEvento);
        return resposta.status(200).json({
            mensagem: "Imagens listadas com sucesso",
            imagens
        });
    } catch (erro) {
        return resposta.status(400).json({
            mensagem: erro.message
        });
    }
}

export async function ServirImagemEvento(requisicao, resposta) {
    try {
        const imagemId = Number(requisicao.params.imagemId);
        const arquivo = await buscarArquivoImagemEvento(imagemId);

        if (arquivo.redirectUrl) {
            return resposta.redirect(arquivo.redirectUrl);
        }

        resposta.setHeader("Content-Type", arquivo.contentType);
        resposta.setHeader("Cache-Control", "public, max-age=86400");
        resposta.setHeader("X-Content-Type-Options", "nosniff");
        return resposta.status(200).send(arquivo.buffer);
    } catch (erro) {
        return resposta.status(erro.status || 404).json({
            mensagem: erro.message || "Imagem do evento não encontrada."
        });
    }
}