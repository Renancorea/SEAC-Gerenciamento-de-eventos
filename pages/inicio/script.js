const campoBusca = document.getElementById("campoBusca");
const filtroTipo = document.getElementById("filtroTipo");
const ordenacao = document.getElementById("ordenacao");
const btnAtualizar = document.getElementById("btnAtualizar");
const gradeEventos = document.getElementById("gradeEventos");
const contadorEventos = document.getElementById("contadorEventos");
const semResultados = document.getElementById("semResultados");
const mensagemCatalogo = document.getElementById("mensagemCatalogo");
const btnTentarNovamente = document.getElementById("btnTentarNovamente");
const linkEntrar = document.getElementById("linkEntrar");
const linkCadastro = document.getElementById("linkCadastro");

let todosEventos = [];
let usuarioAutenticado = null;
let carregando = false;
let erroCarregamento = "";

const normalizar = texto =>
    String(texto || "")
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase();

function abrirEvento(evento) {
    const id = encodeURIComponent(evento.eventoId);
    if (usuarioAutenticado) {
        if (Number(usuarioAutenticado.tipo) === 0) {
            window.location.href = `../organizador/detalhes.html?id=${id}`;
        } else {
            window.location.href = `../participante/detalhes.html?id=${id}`;
        }
        return;
    }
    window.location.href = `../login/?evento=${id}`;
}

function atualizarEventos() {
    if (carregando) {
        gradeEventos.innerHTML = "";
        semResultados.classList.remove("erro");
        semResultados.style.display = "block";
        mensagemCatalogo.textContent = "Carregando eventos cadastrados...";
        btnTentarNovamente.hidden = true;
        contadorEventos.textContent = "Carregando eventos...";
        return;
    }

    if (erroCarregamento) {
        gradeEventos.innerHTML = "";
        semResultados.classList.add("erro");
        semResultados.style.display = "block";
        mensagemCatalogo.textContent = erroCarregamento;
        btnTentarNovamente.hidden = false;
        contadorEventos.textContent = "Falha ao carregar eventos";
        return;
    }

    const termo = normalizar(campoBusca?.value?.trim());
    const tipo = normalizar(filtroTipo?.value || "todos");

    const filtrados = todosEventos.filter(ev => {
        const tipoEvento = normalizar(ev.tipo);
        const correspondeTipo = tipo === "todos" || tipoEvento === tipo;
        const textoBusca = normalizar(
            `${ev.nome} ${ev.organizadorNome} ${ev.local} ${ev.tipo} ${ev.categoria} ${ev.descricao}`
        );
        const correspondeBusca = !termo || textoBusca.includes(termo);
        return correspondeTipo && correspondeBusca;
    });

    filtrados.sort((a, b) => {
        const dataA = new Date(a.data).getTime() || 0;
        const dataB = new Date(b.data).getTime() || 0;
        return ordenacao.value === "desc" ? dataB - dataA : dataA - dataB;
    });

    const total = filtrados.length;
    contadorEventos.textContent = `${total} ${total === 1 ? "Evento encontrado" : "Eventos encontrados"}`;

    if (total === 0) {
        gradeEventos.innerHTML = "";
        semResultados.classList.remove("erro");
        semResultados.style.display = "block";
        btnTentarNovamente.hidden = true;
        mensagemCatalogo.textContent = todosEventos.length === 0
            ? "Nenhum evento cadastrado no momento."
            : "Nenhum evento encontrado para os filtros selecionados.";
        return;
    }

    semResultados.style.display = "none";
    semResultados.classList.remove("erro");
    btnTentarNovamente.hidden = true;
    SEACApi.renderizarCardsEventos(gradeEventos, filtrados, abrirEvento);
}

async function carregarEventos() {
    carregando = true;
    erroCarregamento = "";
    atualizarEventos();

    try {
        const res = await SEACApi.apiRequest("/eventos", { method: "GET" });
        todosEventos = Array.isArray(res.eventos) ? res.eventos : [];
    } catch (erro) {
        todosEventos = [];
        erroCarregamento = erro.message || "Não foi possível carregar os eventos do servidor.";
    } finally {
        carregando = false;
        atualizarEventos();
    }
}

async function verificarSessaoHeader() {
    try {
        usuarioAutenticado = await SEACApi.validateSession();
        if (usuarioAutenticado && linkEntrar && linkCadastro) {
            const primeiroNome = String(usuarioAutenticado.nome || "Usuário").split(" ")[0];
            const destinoArea = Number(usuarioAutenticado.tipo) === 0 ? "../organizador/" : "../participante/";
            const destinoPerfil = Number(usuarioAutenticado.tipo) === 0
                ? (usuarioAutenticado.adm ? "../perfil/perfil-adm/index.html" : "../perfil/perfil-org/index.html")
                : "../perfil/perfil-participante/index.html";
            linkEntrar.textContent = `Olá, ${primeiroNome}`;
            linkEntrar.href = destinoPerfil;
            linkCadastro.textContent = "Minha área";
            linkCadastro.href = destinoArea;
        }
    } catch {
        usuarioAutenticado = null;
    }
}

campoBusca?.addEventListener("input", atualizarEventos);
filtroTipo?.addEventListener("change", atualizarEventos);
ordenacao?.addEventListener("change", atualizarEventos);
btnAtualizar?.addEventListener("click", carregarEventos);
btnTentarNovamente?.addEventListener("click", carregarEventos);

verificarSessaoHeader();
carregarEventos();
