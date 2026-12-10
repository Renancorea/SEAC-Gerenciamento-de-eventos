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

    function parsearAtividadeTexto(texto) {
        const limpo = String(texto || "").trim();
        const match = limpo.match(/^(.*?)\s*[—–-]\s*(\d{2}:\d{2})$/);
        if (match) {
            return { nome: match[1].trim(), horario: match[2] };
        }
        return { nome: limpo, horario: "" };
    }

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

        const capa = document.querySelector(".capa");
        if (capa) {
            if (eventoAtual.imagem && /^(\/|https?:\/\/|data:image\/(png|jpeg|jpg|webp);base64,)/i.test(String(eventoAtual.imagem))) {
                capa.style.background = `linear-gradient(0deg, rgba(12, 49, 29, .88), rgba(0, 0, 0, .12)), url("${encodeURI(SEACApi.resolveBackendUrl(eventoAtual.imagem))}") center 48%/cover no-repeat`;
            } else {
                capa.style.background = "";
            }
        }

        const listaAtividades = $("listaAtividades");
        if (listaAtividades) {
            listaAtividades.innerHTML = "";
            if (acoesEvento.length === 0) {
                const li = document.createElement("li");
                const spanNome = document.createElement("span");
                spanNome.className = "atividade-nome";
                spanNome.textContent = "Nenhuma atividade cadastrada.";
                li.appendChild(spanNome);
                listaAtividades.appendChild(li);
            } else {
                acoesEvento.forEach((a) => {
                    const parsed = parsearAtividadeTexto(a.nome);
                    const li = document.createElement("li");

                    const spanNome = document.createElement("span");
                    spanNome.className = "atividade-nome";
                    spanNome.textContent = parsed.nome;
                    li.appendChild(spanNome);

                    if (parsed.horario) {
                        const spanHorario = document.createElement("span");
                        spanHorario.className = "atividade-horario";
                        spanHorario.textContent = parsed.horario;
                        li.appendChild(spanHorario);
                    }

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
        const PREVIEW_PADRAO = "../assets/fundoFloresta.png";
        const TAMANHO_MAX_IMAGEM = 3 * 1024 * 1024;
        const TIPOS_IMAGEM_PERMITIDOS = new Set(["image/png", "image/jpeg", "image/jpg", "image/webp"]);

        let estadoImagemEdicao = {
            originalUrl: null,
            acao: "manter",
            nova: null
        };
        let acoesOriginaisIds = new Set();
        let atividadesEdicao = [];

        const parsearAtividadeBanco = parsearAtividadeTexto;

        const atualizarUIMImagemEdicao = () => {
            const box = $("editarPreviewImagemBox");
            const img = $("editarPreviewImagem");
            const status = $("editarStatusImagemTexto");
            const info = $("editarNomeArquivoImagem");
            const input = $("editarImagemEvento");
            const btnSel = $("btnEditarSelecionarImagem");
            const btnDesf = $("btnEditarDesfazerImagem");
            const btnRem = $("btnEditarRemoverImagem");
            if (!box || !img) return;

            if (estadoImagemEdicao.acao === "substituir" && estadoImagemEdicao.nova) {
                img.src = estadoImagemEdicao.nova.imagemBase64;
                box.classList.add("selecionada");
                if (status) {
                    status.textContent = estadoImagemEdicao.originalUrl
                        ? "Nova imagem selecionada (substituirá a atual)"
                        : "Nova imagem selecionada";
                }
                if (info) info.textContent = estadoImagemEdicao.nova.nomeImagem;
                if (btnSel) btnSel.textContent = "Trocar imagem";
                if (btnRem) btnRem.hidden = false;
                if (btnDesf) btnDesf.hidden = !estadoImagemEdicao.originalUrl;
                return;
            }

            if (estadoImagemEdicao.acao === "remover") {
                if (input) input.value = "";
                img.src = PREVIEW_PADRAO;
                box.classList.remove("selecionada");
                if (status) status.textContent = "Imagem será removida ao salvar";
                if (info) info.textContent = "Clique em Desfazer para manter a imagem atual";
                if (btnSel) btnSel.textContent = "Selecionar imagem";
                if (btnRem) btnRem.hidden = true;
                if (btnDesf) btnDesf.hidden = !estadoImagemEdicao.originalUrl;
                return;
            }

            if (input) input.value = "";
            if (estadoImagemEdicao.originalUrl) {
                img.src = SEACApi.resolveBackendUrl(estadoImagemEdicao.originalUrl);
                box.classList.add("selecionada");
                if (status) status.textContent = "Imagem atual cadastrada";
                if (info) info.textContent = "Você pode manter, alterar ou remover esta imagem";
                if (btnSel) btnSel.textContent = "Alterar imagem";
                if (btnRem) btnRem.hidden = false;
                if (btnDesf) btnDesf.hidden = true;
            } else {
                img.src = PREVIEW_PADRAO;
                box.classList.remove("selecionada");
                if (status) status.textContent = "Nenhuma imagem cadastrada";
                if (info) info.textContent = "PNG, JPG, JPEG ou WEBP · máx. 3 MB";
                if (btnSel) btnSel.textContent = "Selecionar imagem";
                if (btnRem) btnRem.hidden = true;
                if (btnDesf) btnDesf.hidden = true;
            }
        };

        const atualizarDicaAtividadesModal = (texto, erro = false) => {
            const dica = $("dicaEditarAtividades");
            if (!dica) return;
            dica.textContent = erro ? texto : "";
            dica.classList.toggle("erro", Boolean(erro && texto));
        };

        const formatarNomeAcaoEdicao = (atividade) => {
            const nomeLimpo = String(atividade.nome || "").trim();
            const horarioLimpo = String(atividade.horario || "").trim();
            return horarioLimpo ? `${nomeLimpo} — ${horarioLimpo}` : nomeLimpo;
        };

        const renderizarAtividadesEdicao = () => {
            const container = $("editarListaAtividadesCards");
            const vazio = $("editarAtividadesVazio");
            if (!container || !vazio) return;

            container.replaceChildren();
            const semItens = atividadesEdicao.length === 0;
            container.hidden = semItens;
            vazio.hidden = !semItens;
            if (semItens) return;

            atividadesEdicao.forEach((atividade, idx) => {
                const card = document.createElement("div");
                card.className = "atividade-card-edicao";

                const inputNome = document.createElement("input");
                inputNome.type = "text";
                inputNome.maxLength = 92;
                inputNome.value = atividade.nome || "";
                inputNome.placeholder = "Nome da atividade";
                inputNome.setAttribute("aria-label", `Nome da atividade ${idx + 1}`);
                inputNome.addEventListener("input", () => {
                    atividade.nome = inputNome.value;
                    inputNome.classList.remove("campo-invalido");
                    if ($("dicaEditarAtividades")?.classList.contains("erro")) {
                        atualizarDicaAtividadesModal("", false);
                    }
                });

                const inputHorario = document.createElement("input");
                inputHorario.type = "time";
                inputHorario.value = atividade.horario || "";
                inputHorario.setAttribute("aria-label", `Horário da atividade ${idx + 1}`);
                inputHorario.addEventListener("input", () => {
                    atividade.horario = inputHorario.value;
                    inputHorario.classList.remove("campo-invalido");
                    if ($("dicaEditarAtividades")?.classList.contains("erro")) {
                        atualizarDicaAtividadesModal("", false);
                    }
                });

                const btnRemover = document.createElement("button");
                btnRemover.type = "button";
                btnRemover.className = "btn-remover-atividade-modal";
                btnRemover.textContent = "X";
                btnRemover.title = `Remover atividade ${atividade.nome || ""}`.trim();
                btnRemover.setAttribute("aria-label", `Remover atividade ${atividade.nome || idx + 1}`);
                btnRemover.addEventListener("click", () => {
                    atividadesEdicao.splice(idx, 1);
                    renderizarAtividadesEdicao();
                });

                card.append(inputNome, inputHorario, btnRemover);
                container.append(card);
            });
        };

        const adicionarAtividadeEdicao = () => {
            const campoNome = $("editarAtividadeNome");
            const campoHorario = $("editarAtividadeHorario");
            const nomeAtiv = String(campoNome?.value || "").trim();
            const horarioAtiv = String(campoHorario?.value || "").trim();

            campoNome?.classList.remove("campo-invalido");
            campoHorario?.classList.remove("campo-invalido");
            atualizarDicaAtividadesModal("", false);

            if (!nomeAtiv) {
                campoNome?.classList.add("campo-invalido");
                atualizarDicaAtividadesModal("Informe o nome da atividade.", true);
                campoNome?.focus();
                return;
            }

            if (nomeAtiv.length > 92) {
                campoNome?.classList.add("campo-invalido");
                atualizarDicaAtividadesModal("O nome da atividade deve ter no máximo 92 caracteres.", true);
                campoNome?.focus();
                return;
            }

            if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(horarioAtiv)) {
                campoHorario?.classList.add("campo-invalido");
                atualizarDicaAtividadesModal("Informe um horário válido no formato HH:MM.", true);
                campoHorario?.focus();
                return;
            }

            atividadesEdicao.push({
                acaoId: null,
                nome: nomeAtiv,
                horario: horarioAtiv,
                horarioOriginal: horarioAtiv,
                originalNome: null
            });
            if (campoNome) campoNome.value = "";
            if (campoHorario) campoHorario.value = "";
            renderizarAtividadesEdicao();
            campoNome?.focus();
        };

        $("btnEditarAdicionarAtividade")?.addEventListener("click", adicionarAtividadeEdicao);
        [$("editarAtividadeNome"), $("editarAtividadeHorario")].forEach((campo) => {
            campo?.addEventListener("keydown", (event) => {
                if (event.key === "Enter") {
                    event.preventDefault();
                    adicionarAtividadeEdicao();
                }
            });
            campo?.addEventListener("input", () => {
                campo.classList.remove("campo-invalido");
                atualizarDicaAtividadesModal("", false);
            });
        });

        $("btnEditarSelecionarImagem")?.addEventListener("click", () => {
            $("editarImagemEvento")?.click();
        });

        $("btnEditarDesfazerImagem")?.addEventListener("click", () => {
            estadoImagemEdicao.acao = "manter";
            estadoImagemEdicao.nova = null;
            if ($("erroEdicao")) $("erroEdicao").textContent = "";
            atualizarUIMImagemEdicao();
        });

        $("btnEditarRemoverImagem")?.addEventListener("click", () => {
            if (estadoImagemEdicao.originalUrl) {
                estadoImagemEdicao.acao = "remover";
                estadoImagemEdicao.nova = null;
            } else {
                estadoImagemEdicao.acao = "manter";
                estadoImagemEdicao.nova = null;
            }
            if ($("erroEdicao")) $("erroEdicao").textContent = "";
            atualizarUIMImagemEdicao();
        });

        $("editarImagemEvento")?.addEventListener("change", () => {
            const input = $("editarImagemEvento");
            const arquivo = input?.files?.[0];
            if (!arquivo) return;

            if ($("erroEdicao")) $("erroEdicao").textContent = "";
            const extensaoValida = /\.(png|jpe?g|webp)$/i.test(arquivo.name || "");
            const tipoValido = TIPOS_IMAGEM_PERMITIDOS.has(String(arquivo.type || "").toLowerCase()) || (!arquivo.type && extensaoValida);
            if (!tipoValido) {
                input.value = "";
                if ($("erroEdicao")) $("erroEdicao").textContent = "Formato de imagem inválido. Envie PNG, JPG, JPEG ou WEBP.";
                return;
            }

            if (arquivo.size > TAMANHO_MAX_IMAGEM) {
                input.value = "";
                if ($("erroEdicao")) $("erroEdicao").textContent = "A imagem selecionada excede o limite de 3 MB.";
                return;
            }

            const leitor = new FileReader();
            leitor.onload = () => {
                const dataUrl = typeof leitor.result === "string" ? leitor.result : "";
                if (!/^data:image\/(png|jpeg|jpg|webp);base64,/i.test(dataUrl)) {
                    input.value = "";
                    if ($("erroEdicao")) $("erroEdicao").textContent = "Não foi possível ler a imagem selecionada.";
                    return;
                }

                estadoImagemEdicao.acao = "substituir";
                estadoImagemEdicao.nova = {
                    nomeImagem: arquivo.name,
                    imagemBase64: dataUrl
                };
                atualizarUIMImagemEdicao();
            };
            leitor.onerror = () => {
                input.value = "";
                if ($("erroEdicao")) $("erroEdicao").textContent = "Erro ao carregar a imagem selecionada.";
            };
            leitor.readAsDataURL(arquivo);
        });

        const fecharModal = () => {
            modal?.classList.remove("aberto");
            modal?.setAttribute("aria-hidden", "true");
            estadoImagemEdicao = { originalUrl: null, acao: "manter", nova: null };
            acoesOriginaisIds = new Set();
            atividadesEdicao = [];
        };

        $("editarEvento")?.addEventListener("click", async () => {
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

            estadoImagemEdicao = {
                originalUrl: eventoAtual.imagem || null,
                acao: "manter",
                nova: null
            };
            atualizarUIMImagemEdicao();

            if ($("editarAtividadeNome")) $("editarAtividadeNome").value = "";
            if ($("editarAtividadeHorario")) $("editarAtividadeHorario").value = "";
            $("editarAtividadeNome")?.classList.remove("campo-invalido");
            $("editarAtividadeHorario")?.classList.remove("campo-invalido");
            atualizarDicaAtividadesModal("", false);

            acoesOriginaisIds = new Set(acoesEvento.map((a) => Number(a.acaoId)).filter(Boolean));
            atividadesEdicao = acoesEvento.map((a) => {
                const parsed = parsearAtividadeBanco(a.nome);
                return {
                    acaoId: Number(a.acaoId),
                    nome: parsed.nome,
                    horario: parsed.horario,
                    horarioOriginal: parsed.horario,
                    originalNome: String(a.nome || "").trim()
                };
            });
            renderizarAtividadesEdicao();

            modal?.classList.add("aberto");
            modal?.setAttribute("aria-hidden", "false");

            try {
                const resAcoes = await SEACApi.apiRequest(`/acoes/evento/${idEvento}`);
                const listaAcoes = Array.isArray(resAcoes.acoes) ? resAcoes.acoes : [];
                acoesOriginaisIds = new Set(listaAcoes.map((a) => Number(a.acaoId)).filter(Boolean));
                atividadesEdicao = listaAcoes.map((a) => {
                    const parsed = parsearAtividadeBanco(a.nome);
                    return {
                        acaoId: Number(a.acaoId),
                        nome: parsed.nome,
                        horario: parsed.horario,
                        horarioOriginal: parsed.horario,
                        originalNome: String(a.nome || "").trim()
                    };
                });
                renderizarAtividadesEdicao();
            } catch {
                // Mantém atividades já carregadas nos detalhes
            }
        });

        $("fecharModal")?.addEventListener("click", fecharModal);
        $("cancelarEdicao")?.addEventListener("click", fecharModal);
        modal?.addEventListener("click", (e) => {
            if (e.target === modal) fecharModal();
        });

        $("formEdicao")?.addEventListener("submit", async (e) => {
            e.preventDefault();
            const erroEdicao = $("erroEdicao");
            if (erroEdicao) erroEdicao.textContent = "";

            const nomeEd = $("editarNome").value.trim();
            const tipoEd = $("editarTipo").value.trim();
            const dataEd = $("editarData").value.trim();
            const horarioEd = $("editarHorario").value.trim();
            const localEd = $("editarLocal").value.trim();
            const descricaoEd = $("editarDescricao").value.trim();

            if (!nomeEd || !tipoEd || !dataEd || !horarioEd || !localEd || !descricaoEd) {
                if (erroEdicao) erroEdicao.textContent = "Preencha todos os campos obrigatórios.";
                return;
            }
            if (nomeEd.length > 100) {
                if (erroEdicao) erroEdicao.textContent = "O nome do evento deve ter no máximo 100 caracteres.";
                return;
            }
            if (localEd.length > 100) {
                if (erroEdicao) erroEdicao.textContent = "O local do evento deve ter no máximo 100 caracteres.";
                return;
            }
            if (descricaoEd.length > 5000) {
                if (erroEdicao) erroEdicao.textContent = "A descrição do evento deve ter no máximo 5000 caracteres.";
                return;
            }

            for (let i = 0; i < atividadesEdicao.length; i++) {
                const ativ = atividadesEdicao[i];
                const nomeAtiv = String(ativ.nome || "").trim();
                const horarioAtiv = String(ativ.horario || "").trim();

                if (!nomeAtiv) {
                    atualizarDicaAtividadesModal("Informe o nome de todas as atividades cadastradas.", true);
                    if (erroEdicao) erroEdicao.textContent = "Informe o nome de todas as atividades antes de salvar.";
                    return;
                }
                if (nomeAtiv.length > 92) {
                    atualizarDicaAtividadesModal("O nome de cada atividade deve ter no máximo 92 caracteres.", true);
                    if (erroEdicao) erroEdicao.textContent = "O nome de cada atividade deve ter no máximo 92 caracteres.";
                    return;
                }
                const exigeHorario = !ativ.acaoId || Boolean(ativ.horarioOriginal) || horarioAtiv !== "";
                if (exigeHorario && !/^([01]\d|2[0-3]):[0-5]\d$/.test(horarioAtiv)) {
                    atualizarDicaAtividadesModal(`Informe um horário válido (HH:MM) para a atividade "${nomeAtiv}".`, true);
                    if (erroEdicao) erroEdicao.textContent = "Verifique o horário das atividades antes de salvar.";
                    return;
                }
            }

            const btnSalvar = $("salvarEdicao");
            if (btnSalvar) btnSalvar.disabled = true;

            try {
                const payload = {
                    nome: nomeEd,
                    tipo: tipoEd,
                    data: dataEd,
                    horario: horarioEd,
                    local: localEd,
                    descricao: descricaoEd
                };
                if ($("editarAssentos")) {
                    const assentosEd = Number($("editarAssentos").value);
                    if (!Number.isInteger(assentosEd) || assentosEd < 1 || assentosEd > 100000) {
                        if (erroEdicao) erroEdicao.textContent = "O número de vagas deve ser um inteiro entre 1 e 100000.";
                        return;
                    }
                    payload.assentos = assentosEd;
                }
                if ($("editarCargaHoraria")) {
                    const cargaEd = Number($("editarCargaHoraria").value);
                    if (Number.isNaN(cargaEd) || cargaEd <= 0 || cargaEd > 99.99) {
                        if (erroEdicao) erroEdicao.textContent = "A carga horária deve ser maior que zero e no máximo 99.99 horas.";
                        return;
                    }
                    payload.cargaHoraria = cargaEd;
                }

                await SEACApi.apiRequest(`/eventos/editar/${idEvento}`, {
                    method: "PUT",
                    body: JSON.stringify(payload)
                });

                if (estadoImagemEdicao.acao === "substituir" && estadoImagemEdicao.nova?.imagemBase64) {
                    await SEACApi.apiRequest(`/eventos/${idEvento}/imagem`, {
                        method: "POST",
                        body: JSON.stringify(estadoImagemEdicao.nova)
                    });
                } else if (estadoImagemEdicao.acao === "remover" && estadoImagemEdicao.originalUrl) {
                    await SEACApi.apiRequest(`/eventos/${idEvento}/imagem`, {
                        method: "DELETE"
                    });
                }

                const idsMantidos = new Set(
                    atividadesEdicao.filter((a) => a.acaoId).map((a) => Number(a.acaoId))
                );
                const idsRemover = [...acoesOriginaisIds].filter((id) => !idsMantidos.has(id));
                const atividadesEditadas = atividadesEdicao.filter(
                    (a) => a.acaoId && formatarNomeAcaoEdicao(a) !== a.originalNome
                );
                const novasAtividades = atividadesEdicao.filter((a) => !a.acaoId);

                if (idsRemover.length > 0) {
                    await Promise.all(
                        idsRemover.map((acaoId) =>
                            SEACApi.apiRequest(`/acoes/${acaoId}`, { method: "DELETE" })
                        )
                    );
                }

                if (atividadesEditadas.length > 0) {
                    await Promise.all(
                        atividadesEditadas.map((atividade) =>
                            SEACApi.apiRequest(`/acoes/${atividade.acaoId}`, {
                                method: "PUT",
                                body: JSON.stringify({
                                    nome: formatarNomeAcaoEdicao(atividade)
                                })
                            })
                        )
                    );
                }

                if (novasAtividades.length > 0) {
                    await Promise.all(
                        novasAtividades.map((atividade) =>
                            SEACApi.apiRequest("/acoes", {
                                method: "POST",
                                body: JSON.stringify({
                                    nome: formatarNomeAcaoEdicao(atividade),
                                    eventoId: idEvento
                                })
                            })
                        )
                    );
                }

                await carregarDetalhes();
                fecharModal();
            } catch (erro) {
                if (erroEdicao) erroEdicao.textContent = erro.message;
            } finally {
                if (btnSalvar) btnSalvar.disabled = false;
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
