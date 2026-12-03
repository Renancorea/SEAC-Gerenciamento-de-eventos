(() => {
  const redirecionarLogin = () => location.replace("../../login/");
  let usuario;
  try {
    const sessao = sessionStorage.getItem("seacUsuarioLogado");
    if (!sessao) return redirecionarLogin();
    usuario = JSON.parse(sessao);
  } catch { return redirecionarLogin(); }

  if (!usuario || usuario.tipo !== "organizador") {
    location.replace("../../participante/");
    return;
  }

  const nome = usuario.nome || "Organizador";
  const email = usuario.email || "";
  const identificacao = usuario.identificacao || usuario.siape || "";
  document.getElementById("nomeTopo").textContent = nome;
  document.getElementById("primeiroNome").textContent = nome.split(" ")[0];

  const form = document.getElementById("formEvento");
  const mensagem = document.getElementById("mensagem");
  const lerEventos = () => {
    try {
      const dados = JSON.parse(localStorage.getItem("seacEventosDetalhes") || "[]");
      return Array.isArray(dados) ? dados : [];
    } catch { return []; }
  };

  form.addEventListener("submit", event => {
    event.preventDefault();
    const inicio = document.getElementById("inicio").value;
    const termino = document.getElementById("termino").value;
    const vagas = Number(document.getElementById("vagas").value);
    if (termino <= inicio) {
      mensagem.textContent = "O horário de término deve ser posterior ao início.";
      return;
    }
    if (!Number.isInteger(vagas) || vagas < 1) {
      mensagem.textContent = "Informe uma quantidade válida de vagas.";
      return;
    }

    const evento = {
      id: "seac-" + Date.now() + "-" + Math.random().toString(36).slice(2,8),
      nome: document.getElementById("nome").value.trim(),
      tipo: document.getElementById("tipo").value.trim(),
      local: document.getElementById("local").value.trim(),
      atividades: document.getElementById("atividades").value.split(",").map(x => x.trim()).filter(Boolean),
      data: document.getElementById("data").value,
      horario: inicio,
      inicio,
      termino,
      descricao: document.getElementById("descricao").value.trim(),
      vagas,
      inscritos: 0,
      organizador: nome,
      organizadorEmail: email,
      criadoPor: identificacao,
      criadoEm: new Date().toISOString()
    };

    if (!evento.nome || !evento.tipo || !evento.local || !evento.descricao) {
      mensagem.textContent = "Preencha todos os campos obrigatórios.";
      return;
    }

    const eventos = lerEventos();
    eventos.push(evento);
    localStorage.setItem("seacEventosDetalhes", JSON.stringify(eventos));
    alert("Evento criado com sucesso!");
    location.href = "../perfil-org/index.html";
  });

  document.getElementById("cancelar").addEventListener("click", () => {
    if (confirm("Deseja cancelar a criação do evento?")) {
      location.href = "../perfil-org/index.html";
    }
  });
})();
