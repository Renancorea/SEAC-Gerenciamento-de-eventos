(async () => {
  const usuario = await SEACApi.validateSession();
  if (!usuario) {
    location.replace("../../login/");
    return;
  }

  if (Number(usuario.tipo) !== 0) {
    location.replace("../../participante/");
    return;
  }

  const ehAdmin = usuario.adm === true;
  const nome = usuario.nome || "Organizador";
  document.getElementById("nomeTopo").textContent = nome;
  document.getElementById("primeiroNome").textContent = nome.split(" ")[0];
  if (ehAdmin) {
    document.getElementById("tipoTopo").textContent = "Administrador";
    document.getElementById("subtituloHero").textContent = "Organizador · Administrador";
    document.getElementById("linkPainelAdm").hidden = false;
  }

  const form = document.getElementById("formEvento");
  const mensagem = document.getElementById("mensagem");
  const btnCriar = document.getElementById("btnCriar");
  const inputImagem = document.getElementById("imagemEvento");
  const btnSelecionarImagem = document.getElementById("btnSelecionarImagem");
  const btnRemoverImagem = document.getElementById("btnRemoverImagem");
  const previewImagemBox = document.getElementById("previewImagemBox");
  const previewImagem = document.getElementById("previewImagem");
  const statusImagemTexto = document.getElementById("statusImagemTexto");
  const nomeArquivoImagem = document.getElementById("nomeArquivoImagem");
  const PREVIEW_PADRAO = "../../assets/fundoFloresta.png";
  const TAMANHO_MAX_IMAGEM = 3 * 1024 * 1024;
  const TIPOS_IMAGEM_PERMITIDOS = new Set(["image/png", "image/jpeg", "image/jpg", "image/webp"]);
  let imagemSelecionada = null;

  function limparImagemSelecionada() {
    imagemSelecionada = null;
    if (inputImagem) inputImagem.value = "";
    if (previewImagem) previewImagem.src = PREVIEW_PADRAO;
    previewImagemBox?.classList.remove("selecionada");
    if (statusImagemTexto) statusImagemTexto.textContent = "Nenhuma imagem selecionada";
    if (nomeArquivoImagem) nomeArquivoImagem.textContent = "PNG, JPG, JPEG ou WEBP · máx. 3 MB";
    if (btnSelecionarImagem) btnSelecionarImagem.textContent = "Selecionar imagem";
    if (btnRemoverImagem) btnRemoverImagem.hidden = true;
  }

  btnSelecionarImagem?.addEventListener("click", () => {
    inputImagem?.click();
  });

  btnRemoverImagem?.addEventListener("click", () => {
    limparImagemSelecionada();
  });

  inputImagem?.addEventListener("change", () => {
    const arquivo = inputImagem.files?.[0];
    if (!arquivo) return;

    mensagem.classList.remove("sucesso");
    mensagem.textContent = "";

    const extensaoValida = /\.(png|jpe?g|webp)$/i.test(arquivo.name || "");
    const tipoValido = TIPOS_IMAGEM_PERMITIDOS.has(String(arquivo.type || "").toLowerCase()) || (!arquivo.type && extensaoValida);
    if (!tipoValido) {
      limparImagemSelecionada();
      mensagem.textContent = "Formato de imagem inválido. Selecione um arquivo PNG, JPG, JPEG ou WEBP.";
      return;
    }

    if (arquivo.size > TAMANHO_MAX_IMAGEM) {
      limparImagemSelecionada();
      mensagem.textContent = "A imagem selecionada excede o limite de 3 MB.";
      return;
    }

    const leitor = new FileReader();
    leitor.onload = () => {
      const dataUrl = typeof leitor.result === "string" ? leitor.result : "";
      if (!/^data:image\/(png|jpeg|jpg|webp);base64,/i.test(dataUrl)) {
        limparImagemSelecionada();
        mensagem.textContent = "Não foi possível ler a imagem selecionada.";
        return;
      }

      imagemSelecionada = {
        nomeImagem: arquivo.name,
        imagemBase64: dataUrl
      };
      if (previewImagem) previewImagem.src = dataUrl;
      previewImagemBox?.classList.add("selecionada");
      if (statusImagemTexto) statusImagemTexto.textContent = "Imagem selecionada";
      if (nomeArquivoImagem) nomeArquivoImagem.textContent = arquivo.name;
      if (btnSelecionarImagem) btnSelecionarImagem.textContent = "Trocar imagem";
      if (btnRemoverImagem) btnRemoverImagem.hidden = false;
    };
    leitor.onerror = () => {
      limparImagemSelecionada();
      mensagem.textContent = "Erro ao carregar a imagem selecionada.";
    };
    leitor.readAsDataURL(arquivo);
  });

  function calcularCargaHoraria(inicio, termino) {
    const [hi, mi] = String(inicio || "").split(":").map(Number);
    const [ht, mt] = String(termino || "").split(":").map(Number);
    if ([hi, mi, ht, mt].some(Number.isNaN)) return 2;
    const diffMin = (ht * 60 + mt) - (hi * 60 + mi);
    return Math.max(1, Math.ceil(diffMin / 60));
  }

  const nomeEventoInput = document.getElementById("nome");
  const localInput = document.getElementById("local");
  const atividadeNomeInput = document.getElementById("atividadeNome");
  const atividadeHorarioInput = document.getElementById("atividadeHorario");
  const btnAdicionarAtividade = document.getElementById("btnAdicionarAtividade");
  const atividadesVazio = document.getElementById("atividadesVazio");
  const tabelaAtividadesBox = document.getElementById("tabelaAtividadesBox");
  const corpoAtividades = document.getElementById("corpoAtividades");
  const descricaoInput = document.getElementById("descricao");
  const vagasInput = document.getElementById("vagas");
  const dicaNomeEvento = document.getElementById("dicaNomeEvento");
  const dicaLocalEvento = document.getElementById("dicaLocalEvento");
  const dicaAtividadesEvento = document.getElementById("dicaAtividadesEvento");
  const dicaDescricaoEvento = document.getElementById("dicaDescricaoEvento");

  const DICA_ATIVIDADES_PADRAO = 'Informe o nome e o horário (HH:MM) e clique em "Adicionar atividade".';
  const atividadesLista = [];

  function atualizarDicaAtividade(texto, erro = false) {
    if (!dicaAtividadesEvento) return;
    dicaAtividadesEvento.textContent = texto || DICA_ATIVIDADES_PADRAO;
    dicaAtividadesEvento.classList.toggle("erro", Boolean(erro));
  }

  function renderizarAtividades() {
    if (!corpoAtividades || !tabelaAtividadesBox || !atividadesVazio) return;
    corpoAtividades.replaceChildren();

    const vazia = atividadesLista.length === 0;
    tabelaAtividadesBox.hidden = vazia;
    atividadesVazio.hidden = !vazia;

    if (vazia) return;

    atividadesLista.forEach((atividade, idx) => {
      const tr = document.createElement("tr");

      const tdNome = document.createElement("td");
      tdNome.textContent = atividade.nome;

      const tdHorario = document.createElement("td");
      tdHorario.textContent = atividade.horario;

      const tdAcao = document.createElement("td");
      const btnRemover = document.createElement("button");
      btnRemover.type = "button";
      btnRemover.className = "btn-remover-atividade";
      btnRemover.textContent = "X";
      btnRemover.title = `Remover atividade ${atividade.nome}`;
      btnRemover.setAttribute("aria-label", `Remover atividade ${atividade.nome}`);
      btnRemover.addEventListener("click", () => {
        atividadesLista.splice(idx, 1);
        renderizarAtividades();
      });

      tdAcao.append(btnRemover);
      tr.append(tdNome, tdHorario, tdAcao);
      corpoAtividades.append(tr);
    });
  }

  function adicionarAtividade() {
    const nomeAtiv = String(atividadeNomeInput?.value || "").trim();
    const horarioAtiv = String(atividadeHorarioInput?.value || "").trim();

    atividadeNomeInput?.classList.remove("campo-invalido");
    atividadeHorarioInput?.classList.remove("campo-invalido");
    atualizarDicaAtividade(DICA_ATIVIDADES_PADRAO, false);

    if (!nomeAtiv) {
      atividadeNomeInput?.classList.add("campo-invalido");
      atualizarDicaAtividade("Informe o nome da atividade.", true);
      atividadeNomeInput?.focus();
      return;
    }

    if (nomeAtiv.length > 92) {
      atividadeNomeInput?.classList.add("campo-invalido");
      atualizarDicaAtividade("O nome da atividade deve ter no máximo 92 caracteres.", true);
      atividadeNomeInput?.focus();
      return;
    }

    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(horarioAtiv)) {
      atividadeHorarioInput?.classList.add("campo-invalido");
      atualizarDicaAtividade("Informe um horário válido no formato HH:MM.", true);
      atividadeHorarioInput?.focus();
      return;
    }

    atividadesLista.push({ nome: nomeAtiv, horario: horarioAtiv });
    if (atividadeNomeInput) atividadeNomeInput.value = "";
    if (atividadeHorarioInput) atividadeHorarioInput.value = "";
    renderizarAtividades();
    atividadeNomeInput?.focus();
  }

  btnAdicionarAtividade?.addEventListener("click", adicionarAtividade);
  [atividadeNomeInput, atividadeHorarioInput].forEach((campo) => {
    campo?.addEventListener("keydown", (event) => {
      if (event.key === "Enter") {
        event.preventDefault();
        adicionarAtividade();
      }
    });
    campo?.addEventListener("input", () => {
      campo.classList.remove("campo-invalido");
      if (dicaAtividadesEvento?.classList.contains("erro")) {
        atualizarDicaAtividade(DICA_ATIVIDADES_PADRAO, false);
      }
    });
  });
  renderizarAtividades();

  function atualizarContador(input, dica, max) {
    if (!input || !dica) return;
    const len = input.value.length;
    const excedeu = len > max;
    dica.textContent = `${len}/${max} caracteres`;
    dica.classList.toggle("erro", excedeu);
    input.classList.toggle("campo-invalido", excedeu);
  }

  nomeEventoInput?.addEventListener("input", () => atualizarContador(nomeEventoInput, dicaNomeEvento, 100));
  localInput?.addEventListener("input", () => atualizarContador(localInput, dicaLocalEvento, 100));
  descricaoInput?.addEventListener("input", () => atualizarContador(descricaoInput, dicaDescricaoEvento, 5000));
  vagasInput?.addEventListener("input", () => vagasInput.classList.remove("campo-invalido"));

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    mensagem.classList.remove("sucesso");
    mensagem.textContent = "";

    const nomeEvento = nomeEventoInput.value.trim();
    const tipo = document.getElementById("tipo").value;
    const local = localInput.value.trim();
    const data = document.getElementById("data").value;
    const inicio = document.getElementById("inicio").value;
    const termino = document.getElementById("termino").value;
    const descricao = descricaoInput.value.trim();
    const vagas = Number(vagasInput.value);

    if (!nomeEvento || !tipo || !local || !data || !inicio || !termino || !descricao) {
      mensagem.textContent = "Preencha todos os campos obrigatórios.";
      return;
    }

    if (nomeEvento.length > 100) {
      nomeEventoInput.classList.add("campo-invalido");
      mensagem.textContent = "O nome do evento deve ter no máximo 100 caracteres.";
      nomeEventoInput.focus();
      return;
    }

    if (local.length > 100) {
      localInput.classList.add("campo-invalido");
      mensagem.textContent = "O local do evento deve ter no máximo 100 caracteres.";
      localInput.focus();
      return;
    }

    if (termino <= inicio) {
      mensagem.textContent = "O horário de término deve ser posterior ao início.";
      return;
    }

    if (descricao.length > 5000) {
      descricaoInput.classList.add("campo-invalido");
      mensagem.textContent = "A descrição do evento deve ter no máximo 5000 caracteres.";
      descricaoInput.focus();
      return;
    }

    if (!Number.isInteger(vagas) || vagas < 1 || vagas > 100000) {
      vagasInput.classList.add("campo-invalido");
      mensagem.textContent = "Informe uma quantidade de vagas inteira entre 1 e 100000.";
      vagasInput.focus();
      return;
    }

    const cargaHoraria = calcularCargaHoraria(inicio, termino);
    if (cargaHoraria <= 0 || cargaHoraria > 99.99) {
      mensagem.textContent = "A carga horária deve ser maior que zero e no máximo 99.99 horas.";
      return;
    }

    btnCriar.disabled = true;
    btnCriar.textContent = "Salvando...";

    try {
      const res = await SEACApi.apiRequest("/eventos/cadastrar", {
        method: "POST",
        body: JSON.stringify({
          nome: nomeEvento,
          tipo,
          local,
          data,
          horario: inicio,
          descricao,
          assentos: vagas,
          cargaHoraria
        })
      });

      const eventoId = res.evento?.eventoId;

      if (eventoId && atividadesLista.length > 0) {
        await Promise.all(
          atividadesLista.map((atividade) =>
            SEACApi.apiRequest("/acoes", {
              method: "POST",
              body: JSON.stringify({
                nome: `${atividade.nome} — ${atividade.horario}`,
                eventoId
              })
            })
          )
        );
      }

      if (eventoId && imagemSelecionada?.imagemBase64) {
        try {
          await SEACApi.apiRequest(`/eventos/${eventoId}/imagem`, {
            method: "POST",
            body: JSON.stringify(imagemSelecionada)
          });
        } catch (erroImagem) {
          mensagem.textContent = `Evento cadastrado, mas a imagem não pôde ser enviada (${erroImagem.message}). Redirecionando para Meus Eventos...`;
          setTimeout(() => {
            location.href = "../perfil-org/meus-eventos/index.html";
          }, 1600);
          return;
        }
      }

      mensagem.classList.add("sucesso");
      mensagem.textContent = "Evento cadastrado com sucesso! Redirecionando para Meus Eventos...";
      setTimeout(() => {
        location.href = "../perfil-org/meus-eventos/index.html";
      }, 650);
    } catch (erro) {
      mensagem.textContent = erro.message || "Não foi possível cadastrar o evento.";
      btnCriar.disabled = false;
      btnCriar.textContent = "Criar Evento";
    }
  });

  document.getElementById("cancelar").addEventListener("click", () => {
    if (document.referrer && document.referrer.includes("/organizador/")) {
      location.href = "../../organizador/index.html";
      return;
    }
    location.href = "../perfil-org/meus-eventos/index.html";
  });
})();
