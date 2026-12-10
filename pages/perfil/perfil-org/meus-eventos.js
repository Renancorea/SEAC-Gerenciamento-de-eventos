(async () => {
  const usuario = await SEACApi.validateSession();
  if (!usuario) {
    location.replace("../../../login/");
    return;
  }

  if (Number(usuario.tipo) !== 0) {
    location.replace("../../../participante/");
    return;
  }

  const $ = (id) => document.getElementById(id);
  const ehAdmin = usuario.adm === true;
  const nome = usuario.nome || "Organizador";
  const textoPerfil = ehAdmin ? "Organizador · Administrador" : "Organizador";

  $("nomeTopo").textContent = nome;
  $("tipoTopo").textContent = ehAdmin ? "Administrador" : "Organizador";
  $("saudacao").textContent = `Olá, ${nome.split(" ")[0]}!`;
  $("subtitulo").textContent = textoPerfil;
  $("linkPainelAdm").hidden = !ehAdmin;

  const listaEl = $("listaMeusEventos");
  const avisoEl = $("avisoMeusEventos");
  const modalEdicao = $("modalEdicao");
  const formEdicao = $("formEdicao");
  const erroEdicao = $("erroEdicao");
  const modalExclusao = $("modalConfirmarExclusao");
  const textoExclusao = $("textoConfirmarExclusao");
  const erroExclusao = $("erroExclusao");

  let eventoEmEdicaoId = null;
  let eventoParaExcluir = null;

  const PREVIEW_PADRAO = "../../../assets/fundoFloresta.png";
  const TAMANHO_MAX_IMAGEM = 3 * 1024 * 1024;
  const TIPOS_IMAGEM_PERMITIDOS = new Set(["image/png", "image/jpeg", "image/jpg", "image/webp"]);

  let estadoImagemEdicao = {
    originalUrl: null,
    acao: "manter", // "manter" | "substituir" | "remover"
    nova: null
  };
  let acoesOriginaisIds = new Set();
  let atividadesEdicao = [];

  const normalizar = (texto) =>
    String(texto || "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase();

  function parsearAtividadeBanco(texto) {
    const limpo = String(texto || "").trim();
    const match = limpo.match(/^(.*?)\s*[—–-]\s*(\d{2}:\d{2})$/);
    if (match) {
      return { nome: match[1].trim(), horario: match[2] };
    }
    return { nome: limpo, horario: "" };
  }

  function atualizarUIMImagemEdicao() {
    const box = $("editarPreviewImagemBox");
    const img = $("editarPreviewImagem");
    const status = $("editarStatusImagemTexto");
    const info = $("editarNomeArquivoImagem");
    const input = $("editarImagemEvento");
    const btnSel = $("btnEditarSelecionarImagem");
    const btnDesf = $("btnEditarDesfazerImagem");
    const btnRem = $("btnEditarRemoverImagem");

    if (!box || !img) return;

    if (estadoImagemEdicao.acao === "substituir" && estadoImagemEdicao.nova) {
      img.src = estadoImagemEdicao.nova.imagemBase64;
      box.classList.add("selecionada");
      if (status) {
        status.textContent = estadoImagemEdicao.originalUrl
          ? "Nova imagem selecionada (substituirá a atual)"
          : "Nova imagem selecionada";
      }
      if (info) info.textContent = estadoImagemEdicao.nova.nomeImagem;
      if (btnSel) btnSel.textContent = "Trocar imagem";
      if (btnRem) btnRem.hidden = false;
      if (btnDesf) btnDesf.hidden = !estadoImagemEdicao.originalUrl;
      return;
    }

    if (estadoImagemEdicao.acao === "remover") {
      if (input) input.value = "";
      img.src = PREVIEW_PADRAO;
      box.classList.remove("selecionada");
      if (status) status.textContent = "Imagem será removida ao salvar";
      if (info) info.textContent = "Clique em Desfazer para manter a imagem atual";
      if (btnSel) btnSel.textContent = "Selecionar imagem";
      if (btnRem) btnRem.hidden = true;
      if (btnDesf) btnDesf.hidden = !estadoImagemEdicao.originalUrl;
      return;
    }

    if (input) input.value = "";
    if (estadoImagemEdicao.originalUrl) {
      img.src = SEACApi.resolveBackendUrl(estadoImagemEdicao.originalUrl);
      box.classList.add("selecionada");
      if (status) status.textContent = "Imagem atual cadastrada";
      if (info) info.textContent = "Você pode manter, alterar ou remover esta imagem";
      if (btnSel) btnSel.textContent = "Alterar imagem";
      if (btnRem) btnRem.hidden = false;
      if (btnDesf) btnDesf.hidden = true;
    } else {
      img.src = PREVIEW_PADRAO;
      box.classList.remove("selecionada");
      if (status) status.textContent = "Nenhuma imagem cadastrada";
      if (info) info.textContent = "PNG, JPG, JPEG ou WEBP · máx. 3 MB";
      if (btnSel) btnSel.textContent = "Selecionar imagem";
      if (btnRem) btnRem.hidden = true;
      if (btnDesf) btnDesf.hidden = true;
    }
  }

  function atualizarDicaAtividadesModal(texto, erro = false) {
    const dica = $("dicaEditarAtividades");
    if (!dica) return;
    dica.textContent = erro ? texto : "";
    dica.classList.toggle("erro", Boolean(erro && texto));
  }

  function formatarNomeAcaoEdicao(atividade) {
    const nomeLimpo = String(atividade.nome || "").trim();
    const horarioLimpo = String(atividade.horario || "").trim();
    return horarioLimpo ? `${nomeLimpo} — ${horarioLimpo}` : nomeLimpo;
  }

  function renderizarAtividadesEdicao() {
    const container = $("editarListaAtividadesCards");
    const vazio = $("editarAtividadesVazio");
    if (!container || !vazio) return;

    container.replaceChildren();
    const semItens = atividadesEdicao.length === 0;
    container.hidden = semItens;
    vazio.hidden = !semItens;
    if (semItens) return;

    atividadesEdicao.forEach((atividade, idx) => {
      const card = document.createElement("div");
      card.className = "atividade-card-edicao";

      const inputNome = document.createElement("input");
      inputNome.type = "text";
      inputNome.maxLength = 92;
      inputNome.value = atividade.nome || "";
      inputNome.placeholder = "Nome da atividade";
      inputNome.setAttribute("aria-label", `Nome da atividade ${idx + 1}`);
      inputNome.addEventListener("input", () => {
        atividade.nome = inputNome.value;
        inputNome.classList.remove("campo-invalido");
        if ($("dicaEditarAtividades")?.classList.contains("erro")) {
          atualizarDicaAtividadesModal("", false);
        }
      });

      const inputHorario = document.createElement("input");
      inputHorario.type = "time";
      inputHorario.value = atividade.horario || "";
      inputHorario.setAttribute("aria-label", `Horário da atividade ${idx + 1}`);
      inputHorario.addEventListener("input", () => {
        atividade.horario = inputHorario.value;
        inputHorario.classList.remove("campo-invalido");
        if ($("dicaEditarAtividades")?.classList.contains("erro")) {
          atualizarDicaAtividadesModal("", false);
        }
      });

      const btnRemover = document.createElement("button");
      btnRemover.type = "button";
      btnRemover.className = "btn-remover-atividade-modal";
      btnRemover.textContent = "X";
      btnRemover.title = `Remover atividade ${atividade.nome || ""}`.trim();
      btnRemover.setAttribute("aria-label", `Remover atividade ${atividade.nome || idx + 1}`);
      btnRemover.addEventListener("click", () => {
        atividadesEdicao.splice(idx, 1);
        renderizarAtividadesEdicao();
      });

      card.append(inputNome, inputHorario, btnRemover);
      container.append(card);
    });
  }

  function adicionarAtividadeEdicao() {
    const campoNome = $("editarAtividadeNome");
    const campoHorario = $("editarAtividadeHorario");
    const nomeAtiv = String(campoNome?.value || "").trim();
    const horarioAtiv = String(campoHorario?.value || "").trim();

    campoNome?.classList.remove("campo-invalido");
    campoHorario?.classList.remove("campo-invalido");
    atualizarDicaAtividadesModal("", false);

    if (!nomeAtiv) {
      campoNome?.classList.add("campo-invalido");
      atualizarDicaAtividadesModal("Informe o nome da atividade.", true);
      campoNome?.focus();
      return;
    }

    if (nomeAtiv.length > 92) {
      campoNome?.classList.add("campo-invalido");
      atualizarDicaAtividadesModal("O nome da atividade deve ter no máximo 92 caracteres.", true);
      campoNome?.focus();
      return;
    }

    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(horarioAtiv)) {
      campoHorario?.classList.add("campo-invalido");
      atualizarDicaAtividadesModal("Informe um horário válido no formato HH:MM.", true);
      campoHorario?.focus();
      return;
    }

    atividadesEdicao.push({
      acaoId: null,
      nome: nomeAtiv,
      horario: horarioAtiv,
      horarioOriginal: horarioAtiv,
      originalNome: null
    });
    if (campoNome) campoNome.value = "";
    if (campoHorario) campoHorario.value = "";
    renderizarAtividadesEdicao();
    campoNome?.focus();
  }

  $("btnEditarAdicionarAtividade")?.addEventListener("click", adicionarAtividadeEdicao);
  [$("editarAtividadeNome"), $("editarAtividadeHorario")].forEach((campo) => {
    campo?.addEventListener("keydown", (event) => {
      if (event.key === "Enter") {
        event.preventDefault();
        adicionarAtividadeEdicao();
      }
    });
    campo?.addEventListener("input", () => {
      campo.classList.remove("campo-invalido");
      atualizarDicaAtividadesModal("", false);
    });
  });

  $("btnEditarSelecionarImagem")?.addEventListener("click", () => {
    $("editarImagemEvento")?.click();
  });

  $("btnEditarDesfazerImagem")?.addEventListener("click", () => {
    estadoImagemEdicao.acao = "manter";
    estadoImagemEdicao.nova = null;
    erroEdicao.textContent = "";
    atualizarUIMImagemEdicao();
  });

  $("btnEditarRemoverImagem")?.addEventListener("click", () => {
    if (estadoImagemEdicao.originalUrl) {
      estadoImagemEdicao.acao = "remover";
      estadoImagemEdicao.nova = null;
    } else {
      estadoImagemEdicao.acao = "manter";
      estadoImagemEdicao.nova = null;
    }
    erroEdicao.textContent = "";
    atualizarUIMImagemEdicao();
  });

  $("editarImagemEvento")?.addEventListener("change", () => {
    const input = $("editarImagemEvento");
    const arquivo = input?.files?.[0];
    if (!arquivo) return;

    erroEdicao.textContent = "";
    const extensaoValida = /\.(png|jpe?g|webp)$/i.test(arquivo.name || "");
    const tipoValido = TIPOS_IMAGEM_PERMITIDOS.has(String(arquivo.type || "").toLowerCase()) || (!arquivo.type && extensaoValida);
    if (!tipoValido) {
      input.value = "";
      erroEdicao.textContent = "Formato de imagem inválido. Envie PNG, JPG, JPEG ou WEBP.";
      return;
    }

    if (arquivo.size > TAMANHO_MAX_IMAGEM) {
      input.value = "";
      erroEdicao.textContent = "A imagem selecionada excede o limite de 3 MB.";
      return;
    }

    const leitor = new FileReader();
    leitor.onload = () => {
      const dataUrl = typeof leitor.result === "string" ? leitor.result : "";
      if (!/^data:image\/(png|jpeg|jpg|webp);base64,/i.test(dataUrl)) {
        input.value = "";
        erroEdicao.textContent = "Não foi possível ler a imagem selecionada.";
        return;
      }

      estadoImagemEdicao.acao = "substituir";
      estadoImagemEdicao.nova = {
        nomeImagem: arquivo.name,
        imagemBase64: dataUrl
      };
      atualizarUIMImagemEdicao();
    };
    leitor.onerror = () => {
      input.value = "";
      erroEdicao.textContent = "Erro ao carregar a imagem selecionada.";
    };
    leitor.readAsDataURL(arquivo);
  });

  async function abrirModalEdicao(ev) {
    eventoEmEdicaoId = ev.eventoId;
    $("editarNome").value = ev.nome || "";
    const tipoNorm = normalizar(ev.tipo || "cientifico");
    $("editarTipo").value = ["cientifico", "academico", "cultural"].includes(tipoNorm) ? tipoNorm : "cientifico";
    $("editarLocal").value = ev.local || "";
    $("editarData").value = String(ev.data || "").slice(0, 10);
    $("editarHorario").value = String(ev.horario || "").slice(0, 5);
    $("editarAssentos").value = ev.assentos || 1;
    $("editarCargaHoraria").value = ev.cargaHoraria || 1;
    $("editarDescricao").value = ev.descricao || "";
    erroEdicao.textContent = "";

    estadoImagemEdicao = {
      originalUrl: ev.imagem || null,
      acao: "manter",
      nova: null
    };
    atualizarUIMImagemEdicao();

    if ($("editarAtividadeNome")) $("editarAtividadeNome").value = "";
    if ($("editarAtividadeHorario")) $("editarAtividadeHorario").value = "";
    $("editarAtividadeNome")?.classList.remove("campo-invalido");
    $("editarAtividadeHorario")?.classList.remove("campo-invalido");
    atualizarDicaAtividadesModal("", false);

    acoesOriginaisIds = new Set();
    atividadesEdicao = [];
    renderizarAtividadesEdicao();

    modalEdicao.classList.add("aberto");
    modalEdicao.setAttribute("aria-hidden", "false");

    try {
      const resAcoes = await SEACApi.apiRequest(`/acoes/evento/${ev.eventoId}`);
      if (Number(eventoEmEdicaoId) !== Number(ev.eventoId)) return;
      const listaAcoes = Array.isArray(resAcoes.acoes) ? resAcoes.acoes : [];
      acoesOriginaisIds = new Set(listaAcoes.map((a) => Number(a.acaoId)).filter(Boolean));
      atividadesEdicao = listaAcoes.map((a) => {
        const parsed = parsearAtividadeBanco(a.nome);
        return {
          acaoId: Number(a.acaoId),
          nome: parsed.nome,
          horario: parsed.horario,
          horarioOriginal: parsed.horario,
          originalNome: String(a.nome || "").trim()
        };
      });
      renderizarAtividadesEdicao();
    } catch (erro) {
      atualizarDicaAtividadesModal(erro.message || "Não foi possível carregar as atividades atuais.", true);
    }
  }

  function fecharModalEdicao() {
    modalEdicao.classList.remove("aberto");
    modalEdicao.setAttribute("aria-hidden", "true");
    eventoEmEdicaoId = null;
    estadoImagemEdicao = { originalUrl: null, acao: "manter", nova: null };
    acoesOriginaisIds = new Set();
    atividadesEdicao = [];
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

  function renderizarEventos(meusEventos) {
    listaEl.replaceChildren();
    avisoEl.textContent = "";

    if (meusEventos.length === 0) {
      const vazio = document.createElement("div");
      vazio.className = "vazio";

      const msg = document.createElement("span");
      msg.textContent = "Você ainda não cadastrou nenhum evento.";

      const btnCriar = document.createElement("a");
      btnCriar.className = "pill destaque";
      btnCriar.href = "../../criar-evento/index.html";
      btnCriar.textContent = "Criar primeiro evento";

      vazio.append(msg, btnCriar);
      listaEl.append(vazio);
      return;
    }

    meusEventos.forEach((ev) => {
      const urlDetalhes = `../../../organizador/detalhes.html?id=${encodeURIComponent(ev.eventoId)}`;

      const item = document.createElement("article");
      item.className = "item clicavel";
      item.tabIndex = 0;

      const icone = document.createElement("div");
      icone.className = "icone-item";
      const img = document.createElement("img");
      img.src = "../../../assets/iconEvento.png";
      img.alt = "";
      icone.append(img);

      const info = document.createElement("div");
      info.className = "item-info";

      const titulo = document.createElement("strong");
      titulo.textContent = ev.nome || "Evento";

      const detalhe = document.createElement("span");
      detalhe.textContent = `${SEACApi.formatDatePtBr(ev.data)} · ${SEACApi.formatTimePtBr(ev.horario)} - ${SEACApi.formatarTipo(ev.tipo)} · ${ev.local || "IFCE"}`;

      info.append(titulo, detalhe);

      const acoes = document.createElement("div");
      acoes.className = "acoes";

      const linkDetalhes = document.createElement("a");
      linkDetalhes.className = "pill";
      linkDetalhes.href = urlDetalhes;
      linkDetalhes.textContent = "Detalhes";

      const linkInscritos = document.createElement("a");
      linkInscritos.className = "pill";
      linkInscritos.href = `../gerenciar-inscritos/index.html?eventoId=${encodeURIComponent(ev.eventoId)}`;
      linkInscritos.textContent = `Inscritos (${ev.quantidadeInscritos ?? 0}/${ev.assentos ?? 0})`;

      const btnEditar = document.createElement("button");
      btnEditar.type = "button";
      btnEditar.className = "pill";
      btnEditar.textContent = "Editar";
      btnEditar.addEventListener("click", (e) => {
        e.stopPropagation();
        abrirModalEdicao(ev);
      });

      const btnRemover = document.createElement("button");
      btnRemover.type = "button";
      btnRemover.className = "pill perigo";
      btnRemover.textContent = "Remover";
      btnRemover.addEventListener("click", (e) => {
        e.stopPropagation();
        abrirModalExclusao(ev);
      });

      acoes.append(linkDetalhes, linkInscritos, btnEditar, btnRemover);
      item.append(icone, info, acoes);

      item.addEventListener("click", (e) => {
        if (e.target.closest(".acoes")) return;
        location.href = urlDetalhes;
      });
      item.addEventListener("keydown", (e) => {
        if (e.target.closest(".acoes")) return;
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          location.href = urlDetalhes;
        }
      });

      listaEl.append(item);
    });
  }

  async function carregarMeusEventos() {
    avisoEl.textContent = "";
    try {
      const res = await SEACApi.apiRequest("/eventos/meus");
      const meusEventos = Array.isArray(res.eventos) ? res.eventos : [];
      renderizarEventos(meusEventos);
    } catch (erro) {
      listaEl.replaceChildren();
      const errEl = document.createElement("p");
      errEl.className = "vazio";
      errEl.textContent = erro.message || "Erro ao carregar seus eventos.";
      listaEl.append(errEl);
    }
  }

  $("fecharModalEdicao")?.addEventListener("click", fecharModalEdicao);
  $("cancelarEdicao")?.addEventListener("click", fecharModalEdicao);
  modalEdicao?.addEventListener("click", (e) => {
    if (e.target === modalEdicao) fecharModalEdicao();
  });

  formEdicao?.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!eventoEmEdicaoId) return;

    const nomeEdicao = $("editarNome").value.trim();
    const tipoEdicao = $("editarTipo").value;
    const localEdicao = $("editarLocal").value.trim();
    const dataEdicao = $("editarData").value;
    const horarioEdicao = $("editarHorario").value;
    const assentosEdicao = Number($("editarAssentos").value);
    const cargaEdicao = Number($("editarCargaHoraria").value);
    const descricaoEdicao = $("editarDescricao").value.trim();

    erroEdicao.textContent = "";

    if (!nomeEdicao || !tipoEdicao || !localEdicao || !dataEdicao || !horarioEdicao || !descricaoEdicao) {
      erroEdicao.textContent = "Preencha todos os campos obrigatórios.";
      return;
    }
    if (nomeEdicao.length > 100) {
      erroEdicao.textContent = "O nome do evento deve ter no máximo 100 caracteres.";
      return;
    }
    if (localEdicao.length > 100) {
      erroEdicao.textContent = "O local do evento deve ter no máximo 100 caracteres.";
      return;
    }
    if (descricaoEdicao.length > 5000) {
      erroEdicao.textContent = "A descrição do evento deve ter no máximo 5000 caracteres.";
      return;
    }
    if (!Number.isInteger(assentosEdicao) || assentosEdicao < 1 || assentosEdicao > 100000) {
      erroEdicao.textContent = "O número de vagas deve ser um inteiro entre 1 e 100000.";
      return;
    }
    if (Number.isNaN(cargaEdicao) || cargaEdicao <= 0 || cargaEdicao > 99.99) {
      erroEdicao.textContent = "A carga horária deve ser maior que zero e no máximo 99.99 horas.";
      return;
    }

    for (let i = 0; i < atividadesEdicao.length; i++) {
      const ativ = atividadesEdicao[i];
      const nomeAtiv = String(ativ.nome || "").trim();
      const horarioAtiv = String(ativ.horario || "").trim();

      if (!nomeAtiv) {
        atualizarDicaAtividadesModal("Informe o nome de todas as atividades cadastradas.", true);
        erroEdicao.textContent = "Informe o nome de todas as atividades antes de salvar.";
        return;
      }
      if (nomeAtiv.length > 92) {
        atualizarDicaAtividadesModal("O nome de cada atividade deve ter no máximo 92 caracteres.", true);
        erroEdicao.textContent = "O nome de cada atividade deve ter no máximo 92 caracteres.";
        return;
      }
      const exigeHorario = !ativ.acaoId || Boolean(ativ.horarioOriginal) || horarioAtiv !== "";
      if (exigeHorario && !/^([01]\d|2[0-3]):[0-5]\d$/.test(horarioAtiv)) {
        atualizarDicaAtividadesModal(`Informe um horário válido (HH:MM) para a atividade "${nomeAtiv}".`, true);
        erroEdicao.textContent = "Verifique o horário das atividades antes de salvar.";
        return;
      }
    }

    const btnSalvar = $("salvarEdicao");
    btnSalvar.disabled = true;

    try {
      const payload = {
        nome: nomeEdicao,
        tipo: tipoEdicao,
        local: localEdicao,
        data: dataEdicao,
        horario: horarioEdicao,
        assentos: assentosEdicao,
        cargaHoraria: cargaEdicao,
        descricao: descricaoEdicao
      };

      await SEACApi.apiRequest(`/eventos/editar/${eventoEmEdicaoId}`, {
        method: "PUT",
        body: JSON.stringify(payload)
      });

      if (estadoImagemEdicao.acao === "substituir" && estadoImagemEdicao.nova?.imagemBase64) {
        await SEACApi.apiRequest(`/eventos/${eventoEmEdicaoId}/imagem`, {
          method: "POST",
          body: JSON.stringify(estadoImagemEdicao.nova)
        });
      } else if (estadoImagemEdicao.acao === "remover" && estadoImagemEdicao.originalUrl) {
        await SEACApi.apiRequest(`/eventos/${eventoEmEdicaoId}/imagem`, {
          method: "DELETE"
        });
      }

      const idsMantidos = new Set(
        atividadesEdicao.filter((a) => a.acaoId).map((a) => Number(a.acaoId))
      );
      const idsRemover = [...acoesOriginaisIds].filter((id) => !idsMantidos.has(id));
      const atividadesEditadas = atividadesEdicao.filter(
        (a) => a.acaoId && formatarNomeAcaoEdicao(a) !== a.originalNome
      );
      const novasAtividades = atividadesEdicao.filter((a) => !a.acaoId);

      if (idsRemover.length > 0) {
        await Promise.all(
          idsRemover.map((acaoId) =>
            SEACApi.apiRequest(`/acoes/${acaoId}`, { method: "DELETE" })
          )
        );
      }

      if (atividadesEditadas.length > 0) {
        await Promise.all(
          atividadesEditadas.map((atividade) =>
            SEACApi.apiRequest(`/acoes/${atividade.acaoId}`, {
              method: "PUT",
              body: JSON.stringify({
                nome: formatarNomeAcaoEdicao(atividade)
              })
            })
          )
        );
      }

      if (novasAtividades.length > 0) {
        await Promise.all(
          novasAtividades.map((atividade) =>
            SEACApi.apiRequest("/acoes", {
              method: "POST",
              body: JSON.stringify({
                nome: formatarNomeAcaoEdicao(atividade),
                eventoId: eventoEmEdicaoId
              })
            })
          )
        );
      }

      fecharModalEdicao();
      await carregarMeusEventos();
    } catch (erro) {
      erroEdicao.textContent = erro.message || "Não foi possível atualizar o evento.";
    } finally {
      btnSalvar.disabled = false;
    }
  });

  $("fecharModalExclusao")?.addEventListener("click", fecharModalExclusao);
  $("cancelarExclusao")?.addEventListener("click", fecharModalExclusao);
  modalExclusao?.addEventListener("click", (e) => {
    if (e.target === modalExclusao) fecharModalExclusao();
  });

  $("confirmarExclusao")?.addEventListener("click", async () => {
    if (!eventoParaExcluir) return;
    const btnConf = $("confirmarExclusao");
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

  $("sair")?.addEventListener("click", async () => {
    await SEACApi.logout();
    location.href = "../../../login/";
  });

  await carregarMeusEventos();
})();
