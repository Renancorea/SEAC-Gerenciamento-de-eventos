(async function () {
    const tipoPagina = document.body.dataset.tipo || (location.pathname.includes("/organizador/") ? "organizador" : "participante");
    const usuario = await SEACApi.validateSession();
    if (!usuario) {
        location.replace("../login/");
        return;
    }

    const tipoUsuario = Number(usuario.tipo) === 0 ? "organizador" : "participante";
    if (tipoUsuario !== tipoPagina) {
        location.replace(tipoUsuario === "organizador" ? "../organizador/" : "../participante/");
        return;
    }

    const linkPerfilDetalhes = document.getElementById("linkPerfilDetalhes");
    if (linkPerfilDetalhes && tipoUsuario === "organizador") {
        linkPerfilDetalhes.href = "../perfil/perfil-org/index.html";
    }

    const params = new URLSearchParams(location.search);
    const idEvento = Number(params.get("id"));
    if (!idEvento) {
        location.replace("./");
        return;
    }

    const $ = (id) => document.getElementById(id);

    let eventoAtual = null;
    let acoesEvento = [];
    let statusInscricao = { inscrito: false, presente: false };
    let confirmarExclusaoPendente = false;

    function renderEvento() {
        if (!eventoAtual) return;
        $("nomeEvento").textContent = eventoAtual.nome || "Evento";
        $("nomeOrganizador").textContent = eventoAtual.organizadorNome || "Organizador IFCE";
        const tipoTexto = SEACApi.formatarTipo(eventoAtual.tipo);
        $("tipoEvento").textContent = tipoTexto;
        $("tipoRapido").textContent = tipoTexto;
        $("dataEvento").textContent = SEACApi.formatDatePtBr(eventoAtual.data);
        $("horarioEvento").textContent = SEACApi.formatTimePtBr(eventoAtual.horario);
        $("localEvento").textContent = eventoAtual.local || "IFCE";
        $("descricaoEvento").textContent = eventoAtual.descricao || "Sem descrição informada.";
        if ($("numeroInscritos")) $("numeroInscritos").textContent = eventoAtual.quantidadeInscritos ?? 0;
        if ($("numeroVagas")) $("numeroVagas").textContent = eventoAtual.assentos ?? 0;

        if ($("cargaHorariaRapida")) {
            $("cargaHorariaRapida").textContent = `${eventoAtual.cargaHoraria || 0}h`;
        }

        if (eventoAtual.imagem && /^(\/|https?:\/\/)/i.test(String(eventoAtual.imagem))) {
            const capa = document.querySelector(".capa");
            if (capa) {
                capa.style.background = `linear-gradient(0deg, rgba(12, 49, 29, .88), rgba(0, 0, 0, .12)), url("${encodeURI(SEACApi.resolveBackendUrl(eventoAtual.imagem))}") center 48%/cover no-repeat`;
            }
        }

        const listaAtividades = $("listaAtividades");
        if (listaAtividades) {
            listaAtividades.innerHTML = "";
            if (acoesEvento.length === 0) {
                const li = document.createElement("li");
                li.textContent = "Nenhuma atividade cadastrada.";
                listaAtividades.appendChild(li);
            } else {
                acoesEvento.forEach((a) => {
                    const li = document.createElement("li");
                    li.textContent = a.nome;
                    listaAtividades.appendChild(li);
                });
            }
        }

        const podeGerenciar = tipoPagina === "organizador" &&
            (usuario.adm === true || Number(eventoAtual.idOrganizador) === Number(usuario.usuarioId));
        if ($("areaEditar")) {
            $("areaEditar").style.display = podeGerenciar ? "flex" : "none";
        }

        document.title = `SEAC - ${eventoAtual.nome}`;
    }

    async function carregarDetalhes() {
        try {
            const res = await SEACApi.apiRequest(`/eventos/detalhes/${idEvento}`);
            const detalhes = res.detalhesEventos;
            eventoAtual = detalhes.evento;
            acoesEvento = detalhes.acoes || [];
            renderEvento();
        } catch (erro) {
            $("nomeEvento").textContent = "Evento não encontrado";
            $("descricaoEvento").textContent = erro.message;
        }
    }

    function atualizarBotaoInscricao() {
        const btn = $("inscrever");
        const estado = $("estadoInscricao");
        const btnCertificado = $("btnCertificado");
        if (!btn || !estado) return;

        const ehProprioEvento = Boolean(
            eventoAtual && Number(eventoAtual.idOrganizador) === Number(usuario.usuarioId)
        );

        if (ehProprioEvento) {
            btn.textContent = "Seu evento";
            btn.disabled = true;
            btn.style.background = "";
            btn.classList.add("botao-seu-evento");
            estado.textContent = "Você é o organizador deste evento.";
            if (btnCertificado) btnCertificado.style.display = "none";
            return;
        }

        btn.classList.remove("botao-seu-evento");

        if (statusInscricao.inscrito) {
            btn.textContent = "Inscrito";
            btn.disabled = true;
            btn.style.background = "#d9e5ce";
            estado.textContent = statusInscricao.presente
                ? "Inscrição e presença confirmadas."
                : "Você está inscrito neste evento.";
            if (btnCertificado) {
                btnCertificado.style.display = statusInscricao.presente ? "block" : "none";
            }
        } else {
            btn.textContent = "Inscrever-se";
            btn.disabled = false;
            btn.style.background = "";
            estado.textContent = "";
            if (btnCertificado) btnCertificado.style.display = "none";
        }
    }

    await carregarDetalhes();

    if ($("painelInscricao")) {
        try {
            statusInscricao = await SEACApi.apiRequest(`/inscricoes/usuario/${usuario.usuarioId}/evento/${idEvento}`);
        } catch {
            statusInscricao = { inscrito: false, presente: false };
        }
        atualizarBotaoInscricao();

        $("inscrever")?.addEventListener("click", async () => {
            if (statusInscricao.inscrito) return;
            if (eventoAtual && Number(eventoAtual.idOrganizador) === Number(usuario.usuarioId)) return;
            try {
                await SEACApi.apiRequest("/inscricoes", {
                    method: "POST",
                    body: JSON.stringify({ eventoId: idEvento })
                });
                statusInscricao.inscrito = true;
                await carregarDetalhes();
                atualizarBotaoInscricao();
            } catch (erro) {
                $("estadoInscricao").textContent = erro.message;
            }
        });

        $("btnCertificado")?.addEventListener("click", async () => {
            try {
                const res = await SEACApi.apiRequest("/certificados", {
                    method: "POST",
                    body: JSON.stringify({ eventoId: idEvento })
                });
                const cert = res.certificado;
                $("estadoInscricao").innerHTML = "";
                const msg = document.createElement("span");
                msg.textContent = "Certificado pronto: ";
                const link = document.createElement("a");
                link.href = SEACApi.resolveBackendUrl(cert.urlDownload);
                link.target = "_blank";
                link.rel = "noopener";
                link.textContent = "Abrir certificado";
                $("estadoInscricao").append(msg, link);
            } catch (erro) {
                $("estadoInscricao").textContent = erro.message;
            }
        });
    }

    // Comentários persistidos no MySQL por evento
    async function renderComentarios() {
        const container = $("listaComentarios");
        if (!container) return;
        container.innerHTML = "";

        try {
            const res = await SEACApi.apiRequest(`/comentarios/evento/${idEvento}`);
            const lista = Array.isArray(res.comentarios) ? res.comentarios : [];
            if (lista.length === 0) {
                const vazio = document.createElement("p");
                vazio.className = "sem-comentarios";
                vazio.textContent = "Nenhum comentário ainda. Seja o primeiro a comentar!";
                container.append(vazio);
                return;
            }
            lista.forEach((c) => {
                const article = document.createElement("article");
                article.className = "comentario";
                const topo = document.createElement("div");
                topo.className = "comentario-topo";
                const nome = document.createElement("strong");
                nome.textContent = c.nomeUsuario || c.nome || "Usuário SEAC";
                const data = document.createElement("time");
                data.textContent = SEACApi.formatDatePtBr(c.dataCriacao || c.data);
                topo.append(nome, data);
                const p = document.createElement("p");
                p.textContent = c.texto;
                article.append(topo, p);
                container.append(article);
            });
        } catch (erro) {
            const errEl = document.createElement("p");
            errEl.textContent = erro.message || "Não foi possível carregar os comentários.";
            container.append(errEl);
        }
    }
    await renderComentarios();

    $("formComentario")?.addEventListener("submit", async (e) => {
        e.preventDefault();
        const campo = $("textoComentario");
        const aviso = $("avisoComentario");
        const texto = campo.value.trim();
        if (!texto) return;

        const btnSubmit = e.target.querySelector('button[type="submit"]');
        if (btnSubmit) btnSubmit.disabled = true;
        if (aviso) aviso.textContent = "Publicando comentário...";

        try {
            await SEACApi.apiRequest("/comentarios", {
                method: "POST",
                body: JSON.stringify({ eventoId: idEvento, texto })
            });
            campo.value = "";
            if (aviso) aviso.textContent = "Comentário publicado.";
            await renderComentarios();
        } catch (erro) {
            if (aviso) aviso.textContent = erro.message || "Erro ao salvar comentário.";
        } finally {
            if (btnSubmit) btnSubmit.disabled = false;
        }
    });

    $("baixarMaterial")?.addEventListener("click", (e) => {
        e.preventDefault();
        if (!eventoAtual) return;
        const conteudo = `${eventoAtual.nome}\n\n${eventoAtual.descricao || ""}\n\nData: ${SEACApi.formatDatePtBr(eventoAtual.data)}\nHorário: ${SEACApi.formatTimePtBr(eventoAtual.horario)}\nLocal: ${eventoAtual.local}`;
        const blob = new Blob([conteudo], { type: "text/plain;charset=utf-8" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `material-evento-${idEvento}.txt`;
        a.click();
        URL.revokeObjectURL(url);
    });

    // Ações do organizador (editar, excluir, inscritos, presença e relatório)
    if (tipoPagina === "organizador") {
        const modal = $("modalEdicao");
        const fecharModal = () => {
            modal?.classList.remove("aberto");
            modal?.setAttribute("aria-hidden", "true");
        };

        $("editarEvento")?.addEventListener("click", () => {
            if (!eventoAtual) return;
            $("editarNome").value = eventoAtual.nome || "";
            $("editarTipo").value = eventoAtual.tipo || "cientifico";
            $("editarData").value = String(eventoAtual.data || "").slice(0, 10);
            $("editarHorario").value = String(eventoAtual.horario || "").slice(0, 5);
            $("editarLocal").value = eventoAtual.local || "";
            $("editarDescricao").value = eventoAtual.descricao || "";
            if ($("editarAssentos")) $("editarAssentos").value = eventoAtual.assentos || 50;
            if ($("editarCargaHoraria")) $("editarCargaHoraria").value = eventoAtual.cargaHoraria || 10;
            if ($("erroEdicao")) $("erroEdicao").textContent = "";
            modal?.classList.add("aberto");
            modal?.setAttribute("aria-hidden", "false");
        });

        $("fecharModal")?.addEventListener("click", fecharModal);
        modal?.addEventListener("click", (e) => {
            if (e.target === modal) fecharModal();
        });

        $("formEdicao")?.addEventListener("submit", async (e) => {
            e.preventDefault();
            try {
                const payload = {
                    nome: $("editarNome").value.trim(),
                    tipo: $("editarTipo").value.trim(),
                    data: $("editarData").value.trim(),
                    horario: $("editarHorario").value.trim(),
                    local: $("editarLocal").value.trim(),
                    descricao: $("editarDescricao").value.trim()
                };
                if ($("editarAssentos")) payload.assentos = Number($("editarAssentos").value);
                if ($("editarCargaHoraria")) payload.cargaHoraria = Number($("editarCargaHoraria").value);

                await SEACApi.apiRequest(`/eventos/editar/${idEvento}`, {
                    method: "PUT",
                    body: JSON.stringify(payload)
                });
                await carregarDetalhes();
                fecharModal();
            } catch (erro) {
                if ($("erroEdicao")) $("erroEdicao").textContent = erro.message;
            }
        });

        $("excluirEvento")?.addEventListener("click", async () => {
            const btn = $("excluirEvento");
            if (!confirmarExclusaoPendente) {
                confirmarExclusaoPendente = true;
                btn.textContent = "Confirmar exclusão";
                if ($("avisoOrganizador")) {
                    $("avisoOrganizador").textContent = "Clique novamente em 'Confirmar exclusão' para remover este evento.";
                }
                setTimeout(() => {
                    confirmarExclusaoPendente = false;
                    if (btn) btn.textContent = "Excluir";
                }, 5000);
                return;
            }
            try {
                await SEACApi.apiRequest(`/eventos/deletar/${idEvento}`, { method: "DELETE" });
                location.href = "./";
            } catch (erro) {
                confirmarExclusaoPendente = false;
                btn.textContent = "Excluir";
                if ($("avisoOrganizador")) $("avisoOrganizador").textContent = erro.message;
            }
        });

        const modalInscritos = $("modalInscritos");
        const fecharModalInscritos = () => {
            modalInscritos?.classList.remove("aberto");
            modalInscritos?.setAttribute("aria-hidden", "true");
        };

        async function carregarInscritos() {
            const listaEl = $("listaInscritosModal");
            if (!listaEl) return;
            listaEl.innerHTML = "<p>Carregando...</p>";
            try {
                const dados = await SEACApi.apiRequest(`/inscricoes/eventos/${idEvento}/inscritos`);
                listaEl.innerHTML = "";
                if (!dados.inscritos || dados.inscritos.length === 0) {
                    listaEl.textContent = "Nenhum inscrito até o momento.";
                    return;
                }
                dados.inscritos.forEach((ins) => {
                    const linha = document.createElement("div");
                    linha.className = "linha-inscrito";
                    const info = document.createElement("span");
                    info.textContent = `${ins.nome} (${ins.matricula || ins.siape || ins.email})`;
                    const btnPres = document.createElement("button");
                    btnPres.type = "button";
                    btnPres.className = "botao";
                    btnPres.textContent = ins.presente ? "Presente ✓" : "Marcar presença";
                    btnPres.addEventListener("click", async () => {
                        await SEACApi.apiRequest("/inscricoes/presenca", {
                            method: "PUT",
                            body: JSON.stringify({
                                usuarioId: ins.usuarioId,
                                eventoId: idEvento,
                                presente: !ins.presente
                            })
                        });
                        await carregarInscritos();
                    });
                    linha.append(info, btnPres);
                    listaEl.append(linha);
                });
            } catch (erro) {
                listaEl.textContent = erro.message;
            }
        }

        $("verInscritos")?.addEventListener("click", async () => {
            modalInscritos?.classList.add("aberto");
            modalInscritos?.setAttribute("aria-hidden", "false");
            await carregarInscritos();
        });

        $("fecharModalInscritos")?.addEventListener("click", fecharModalInscritos);
        modalInscritos?.addEventListener("click", (e) => {
            if (e.target === modalInscritos) fecharModalInscritos();
        });

        $("gerarRelatorioEvento")?.addEventListener("click", async () => {
            try {
                const res = await SEACApi.apiRequest(`/relatorios/eventos/${idEvento}/usuarios`);
                const aviso = $("avisoOrganizador");
                if (aviso && res.relatorio?.urlDownload) {
                    aviso.innerHTML = "";
                    const msg = document.createElement("span");
                    msg.textContent = "Relatório gerado: ";
                    const link = document.createElement("a");
                    link.href = SEACApi.resolveBackendUrl(res.relatorio.urlDownload);
                    link.target = "_blank";
                    link.rel = "noopener";
                    link.download = `${res.relatorio.codigo || "relatorio-evento"}.html`;
                    link.textContent = "Visualizar / Baixar relatório";
                    aviso.append(msg, link);
                }
            } catch (erro) {
                if ($("avisoOrganizador")) $("avisoOrganizador").textContent = erro.message;
            }
        });
    }
})();
