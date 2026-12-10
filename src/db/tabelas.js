import { executar } from "./conexao.js";

class Tabelas {
    async initialize(conexao) {
        this.conexao = conexao;
        try {
            await this.criarTabelaUsuario();
            await this.criarTabelaEvento();
            await this.criarTabelaAcao();
            await this.criarTabelaInscricao();
            await this.criarTabelaCertificado();
            await this.criarTabelaEventoImagem();
            await this.criarTabelaComentario();
        } catch (erro) {
            console.error("[SEAC] Erro ao inicializar tabelas no banco de dados:", erro.message);
        }
    }

    async criarTabelaUsuario() {
        const sql = `
        CREATE TABLE IF NOT EXISTS Usuario (
            usuarioId INT AUTO_INCREMENT PRIMARY KEY,
            nome VARCHAR(100) NOT NULL,
            email VARCHAR(150) NOT NULL UNIQUE,
            matricula VARCHAR(50) UNIQUE,
            tipo INT NOT NULL,
            siape VARCHAR(255) UNIQUE,
            senha VARCHAR(255) NOT NULL,
            adm BOOLEAN NOT NULL DEFAULT FALSE
        );
        `;
        await executar(sql);
        console.log("Tabela Usuario verificada/criada com sucesso!");
    }

    async criarTabelaEvento() {
        const sql = `
        CREATE TABLE IF NOT EXISTS Evento (
            eventoId INT AUTO_INCREMENT PRIMARY KEY,
            nome VARCHAR(100) NOT NULL,
            local VARCHAR(100) NOT NULL,
            data DATE NOT NULL,
            horario TIME NOT NULL,
            descricao TEXT,
            tipo VARCHAR(45),
            categoria VARCHAR(45),
            assentos INT,
            cargaHoraria DECIMAL(4,2),
            idOrganizador INT NOT NULL,
            CONSTRAINT fk_evento_organizador
                FOREIGN KEY (idOrganizador)
                REFERENCES Usuario(usuarioId)
                ON UPDATE CASCADE
                ON DELETE RESTRICT
        );
        `;
        await executar(sql);
        console.log("Tabela Evento verificada/criada com sucesso!");
    }

    async criarTabelaAcao() {
        const sql = `
        CREATE TABLE IF NOT EXISTS Acao (
            acaoId INT AUTO_INCREMENT PRIMARY KEY,
            nome VARCHAR(100) NOT NULL,
            eventoId INT NOT NULL,
            CONSTRAINT fk_acao_evento
                FOREIGN KEY (eventoId)
                REFERENCES Evento(eventoId)
                ON UPDATE CASCADE
                ON DELETE CASCADE
        );
        `;
        await executar(sql);
        console.log("Tabela Acao verificada/criada com sucesso!");
    }

    async criarTabelaInscricao() {
        const sql = `
        CREATE TABLE IF NOT EXISTS Inscricao (
            inscricaoId INT AUTO_INCREMENT PRIMARY KEY,
            presente BOOLEAN DEFAULT FALSE,
            dataInscricao DATETIME DEFAULT CURRENT_TIMESTAMP,
            usuarioId INT NOT NULL,
            eventoId INT NOT NULL,
            CONSTRAINT inscricao_usuario
                FOREIGN KEY (usuarioId)
                REFERENCES Usuario(usuarioId)
                ON UPDATE CASCADE
                ON DELETE RESTRICT,
            CONSTRAINT inscricao_evento
                FOREIGN KEY (eventoId)
                REFERENCES Evento(eventoId)
                ON UPDATE CASCADE
                ON DELETE CASCADE,
            CONSTRAINT inscricao_usuario_evento
                UNIQUE (usuarioId, eventoId)
        );
        `;
        await executar(sql);
        console.log("Tabela Inscricao verificada/criada com sucesso!");
    }

    async criarTabelaCertificado() {
        const sql = `
        CREATE TABLE IF NOT EXISTS Certificado (
            certificadoId INT AUTO_INCREMENT PRIMARY KEY,
            cargaHoraria DECIMAL(4,2),
            arquivo VARCHAR(255),
            dataEmissao DATETIME DEFAULT CURRENT_TIMESTAMP,
            usuarioId INT NOT NULL,
            eventoId INT NOT NULL,
            CONSTRAINT certificado_usuario
                FOREIGN KEY (usuarioId)
                REFERENCES Usuario(usuarioId)
                ON UPDATE CASCADE
                ON DELETE RESTRICT,
            CONSTRAINT certificado_evento
                FOREIGN KEY (eventoId)
                REFERENCES Evento(eventoId)
                ON UPDATE CASCADE
                ON DELETE RESTRICT,
            CONSTRAINT certificado_usuario_evento
                UNIQUE (usuarioId, eventoId)
        );
        `;
        await executar(sql);
        console.log("Tabela Certificado verificada/criada com sucesso!");
    }

    async criarTabelaEventoImagem() {
        const sql = `
        CREATE TABLE IF NOT EXISTS EventoImagem (
            imagemId INT AUTO_INCREMENT PRIMARY KEY,
            nomeImagem VARCHAR(255),
            caminho MEDIUMTEXT,
            dataEnvio DATETIME DEFAULT CURRENT_TIMESTAMP,
            eventoId INT NOT NULL,
            CONSTRAINT evento_imagem_evento
                FOREIGN KEY (eventoId)
                REFERENCES Evento(eventoId)
                ON UPDATE CASCADE
                ON DELETE CASCADE
        );
        `;
        await executar(sql);

        const colunas = await executar(
            `SELECT DATA_TYPE FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'EventoImagem' AND COLUMN_NAME = 'caminho'`
        );
        if (Array.isArray(colunas) && colunas.length > 0 && String(colunas[0].DATA_TYPE || "").toLowerCase() === "varchar") {
            await executar(`ALTER TABLE EventoImagem MODIFY COLUMN caminho MEDIUMTEXT`);
        }

        console.log("Tabela EventoImagem verificada/criada com sucesso!");
    }

    async criarTabelaComentario() {
        const sql = `
        CREATE TABLE IF NOT EXISTS Comentario (
            comentarioId INT AUTO_INCREMENT PRIMARY KEY,
            texto TEXT NOT NULL,
            dataCriacao DATETIME DEFAULT CURRENT_TIMESTAMP,
            usuarioId INT NOT NULL,
            eventoId INT NOT NULL,
            CONSTRAINT comentario_usuario
                FOREIGN KEY (usuarioId)
                REFERENCES Usuario(usuarioId)
                ON UPDATE CASCADE
                ON DELETE CASCADE,
            CONSTRAINT comentario_evento
                FOREIGN KEY (eventoId)
                REFERENCES Evento(eventoId)
                ON UPDATE CASCADE
                ON DELETE CASCADE
        );
        `;
        await executar(sql);
        console.log("Tabela Comentario verificada/criada com sucesso!");
    }
}

export default new Tabelas();