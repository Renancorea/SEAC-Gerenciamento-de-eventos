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
    const op = document.createElement('option'); op.value = evento.id; op.textContent = evento.nome || 'Evento sem nome'; seletor.append(op);
  });
  const dataHoje = () => new Date().toLocaleDateString('pt-BR');
  const escapar = valor => String(valor ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const dataBonita = valor => {
    if (!valor) return 'Data não informada';
    const d = new Date(`${valor}T12:00:00`);
    return Number.isNaN(d.getTime()) ? valor : d.toLocaleDateString('pt-BR');
  };
  let selecionado = null;
  function renderizar() {
    selecionado = meusEventos.find(e => e.id === seletor.value) || null;
    const lista = selecionado ? ler('seacInscricoes').filter(i => i.eventoId === selecionado.id && i.presente === true) : [];
    const horas = selecionado ? (selecionado.cargaHoraria || selecionado.horas || 'Não informada') : 'Não informada';
    $('dataEvento').textContent = selecionado ? dataBonita(selecionado.data) : '—/—/—';
    $('participantes').textContent = lista.length;
    $('cargaHoraria').textContent = typeof horas === 'number' ? `${horas} horas` : horas;
    $('eventoPreview').textContent = selecionado?.nome || 'Nome do seu evento';
    $('horasPreview').textContent = typeof horas === 'number' ? `${horas} horas` : horas;
    $('emissaoPreview').textContent = dataHoje();
    $('nomePreview').textContent = lista[0]?.usuario || lista[0]?.nome || 'Nome do Participante';
    $('codigoPreview').textContent = selecionado ? `IFCE-SEAC-${String(selecionado.id).slice(-6).toUpperCase()}` : 'IFCE-SEAC-XXXX';
    $('gerar').disabled = !selecionado || lista.length === 0;
    $('mensagem').textContent = selecionado ? (lista.length ? `${lista.length} participante(s) com presença confirmada poderão receber certificado.` : 'Nenhuma presença confirmada para este evento. Marque as presenças na tela Gerenciar Inscritos.') : 'Cadastre um evento para começar.';
  }
  function documentoCertificado(participante, evento, codigo, dataEmissao) {
    const carga = evento.cargaHoraria || evento.horas || 'Não informada';
    return `<!doctype html><html lang="pt-BR"><meta charset="utf-8"><title>Certificado - ${escapar(evento.nome)}</title><style>
    @page{size:A4 landscape;margin:12mm}*{box-sizing:border-box}body{font-family:Georgia,serif;color:#193b24;background:#fff;margin:0}.cert{height:180mm;border:3px double #83b735;padding:22mm 25mm;text-align:center;display:flex;flex-direction:column;justify-content:center}.marca{font: bold 17px Arial,sans-serif;letter-spacing:3px;color:#668d36}.instituicao{font:13px Arial,sans-serif;text-transform:uppercase;margin:18px 0 30px}.texto{font:16px Arial,sans-serif;color:#51463e}.nome{font-size:32px;font-weight:bold;margin:20px 0}.evento{font-size:23px;font-weight:bold;margin:18px 0}.codigo{font:12px Arial,sans-serif;border-top:1px solid #c7d58f;padding-top:15px;margin-top:25px;color:#51463e}</style><body><section class="cert"><div class="marca">SEAC · IFCE CAMPUS CEDRO</div><div class="instituicao">Instituto Federal de Educação, Ciência e Tecnologia do Ceará</div><div class="texto">Certifica que</div><div class="nome">${escapar(participante.usuario || participante.nome || 'Participante')}</div><div class="texto">participou do evento</div><div class="evento">${escapar(evento.nome)}</div><div class="texto">com carga horária de ${escapar(carga)} ${typeof carga === 'number' ? 'horas' : ''}</div><div class="codigo">Código de verificação: ${escapar(codigo)}<br>Emitido em ${escapar(dataEmissao)}</div></section></body></html>`;
  }
  $('gerar').addEventListener('click', () => {
    if (!selecionado) return;
    const presentes = ler('seacInscricoes').filter(i => i.eventoId === selecionado.id && i.presente === true);
    if (!presentes.length) return;
    const emissao = dataHoje();
    const certificados = ler('seacCertificados');
    const paginas = presentes.map((p, indice) => {
      const codigo = `IFCE-SEAC-${String(selecionado.id).slice(-5).toUpperCase()}-${String(indice+1).padStart(3,'0')}`;
      const html = documentoCertificado(p, selecionado, codigo, emissao);
      const url = `data:text/html;charset=utf-8,${encodeURIComponent(html)}`;
      const registro = {
        usuario: p.usuario || p.nome || '',
        usuarioEmail: p.usuarioEmail || p.email || '',
        identificacao: p.usuarioId || p.identificacao || '',
        organizador: nome, organizadorEmail: email,
        eventoId: selecionado.id, eventoNome: selecionado.nome,
        horas: selecionado.cargaHoraria || selecionado.horas || 'Não informada',
        dataEmissao: emissao, codigo, nomeArquivo: `certificado-${codigo}.html`, dataUrl: url
      };
      const existente = certificados.findIndex(c => c.eventoId === registro.eventoId && c.codigo === codigo);
      if (existente >= 0) certificados[existente] = registro; else certificados.push(registro);
      return html;
    });
    localStorage.setItem('seacCertificados', JSON.stringify(certificados));
    const paginaLote = `<!doctype html><html lang="pt-BR"><meta charset="utf-8"><title>Certificados - ${escapar(selecionado.nome)}</title><style>@page{size:A4 landscape;margin:0}.folha{page-break-after:always}.folha:last-child{page-break-after:auto}@media screen{body{background:#ddd}.folha{margin:18px auto;max-width:1100px;background:white;box-shadow:0 2px 10px #0003}}${''}</style><body>${paginas.map((html,i)=>`<div class="folha">${html.replace(/<!doctype html>|<html lang="pt-BR">|<meta charset="utf-8">|<title>.*?<\/title>|<body>|<\/body>|<\/html>/gs,'')}</div>`).join('')}<script>window.onload=()=>setTimeout(()=>window.print(),500)<\/script></body></html>`;
    const janela = window.open('', '_blank');
    if (!janela) { $('mensagem').textContent = 'Permita pop-ups para abrir os certificados e imprimir/salvar em PDF.'; return; }
    janela.document.open(); janela.document.write(paginaLote); janela.document.close();
    $('mensagem').textContent = `${presentes.length} certificado(s) preparado(s). Na janela aberta, escolha imprimir ou salvar como PDF.`;
  });
  seletor.addEventListener('change', renderizar);
  if (meusEventos.length) seletor.value = meusEventos[0].id; else seletor.disabled = true;
  renderizar();
})();