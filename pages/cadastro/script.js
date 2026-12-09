const formulario = document.getElementById("formCadastro");
const nomeInput = document.getElementById("nome");
const identificacao = document.getElementById("identificacao");
const emailInput = document.getElementById("email");
const senhaInput = document.getElementById("senha");
const confirmarInput = document.getElementById("confirmar");
const rotuloIdentificacao = document.getElementById("rotulo-identificacao");
const opcoesTipo = document.querySelectorAll('input[name="tipo"]');
const mensagemCadastro = document.getElementById("mensagemCadastro");
const dicaNome = document.getElementById("dicaNome");
const dicaIdentificacao = document.getElementById("dicaIdentificacao");
const dicaEmail = document.getElementById("dicaEmail");
const dicaSenha = document.getElementById("dicaSenha");
const dicaConfirmar = document.getElementById("dicaConfirmar");

const LIMITES_CADASTRO = {
    NOME_MAX: 100,
    EMAIL_MAX: 150,
    MATRICULA_MAX: 50,
    SIAPE_TAMANHO: 8,
    SENHA_MIN: 8,
    SENHA_MAX: 128
};

function mostrarMensagem(texto) {
    if (mensagemCadastro) mensagemCadastro.textContent = texto || "";
}

function definirDica(elementoDica, input, texto, status = "") {
    if (elementoDica) {
        elementoDica.textContent = texto || "";
        elementoDica.classList.toggle("ok", status === "ok");
        elementoDica.classList.toggle("erro", status === "erro");
    }
    if (input) {
        input.classList.toggle("campo-invalido", status === "erro");
    }
}

function obterTipoSelecionado() {
    return document.querySelector('input[name="tipo"]:checked')?.value || "participante";
}

function validarRequisitosSenha(senha) {
    const faltam = [];
    if (senha.length < LIMITES_CADASTRO.SENHA_MIN) {
        faltam.push(`mínimo de ${LIMITES_CADASTRO.SENHA_MIN} caracteres`);
    }
    if (!/\d/.test(senha)) {
        faltam.push("pelo menos um número");
    }
    if (!/[^A-Za-z0-9\s]/.test(senha)) {
        faltam.push("pelo menos um caractere especial (ex.: @, #, !, $, %)");
    }
    if (senha.length > LIMITES_CADASTRO.SENHA_MAX) {
        faltam.push(`no máximo ${LIMITES_CADASTRO.SENHA_MAX} caracteres`);
    }
    return faltam;
}

function atualizarDicaSenha(mostrarErroSeIncompleta = false) {
    const senha = senhaInput.value;
    if (!senha) {
        definirDica(
            dicaSenha,
            mostrarErroSeIncompleta ? senhaInput : null,
            "Mínimo 8 caracteres, 1 número e 1 caractere especial (@, #, !, $, %).",
            mostrarErroSeIncompleta ? "erro" : ""
        );
        if (!mostrarErroSeIncompleta) senhaInput.classList.remove("campo-invalido");
        return false;
    }

    const faltam = validarRequisitosSenha(senha);
    if (faltam.length === 0) {
        definirDica(dicaSenha, senhaInput, "Senha atende a todos os requisitos.", "ok");
        return true;
    }

    definirDica(
        dicaSenha,
        mostrarErroSeIncompleta ? senhaInput : null,
        `Falta: ${faltam.join(", ")}.`,
        mostrarErroSeIncompleta ? "erro" : ""
    );
    if (!mostrarErroSeIncompleta) senhaInput.classList.remove("campo-invalido");
    return false;
}

function atualizarDicaConfirmar(mostrarErro = false) {
    const senha = senhaInput.value;
    const confirmar = confirmarInput.value;
    if (!confirmar) {
        definirDica(dicaConfirmar, mostrarErro ? confirmarInput : null, mostrarErro ? "Confirme sua senha." : "", mostrarErro ? "erro" : "");
        if (!mostrarErro) confirmarInput.classList.remove("campo-invalido");
        return false;
    }
    if (confirmar !== senha) {
        definirDica(dicaConfirmar, confirmarInput, "As senhas não coincidem.", "erro");
        return false;
    }
    definirDica(dicaConfirmar, confirmarInput, "As senhas coincidem.", "ok");
    return true;
}

function atualizarDicaIdentificacao(mostrarErroSeIncompleta = false, caracteresRemovidos = false) {
    const organizador = obterTipoSelecionado() === "organizador";
    const valor = identificacao.value;

    if (organizador) {
        if (caracteresRemovidos) {
            definirDica(dicaIdentificacao, identificacao, "O SIAPE aceita apenas números (8 dígitos).", "erro");
            return false;
        }
        if (/^\d{8}$/.test(valor)) {
            definirDica(dicaIdentificacao, identificacao, "SIAPE válido (8/8 dígitos).", "ok");
            return true;
        }
        if (mostrarErroSeIncompleta) {
            definirDica(dicaIdentificacao, identificacao, `O SIAPE deve ter exatamente 8 dígitos numéricos (${valor.length}/8).`, "erro");
            return false;
        }
        definirDica(dicaIdentificacao, null, `${valor.length}/8 dígitos numéricos`, "");
        identificacao.classList.remove("campo-invalido");
        return false;
    }

    const tamanho = valor.trim().length;
    if (tamanho > LIMITES_CADASTRO.MATRICULA_MAX) {
        definirDica(dicaIdentificacao, identificacao, `Máximo de ${LIMITES_CADASTRO.MATRICULA_MAX} caracteres.`, "erro");
        return false;
    }
    if (mostrarErroSeIncompleta && tamanho === 0) {
        definirDica(dicaIdentificacao, identificacao, "Informe sua matrícula.", "erro");
        return false;
    }
    definirDica(dicaIdentificacao, null, tamanho >= 40 ? `${tamanho}/${LIMITES_CADASTRO.MATRICULA_MAX} caracteres` : "", "");
    identificacao.classList.remove("campo-invalido");
    return tamanho > 0;
}

function atualizarIdentificacao() {
    const organizador = obterTipoSelecionado() === "organizador";
    identificacao.placeholder = organizador ? "Digite os 8 dígitos do SIAPE" : "Digite sua matrícula";
    rotuloIdentificacao.textContent = organizador ? "SIAPE" : "MATRÍCULA";

    if (organizador) {
        identificacao.minLength = LIMITES_CADASTRO.SIAPE_TAMANHO;
        identificacao.maxLength = LIMITES_CADASTRO.SIAPE_TAMANHO;
        identificacao.inputMode = "numeric";
        identificacao.setAttribute("pattern", "\\d{8}");
        identificacao.value = identificacao.value.replace(/\D/g, "").slice(0, LIMITES_CADASTRO.SIAPE_TAMANHO);
    } else {
        identificacao.removeAttribute("minlength");
        identificacao.maxLength = LIMITES_CADASTRO.MATRICULA_MAX;
        identificacao.inputMode = "text";
        identificacao.removeAttribute("pattern");
    }

    atualizarDicaIdentificacao(false, false);

    document.querySelectorAll(".opcao-tipo").forEach((opcao) => {
        opcao.classList.toggle("selecionada", opcao.querySelector("input").checked);
    });
}

opcoesTipo.forEach((opcao) => opcao.addEventListener("change", atualizarIdentificacao));
atualizarIdentificacao();

nomeInput.addEventListener("input", () => {
    const len = nomeInput.value.length;
    if (len > LIMITES_CADASTRO.NOME_MAX) {
        definirDica(dicaNome, nomeInput, `Máximo de ${LIMITES_CADASTRO.NOME_MAX} caracteres.`, "erro");
    } else {
        definirDica(dicaNome, null, len >= 80 ? `${len}/${LIMITES_CADASTRO.NOME_MAX} caracteres` : "", "");
        nomeInput.classList.remove("campo-invalido");
    }
});

identificacao.addEventListener("input", () => {
    if (obterTipoSelecionado() === "organizador") {
        const bruto = identificacao.value;
        const apenasNumeros = bruto.replace(/\D/g, "").slice(0, LIMITES_CADASTRO.SIAPE_TAMANHO);
        const houveInvalidos = /\D/.test(bruto) || bruto.length > LIMITES_CADASTRO.SIAPE_TAMANHO;
        if (identificacao.value !== apenasNumeros) {
            identificacao.value = apenasNumeros;
        }
        atualizarDicaIdentificacao(false, houveInvalidos);
    } else {
        atualizarDicaIdentificacao(false, false);
    }
});

identificacao.addEventListener("blur", () => {
    if (identificacao.value.length > 0) {
        atualizarDicaIdentificacao(true, false);
    }
});

emailInput.addEventListener("input", () => {
    const len = emailInput.value.length;
    if (len > LIMITES_CADASTRO.EMAIL_MAX) {
        definirDica(dicaEmail, emailInput, `Máximo de ${LIMITES_CADASTRO.EMAIL_MAX} caracteres.`, "erro");
    } else {
        definirDica(dicaEmail, null, "", "");
        emailInput.classList.remove("campo-invalido");
    }
});

senhaInput.addEventListener("input", () => {
    atualizarDicaSenha(false);
    if (confirmarInput.value) atualizarDicaConfirmar(true);
});

senhaInput.addEventListener("blur", () => {
    if (senhaInput.value.length > 0) atualizarDicaSenha(true);
});

confirmarInput.addEventListener("input", () => {
    atualizarDicaConfirmar(Boolean(confirmarInput.value));
});

formulario.addEventListener("submit", async function (event) {
    event.preventDefault();
    mostrarMensagem("");

    const nome = nomeInput.value.trim();
    const identificacaoBruta = identificacao.value;
    const identificacaoValor = obterTipoSelecionado() === "organizador"
        ? identificacaoBruta
        : identificacaoBruta.trim();
    const email = emailInput.value.trim().toLowerCase();
    const tipoValor = obterTipoSelecionado();
    const senha = senhaInput.value;
    const confirmar = confirmarInput.value;

    let primeiroInvalido = null;
    const marcarPrimeiro = (el) => {
        if (!primeiroInvalido) primeiroInvalido = el;
    };

    if (!nome) {
        definirDica(dicaNome, nomeInput, "Informe seu nome completo.", "erro");
        marcarPrimeiro(nomeInput);
    } else if (nome.length > LIMITES_CADASTRO.NOME_MAX) {
        definirDica(dicaNome, nomeInput, `O nome deve ter no máximo ${LIMITES_CADASTRO.NOME_MAX} caracteres.`, "erro");
        marcarPrimeiro(nomeInput);
    }

    if (tipoValor === "organizador") {
        if (!/^\d{8}$/.test(identificacaoValor)) {
            atualizarDicaIdentificacao(true, /\D/.test(identificacaoValor));
            marcarPrimeiro(identificacao);
        }
    } else {
        if (!identificacaoValor) {
            definirDica(dicaIdentificacao, identificacao, "Informe sua matrícula.", "erro");
            marcarPrimeiro(identificacao);
        } else if (identificacaoValor.length > LIMITES_CADASTRO.MATRICULA_MAX) {
            definirDica(dicaIdentificacao, identificacao, `A matrícula deve ter no máximo ${LIMITES_CADASTRO.MATRICULA_MAX} caracteres.`, "erro");
            marcarPrimeiro(identificacao);
        }
    }

    if (!email) {
        definirDica(dicaEmail, emailInput, "Informe seu e-mail.", "erro");
        marcarPrimeiro(emailInput);
    } else if (email.length > LIMITES_CADASTRO.EMAIL_MAX) {
        definirDica(dicaEmail, emailInput, `O e-mail deve ter no máximo ${LIMITES_CADASTRO.EMAIL_MAX} caracteres.`, "erro");
        marcarPrimeiro(emailInput);
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        definirDica(dicaEmail, emailInput, "Informe um endereço de e-mail válido.", "erro");
        marcarPrimeiro(emailInput);
    }

    const faltamSenha = validarRequisitosSenha(senha);
    if (!senha || faltamSenha.length > 0) {
        atualizarDicaSenha(true);
        marcarPrimeiro(senhaInput);
    }

    if (!confirmar || senha !== confirmar) {
        atualizarDicaConfirmar(true);
        marcarPrimeiro(confirmarInput);
    }

    if (primeiroInvalido) {
        if (!senha) {
            mostrarMensagem("Preencha todos os campos corretamente para criar sua conta.");
        } else if (faltamSenha.length > 0) {
            mostrarMensagem(`A senha deve conter: ${faltamSenha.join(", ")}.`);
        } else if (tipoValor === "organizador" && !/^\d{8}$/.test(identificacaoValor)) {
            mostrarMensagem("O SIAPE deve conter exatamente 8 dígitos numéricos.");
        } else if (senha !== confirmar) {
            mostrarMensagem("As senhas não coincidem.");
        } else {
            mostrarMensagem("Verifique os campos destacados antes de continuar.");
        }
        primeiroInvalido.focus();
        return;
    }

    const botao = formulario.querySelector('button[type="submit"]');
    if (botao) {
        botao.disabled = true;
        botao.textContent = "Criando conta...";
    }

    try {
        const tipoNumerico = tipoValor === "organizador" ? 0 : 1;
        const payload = {
            nome,
            email,
            tipo: tipoNumerico,
            senha
        };
        if (tipoNumerico === 0) {
            payload.siape = identificacaoValor;
        } else {
            payload.matricula = identificacaoValor;
        }

        await SEACApi.apiRequest("/usuarios/cadastrar", {
            method: "POST",
            body: JSON.stringify(payload)
        });

        const loginRes = await SEACApi.apiRequest("/auth/login", {
            method: "POST",
            body: JSON.stringify({
                identificador: identificacaoValor,
                senha,
                tipo: tipoNumerico
            })
        });

        SEACApi.saveSession(loginRes.token, loginRes.usuario);
        window.location.href = tipoNumerico === 0 ? "../organizador/" : "../participante/";
    } catch (erro) {
        mostrarMensagem(erro.message || "Não foi possível concluir o cadastro.");
    } finally {
        if (botao) {
            botao.disabled = false;
            botao.textContent = "Criar Conta";
        }
    }
});
