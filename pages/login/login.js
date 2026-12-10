const btnParticipante = document.getElementById("btnParticipante");
const btnOrganizador = document.getElementById("btnOrganizador");
const indicador = document.querySelector(".indicador");
const labelIdentificacao = document.getElementById("labelIdentificacao");
const identificacao = document.getElementById("identificacao");
const dicaIdentificacaoLogin = document.getElementById("dicaIdentificacaoLogin");
const senha = document.getElementById("senha");
const botaoEntrar = document.querySelector(".botao-entrar");
const toggleSenha = document.getElementById("toggleSenha");
const linkEsqueci = document.getElementById("linkEsqueci");
const mensagemLogin = document.getElementById("mensagemLogin");

const LIMITES_LOGIN = {
    MATRICULA_MAX: 50,
    SIAPE_TAMANHO: 8,
    SENHA_MAX: 128
};

let tipoUsuario = "participante";
const params = new URLSearchParams(window.location.search);
const eventoDestino = params.get("evento");

function mostrarMensagem(texto, isInfo = false) {
    if (!mensagemLogin) return;
    mensagemLogin.textContent = texto || "";
    mensagemLogin.classList.toggle("info", isInfo);
}

function definirDicaLogin(texto, status = "") {
    if (dicaIdentificacaoLogin) {
        dicaIdentificacaoLogin.textContent = texto || "";
        dicaIdentificacaoLogin.classList.toggle("ok", status === "ok");
        dicaIdentificacaoLogin.classList.toggle("erro", status === "erro");
    }
    identificacao?.classList.toggle("campo-invalido", status === "erro");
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

function atualizarDicaIdentificacaoLogin(mostrarErro = false, caracteresRemovidos = false) {
    const ehOrganizador = tipoUsuario === "organizador";
    const val = identificacao.value;

    if (ehOrganizador) {
        if (caracteresRemovidos) {
            definirDicaLogin("O SIAPE aceita apenas números (8 dígitos).", "erro");
            return false;
        }
        if (/^\d{8}$/.test(val)) {
            definirDicaLogin("", "");
            return true;
        }
        if (mostrarErro) {
            definirDicaLogin("O SIAPE deve ter exatamente 8 dígitos numéricos.", "erro");
            return false;
        }
        definirDicaLogin("", "");
        return false;
    }

    const tamanho = val.trim().length;
    if (tamanho > LIMITES_LOGIN.MATRICULA_MAX) {
        definirDicaLogin(`A matrícula deve ter no máximo ${LIMITES_LOGIN.MATRICULA_MAX} caracteres.`, "erro");
        return false;
    }
    if (mostrarErro && tamanho === 0) {
        definirDicaLogin("Informe sua matrícula.", "erro");
        return false;
    }
    definirDicaLogin("", "");
    return tamanho > 0;
}

function selecionarTipo(tipo) {
    tipoUsuario = tipo;
    const participante = tipo === "participante";
    btnParticipante.classList.toggle("ativo", participante);
    btnOrganizador.classList.toggle("ativo", !participante);
    indicador.style.transform = participante ? "translateX(0)" : "translateX(100%)";
    labelIdentificacao.textContent = participante ? "Matrícula" : "SIAPE";
    identificacao.placeholder = participante ? "Digite sua matrícula" : "Digite os 8 dígitos do SIAPE";
    if (participante) {
        identificacao.removeAttribute("minlength");
        identificacao.maxLength = LIMITES_LOGIN.MATRICULA_MAX;
        identificacao.inputMode = "text";
        identificacao.removeAttribute("pattern");
    } else {
        identificacao.minLength = LIMITES_LOGIN.SIAPE_TAMANHO;
        identificacao.maxLength = LIMITES_LOGIN.SIAPE_TAMANHO;
        identificacao.inputMode = "numeric";
        identificacao.setAttribute("pattern", "\\d{8}");
    }
    identificacao.value = "";
    senha.classList.remove("campo-invalido");
    definirDicaLogin("", "");
    mostrarMensagem("");
    identificacao.focus();
}

btnParticipante.addEventListener("click", () => selecionarTipo("participante"));
btnOrganizador.addEventListener("click", () => selecionarTipo("organizador"));

identificacao.addEventListener("input", () => {
    if (tipoUsuario === "organizador") {
        const bruto = identificacao.value;
        const apenasNumeros = bruto.replace(/\D/g, "").slice(0, LIMITES_LOGIN.SIAPE_TAMANHO);
        const houveInvalidos = /\D/.test(bruto) || bruto.length > LIMITES_LOGIN.SIAPE_TAMANHO;
        if (identificacao.value !== apenasNumeros) {
            identificacao.value = apenasNumeros;
        }
        atualizarDicaIdentificacaoLogin(false, houveInvalidos);
    } else {
        atualizarDicaIdentificacaoLogin(false, false);
    }
});

identificacao.addEventListener("blur", () => {
    if (identificacao.value.length > 0) {
        atualizarDicaIdentificacaoLogin(true, false);
    }
});

senha.addEventListener("input", () => {
    senha.classList.remove("campo-invalido");
});

botaoEntrar.addEventListener("click", entrar);
[identificacao, senha].forEach(campo => campo.addEventListener("keydown", event => {
    if (event.key === "Enter") entrar();
}));

async function entrar() {
    const ehOrganizador = tipoUsuario === "organizador";
    const id = ehOrganizador ? identificacao.value : identificacao.value.trim();
    const senhaPreenchida = senha.value;

    if (!id || !senhaPreenchida) {
        if (!id) atualizarDicaIdentificacaoLogin(true, false);
        if (!senhaPreenchida) senha.classList.add("campo-invalido");
        mostrarMensagem("Preencha sua identificação e senha para entrar.");
        return;
    }

    if (ehOrganizador && !/^\d{8}$/.test(id)) {
        atualizarDicaIdentificacaoLogin(true, /\D/.test(id));
        mostrarMensagem("O SIAPE deve conter exatamente 8 dígitos numéricos.");
        identificacao.focus();
        return;
    }

    if (!ehOrganizador && id.length > LIMITES_LOGIN.MATRICULA_MAX) {
        atualizarDicaIdentificacaoLogin(true, false);
        mostrarMensagem(`A matrícula deve ter no máximo ${LIMITES_LOGIN.MATRICULA_MAX} caracteres.`);
        identificacao.focus();
        return;
    }

    if (senhaPreenchida.length > LIMITES_LOGIN.SENHA_MAX) {
        senha.classList.add("campo-invalido");
        mostrarMensagem(`A senha deve ter no máximo ${LIMITES_LOGIN.SENHA_MAX} caracteres.`);
        senha.focus();
        return;
    }

    mostrarMensagem("");
    botaoEntrar.disabled = true;
    const textoOriginal = botaoEntrar.textContent;
    botaoEntrar.textContent = "Entrando...";

    try {
        const tipoNumerico = ehOrganizador ? 0 : 1;
        const resposta = await SEACApi.apiRequest("/auth/login", {
            method: "POST",
            body: JSON.stringify({
                identificador: id,
                senha: senhaPreenchida,
                tipo: tipoNumerico
            })
        });

        SEACApi.saveSession(resposta.token, resposta.usuario);

        const usuarioOrganizador = Number(resposta.usuario?.tipo) === 0;
        if (eventoDestino && /^\d+$/.test(eventoDestino)) {
            window.location.href = usuarioOrganizador
                ? `../organizador/detalhes.html?id=${encodeURIComponent(eventoDestino)}`
                : `../participante/detalhes.html?id=${encodeURIComponent(eventoDestino)}`;
            return;
        }

        window.location.href = usuarioOrganizador ? "../organizador/" : "../participante/";
    } catch (erro) {
        mostrarMensagem(erro.message || "Identificação, tipo de conta ou senha incorretos.");
    } finally {
        botaoEntrar.disabled = false;
        botaoEntrar.textContent = textoOriginal;
    }
}
