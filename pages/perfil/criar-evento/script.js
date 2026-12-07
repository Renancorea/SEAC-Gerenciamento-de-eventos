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

  function calcularCargaHoraria(inicio, termino) {
    const [hi, mi] = String(inicio || "").split(":").map(Number);
    const [ht, mt] = String(termino || "").split(":").map(Number);
    if ([hi, mi, ht, mt].some(Number.isNaN)) return 2;
    const diffMin = (ht * 60 + mt) - (hi * 60 + mi);
    return Math.max(1, Math.ceil(diffMin / 60));
  }

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    mensagem.classList.remove("sucesso");
    mensagem.textContent = "";

    const nomeEvento = document.getElementById("nome").value.trim();
    const tipo = document.getElementById("tipo").value;
    const local = document.getElementById("local").value.trim();
    const atividadesTexto = document.getElementById("atividades").value.trim();
    const data = document.getElementById("data").value;
    const inicio = document.getElementById("inicio").value;
    const termino = document.getElementById("termino").value;
    const descricao = document.getElementById("descricao").value.trim();
    const vagas = Number(document.getElementById("vagas").value);

    if (!nomeEvento || !tipo || !local || !data || !inicio || !termino || !descricao) {
      mensagem.textContent = "Preencha todos os campos obrigatórios.";
      return;
    }

    if (termino <= inicio) {
      mensagem.textContent = "O horário de término deve ser posterior ao início.";
      return;
    }

    if (!Number.isInteger(vagas) || vagas < 1) {
      mensagem.textContent = "Informe uma quantidade válida de vagas.";
      return;
    }

    const cargaHoraria = calcularCargaHoraria(inicio, termino);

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
      const listaAtividades = atividadesTexto
        .split(",")
        .map((x) => x.trim())
        .filter(Boolean);

      if (eventoId && listaAtividades.length > 0) {
        await Promise.all(
          listaAtividades.map((nomeAcao) =>
            SEACApi.apiRequest("/acoes", {
              method: "POST",
              body: JSON.stringify({ nome: nomeAcao, eventoId })
            })
          )
        );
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
