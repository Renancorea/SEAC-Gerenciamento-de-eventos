(async () => {
  const base = location.pathname.includes("/perfil/") ? "../../" : "../";
  const usuario = await SEACApi.validateSession();
  if (!usuario) {
    location.replace(`${base}login/`);
    return;
  }

  const tipoPagina = document.body.dataset.tipo;
  const tipoUsuario = Number(usuario.tipo) === 0 ? "organizador" : "participante";
  if (tipoUsuario !== tipoPagina) {
    location.replace(`${base}${tipoUsuario === "organizador" ? "organizador/" : "participante/"}`);
    return;
  }

  const $ = (id) => document.getElementById(id);
  const ehAdmin = tipoUsuario === "organizador" && Boolean(usuario.adm);
  const nome = usuario.nome || "Usuário SEAC";
  const email = usuario.email || "Não informado";
  const identificacao = tipoUsuario === "organizador"
    ? (usuario.siape || "Não informado")
    : (usuario.matricula || "Não informado");
  const textoPerfil = tipoUsuario === "organizador"
    ? (ehAdmin ? "Organizador · Administrador" : "Organizador")
    : "Participante";

  if ($("nomeTopo")) $("nomeTopo").textContent = nome;
  if ($("tipoTopo")) $("tipoTopo").textContent = ehAdmin ? "Administrador" : (tipoUsuario === "organizador" ? "Organizador" : "Participante");
  if ($("saudacao")) $("saudacao").textContent = `Olá, ${nome.split(" ")[0]}!`;
  if ($("subtitulo")) $("subtitulo").textContent = textoPerfil;
  if ($("nomeCompleto")) $("nomeCompleto").textContent = nome;
  if ($("email")) $("email").textContent = email;
  if ($("identificacaoLabel")) $("identificacaoLabel").textContent = tipoUsuario === "organizador" ? "SIAPE" : "MATRÍCULA";
  if ($("identificacao")) $("identificacao").textContent = identificacao;
  if ($("perfilTipo")) $("perfilTipo").textContent = textoPerfil;

  const linkPainelAdm = $("linkPainelAdm");
  if (linkPainelAdm && ehAdmin) {
    linkPainelAdm.hidden = false;
  }
  const btnPainelAdmCard = $("btnPainelAdmCard");
  if (btnPainelAdmCard && ehAdmin) {
    btnPainelAdmCard.hidden = false;
  }

  const listaEventos = $("listaEventos");
  const listaCertificados = $("listaCertificados");

  function criarItem(tituloTexto, subtituloTexto, acoes = [], aoAbrir = null) {
    const item = document.createElement("article");
    item.className = aoAbrir ? "item clicavel" : "item";

    const icone = document.createElement("div");
    icone.className = "icone-item";
    icone.textContent = "♧";

    const info = document.createElement("div");
    info.className = "item-info";

    const titulo = document.createElement("strong");
    titulo.textContent = tituloTexto || "Evento";

    const detalhe = document.createElement("span");
    detalhe.textContent = subtituloTexto;

    info.append(titulo, detalhe);
    item.append(icone, info);

    if (acoes.length) {
      const area = document.createElement("div");
      area.className = "acoes";
      acoes.forEach((a) => area.append(a));
      item.append(area);
    }

    if (typeof aoAbrir === "function") {
      item.tabIndex = 0;
      item.addEventListener("click", (e) => {
        if (e.target.closest(".acoes")) return;
        aoAbrir();
      });
      item.addEventListener("keydown", (e) => {
        if (e.target.closest(".acoes")) return;
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          aoAbrir();
        }
      });
    }

    return item;
  }

  function limparListaMantendoTitulo(secaoEl, idTitulo) {
    const titulo = $(idTitulo);
    secaoEl.innerHTML = "";
    if (titulo) secaoEl.append(titulo);
  }

  async function carregarEventosOrganizador() {
    limparListaMantendoTitulo(listaEventos, "tituloEventos");
    if ($("tituloEventos")) $("tituloEventos").textContent = "Eventos Criados";

    const aviso = document.createElement("p");
    aviso.className = "aviso-secao";
    aviso.setAttribute("role", "status");

    try {
      const res = await SEACApi.apiRequest("/eventos/meus");
      const meusEventos = Array.isArray(res.eventos) ? res.eventos : [];

      if (meusEventos.length === 0) {
        const vazio = document.createElement("p");
        vazio.className = "vazio";
        vazio.textContent = "Você ainda não cadastrou nenhum evento.";
        listaEventos.append(vazio);
        return;
      }

      meusEventos.forEach((ev) => {
        const linkDetalhes = document.createElement("a");
        linkDetalhes.className = "pill";
        linkDetalhes.href = `${base}organizador/detalhes.html?id=${encodeURIComponent(ev.eventoId)}`;
        linkDetalhes.textContent = "Detalhes";

        const linkInscritos = document.createElement("a");
        linkInscritos.className = "pill";
        linkInscritos.href = `${base}perfil/perfil-org/gerenciar-inscritos/index.html?eventoId=${encodeURIComponent(ev.eventoId)}`;
        linkInscritos.textContent = `Inscritos (${ev.quantidadeInscritos ?? 0}/${ev.assentos ?? 0})`;

        let confirmando = false;
        const btnRemover = document.createElement("button");
        btnRemover.type = "button";
        btnRemover.className = "pill perigo";
        btnRemover.textContent = "Remover";
        btnRemover.addEventListener("click", async () => {
          if (!confirmando) {
            confirmando = true;
            btnRemover.textContent = "Confirmar?";
            setTimeout(() => {
              confirmando = false;
              btnRemover.textContent = "Remover";
            }, 4000);
            return;
          }
          btnRemover.disabled = true;
          aviso.textContent = "";
          try {
            await SEACApi.apiRequest(`/eventos/deletar/${ev.eventoId}`, { method: "DELETE" });
            await carregarEventosOrganizador();
          } catch (erro) {
            confirmando = false;
            btnRemover.disabled = false;
            btnRemover.textContent = "Remover";
            aviso.textContent = erro.message || "Erro ao remover evento.";
          }
        });

        const sub = `${SEACApi.formatDatePtBr(ev.data)} · ${SEACApi.formatTimePtBr(ev.horario)} - ${SEACApi.formatarTipo(ev.tipo)} · ${ev.local || "IFCE"}`;
        const card = criarItem(
          ev.nome,
          sub,
          [linkDetalhes, linkInscritos, btnRemover],
          () => { location.href = linkDetalhes.href; }
        );
        listaEventos.append(card);
      });
      listaEventos.append(aviso);
    } catch (erro) {
      const errEl = document.createElement("p");
      errEl.className = "vazio";
      errEl.textContent = erro.message || "Erro ao carregar eventos criados.";
      listaEventos.append(errEl);
    }
  }

  async function carregarEventosParticipante() {
    limparListaMantendoTitulo(listaEventos, "tituloEventos");
    if ($("tituloEventos")) $("tituloEventos").textContent = "Minhas Inscrições";

    try {
      const res = await SEACApi.apiRequest("/inscricoes/minhas");
      const inscricoes = Array.isArray(res.inscricoes) ? res.inscricoes : [];

      if (inscricoes.length === 0) {
        const vazio = document.createElement("p");
        vazio.className = "vazio";
        vazio.textContent = "Você ainda não possui inscrições em eventos.";
        listaEventos.append(vazio);
        return;
      }

      inscricoes.forEach((ins) => {
        const presencaTxt = ins.presente ? "Presença confirmada" : "Inscrito";
        const sub = `${SEACApi.formatDatePtBr(ins.dataEvento)} · ${SEACApi.formatTimePtBr(ins.horarioEvento)} - ${ins.localEvento || "IFCE"} · ${presencaTxt}`;
        const abrir = () => {
          location.href = `${base}participante/detalhes.html?id=${encodeURIComponent(ins.eventoId)}`;
        };
        const btnAbrir = document.createElement("a");
        btnAbrir.className = "pill";
        btnAbrir.href = `${base}participante/detalhes.html?id=${encodeURIComponent(ins.eventoId)}`;
        btnAbrir.textContent = "Ver evento";

        listaEventos.append(criarItem(ins.nomeEvento, sub, [btnAbrir], abrir));
      });
    } catch (erro) {
      const errEl = document.createElement("p");
      errEl.className = "vazio";
      errEl.textContent = erro.message || "Erro ao carregar suas inscrições.";
      listaEventos.append(errEl);
    }
  }

  async function carregarCertificados() {
    limparListaMantendoTitulo(listaCertificados, "tituloCertificados");
    if ($("tituloCertificados")) {
      $("tituloCertificados").textContent = tipoUsuario === "organizador" ? "Meus Certificados" : "Meus Certificados";
    }

    try {
      const res = await SEACApi.apiRequest("/certificados/meus");
      const certificados = Array.isArray(res.certificados) ? res.certificados : [];

      if (certificados.length === 0) {
        const vazio = document.createElement("p");
        vazio.className = "vazio";
        vazio.textContent = "Nenhum certificado disponível no momento.";
        listaCertificados.append(vazio);
        return;
      }

      certificados.forEach((c) => {
        const link = document.createElement("a");
        link.className = "pill";
        link.textContent = "Baixar";
        link.href = c.urlDownload || "#";
        link.target = "_blank";
        link.rel = "noopener";
        link.download = `${c.codigo || "certificado"}.html`;

        const sub = `${c.cargaHoraria || 0} horas - Emitido em ${SEACApi.formatDatePtBr(c.dataEmissao)}`;
        const card = criarItem(c.nomeEvento || "Certificado", sub, [link]);
        card.querySelector(".icone-item").textContent = "▤";
        listaCertificados.append(card);
      });
    } catch (erro) {
      const errEl = document.createElement("p");
      errEl.className = "vazio";
      errEl.textContent = erro.message || "Erro ao carregar certificados.";
      listaCertificados.append(errEl);
    }
  }

  if (tipoUsuario === "participante") {
    await carregarEventosParticipante();
  } else {
    await carregarEventosOrganizador();
  }
  await carregarCertificados();

  $("sair")?.addEventListener("click", async () => {
    await SEACApi.logout();
    location.href = `${base}login/`;
  });
})();
