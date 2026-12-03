(() => {
  const $ = id => document.getElementById(id);
  const ler = chave => { try { const v = JSON.parse(localStorage.getItem(chave) || '[]'); return Array.isArray(v) ? v : []; } catch { return []; } };
  let usuario;
  try {
    const sessao = sessionStorage.getItem('seacUsuarioLogado');
    if (!sessao) { location.replace('../../../login/'); return; }
    usuario = JSON.parse(sessao);
  } catch { location.replace('../../../login/'); return; }
  if (!usuario || usuario.tipo !== 'organizador') { location.replace('../../../participante/'); return; }

  const nome = usuario.nome || 'Organizador';
  const email = (usuario.email || '').toLowerCase();
  const identificacao = String(usuario.identificacao || usuario.siape || '').toLowerCase();
  $('nomeTopo').textContent = nome;
  $('saudacao').textContent = `Olá, ${nome.split(' ')[0]}!`;

  const meusEventos = ler('seacEventosDetalhes').filter(e => {
    const donos = [e.organizador, e.organizadorEmail, e.criadoPor, e.emailOrganizador]
      .filter(Boolean).map(v => String(v).toLowerCase());
    return donos.includes(nome.toLowerCase()) || (email && donos.includes(email)) || (identificacao && donos.includes(identificacao));
  });
  const seletor = $('seletorEvento');
  meusEventos.forEach(evento => {
    const op = document.createElement('option');
    op.value = evento.id;
    op.textContent = evento.nome || 'Evento sem nome';
    seletor.append(op);
  });

  const corpo = $('corpoInscritos');
  const inscricoes = () => ler('seacInscricoes');
  const salvarInscricoes = lista => localStorage.setItem('seacInscricoes', JSON.stringify(lista));
  const texto = valor => valor === undefined || valor === null || valor === '' ? '—' : String(valor);

  function renderizar() {
    corpo.replaceChildren();
    const evento = meusEventos.find(e => e.id === seletor.value);
    if (!evento) {
      $('semInscritos').hidden = false;
      $('semInscritos').textContent = meusEventos.length ? 'Selecione um evento para visualizar os inscritos.' : 'Você ainda não possui eventos cadastrados.';
      $('totalInscritos').textContent = '0'; $('totalVagas').textContent = '—'; $('totalPresencas').textContent = '0';
      return;
    }
    const lista = inscricoes().filter(i => i.eventoId === evento.id);
    const presentes = lista.filter(i => i.presente === true).length;
    $('totalInscritos').textContent = lista.length;
    $('totalVagas').textContent = texto(evento.vagas);
    $('totalPresencas').textContent = presentes;
    $('semInscritos').hidden = lista.length > 0;
    $('semInscritos').textContent = 'Ainda não há participantes inscritos neste evento.';
    lista.forEach((inscricao, indice) => {
      const tr = document.createElement('tr');
      const tdNome = document.createElement('td'); tdNome.textContent = texto(inscricao.usuario || inscricao.nome);
      const tdId = document.createElement('td'); tdId.textContent = texto(inscricao.usuarioId || inscricao.identificacao);
      const tdEmail = document.createElement('td');
      if (inscricao.usuarioEmail || inscricao.email) {
        const link = document.createElement('a'); link.href = `mailto:${inscricao.usuarioEmail || inscricao.email}`;
        link.textContent = inscricao.usuarioEmail || inscricao.email; link.style.textDecoration = 'underline'; tdEmail.append(link);
      } else tdEmail.textContent = '—';
      const tdPresenca = document.createElement('td');
      const botao = document.createElement('button');
      botao.type = 'button'; botao.className = `presenca ${inscricao.presente ? '' : 'nao'}`;
      botao.textContent = inscricao.presente ? 'VEIO' : 'VEIO?';
      botao.setAttribute('aria-pressed', String(!!inscricao.presente));
      botao.addEventListener('click', () => {
        const atual = inscricoes();
        const alvo = atual.filter(i => i.eventoId === evento.id)[indice];
        if (!alvo) return;
        alvo.presente = !alvo.presente;
        salvarInscricoes(atual);
        renderizar();
        $('mensagem').textContent = alvo.presente ? 'Presença confirmada.' : 'Presença removida.';
      });
      tdPresenca.append(botao); tr.append(tdNome, tdId, tdEmail, tdPresenca); corpo.append(tr);
    });
  }
  seletor.addEventListener('change', renderizar);
  if (meusEventos.length) seletor.value = meusEventos[0].id;
  else seletor.disabled = true;
  renderizar();
})();