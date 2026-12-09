(async () => {
  const $ = (id) => document.getElementById(id);
  const usuario = await SEACApi.validateSession();
  if (!usuario) {
    location.replace("../../../login/");
    return;
  }
  if (Number(usuario.tipo) !== 0) {
    location.replace("../../../participante/");
    return;
  }

  const ehAdmin = usuario.adm === true;
  const nome = usuario.nome || "Organizador";
  $("nomeTopo").textContent = nome;
  $("saudacao").textContent = `Olá, ${nome.split(" ")[0]}!`;
  if (ehAdmin) {
    $("tipoTopo").textContent = "Administrador";
    $("subtituloHero").textContent = "Organizador · Administrador";
    $("linkPainelAdm").hidden = false;
  }

    const seletor = $("seletorEvento");
  const corpo = $("corpoInscritos");
  const tabelaScroll = $("tabelaScroll");
  const texto = (valor) => (valor === undefined || valor === null || valor === "" ? "—" : String(valor));

  let eventosDisponiveis = [];

  async function carregarInscritosDoEvento(eventoId) {
    corpo.replaceChildren();
    $("mensagem").textContent = "";

    const evento = eventosDisponiveis.find((e) => Number(e.eventoId) === Number(eventoId));
    if (!evento) {
      if (tabelaScroll) tabelaScroll.hidden = true;
      $("semInscritos").hidden = false;
      $("semInscritos").textContent = eventosDisponiveis.length
        ? "Selecione um evento para visualizar os inscritos."
        : "Você ainda não possui eventos cadastrados.";
      $("totalInscritos").textContent = "0";
      $("totalVagas").textContent = "—";
      $("totalPresencas").textContent = "0";
      return;
    }

    if (tabelaScroll) tabelaScroll.hidden = true;
    $("semInscritos").hidden = false;
    $("semInscritos").textContent = "Carregando inscritos...";

    try {
      const dados = await SEACApi.apiRequest(`/inscricoes/eventos/${evento.eventoId}/inscritos`);
      const lista = Array.isArray(dados.inscritos) ? dados.inscritos : [];
      const presentes = lista.filter((i) => Boolean(i.presente)).length;

      $("totalInscritos").textContent = String(dados.quantidadeInscritos ?? lista.length);
      $("totalVagas").textContent = texto(dados.totalAssentos ?? evento.assentos);
      $("totalPresencas").textContent = String(presentes);

      if (tabelaScroll) tabelaScroll.hidden = lista.length === 0;
      $("semInscritos").hidden = lista.length > 0;
      $("semInscritos").textContent = "Ainda não há participantes inscritos neste evento.";

      lista.forEach((inscricao) => {
        const tr = document.createElement("tr");

        const tdNome = document.createElement("td");
        tdNome.textContent = texto(inscricao.nome);

        const tdId = document.createElement("td");
        const identificacao = Number(inscricao.tipo) === 0
          ? (inscricao.siape || inscricao.matricula)
          : (inscricao.matricula || inscricao.siape);
        tdId.textContent = texto(identificacao);

        const tdEmail = document.createElement("td");
        if (inscricao.email) {
          const link = document.createElement("a");
          link.className = "link-email";
          link.href = `mailto:${inscricao.email}`;
          link.textContent = inscricao.email;
          tdEmail.append(link);
        } else {
          tdEmail.textContent = "—";
        }

        const tdPresenca = document.createElement("td");
        const botao = document.createElement("button");
        botao.type = "button";
        botao.className = `presenca ${inscricao.presente ? "" : "nao"}`;
        botao.textContent = inscricao.presente ? "VEIO" : "VEIO?";
        botao.setAttribute("aria-pressed", String(Boolean(inscricao.presente)));

        botao.addEventListener("click", async () => {
          botao.disabled = true;
          try {
            const novoEstado = !inscricao.presente;
            await SEACApi.apiRequest("/inscricoes/presenca", {
              method: "PUT",
              body: JSON.stringify({
                usuarioId: inscricao.usuarioId,
                eventoId: evento.eventoId,
                presente: novoEstado
              })
            });
            $("mensagem").textContent = novoEstado ? "Presença confirmada." : "Presença removida.";
            await carregarInscritosDoEvento(evento.eventoId);
          } catch (erro) {
            $("mensagem").textContent = erro.message || "Erro ao atualizar presença.";
            botao.disabled = false;
          }
        });

        tdPresenca.append(botao);
        tr.append(tdNome, tdId, tdEmail, tdPresenca);
        corpo.append(tr);
      });
    } catch (erro) {
      if (tabelaScroll) tabelaScroll.hidden = true;
      $("semInscritos").hidden = false;
      $("semInscritos").textContent = erro.message || "Não foi possível carregar os inscritos.";
    }
  }

  try {
    const endpoint = ehAdmin ? "/eventos" : "/eventos/meus";
    const res = await SEACApi.apiRequest(endpoint);
    eventosDisponiveis = Array.isArray(res.eventos) ? res.eventos : [];

    eventosDisponiveis.forEach((evento) => {
      const op = document.createElement("option");
      op.value = String(evento.eventoId);
      op.textContent = evento.nome || "Evento sem nome";
      seletor.append(op);
    });

    const params = new URLSearchParams(location.search);
    const paramId = Number(params.get("eventoId"));
    if (paramId && eventosDisponiveis.some((e) => Number(e.eventoId) === paramId)) {
      seletor.value = String(paramId);
    } else if (eventosDisponiveis.length > 0) {
      seletor.value = String(eventosDisponiveis[0].eventoId);
    } else {
      seletor.disabled = true;
    }

    seletor.addEventListener("change", () => carregarInscritosDoEvento(seletor.value));
    await carregarInscritosDoEvento(seletor.value);
  } catch (erro) {
    $("semInscritos").hidden = false;
    $("semInscritos").textContent = erro.message || "Erro ao carregar lista de eventos.";
  }
})();