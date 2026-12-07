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

    const ehAdmin = usuario.adm === true;
    const primeiroNome = String(usuario.nome || "Organizador").split(" ")[0];
    const nomeEl = document.getElementById("nomeUsuario");
    const subtituloTopo = document.getElementById("subtituloTopo");

    if (nomeEl) nomeEl.textContent = primeiroNome;
    if (subtituloTopo) subtituloTopo.textContent = ehAdmin ? "Administrador" : "Organizador";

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
    const contador = document.getElementById("contadorEventos");
    const semResultados = document.getElementById("semResultados");

    let eventos = [];
    const normalizar = (texto) =>
        String(texto || "")
            .normalize("NFD")
            .replace(/[\u0300-\u036f]/g, "")
            .toLowerCase();

    function renderizarLista() {
        const termo = normalizar(busca?.value?.trim());
        const selecionado = normalizar(tipo?.value || "todos");

        const filtrados = eventos.filter((ev) => {
            const correspondeTipo = selecionado === "todos" || normalizar(ev.tipo) === selecionado;
            const texto = normalizar(`${ev.nome} ${ev.organizadorNome} ${ev.local} ${ev.tipo} ${ev.categoria}`);
            return (!termo || texto.includes(termo)) && correspondeTipo;
        });

        filtrados.sort((a, b) => {
            const da = new Date(a.data).getTime() || 0;
            const db = new Date(b.data).getTime() || 0;
            return ordem?.value === "desc" ? db - da : da - db;
        });

        contador.textContent = `${filtrados.length} ${filtrados.length === 1 ? "Evento encontrado" : "Eventos encontrados"}`;
        if (filtrados.length === 0) {
            grade.innerHTML = "";
            semResultados.style.display = "block";
            semResultados.textContent = eventos.length === 0
                ? "Nenhum evento disponível no momento."
                : "Nenhum evento encontrado.";
            return;
        }

        semResultados.style.display = "none";
        SEACApi.renderizarCardsEventos(grade, filtrados, (ev) => {
            window.location.href = `detalhes.html?id=${encodeURIComponent(ev.eventoId)}`;
        });
    }

    busca?.addEventListener("input", renderizarLista);
    tipo?.addEventListener("change", renderizarLista);
    ordem?.addEventListener("change", renderizarLista);

    try {
        const res = await SEACApi.apiRequest("/eventos", { method: "GET" });
        eventos = Array.isArray(res.eventos) ? res.eventos : [];
        renderizarLista();
    } catch (erro) {
        grade.innerHTML = "";
        contador.textContent = "Erro ao carregar eventos";
        semResultados.style.display = "block";
        semResultados.textContent = erro.message || "Não foi possível carregar os eventos.";
    }
})();
