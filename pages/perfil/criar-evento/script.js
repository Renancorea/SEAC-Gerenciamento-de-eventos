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
