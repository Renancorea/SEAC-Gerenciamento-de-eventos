const campoBusca = document.getElementById('campoBusca');
const filtroTipo = document.getElementById('filtroTipo');
const ordenacao = document.getElementById('ordenacao');
const gradeEventos = document.getElementById('gradeEventos');
const contadorEventos = document.getElementById('contadorEventos');
const semResultados = document.getElementById('semResultados');

function atualizarEventos() {
    const termo = campoBusca.value.trim().toLowerCase();
    const tipo = filtroTipo.value;
    const cards = [...gradeEventos.querySelectorAll('.evento-card')];

    cards.sort((a, b) => {
        const dataA = new Date(a.dataset.data);
        const dataB = new Date(b.dataset.data);
        if (ordenacao.value === 'desc') return dataB - dataA;
        return dataA - dataB;
    });

    cards.forEach(card => gradeEventos.appendChild(card));

    let encontrados = 0;

    cards.forEach(card => {
        const correspondeTipo = tipo === 'todos' || card.dataset.tipo === tipo;
        const texto = card.dataset.busca.toLowerCase();
        const correspondeBusca = !termo || texto.includes(termo);
        const mostrar = correspondeTipo && correspondeBusca;

        card.style.display = mostrar ? '' : 'none';
        if (mostrar) encontrados++;
    });

    contadorEventos.textContent = `${encontrados} ${encontrados === 1 ? 'Evento encontrado' : 'Eventos encontrados'}`;
    semResultados.style.display = encontrados === 0 ? 'block' : 'none';
}

campoBusca.addEventListener('input', atualizarEventos);
filtroTipo.addEventListener('change', atualizarEventos);
ordenacao.addEventListener('change', atualizarEventos);

atualizarEventos();

const linkEntrar = document.getElementById('linkEntrar');
const linkCadastro = document.getElementById('linkCadastro');
const sessaoAtual = sessionStorage.getItem("seacUsuarioLogado");

if (linkEntrar && linkCadastro && sessaoAtual) {
    try {
        const usuario = JSON.parse(sessaoAtual);
        linkEntrar.textContent = `Olá, ${usuario.nome}`;
        linkEntrar.href = usuario.tipo === "organizador" ? "../organizador/" : "../participante/";
        linkCadastro.textContent = "Minha área";
        linkCadastro.href = usuario.tipo === "organizador" ? "../organizador/" : "../participante/";
    } catch (erro) {
        sessionStorage.removeItem("seacUsuarioLogado");
    }
}

gradeEventos.querySelectorAll('.evento-card').forEach(card => {
    const abrirEvento = () => {
        const id = encodeURIComponent(card.dataset.eventoId || 'evento-seac-01');
        try {
            const usuario = JSON.parse(sessionStorage.getItem("seacUsuarioLogado") || "null");
            if (usuario?.tipo === "organizador") {
                window.location.href = `../organizador/detalhes.html?id=${id}`;
                return;
            }
            if (usuario?.tipo === "participante") {
                window.location.href = `../participante/detalhes.html?id=${id}`;
                return;
            }
        } catch {
            sessionStorage.removeItem("seacUsuarioLogado");
        }
        window.location.href = "../login/";
    };
    card.addEventListener('click', abrirEvento);
    card.addEventListener('keydown', event => {
        if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            abrirEvento();
        }
    });
});
