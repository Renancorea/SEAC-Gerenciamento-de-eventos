const btnParticipante = document.getElementById("btnParticipante");
const btnOrganizador = document.getElementById("btnOrganizador");
const indicador = document.querySelector(".indicador");
const labelIdentificacao = document.getElementById("labelIdentificacao");
const identificacao = document.getElementById("identificacao");
const senha = document.getElementById("senha");
const botaoEntrar = document.querySelector(".botao-entrar");
const toggleSenha = document.getElementById("toggleSenha");
const linkEsqueci = document.getElementById("linkEsqueci");
const mensagemLogin = document.getElementById("mensagemLogin");

let tipoUsuario = "participante";
const params = new URLSearchParams(window.location.search);
const eventoDestino = params.get("evento");

function mostrarMensagem(texto, isInfo = false) {
    if (!mensagemLogin) return;
    mensagemLogin.textContent = texto || "";
    mensagemLogin.classList.toggle("info", isInfo);
}

if (toggleSenha && senha) {
    const alternarVisibilidade = () => {
        const oculta = senha.type === "password";
        senha.type = oculta ? "text" : "password";
        toggleSenha.setAttribute("aria-pressed", String(oculta));
    };
    toggleSenha.addEventListener("click", alternarVisibilidade);
    toggleSenha.addEventListener("keydown", event => {
        if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            alternarVisibilidade();
        }
    });
}

linkEsqueci?.addEventListener("click", event => {
    event.preventDefault();
    mostrarMensagem("Para redefinir sua senha, procure a coordenação do campus.", true);
});

document.querySelectorAll(".opcao-social").forEach(btn => {
    btn.addEventListener("click", () => {
        mostrarMensagem("Utilize sua matrícula ou SIAPE e senha cadastrados no SEAC.", true);
    });
});

function selecionarTipo(tipo) {
    tipoUsuario = tipo;
    const participante = tipo === "participante";
    btnParticipante.classList.toggle("ativo", participante);
    btnOrganizador.classList.toggle("ativo", !participante);
    indicador.style.transform = participante ? "translateX(0)" : "translateX(100%)";
    labelIdentificacao.textContent = participante ? "Matrícula" : "SIAPE";
    identificacao.placeholder = participante ? "Digite sua matrícula" : "Digite seu SIAPE";
    identificacao.value = "";
    mostrarMensagem("");
    identificacao.focus();
}

btnParticipante.addEventListener("click", () => selecionarTipo("participante"));
btnOrganizador.addEventListener("click", () => selecionarTipo("organizador"));

botaoEntrar.addEventListener("click", entrar);
[identificacao, senha].forEach(campo => campo.addEventListener("keydown", event => {
    if (event.key === "Enter") entrar();
}));

async function entrar() {
    const id = identificacao.value.trim();
    const senhaPreenchida = senha.value;

    if (!id || !senhaPreenchida) {
        mostrarMensagem("Preencha sua identificação e senha para entrar.");
        return;
    }

    mostrarMensagem("");
    botaoEntrar.disabled = true;
    const textoOriginal = botaoEntrar.textContent;
    botaoEntrar.textContent = "Entrando...";

    try {
        const tipoNumerico = tipoUsuario === "organizador" ? 0 : 1;
        const resposta = await SEACApi.apiRequest("/auth/login", {
            method: "POST",
            body: JSON.stringify({
                identificador: id,
                senha: senhaPreenchida,
                tipo: tipoNumerico
            })
        });

        SEACApi.saveSession(resposta.token, resposta.usuario);

        const ehOrganizador = Number(resposta.usuario?.tipo) === 0;
        if (eventoDestino && /^\d+$/.test(eventoDestino)) {
            window.location.href = ehOrganizador
                ? `../organizador/detalhes.html?id=${encodeURIComponent(eventoDestino)}`
                : `../participante/detalhes.html?id=${encodeURIComponent(eventoDestino)}`;
            return;
        }

        window.location.href = ehOrganizador ? "../organizador/" : "../participante/";
    } catch (erro) {
        mostrarMensagem(erro.message || "Identificação, tipo de conta ou senha incorretos.");
    } finally {
        botaoEntrar.disabled = false;
        botaoEntrar.textContent = textoOriginal;
    }
}
