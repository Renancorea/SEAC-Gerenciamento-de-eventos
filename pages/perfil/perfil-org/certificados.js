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

  const ehAdmin = Boolean(usuario.adm);
  const nome = usuario.nome || "Organizador";
  $("nomeTopo").textContent = nome;
  $("saudacao").textContent = `Olá, ${nome.split(" ")[0]}!`;
  if (ehAdmin) {
    $("tipoTopo").textContent = "Administrador";
    $("subtituloHero").textContent = "Organizador · Administrador";
    $("linkPerfilTopo").href = "../../perfil-adm/index.html";
    $("linkPainelAdm").hidden = false;
  }

  const seletor = $("seletorEvento");
  const listaEmitidos = $("listaEmitidos");
  const dataHoje = () => new Date().toLocaleDateString("pt-BR");

  let eventosDisponiveis = [];
  let presentesAtuais = [];
  let selecionado = null;

  async function renderizar() {
    selecionado = eventosDisponiveis.find((e) => Number(e.eventoId) === Number(seletor.value)) || null;
    listaEmitidos.innerHTML = "";
    presentesAtuais = [];

    if (!selecionado) {
      $("dataEvento").textContent = "—/—/—";
      $("participantes").textContent = "0";
      $("cargaHoraria").textContent = "Não informada";
      $("eventoPreview").textContent = "Nome do seu evento";
      $("horasPreview").textContent = "Não informada";
      $("emissaoPreview").textContent = dataHoje();
      $("nomePreview").textContent = "Nome do Participante";
      $("codigoPreview").textContent = "SEAC-XXXX";
      $("gerar").disabled = true;
      $("mensagem").textContent = eventosDisponiveis.length ? "Selecione um evento para começar." : "Cadastre um evento para começar.";
      return;
    }

    const horas = selecionado.cargaHoraria ? `${selecionado.cargaHoraria} horas` : "Não informada";
    $("dataEvento").textContent = SEACApi.formatDatePtBr(selecionado.data);
    $("cargaHoraria").textContent = horas;
    $("eventoPreview").textContent = selecionado.nome || "Evento";
    $("horasPreview").textContent = horas;
    $("emissaoPreview").textContent = dataHoje();
    $("codigoPreview").textContent = `SEAC-EV-${String(selecionado.eventoId).padStart(4, "0")}`;
    $("gerar").disabled = true;
    $("mensagem").textContent = "Buscando participantes com presença confirmada...";

    try {
      const dados = await SEACApi.apiRequest(`/inscricoes/eventos/${selecionado.eventoId}/presentes`);
      presentesAtuais = Array.isArray(dados.presentes) ? dados.presentes : [];
      $("participantes").textContent = String(presentesAtuais.length);
      $("nomePreview").textContent = presentesAtuais[0]?.nome || "Nome do Participante";
      $("gerar").disabled = presentesAtuais.length === 0;
      $("mensagem").textContent = presentesAtuais.length
        ? `${presentesAtuais.length} participante(s) com presença confirmada poderão receber certificado.`
        : "Nenhuma presença confirmada para este evento. Marque as presenças na tela Gerenciar Inscritos.";
    } catch (erro) {
      $("mensagem").textContent = erro.message || "Erro ao buscar presenças confirmadas.";
    }
  }

  $("gerar").addEventListener("click", async () => {
    if (!selecionado || presentesAtuais.length === 0) return;

    const btnGerar = $("gerar");
    btnGerar.disabled = true;
    btnGerar.textContent = "Emitindo...";
    listaEmitidos.innerHTML = "";

    let emitidos = 0;
    for (const p of presentesAtuais) {
      try {
        const res = await SEACApi.apiRequest("/certificados", {
          method: "POST",
          body: JSON.stringify({
            usuarioId: p.usuarioId,
            eventoId: selecionado.eventoId
          })
        });
        const cert = res.certificado;
        if (cert) {
          emitidos++;
          const link = document.createElement("a");
          link.href = cert.urlDownload;
          link.target = "_blank";
          link.rel = "noopener";
          link.download = `${cert.codigo || "certificado"}.html`;
          link.className = "link-certificado-emitido";
          link.textContent = `✓ ${cert.nomeParticipante || p.nome} — Abrir certificado (${cert.codigo})`;
          listaEmitidos.append(link);
        }
      } catch (erro) {
        const errP = document.createElement("p");
        errP.textContent = `Erro para ${p.nome}: ${erro.message}`;
        listaEmitidos.append(errP);
      }
    }

    $("mensagem").textContent = `${emitidos} certificado(s) emitido(s)/disponibilizado(s) com sucesso.`;
    btnGerar.disabled = false;
    btnGerar.textContent = "Gerar certificados em lote";
  });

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
    if (eventosDisponiveis.length > 0) {
      seletor.value = String(eventosDisponiveis[0].eventoId);
    } else {
      seletor.disabled = true;
    }
    seletor.addEventListener("change", renderizar);
    await renderizar();
  } catch (erro) {
    $("mensagem").textContent = erro.message || "Erro ao carregar eventos.";
  }
})();