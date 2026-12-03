(async function () {
    const usuario = await SEACApi.validateSession();
    if (!usuario) {
        window.location.replace("../login/");
        return;
    }

    if (Number(usuario.tipo) !== 0) {
        window.location.replace("../participante/");
        return;
    }

    const ehAdmin = Boolean(usuario.adm);
    const nomeEl = document.getElementById("nomeUsuario");
    const subtituloTopo = document.getElementById("subtituloTopo");
    const linkPerfilTopo = document.getElementById("linkPerfilTopo");
    const linkPainelAdm = document.getElementById("linkPainelAdm");

    if (nomeEl) nomeEl.textContent = usuario.nome || "Organizador";
    if (subtituloTopo) subtituloTopo.textContent = ehAdmin ? "Administrador" : "Organizador";
    if (linkPerfilTopo && ehAdmin) {
        linkPerfilTopo.href = "../perfil/perfil-adm/index.html";
    }
    if (linkPainelAdm && ehAdmin) {
        linkPainelAdm.hidden = false;
    }

    async function sairDaConta() {
        await SEACApi.logout();
        window.location.href = "../login/";
    }

    document.getElementById("sair")?.addEventListener("click", sairDaConta);
    document.getElementById("linkSair")?.addEventListener("click", function (event) {
        event.preventDefault();
        sairDaConta();
    });

    const busca = document.getElementById("campoBusca");
    const tipo = document.getElementById("filtroTipo");
    const ordem = document.getElementById("ordenacao");
    const grade = document.getElementById("gradeEventos");
    const contadorEl = document.getElementById("contadorEventos");
    const semResultados = document.getElementById("semResultados");
    const msgBox = document.getElementById("mensagemCatalogo");
    const msgTexto = document.getElementById("textoMensagemCatalogo");
    const btnTentarNovamente = document.getElementById("btnTentarNovamente");
    const btnCriarVazio = document.getElementById("btnCriarVazio");
    const btnAtualizar = document.getElementById("btnAtualizar");

    const modalEdicao = document.getElementById("modalEdicao");
    const formEdicao = document.getElementById("formEdicao");
    const erroEdicao = document.getElementById("erroEdicao");

    const modalExclusao = document.getElementById("modalConfirmarExclusao");
    const textoExclusao = document.getElementById("textoConfirmarExclusao");
    const erroExclusao = document.getElementById("erroExclusao");

    let meusEventos = [];
    let eventoEmEdicaoId = null;
    let eventoParaExcluir = null;

    const normalizar = (texto) =>
        String(texto || "")
            .normalize("NFD")
            .replace(/[\u0300-\u036f]/g, "")
            .toLowerCase();

    function abrirDetalhes(ev) {
        window.location.href = `detalhes.html?id=${encodeURIComponent(ev.eventoId)}`;
    }

    function mostrarMensagemCatalogo(texto, opcoes = {}) {
        msgBox.hidden = false;
        msgBox.classList.toggle("erro", Boolean(opcoes.erro));
        msgTexto.textContent = texto;
        btnTentarNovamente.hidden = !opcoes.mostrarRetry;
        btnCriarVazio.hidden = !opcoes.mostrarCriar;
    }

    function esconderMensagemCatalogo() {
        msgBox.hidden = true;
        msgBox.classList.remove("erro");
        btnTentarNovamente.hidden = true;
        btnCriarVazio.hidden = true;
    }

    function abrirModalEdicao(ev) {
        eventoEmEdicaoId = ev.eventoId;
        document.getElementById("editarNome").value = ev.nome || "";
        const tipoNorm = normalizar(ev.tipo || "cientifico");
        const selectTipo = document.getElementById("editarTipo");
        selectTipo.value = ["cientifico", "academico", "cultural"].includes(tipoNorm) ? tipoNorm : "cientifico";
        document.getElementById("editarLocal").value = ev.local || "";
        document.getElementById("editarData").value = String(ev.data || "").slice(0, 10);
        document.getElementById("editarHorario").value = String(ev.horario || "").slice(0, 5);
        document.getElementById("editarAssentos").value = ev.assentos || 1;
        document.getElementById("editarCargaHoraria").value = ev.cargaHoraria || 1;
        document.getElementById("editarDescricao").value = ev.descricao || "";
        erroEdicao.textContent = "";
        modalEdicao.classList.add("aberto");
        modalEdicao.setAttribute("aria-hidden", "false");
    }

    function fecharModalEdicao() {
        modalEdicao.classList.remove("aberto");
        modalEdicao.setAttribute("aria-hidden", "true");
        eventoEmEdicaoId = null;
    }

    function abrirModalExclusao(ev) {
        eventoParaExcluir = ev;
        textoExclusao.textContent = `Tem certeza que deseja excluir o evento "${ev.nome}"? Esta ação não pode ser desfeita.`;
        erroExclusao.textContent = "";
        modalExclusao.classList.add("aberto");
        modalExclusao.setAttribute("aria-hidden", "false");
    }

    function fecharModalExclusao() {
        modalExclusao.classList.remove("aberto");
        modalExclusao.setAttribute("aria-hidden", "true");
        eventoParaExcluir = null;
    }

    function criarBotoesAcao(ev) {
        const box = document.createElement("div");
        box.className = "card-acoes";

        const btnVer = document.createElement("button");
        btnVer.type = "button";
        btnVer.className = "acao-pill";
        btnVer.textContent = "Visualizar";
        btnVer.addEventListener("click", (e) => {
            e.stopPropagation();
            abrirDetalhes(ev);
        });

        const btnEditar = document.createElement("button");
        btnEditar.type = "button";
        btnEditar.className = "acao-pill editar";
        btnEditar.textContent = "Editar";
        btnEditar.addEventListener("click", (e) => {
            e.stopPropagation();
            abrirModalEdicao(ev);
        });

        const btnExcluir = document.createElement("button");
        btnExcluir.type = "button";
        btnExcluir.className = "acao-pill perigo";
        btnExcluir.textContent = "Excluir";
        btnExcluir.addEventListener("click", (e) => {
            e.stopPropagation();
            abrirModalExclusao(ev);
        });

        box.append(btnVer, btnEditar, btnExcluir);
        return box;
    }

    function aplicarFiltros() {
        const termo = normalizar(busca?.value || "");
        const tipoSel = normalizar(tipo?.value || "todos");
        const ordemSel = ordem?.value || "padrao";

        let lista = meusEventos.filter((ev) => {
            const textoCard = normalizar(`${ev.nome} ${ev.local} ${ev.descricao} ${ev.tipo}`);
            const correspondeTermo = !termo || textoCard.includes(termo);
            const correspondeTipo = tipoSel === "todos" || normalizar(ev.tipo).includes(tipoSel);
            return correspondeTermo && correspondeTipo;
        });

        if (ordemSel === "asc") {
            lista = [...lista].sort((a, b) => String(a.data).localeCompare(String(b.data)));
        } else if (ordemSel === "desc") {
            lista = [...lista].sort((a, b) => String(b.data).localeCompare(String(a.data)));
        }

        if (meusEventos.length === 0) {
            grade.innerHTML = "";
            contadorEl.textContent = "0 eventos cadastrados por você";
            semResultados.style.display = "none";
            mostrarMensagemCatalogo("Você ainda não cadastrou nenhum evento.", { mostrarCriar: true });
            return;
        }

        esconderMensagemCatalogo();
        SEACApi.renderizarCardsEventos(grade, lista, abrirDetalhes, {
            acoesCard: criarBotoesAcao
        });

        contadorEl.textContent = `${lista.length} ${lista.length === 1 ? "evento encontrado" : "eventos encontrados"}`;
        semResultados.style.display = lista.length ? "none" : "block";
    }

    async function carregarMeusEventos() {
        grade.innerHTML = "";
        semResultados.style.display = "none";
        contadorEl.textContent = "Carregando seus eventos...";
        mostrarMensagemCatalogo("Buscando seus eventos no servidor...");

        try {
            const res = await SEACApi.apiRequest("/eventos/meus");
            meusEventos = Array.isArray(res.eventos) ? res.eventos : [];
            aplicarFiltros();
        } catch (erro) {
            meusEventos = [];
            grade.innerHTML = "";
            contadorEl.textContent = "Não foi possível carregar seus eventos";
            mostrarMensagemCatalogo(erro.message || "Erro ao carregar seus eventos.", {
                erro: true,
                mostrarRetry: true
            });
        }
    }

    busca?.addEventListener("input", aplicarFiltros);
    tipo?.addEventListener("change", aplicarFiltros);
    ordem?.addEventListener("change", aplicarFiltros);
    btnAtualizar?.addEventListener("click", carregarMeusEventos);
    btnTentarNovamente?.addEventListener("click", carregarMeusEventos);

    document.getElementById("fecharModalEdicao")?.addEventListener("click", fecharModalEdicao);
    document.getElementById("cancelarEdicao")?.addEventListener("click", fecharModalEdicao);
    modalEdicao?.addEventListener("click", (e) => {
        if (e.target === modalEdicao) fecharModalEdicao();
    });

    formEdicao?.addEventListener("submit", async (e) => {
        e.preventDefault();
        if (!eventoEmEdicaoId) return;

        const btnSalvar = document.getElementById("salvarEdicao");
        btnSalvar.disabled = true;
        erroEdicao.textContent = "";

        try {
            const payload = {
                nome: document.getElementById("editarNome").value.trim(),
                tipo: document.getElementById("editarTipo").value,
                local: document.getElementById("editarLocal").value.trim(),
                data: document.getElementById("editarData").value,
                horario: document.getElementById("editarHorario").value,
                assentos: Number(document.getElementById("editarAssentos").value),
                cargaHoraria: Number(document.getElementById("editarCargaHoraria").value),
                descricao: document.getElementById("editarDescricao").value.trim()
            };

            await SEACApi.apiRequest(`/eventos/editar/${eventoEmEdicaoId}`, {
                method: "PUT",
                body: JSON.stringify(payload)
            });

            fecharModalEdicao();
            await carregarMeusEventos();
        } catch (erro) {
            erroEdicao.textContent = erro.message || "Não foi possível atualizar o evento.";
        } finally {
            btnSalvar.disabled = false;
        }
    });

    document.getElementById("fecharModalExclusao")?.addEventListener("click", fecharModalExclusao);
    document.getElementById("cancelarExclusao")?.addEventListener("click", fecharModalExclusao);
    modalExclusao?.addEventListener("click", (e) => {
        if (e.target === modalExclusao) fecharModalExclusao();
    });

    document.getElementById("confirmarExclusao")?.addEventListener("click", async () => {
        if (!eventoParaExcluir) return;
        const btnConf = document.getElementById("confirmarExclusao");
        btnConf.disabled = true;
        erroExclusao.textContent = "";

        try {
            await SEACApi.apiRequest(`/eventos/deletar/${eventoParaExcluir.eventoId}`, {
                method: "DELETE"
            });
            fecharModalExclusao();
            await carregarMeusEventos();
        } catch (erro) {
            erroExclusao.textContent = erro.message || "Não foi possível excluir o evento.";
        } finally {
            btnConf.disabled = false;
        }
    });

    await carregarMeusEventos();
})();
