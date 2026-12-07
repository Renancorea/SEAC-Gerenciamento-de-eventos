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

  const normalizar = (texto) =>
    String(texto || "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase();

  function abrirModalEdicao(ev) {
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
    modalEdicao.classList.add("aberto");
    modalEdicao.setAttribute("aria-hidden", "false");
  }

  function fecharModalEdicao() {
    modalEdicao.classList.remove("aberto");
    modalEdicao.setAttribute("aria-hidden", "true");
    eventoEmEdicaoId = null;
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
      img.src = "../../../assets/iconLocal.png";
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

    const btnSalvar = $("salvarEdicao");
    btnSalvar.disabled = true;
    erroEdicao.textContent = "";

    try {
      const payload = {
        nome: $("editarNome").value.trim(),
        tipo: $("editarTipo").value,
        local: $("editarLocal").value.trim(),
        data: $("editarData").value,
        horario: $("editarHorario").value,
        assentos: Number($("editarAssentos").value),
        cargaHoraria: Number($("editarCargaHoraria").value),
        descricao: $("editarDescricao").value.trim()
      };

      await SEACApi.apiRequest(`/eventos/editar/${eventoEmEdicaoId}`, {
        method: "PUT",
        body: JSON.stringify(payload)
      });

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
