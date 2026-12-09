export const LIMITES = {
    USUARIO_NOME_MAX: 100,
    USUARIO_EMAIL_MAX: 150,
    USUARIO_MATRICULA_MAX: 50,
    USUARIO_SIAPE_TAMANHO: 8,
    USUARIO_SENHA_MIN: 8,
    USUARIO_SENHA_MAX: 128,
    EVENTO_NOME_MAX: 100,
    EVENTO_LOCAL_MAX: 100,
    EVENTO_TIPO_MAX: 45,
    EVENTO_CATEGORIA_MAX: 45,
    EVENTO_DESCRICAO_MAX: 5000,
    EVENTO_ASSENTOS_MIN: 1,
    EVENTO_ASSENTOS_MAX: 100000,
    EVENTO_CARGA_HORARIA_MAX: 99.99,
    ACAO_NOME_MAX: 100
};

export function verificarRequisitosSenha(senha) {
    const valor = typeof senha === "string" ? senha : "";
    const faltam = [];

    if (valor.length < LIMITES.USUARIO_SENHA_MIN) {
        faltam.push(`mínimo de ${LIMITES.USUARIO_SENHA_MIN} caracteres`);
    }
    if (!/\d/.test(valor)) {
        faltam.push("pelo menos um número");
    }
    if (!/[^A-Za-z0-9\s]/.test(valor)) {
        faltam.push("pelo menos um caractere especial (ex.: @, #, !, $, %)");
    }
    if (valor.length > LIMITES.USUARIO_SENHA_MAX) {
        faltam.push(`no máximo ${LIMITES.USUARIO_SENHA_MAX} caracteres`);
    }

    return {
        valida: faltam.length === 0,
        faltam
    };
}

export function validarSenhaCadastro(senha) {
    if (typeof senha !== "string" || senha.length === 0) {
        throw new Error("A senha é obrigatória.");
    }

    const { valida, faltam } = verificarRequisitosSenha(senha);
    if (!valida) {
        throw new Error(`A senha deve conter: ${faltam.join(", ")}.`);
    }

    return senha;
}

export function validarSiape(siape) {
    const valor = typeof siape === "string"
        ? siape
        : (typeof siape === "number" && Number.isFinite(siape) ? String(siape) : "");

    if (!valor) {
        throw new Error("SIAPE é obrigatório para organizadores.");
    }
    if (/[^0-9]/.test(valor)) {
        throw new Error("O SIAPE deve conter apenas números, sem letras, espaços ou caracteres especiais.");
    }
    if (valor.length !== LIMITES.USUARIO_SIAPE_TAMANHO) {
        throw new Error(`O SIAPE deve ter exatamente ${LIMITES.USUARIO_SIAPE_TAMANHO} dígitos.`);
    }

    return valor;
}

export function validarMatricula(matricula) {
    const valor = typeof matricula === "string"
        ? matricula.trim()
        : (typeof matricula === "number" && Number.isFinite(matricula) ? String(matricula) : "");

    if (!valor) {
        throw new Error("Matrícula é obrigatória para participantes.");
    }
    if (valor.length > LIMITES.USUARIO_MATRICULA_MAX) {
        throw new Error(`A matrícula deve ter no máximo ${LIMITES.USUARIO_MATRICULA_MAX} caracteres.`);
    }

    return valor;
}

export function validarNomeUsuario(nome) {
    const valor = String(nome || "").trim();
    if (!valor) {
        throw new Error("O nome é obrigatório.");
    }
    if (valor.length > LIMITES.USUARIO_NOME_MAX) {
        throw new Error(`O nome deve ter no máximo ${LIMITES.USUARIO_NOME_MAX} caracteres.`);
    }
    return valor;
}

export function validarEmailUsuario(email) {
    const valor = String(email || "").trim().toLowerCase();
    if (!valor) {
        throw new Error("O e-mail é obrigatório.");
    }
    if (valor.length > LIMITES.USUARIO_EMAIL_MAX) {
        throw new Error(`O e-mail deve ter no máximo ${LIMITES.USUARIO_EMAIL_MAX} caracteres.`);
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(valor)) {
        throw new Error("Informe um endereço de e-mail válido.");
    }
    return valor;
}
