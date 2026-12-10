import fs from "fs";
import path from "path";
import crypto from "crypto";
import { executar } from "../db/conexao.js";
import { LIMITES } from "../utils/validacao.js";

function normalizarUrlImagemEvento(img) {
    if (!img || !img.caminho) return null;
    const caminho = String(img.caminho).trim();
    if (!caminho) return null;
    if (caminho.startsWith("data:image/")) {
        return `/api/eventos/imagens/${Number(img.imagemId)}/arquivo`;
    }
    return caminho;
}

async function enriquecerEventos(listaEventos) {
    if (!listaEventos || listaEventos.length === 0) return [];

    const [usuarios, inscricoes, imagens] = await Promise.all([
        executar("SELECT usuarioId, nome FROM Usuario"),
        executar("SELECT eventoId, usuarioId, presente FROM Inscricao"),
        executar("SELECT * FROM EventoImagem")
    ]);

    const mapaOrganizadores = new Map();
    for (const u of usuarios) {
        mapaOrganizadores.set(Number(u.usuarioId), u.nome);
    }

    const contagemInscritos = new Map();
    for (const i of inscricoes) {
        const eid = Number(i.eventoId);
        contagemInscritos.set(eid, (contagemInscritos.get(eid) || 0) + 1);
    }

    const mapaImagens = new Map();
    for (const img of imagens) {
        const urlNormalizada = normalizarUrlImagemEvento(img);
        if (urlNormalizada) {
            mapaImagens.set(Number(img.eventoId), urlNormalizada);
        }
    }

    return listaEventos.map(ev => {
        const eid = Number(ev.eventoId);
        const totalInscritos = contagemInscritos.get(eid) || 0;
        const assentos = Number(ev.assentos) || 0;
        return {
            ...ev,
            organizadorNome: mapaOrganizadores.get(Number(ev.idOrganizador)) || "Organizador IFCE",
            quantidadeInscritos: totalInscritos,
            assentosDisponiveis: Math.max(0, assentos - totalInscritos),
            imagem: mapaImagens.get(eid) || null
        };
    });
}

export async function cadastrarEvento(dados) {
    const {
        nome,
        local,
        data,
        horario,
        descricao,
        tipo,
        assentos,
        categoria,
        idOrganizador,
        cargaHoraria
    } = dados;

    if (!nome || String(nome).trim() === "" || !local || String(local).trim() === "" || !data || !horario || assentos == null || !idOrganizador) {
        throw new Error("Todos os campos obrigatórios (nome, local, data, horário, assentos, organizador) devem ser preenchidos.");
    }

    const nomeLimpo = String(nome).trim();
    const localLimpo = String(local).trim();
    const descricaoLimpa = descricao ? String(descricao).trim() : null;
    const tipoLimpo = tipo ? String(tipo).trim() : null;
    const categoriaLimpa = categoria ? String(categoria).trim() : null;

    if (nomeLimpo.length > LIMITES.EVENTO_NOME_MAX) {
        throw new Error(`O nome do evento deve ter no máximo ${LIMITES.EVENTO_NOME_MAX} caracteres.`);
    }
    if (localLimpo.length > LIMITES.EVENTO_LOCAL_MAX) {
        throw new Error(`O local do evento deve ter no máximo ${LIMITES.EVENTO_LOCAL_MAX} caracteres.`);
    }
    if (descricaoLimpa && descricaoLimpa.length > LIMITES.EVENTO_DESCRICAO_MAX) {
        throw new Error(`A descrição do evento deve ter no máximo ${LIMITES.EVENTO_DESCRICAO_MAX} caracteres.`);
    }
    if (tipoLimpo && tipoLimpo.length > LIMITES.EVENTO_TIPO_MAX) {
        throw new Error(`O tipo do evento deve ter no máximo ${LIMITES.EVENTO_TIPO_MAX} caracteres.`);
    }
    if (categoriaLimpa && categoriaLimpa.length > LIMITES.EVENTO_CATEGORIA_MAX) {
        throw new Error(`A categoria do evento deve ter no máximo ${LIMITES.EVENTO_CATEGORIA_MAX} caracteres.`);
    }

    const assentosNum = Number(assentos);
    if (!Number.isInteger(assentosNum) || assentosNum < LIMITES.EVENTO_ASSENTOS_MIN || assentosNum > LIMITES.EVENTO_ASSENTOS_MAX) {
        throw new Error(`A quantidade de assentos deve ser um número inteiro entre ${LIMITES.EVENTO_ASSENTOS_MIN} e ${LIMITES.EVENTO_ASSENTOS_MAX}.`);
    }

    let cargaNum = 0;
    if (cargaHoraria != null && cargaHoraria !== "") {
        cargaNum = Number(cargaHoraria);
        if (isNaN(cargaNum) || cargaNum <= 0 || cargaNum > LIMITES.EVENTO_CARGA_HORARIA_MAX) {
            throw new Error(`A carga horária deve ser maior que zero e no máximo ${LIMITES.EVENTO_CARGA_HORARIA_MAX} horas.`);
        }
    }

    const organizadorResultado = await executar(
        "SELECT usuarioId, nome, tipo FROM Usuario WHERE usuarioId = ?",
        [Number(idOrganizador)]
    );

    if (organizadorResultado.length === 0) {
        throw new Error("Organizador não encontrado no sistema.");
    }

    const organizador = organizadorResultado[0];
    if (Number(organizador.tipo) !== 0) {
        throw new Error("O usuário informado não possui perfil de organizador (tipo = 0).");
    }

    const resultadoInsert = await executar(
        `INSERT INTO Evento
        (nome, local, data, horario, descricao, tipo, assentos, categoria, idOrganizador, cargaHoraria)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
            nomeLimpo,
            localLimpo,
            data,
            horario,
            descricaoLimpa,
            tipoLimpo,
            assentosNum,
            categoriaLimpa,
            Number(idOrganizador),
            cargaNum
        ]
    );

    return {
        eventoId: resultadoInsert.insertId,
        nome: nomeLimpo,
        local: localLimpo,
        data,
        horario,
        descricao: descricaoLimpa,
        tipo: tipoLimpo,
        assentos: assentosNum,
        categoria: categoriaLimpa,
        idOrganizador: Number(idOrganizador),
        organizadorNome: organizador.nome,
        cargaHoraria: cargaNum,
        quantidadeInscritos: 0,
        assentosDisponiveis: assentosNum,
        imagem: null
    };
}

export async function listarEventos() {
    const resultado = await executar(
        `SELECT * FROM Evento ORDER BY data ASC`
    );

    return await enriquecerEventos(resultado);
}

export async function listarEventosPorOrganizador(idOrganizador) {
    const uid = Number(idOrganizador);
    if (!uid) {
        throw new Error("Identificador do organizador não informado.");
    }

    const resultado = await executar(
        `SELECT * FROM Evento WHERE idOrganizador = ? ORDER BY data ASC`,
        [uid]
    );

    return await enriquecerEventos(resultado);
}

export async function listarDetalhesEvento(idEvento) {
    if (!idEvento) {
        throw new Error("Identificador do evento não informado.");
    }

    const eventoResultado = await executar(
        `SELECT * FROM Evento WHERE eventoId = ?`,
        [Number(idEvento)]
    );

    if (eventoResultado.length === 0) {
        throw new Error("Evento não encontrado.");
    }

    const [eventoEnriquecido] = await enriquecerEventos(eventoResultado);

    const [organizadorResultado, acoesResultado, imagensResultado] = await Promise.all([
        executar(
            `SELECT usuarioId, nome, email, siape FROM Usuario WHERE usuarioId = ?`,
            [eventoEnriquecido.idOrganizador]
        ),
        executar(
            `SELECT * FROM Acao WHERE eventoId = ?`,
            [Number(idEvento)]
        ),
        executar(
            `SELECT * FROM EventoImagem WHERE eventoId = ?`,
            [Number(idEvento)]
        )
    ]);

    return {
        evento: eventoEnriquecido,
        organizador: organizadorResultado[0] || null,
        acoes: acoesResultado || [],
        imagens: (imagensResultado || []).map((img) => ({
            ...img,
            caminho: normalizarUrlImagemEvento(img)
        }))
    };
}

function removerArquivosLocaisEvento(imagens = []) {
    if (!Array.isArray(imagens) || imagens.length === 0) return;

    const baseUploads = process.env.UPLOADS_DIR
        ? path.resolve(process.env.UPLOADS_DIR)
        : path.resolve("./uploads");
    const pastaEventos = path.join(baseUploads, "eventos");

    for (const img of imagens) {
        const caminho = String(img?.caminho || "").trim();
        if (!caminho.startsWith("/uploads/eventos/")) continue;

        const nomeArquivo = path.basename(caminho);
        if (!nomeArquivo || nomeArquivo === "." || nomeArquivo === "..") continue;

        const caminhoAbsoluto = path.join(pastaEventos, nomeArquivo);
        if (!caminhoAbsoluto.startsWith(pastaEventos + path.sep)) continue;

        try {
            if (fs.existsSync(caminhoAbsoluto)) {
                fs.unlinkSync(caminhoAbsoluto);
            }
        } catch (erro) {
            console.warn(`[SEAC] Não foi possível remover arquivo antigo (${nomeArquivo}):`, erro.message);
        }
    }
}

export async function deletarEvento(idEvento, idOrganizador, isAdmin = false) {
    if (!idEvento || !idOrganizador) {
        throw new Error("Identificador do evento e do organizador são obrigatórios.");
    }

    const eventoResultado = await executar(
        `SELECT * FROM Evento WHERE eventoId = ?`,
        [Number(idEvento)]
    );

    if (eventoResultado.length === 0) {
        throw new Error("Evento não encontrado.");
    }

    const evento = eventoResultado[0];

    if (!isAdmin && Number(evento.idOrganizador) !== Number(idOrganizador)) {
        throw new Error("Acesso não autorizado: você não é o organizador responsável por este evento.");
    }

    const certificadosVinculados = await executar(
        `SELECT certificadoId FROM Certificado WHERE eventoId = ?`,
        [Number(idEvento)]
    );

    if (certificadosVinculados.length > 0) {
        throw new Error("Não é possível excluir este evento pois já existem certificados emitidos para ele.");
    }

    const imagensEvento = await executar(
        `SELECT * FROM EventoImagem WHERE eventoId = ?`,
        [Number(idEvento)]
    );

    if (isAdmin) {
        await executar(
            `DELETE FROM Evento WHERE eventoId = ?`,
            [Number(idEvento)]
        );
    } else {
        await executar(
            `DELETE FROM Evento WHERE eventoId = ? AND idOrganizador = ?`,
            [Number(idEvento), Number(idOrganizador)]
        );
    }

    removerArquivosLocaisEvento(imagensEvento);

    return { mensagem: "Evento excluído com sucesso." };
}

export async function editarEvento(idEvento, idOrganizador, dados, isAdmin = false) {
    if (!idEvento || !idOrganizador) {
        throw new Error("Identificador do evento e do organizador são obrigatórios.");
    }

    const eventoResultado = await executar(
        `SELECT * FROM Evento WHERE eventoId = ?`,
        [Number(idEvento)]
    );

    if (eventoResultado.length === 0) {
        throw new Error("Evento não encontrado.");
    }

    const evento = eventoResultado[0];

    if (!isAdmin && Number(evento.idOrganizador) !== Number(idOrganizador)) {
        throw new Error("Acesso não autorizado: você não é o organizador responsável por este evento.");
    }

    const nome = dados.nome !== undefined ? String(dados.nome).trim() : evento.nome;
    const local = dados.local !== undefined ? String(dados.local).trim() : evento.local;
    const data = dados.data !== undefined ? dados.data : evento.data;
    const horario = dados.horario !== undefined ? dados.horario : evento.horario;
    const descricao = dados.descricao !== undefined
        ? (dados.descricao === null ? null : String(dados.descricao).trim())
        : evento.descricao;
    const tipo = dados.tipo !== undefined ? (dados.tipo ? String(dados.tipo).trim() : null) : evento.tipo;
    const categoria = dados.categoria !== undefined ? (dados.categoria ? String(dados.categoria).trim() : null) : evento.categoria;

    if (!nome || !local || !data || !horario) {
        throw new Error("Nome, local, data e horário são obrigatórios.");
    }
    if (nome.length > LIMITES.EVENTO_NOME_MAX) {
        throw new Error(`O nome do evento deve ter no máximo ${LIMITES.EVENTO_NOME_MAX} caracteres.`);
    }
    if (local.length > LIMITES.EVENTO_LOCAL_MAX) {
        throw new Error(`O local do evento deve ter no máximo ${LIMITES.EVENTO_LOCAL_MAX} caracteres.`);
    }
    if (descricao && descricao.length > LIMITES.EVENTO_DESCRICAO_MAX) {
        throw new Error(`A descrição do evento deve ter no máximo ${LIMITES.EVENTO_DESCRICAO_MAX} caracteres.`);
    }
    if (tipo && tipo.length > LIMITES.EVENTO_TIPO_MAX) {
        throw new Error(`O tipo do evento deve ter no máximo ${LIMITES.EVENTO_TIPO_MAX} caracteres.`);
    }
    if (categoria && categoria.length > LIMITES.EVENTO_CATEGORIA_MAX) {
        throw new Error(`A categoria do evento deve ter no máximo ${LIMITES.EVENTO_CATEGORIA_MAX} caracteres.`);
    }

    let assentos = evento.assentos;
    if (dados.assentos !== undefined) {
        const assentosNum = Number(dados.assentos);
        if (!Number.isInteger(assentosNum) || assentosNum < LIMITES.EVENTO_ASSENTOS_MIN || assentosNum > LIMITES.EVENTO_ASSENTOS_MAX) {
            throw new Error(`A quantidade de assentos deve ser um número inteiro entre ${LIMITES.EVENTO_ASSENTOS_MIN} e ${LIMITES.EVENTO_ASSENTOS_MAX}.`);
        }
        assentos = assentosNum;
    }

    let cargaHoraria = evento.cargaHoraria;
    if (dados.cargaHoraria !== undefined && dados.cargaHoraria !== "") {
        const cargaNum = Number(dados.cargaHoraria);
        if (isNaN(cargaNum) || cargaNum <= 0 || cargaNum > LIMITES.EVENTO_CARGA_HORARIA_MAX) {
            throw new Error(`A carga horária deve ser maior que zero e no máximo ${LIMITES.EVENTO_CARGA_HORARIA_MAX} horas.`);
        }
        cargaHoraria = cargaNum;
    }

    await executar(
        `UPDATE Evento
         SET nome = ?,
             local = ?,
             data = ?,
             horario = ?,
             descricao = ?,
             tipo = ?,
             assentos = ?,
             categoria = ?,
             cargaHoraria = ?
         WHERE eventoId = ? AND idOrganizador = ?`,
        [
            nome,
            local,
            data,
            horario,
            descricao,
            tipo,
            assentos,
            categoria,
            cargaHoraria,
            Number(idEvento),
            Number(evento.idOrganizador)
        ]
    );

    const atualizado = await executar(
        `SELECT * FROM Evento WHERE eventoId = ?`,
        [Number(idEvento)]
    );
    const [enriquecido] = await enriquecerEventos(atualizado);
    return enriquecido;
}

export async function pesquisarEventos(pesquisa) {
    if (!pesquisa || String(pesquisa).trim() === "") {
        return await listarEventos();
    }

    const termo = String(pesquisa).trim().toLowerCase();
    const todos = await listarEventos();

    return todos.filter(e =>
        (e.nome && e.nome.toLowerCase().includes(termo)) ||
        (e.local && e.local.toLowerCase().includes(termo)) ||
        (e.descricao && e.descricao.toLowerCase().includes(termo)) ||
        (e.categoria && e.categoria.toLowerCase().includes(termo)) ||
        (e.organizadorNome && e.organizadorNome.toLowerCase().includes(termo))
    );
}

export async function filtrarEventos(filtros = {}) {
    const {
        tipo,
        data,
        categoria,
        cargaHoraria,
        pesquisa
    } = filtros;

    const condicoes = [];
    const parametros = [];

    if (tipo && tipo !== "todos") {
        condicoes.push("tipo = ?");
        parametros.push(tipo);
    }

    if (data) {
        condicoes.push("data = ?");
        parametros.push(data);
    }

    if (categoria && categoria !== "todas") {
        condicoes.push("categoria = ?");
        parametros.push(categoria);
    }

    if (cargaHoraria) {
        condicoes.push("cargaHoraria = ?");
        parametros.push(Number(cargaHoraria));
    }

    let resultado;
    if (condicoes.length === 0) {
        resultado = await listarEventos();
    } else {
        const sql = `SELECT * FROM Evento WHERE ${condicoes.join(" AND ")} ORDER BY data ASC`;
        const brutos = await executar(sql, parametros);
        resultado = await enriquecerEventos(brutos);
    }

    if (pesquisa && String(pesquisa).trim() !== "") {
        const termo = String(pesquisa).trim().toLowerCase();
        resultado = resultado.filter(e =>
            (e.nome && e.nome.toLowerCase().includes(termo)) ||
            (e.local && e.local.toLowerCase().includes(termo)) ||
            (e.descricao && e.descricao.toLowerCase().includes(termo)) ||
            (e.categoria && e.categoria.toLowerCase().includes(termo)) ||
            (e.organizadorNome && e.organizadorNome.toLowerCase().includes(termo))
        );
    }

    return resultado;
}

async function uploadImagemCloudinary(imagemBase64, publicId) {
    const cloudName = String(process.env.CLOUDINARY_CLOUD_NAME || "").trim();
    const apiKey = String(process.env.CLOUDINARY_API_KEY || "").trim();
    const apiSecret = String(process.env.CLOUDINARY_API_SECRET || "").trim();
    if (!cloudName || !apiKey || !apiSecret) {
        return null;
    }

    const timestamp = Math.floor(Date.now() / 1000);
    const folder = "seac/eventos";
    const paramsToSign = `folder=${folder}&public_id=${publicId}&timestamp=${timestamp}${apiSecret}`;
    const signature = crypto.createHash("sha1").update(paramsToSign).digest("hex");

    const form = new URLSearchParams();
    form.set("file", imagemBase64);
    form.set("api_key", apiKey);
    form.set("timestamp", String(timestamp));
    form.set("folder", folder);
    form.set("public_id", publicId);
    form.set("signature", signature);

    const resposta = await fetch(`https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudName)}/image/upload`, {
        method: "POST",
        body: form
    });

    const dados = await resposta.json().catch(() => ({}));
    if (!resposta.ok || !dados.secure_url) {
        throw new Error(dados.error?.message || "Falha ao enviar imagem para o armazenamento externo.");
    }

    return dados.secure_url;
}

export async function salvarImagemEvento(idEvento, idOrganizador, dados, isAdmin = false) {
    const eid = Number(idEvento);
    if (!eid) {
        throw new Error("Identificador do evento não informado.");
    }

    const eventoResultado = await executar(
        `SELECT * FROM Evento WHERE eventoId = ?`,
        [eid]
    );
    if (eventoResultado.length === 0) {
        throw new Error("Evento não encontrado.");
    }

    const evento = eventoResultado[0];
    if (!isAdmin && Number(evento.idOrganizador) !== Number(idOrganizador)) {
        throw new Error("Acesso não autorizado: você não é o organizador responsável por este evento.");
    }

    const { nomeImagem, imagemBase64 } = dados || {};
    if (!imagemBase64 || typeof imagemBase64 !== "string") {
        throw new Error("Arquivo de imagem não enviado.");
    }

    const match = imagemBase64.match(/^data:image\/(png|jpeg|jpg|webp);base64,(.+)$/i);
    if (!match) {
        throw new Error("Formato de imagem inválido. Envie PNG, JPG, JPEG ou WEBP.");
    }

    const extensao = match[1].toLowerCase() === "jpeg" ? "jpg" : match[1].toLowerCase();
    const buffer = Buffer.from(match[2], "base64");

    if (buffer.length > 3 * 1024 * 1024) {
        throw new Error("A imagem deve ter no máximo 3 MB.");
    }

    const sufixoUnico = `${Date.now()}-${crypto.randomBytes(4).toString("hex")}`;
    const nomeSeguro = `evento-${eid}-${sufixoUnico}.${extensao}`;
    const nomeOriginal = nomeImagem ? String(nomeImagem).trim().slice(0, 200) : nomeSeguro;

    const imagensAntigas = await executar(
        `SELECT * FROM EventoImagem WHERE eventoId = ?`,
        [eid]
    );

    let caminhoArmazenado = await uploadImagemCloudinary(imagemBase64, `evento-${eid}-${sufixoUnico}`);

    if (!caminhoArmazenado && process.env.UPLOADS_DIR) {
        const baseUploads = path.resolve(process.env.UPLOADS_DIR);
        const pastaUploads = path.join(baseUploads, "eventos");
        if (!fs.existsSync(pastaUploads)) {
            fs.mkdirSync(pastaUploads, { recursive: true });
        }

        const caminhoDisco = path.join(pastaUploads, nomeSeguro);
        fs.writeFileSync(caminhoDisco, buffer);
        caminhoArmazenado = `/uploads/eventos/${nomeSeguro}`;
    }

    if (!caminhoArmazenado) {
        const mimeTipo = extensao === "jpg" ? "jpeg" : extensao;
        caminhoArmazenado = `data:image/${mimeTipo};base64,${buffer.toString("base64")}`;
    }

    await executar(
        `DELETE FROM EventoImagem WHERE eventoId = ?`,
        [eid]
    );

    const insertRes = await executar(
        `INSERT INTO EventoImagem (nomeImagem, caminho, eventoId) VALUES (?, ?, ?)`,
        [nomeOriginal, caminhoArmazenado, eid]
    );

    const urlPublica = normalizarUrlImagemEvento({
        imagemId: insertRes.insertId,
        caminho: caminhoArmazenado
    });

    removerArquivosLocaisEvento(
        imagensAntigas.filter((img) => img?.caminho && img.caminho !== caminhoArmazenado)
    );

    return {
        imagemId: insertRes.insertId,
        nomeImagem: nomeOriginal,
        caminho: urlPublica,
        eventoId: eid
    };
}

export async function removerImagemEvento(idEvento, idOrganizador, isAdmin = false) {
    const eid = Number(idEvento);
    if (!eid) {
        throw new Error("Identificador do evento não informado.");
    }

    const eventoResultado = await executar(
        `SELECT * FROM Evento WHERE eventoId = ?`,
        [eid]
    );
    if (eventoResultado.length === 0) {
        throw new Error("Evento não encontrado.");
    }

    const evento = eventoResultado[0];
    if (!isAdmin && Number(evento.idOrganizador) !== Number(idOrganizador)) {
        throw new Error("Acesso não autorizado: você não é o organizador responsável por este evento.");
    }

    const imagensAntigas = await executar(
        `SELECT * FROM EventoImagem WHERE eventoId = ?`,
        [eid]
    );

    await executar(
        `DELETE FROM EventoImagem WHERE eventoId = ?`,
        [eid]
    );

    removerArquivosLocaisEvento(imagensAntigas);

    return {
        mensagem: "Imagem do evento removida com sucesso.",
        removidas: imagensAntigas.length
    };
}

export async function listarImagensEvento(idEvento) {
    const eid = Number(idEvento);
    if (!eid) {
        throw new Error("Identificador do evento não informado.");
    }
    const imagens = await executar(
        `SELECT * FROM EventoImagem WHERE eventoId = ?`,
        [eid]
    );
    return (imagens || []).map((img) => ({
        ...img,
        caminho: normalizarUrlImagemEvento(img)
    }));
}

export async function buscarArquivoImagemEvento(imagemId) {
    const iid = Number(imagemId);
    if (!iid) {
        const erro = new Error("Identificador da imagem inválido.");
        erro.status = 400;
        throw erro;
    }

    const resultado = await executar(
        `SELECT * FROM EventoImagem WHERE imagemId = ?`,
        [iid]
    );

    if (!resultado || resultado.length === 0) {
        const erro = new Error("Imagem do evento não encontrada.");
        erro.status = 404;
        throw erro;
    }

    const img = resultado[0];
    const caminho = String(img.caminho || "").trim();

    const matchBase64 = caminho.match(/^data:image\/(png|jpeg|jpg|webp);base64,(.+)$/i);
    if (matchBase64) {
        const sub = matchBase64[1].toLowerCase() === "jpg" ? "jpeg" : matchBase64[1].toLowerCase();
        return {
            contentType: `image/${sub}`,
            buffer: Buffer.from(matchBase64[2], "base64")
        };
    }

    if (/^https?:\/\//i.test(caminho)) {
        return { redirectUrl: caminho };
    }

    if (caminho.startsWith("/uploads/eventos/")) {
        const baseUploads = process.env.UPLOADS_DIR
            ? path.resolve(process.env.UPLOADS_DIR)
            : path.resolve("./uploads");
        const pastaEventos = path.join(baseUploads, "eventos");
        const nomeArquivo = path.basename(caminho);
        const caminhoAbsoluto = path.join(pastaEventos, nomeArquivo);

        if (caminhoAbsoluto.startsWith(pastaEventos + path.sep) && fs.existsSync(caminhoAbsoluto)) {
            const ext = path.extname(nomeArquivo).toLowerCase();
            const contentType = ext === ".png"
                ? "image/png"
                : ext === ".webp"
                    ? "image/webp"
                    : "image/jpeg";
            return {
                contentType,
                buffer: fs.readFileSync(caminhoAbsoluto)
            };
        }
    }

    const erro = new Error("Arquivo de imagem não encontrado.");
    erro.status = 404;
    throw erro;
}