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

  if (usuario.adm !== true) {
    location.replace("../perfil-org/index.html");
    return;
  }

  document.body.hidden = false;

  const $ = (id) => document.getElementById(id);

  $("nomeTopo").textContent = usuario.nome || "Administrador";
  $("saudacao").textContent = `Olá, ${String(usuario.nome || "ADM").split(" ")[0]}!`;
  $("nomeCompleto").textContent = usuario.nome || "—";
  $("email").textContent = usuario.email || "—";
  $("siape").textContent = usuario.siape || "—";

  let listaUsuarios = [];
  let listaEventos = [];
  let acaoConfirmacaoPendente = null;

  const normalizar = (texto) =>
    String(texto || "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase();

  function iniciais(nome) {
    const partes = String(nome || "SE").trim().split(/\s+/);
    if (partes.length === 1) return partes[0].slice(0, 2).toUpperCase();
    return `${partes[0][0] || ""}${partes[partes.length - 1][0] || ""}`.toUpperCase();
  }

  function abrirModalConfirmacao(titulo, texto, aoConfirmar) {
    $("tituloConfirmacao").textContent = titulo;
    $("textoConfirmacao").textContent = texto;
    $("erroConfirmacao").textContent = "";
    acaoConfirmacaoPendente = aoConfirmar;
    $("modalConfirmacao").classList.add("aberto");
    $("modalConfirmacao").setAttribute("aria-hidden", "false");
  }

  function fecharModalConfirmacao() {
    $("modalConfirmacao").classList.remove("aberto");
    $("modalConfirmacao").setAttribute("aria-hidden", "true");
    acaoConfirmacaoPendente = null;
  }

  function renderUsuarios() {
    const termo = normalizar($("buscaUsuario").value);
    const filtrados = listaUsuarios.filter((u) => {
      const texto = normalizar(`${u.nome} ${u.email} ${u.matricula || ""} ${u.siape || ""}`);
      return !termo || texto.includes(termo);
    });

    $("contadorUsuarios").textContent = String(filtrados.length);
    const corpo = $("corpoUsuarios");
    corpo.replaceChildren();
    $("vazioUsuarios").hidden = filtrados.length > 0;

    filtrados.forEach((u) => {
      const tr = document.createElement("tr");

      const tdNome = document.createElement("td");
      const cel = document.createElement("div");
      cel.className = "celula-usuario";
      const avatar = document.createElement("span");
      avatar.className = "avatar-iniciais";
      avatar.textContent = iniciais(u.nome);
      const spanNome = document.createElement("span");
      spanNome.textContent = u.nome || "Usuário";
      cel.append(avatar, spanNome);
      tdNome.append(cel);

      const tdId = document.createElement("td");
      tdId.textContent = u.matricula || u.siape || "—";

      const tdEmail = document.createElement("td");
      tdEmail.textContent = u.email || "—";

      const tdPerfil = document.createElement("td");
      const badge = document.createElement("span");
      const ehOrg = Number(u.tipo) === 0;
      const ehAdm = ehOrg && Boolean(u.adm);
      badge.className = `badge-perfil ${ehAdm ? "admin" : (ehOrg ? "organizador" : "participante")}`;
      badge.textContent = ehAdm ? "Admin" : (ehOrg ? "Organizador" : "Participante");
      tdPerfil.append(badge);

      const tdInsc = document.createElement("td");
      tdInsc.textContent = String(u.totalInscricoes ?? 0);

      const tdAcoes = document.createElement("td");
      if (!ehAdm && Number(u.usuarioId) !== Number(usuario.usuarioId)) {
        const btnRemover = document.createElement("button");
        btnRemover.type = "button";
        btnRemover.className = "btn-remover-tabela";
        btnRemover.textContent = "Remover";
        btnRemover.addEventListener("click", () => {
          abrirModalConfirmacao(
            "Remover usuário",
            `Deseja realmente remover "${u.nome}" do sistema?`,
            async () => {
              await SEACApi.apiRequest(`/usuarios/${u.usuarioId}`, { method: "DELETE" });
              $("avisoUsuarios").classList.remove("erro");
              $("avisoUsuarios").textContent = `Usuário "${u.nome}" removido com sucesso.`;
              await carregarTudo();
            }
          );
        });
        tdAcoes.append(btnRemover);
      }

      tr.append(tdNome, tdId, tdEmail, tdPerfil, tdInsc, tdAcoes);
      corpo.append(tr);
    });
  }

  function renderEventos() {
    const termo = normalizar($("buscaEvento").value);
    const filtrados = listaEventos.filter((ev) => {
      const texto = normalizar(`${ev.nome} ${ev.organizadorNome || ""} ${ev.local || ""} ${ev.tipo || ""}`);
      return !termo || texto.includes(termo);
    });

    $("contadorEventos").textContent = String(filtrados.length);
    const corpo = $("corpoEventos");
    corpo.replaceChildren();
    $("vazioEventos").hidden = filtrados.length > 0;

    filtrados.forEach((ev) => {
      const tr = document.createElement("tr");

      const tdNome = document.createElement("td");
      const link = document.createElement("a");
      link.className = "link-evento-adm";
      link.href = `../../organizador/detalhes.html?id=${encodeURIComponent(ev.eventoId)}`;
      link.textContent = ev.nome || "Evento";
      tdNome.append(link);

      const tdOrg = document.createElement("td");
      tdOrg.textContent = ev.organizadorNome || "Organizador IFCE";

      const tdData = document.createElement("td");
      tdData.textContent = SEACApi.formatDatePtBr(ev.data);

      const tdTipo = document.createElement("td");
      const badge = document.createElement("span");
      badge.className = "badge-perfil organizador";
      badge.textContent = SEACApi.formatarTipo(ev.tipo);
      tdTipo.append(badge);

      const tdInsc = document.createElement("td");
      tdInsc.textContent = `${ev.quantidadeInscritos ?? 0}/${ev.assentos ?? 0}`;

      const tdAcoes = document.createElement("td");
      const btnRemover = document.createElement("button");
      btnRemover.type = "button";
      btnRemover.className = "btn-remover-tabela";
      btnRemover.textContent = "Remover";
      btnRemover.addEventListener("click", () => {
        abrirModalConfirmacao(
          "Remover evento",
          `Deseja realmente excluir o evento "${ev.nome}"?`,
          async () => {
            await SEACApi.apiRequest(`/eventos/deletar/${ev.eventoId}`, { method: "DELETE" });
            $("avisoEventos").classList.remove("erro");
            $("avisoEventos").textContent = `Evento "${ev.nome}" removido com sucesso.`;
            await carregarTudo();
          }
        );
      });
      tdAcoes.append(btnRemover);

      tr.append(tdNome, tdOrg, tdData, tdTipo, tdInsc, tdAcoes);
      corpo.append(tr);
    });
  }

  function atualizarResumosRelatorios() {
    const totalInscricoes = listaEventos.reduce((acc, ev) => acc + Number(ev.quantidadeInscritos || 0), 0);
    const totalVagas = listaEventos.reduce((acc, ev) => acc + Number(ev.assentos || 0), 0);
    const totalParticipantes = listaUsuarios.filter((u) => Number(u.tipo) === 1).length;
    const totalOrganizadores = listaUsuarios.filter((u) => Number(u.tipo) === 0).length;

    $("resumoRelEventos").textContent = `${listaEventos.length} evento(s) cadastrado(s), ${totalVagas} vagas e ${totalInscricoes} inscrição(ões).`;
    const ulEv = $("previaRelEventos");
    ulEv.replaceChildren();
    listaEventos.slice(0, 3).forEach((ev) => {
      const li = document.createElement("li");
      li.textContent = `· ${ev.nome} — ${ev.quantidadeInscritos ?? 0} inscrito(s)`;
      ulEv.append(li);
    });

    $("resumoRelUsuarios").textContent = `${totalParticipantes} participante(s) e ${totalOrganizadores} organizador(es) cadastrados no sistema.`;
    const ulUs = $("previaRelUsuarios");
    ulUs.replaceChildren();
    listaUsuarios.slice(0, 3).forEach((u) => {
      const li = document.createElement("li");
      li.textContent = `· ${u.nome} — ${u.totalInscricoes ?? 0} inscrição(ões)`;
      ulUs.append(li);
    });

    $("resumoRelInscricoes").textContent = `${totalInscricoes} inscrição(ões) distribuídas em ${listaEventos.length} evento(s).`;
    const ulIns = $("previaRelInscricoes");
    ulIns.replaceChildren();
    listaEventos.slice(0, 3).forEach((ev) => {
      const vagas = Number(ev.assentos) || 1;
      const pct = Math.min(100, Math.round(((Number(ev.quantidadeInscritos) || 0) / vagas) * 100));
      const li = document.createElement("li");
      li.textContent = `· ${ev.nome}: ${pct}% de ocupação`;
      ulIns.append(li);
    });

    const seletor = $("seletorEventoRelatorio");
    const valorAnterior = seletor.value;
    seletor.innerHTML = "";
    if (listaEventos.length === 0) {
      const op = document.createElement("option");
      op.value = "";
      op.textContent = "Nenhum evento disponível";
      seletor.append(op);
      seletor.disabled = true;
      $("btnRelatorioInscricoes").disabled = true;
    } else {
      seletor.disabled = false;
      $("btnRelatorioInscricoes").disabled = false;
      listaEventos.forEach((ev) => {
        const op = document.createElement("option");
        op.value = String(ev.eventoId);
        op.textContent = ev.nome || "Evento";
        seletor.append(op);
      });
      if (valorAnterior && listaEventos.some((e) => String(e.eventoId) === valorAnterior)) {
        seletor.value = valorAnterior;
      }
    }
  }

  async function carregarTudo() {
    try {
      const [resUsers, resEventos] = await Promise.all([
        SEACApi.apiRequest("/usuarios"),
        SEACApi.apiRequest("/eventos")
      ]);
      listaUsuarios = Array.isArray(resUsers.usuarios) ? resUsers.usuarios : [];
      listaEventos = Array.isArray(resEventos.eventos) ? resEventos.eventos : [];
      renderUsuarios();
      renderEventos();
      atualizarResumosRelatorios();
    } catch (erro) {
      $("avisoUsuarios").classList.add("erro");
      $("avisoUsuarios").textContent = erro.message || "Erro ao carregar dados do painel administrativo.";
    }
  }

  async function exportarRelatorio(endpoint, statusEl, botaoEl) {
    botaoEl.disabled = true;
    statusEl.textContent = "Gerando relatório...";
    try {
      const res = await SEACApi.apiRequest(endpoint);
      const url = res.relatorio?.urlDownload;
      statusEl.innerHTML = "";
      if (url) {
        const span = document.createElement("span");
        span.textContent = "Pronto: ";
        const link = document.createElement("a");
        link.href = SEACApi.resolveBackendUrl(url);
        link.target = "_blank";
        link.rel = "noopener";
        link.download = `${res.relatorio.codigo || "relatorio-seac"}.html`;
        link.textContent = `Abrir / Baixar (${res.relatorio.codigo || "HTML"})`;
        statusEl.append(span, link);
      } else {
        statusEl.textContent = "Relatório gerado com sucesso.";
      }
    } catch (erro) {
      statusEl.textContent = erro.message || "Erro ao gerar relatório.";
    } finally {
      botaoEl.disabled = false;
    }
  }

  $("buscaUsuario").addEventListener("input", renderUsuarios);
  $("buscaEvento").addEventListener("input", renderEventos);

  $("btnRelatorioEventos").addEventListener("click", () =>
    exportarRelatorio("/relatorios/eventos", $("statusRelEventos"), $("btnRelatorioEventos"))
  );

  $("btnRelatorioUsuarios").addEventListener("click", () =>
    exportarRelatorio("/relatorios/usuarios", $("statusRelUsuarios"), $("btnRelatorioUsuarios"))
  );

  $("btnRelatorioInscricoes").addEventListener("click", () => {
    const eventoId = $("seletorEventoRelatorio").value;
    if (!eventoId) return;
    exportarRelatorio(
      `/relatorios/eventos/${encodeURIComponent(eventoId)}/usuarios`,
      $("statusRelInscricoes"),
      $("btnRelatorioInscricoes")
    );
  });

  $("fecharModalConfirmacao").addEventListener("click", fecharModalConfirmacao);
  $("cancelarConfirmacao").addEventListener("click", fecharModalConfirmacao);
  $("modalConfirmacao").addEventListener("click", (e) => {
    if (e.target === $("modalConfirmacao")) fecharModalConfirmacao();
  });

  $("confirmarAcaoPerigo").addEventListener("click", async () => {
    if (!acaoConfirmacaoPendente) return;
    const btn = $("confirmarAcaoPerigo");
    btn.disabled = true;
    $("erroConfirmacao").textContent = "";
    try {
      await acaoConfirmacaoPendente();
      fecharModalConfirmacao();
    } catch (erro) {
      $("erroConfirmacao").textContent = erro.message || "Não foi possível concluir a ação.";
    } finally {
      btn.disabled = false;
    }
  });

  $("sair").addEventListener("click", async () => {
    await SEACApi.logout();
    location.href = "../../login/";
  });

  await carregarTudo();
})();
