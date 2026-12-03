
(() => {
  const base = location.pathname.includes('/perfil/') ? '../../' : '../';
  const textoSessao = sessionStorage.getItem('seacUsuarioLogado');
  if (!textoSessao) { location.replace(`${base}login/`); return; }
  let usuario;
  try { usuario = JSON.parse(textoSessao); } catch { location.replace(`${base}login/`); return; }
  const tipo = document.body.dataset.tipo;
  if (usuario.tipo !== tipo) { location.replace(`${base}${usuario.tipo === 'organizador' ? 'organizador/' : 'participante/'}`); return; }

  const $ = id => document.getElementById(id);
  const nome = usuario.nome || 'Usuário SEAC';
  const email = usuario.email || 'Não informado';
  const identificacao = usuario.identificacao || 'Não informado';
  const nomeTopo = $('nomeTopo');
  if (nomeTopo) nomeTopo.textContent = nome;
  $('tipoTopo').textContent = tipo === 'organizador' ? 'Organizador' : 'Participante';
  $('saudacao').textContent = `Olá, ${nome.split(' ')[0]}!`;
  $('subtitulo').textContent = tipo === 'organizador' ? 'Organizador' : 'Participante';
  $('nomeCompleto').textContent = nome;
  $('email').textContent = email;
  $('identificacaoLabel').textContent = tipo === 'organizador' ? 'SIAPE' : 'MATRÍCULA';
  $('identificacao').textContent = identificacao;
  $('perfilTipo').textContent = tipo === 'organizador' ? 'Organizador' : 'Participante';

  const eventos = JSON.parse(localStorage.getItem('seacEventosDetalhes') || '[]');
  const inscricoes = JSON.parse(localStorage.getItem('seacInscricoes') || '[]');
  const listaEventos = $('listaEventos');
  const listaCertificados = $('listaCertificados');
  const chaveUsuario = [nome, email, identificacao].filter(Boolean).map(v => v.toLowerCase());

  const criarItem = (evento, subtitulo, acoes = []) => {
    const item = document.createElement('article'); item.className = 'item';
    const icone = document.createElement('div'); icone.className = 'icone-item'; icone.textContent = '♧';
    const info = document.createElement('div'); info.className = 'item-info';
    const titulo = document.createElement('strong'); titulo.textContent = evento.nome || 'Evento';
    const detalhe = document.createElement('span'); detalhe.textContent = subtitulo;
    info.append(titulo, detalhe); item.append(icone, info);
    if (acoes.length) { const area = document.createElement('div'); area.className = 'acoes'; acoes.forEach(a => area.append(a)); item.append(area); }
    return item;
  };
  const botao = (texto, classe, acao) => { const b = document.createElement('button'); b.className = `pill ${classe||''}`; b.type='button'; b.textContent=texto; b.addEventListener('click', acao); return b; };

  let meusEventos = [];
  if (tipo === 'participante') {
    const ids = new Set(inscricoes.filter(i => chaveUsuario.includes(String(i.usuario || '').toLowerCase()) || i.usuarioId === identificacao || i.usuarioEmail === email).map(i => i.eventoId));
    meusEventos = eventos.filter(e => ids.has(e.id));
    $('tituloEventos').textContent = 'Meus Eventos';
    $('tituloCertificados').textContent = 'Meus Certificados';
    if (meusEventos.length) meusEventos.forEach(e => {
      const data = e.data || 'Data não informada';
      const card = criarItem(e, `${data} - ${e.tipo || 'Evento'}`);
      const abrirDetalhes = () => { location.href = `${base}participante/detalhes.html?id=${encodeURIComponent(e.id)}`; };
      card.tabIndex = 0;
      card.addEventListener('click', abrirDetalhes);
      card.addEventListener('keydown', event => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          abrirDetalhes();
        }
      });
      listaEventos.append(card);
    }); else listaEventos.innerHTML = '<p class="vazio">Você ainda não possui inscrições em eventos.</p>';
  } else {
    meusEventos = eventos.filter(e => {
      const dono = [e.organizador, e.organizadorEmail, e.criadoPor, e.emailOrganizador].filter(Boolean).map(v => String(v).toLowerCase());
      return dono.includes(nome.toLowerCase()) || dono.includes(email.toLowerCase()) || dono.includes(identificacao.toLowerCase());
    });
    $('tituloEventos').textContent = 'Eventos Criados';
    $('tituloCertificados').textContent = 'Certificados Criados';
    if (meusEventos.length) meusEventos.forEach(e => {
      const listaInscritos = inscricoes.filter(i => i.eventoId === e.id);
      const inscritosBtn = botao('Inscritos', '', () => {
        const nomes = listaInscritos.map(i => i.usuario || i.usuarioEmail || i.usuarioId).filter(Boolean);
        alert(nomes.length ? `Inscritos em ${e.nome}:\n\n${nomes.join('\n')}` : 'Ainda não há participantes inscritos neste evento.');
      });
      const removerBtn = botao('Remover', 'perigo', () => {
        if (!confirm(`Deseja remover o evento "${e.nome}"?`)) return;
        const atualizados = JSON.parse(localStorage.getItem('seacEventosDetalhes') || '[]').filter(x => x.id !== e.id);
        localStorage.setItem('seacEventosDetalhes', JSON.stringify(atualizados));
        location.reload();
      });
      const card = criarItem(e, `${e.data || 'Data não informada'} - ${e.tipo || 'Evento'}`, [inscritosBtn, removerBtn]);
      listaEventos.append(card);
    }); else listaEventos.innerHTML = '<p class="vazio">Você ainda não criou eventos.</p>';
  }

  const certificados = JSON.parse(localStorage.getItem('seacCertificados') || '[]')
    .filter(c => tipo === 'participante'
      ? (c.usuarioEmail === email || c.usuario === nome || c.identificacao === identificacao)
      : (c.organizadorEmail === email || c.organizador === nome));
  if (certificados.length) certificados.forEach(c => {
    const a = document.createElement('a'); a.className='pill'; a.textContent='Baixar';
    a.href = c.dataUrl || '#'; a.download = c.nomeArquivo || `certificado-${c.eventoNome || 'seac'}.html`;
    const card = criarItem({nome:c.eventoNome || 'Certificado'}, `${c.horas || '—'} horas - ${c.dataEmissao || 'Data de emissão não informada'}`, [a]);
    listaCertificados.append(card);
  }); else listaCertificados.innerHTML = '<p class="vazio">Nenhum certificado disponível no momento.</p>';

  $('sair').addEventListener('click', () => { sessionStorage.removeItem('seacUsuarioLogado'); location.href=`${base}login/`; });
})();
