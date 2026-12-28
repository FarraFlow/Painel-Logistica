/* =====================================================================
   MANUAL do painel de teste. So texto: nada aqui grava nem consulta dados.
   Este arquivo e publico no site: nao escreva senhas, telefones, enderecos
   de planilha nem dados de cliente.
   Para mudar um topico, edite o texto em TOPICOS.
     p: paragrafo   n: passos numerados   l: lista   a: atencao
   ===================================================================== */
const MANUAL = (() => {
  const TOPICOS = [
    ['Comece por aqui', [
      ['Como tudo se encaixa', [
        ['l', ['**Planilha de rotas:** é onde as rotas são montadas e publicadas.', '**Painel:** é o espelho da planilha. O plantonista acompanha o dia e resolve imprevistos quando está sem acesso a ela.', '**App do freteiro:** cada equipe vê só a própria rota, por um link, e dá baixa nas paradas.']],
        ['a', 'A planilha sempre prevalece. O que foi mudado no painel pode ser desfeito por uma nova publicação. Veja "A planilha foi publicada de novo".'],
      ]],
      ['Rotina do dia, passo a passo', [
        ['n', ['Publique as rotas pela planilha.', 'Em **Barris**, preencha o número dos barris que faltam.', 'Em **Acompanhamento**, toque em **Enviar Rota** e mande o link para cada equipe. Pode ser na véspera: ele só abre às 7h do dia da rota.', 'Informe o **Início** de cada rota em **Início e Término**.', 'Acompanhe as baixas e os avisos em vermelho. Resolva o que aparecer em **Para decidir**.', 'Quando a equipe voltar, informe o **Término**. O link do freteiro fecha.']],
      ]],
      ['Troca de semana', [
        ['n', ['Na planilha de rotas, rode a macro **LimparPainelTeste** antes da primeira publicação da semana.', 'Publique as rotas da semana nova.', 'Envie os pedidos para a aba Barris.']],
        ['l', ['**Sai:** rotas, contatos, equipamentos, pedidos e números de barril da semana anterior.', '**Fica:** histórico, fotos, encaixes, usuários, produtos e os pedidos com entrega de hoje em diante, com os barris deles.', '**Barris:** ficam livres para um pedido novo. Se o barril ainda está com o cliente, o controle é no Beer Sales.', '**Recolha na semana nova:** o app do freteiro continua mostrando o número do barril.']],
      ]],
      ['Para que serve cada aba', [
        ['l', ['**Rotas:** as rotas do dia para consulta, na visão Detalhada ou Geral. As mudanças feitas no Acompanhamento aparecem aqui. **Agora** é a previsão atual de chegada; depois da baixa, mostra a hora em que a parada foi feita.', '**Barris:** número dos barris de cada pedido.', '**Vendedor:** pedidos de um vendedor, com a mensagem pronta para o cliente.', '**Acompanhamento:** o dia em andamento. É onde o plantonista trabalha.', '**Encaixes:** pedidos que entraram depois das rotas prontas.', '**Histórico:** o que já foi feito, os barris que voltaram lacrados e as alterações de cada dia.']],
        ['p', 'Os botões dos dias, no topo, valem para todas as abas, menos Histórico e Manual.'],
        ['p', 'No Acompanhamento, as rotas começam recolhidas. Toque no número da rota para abrir, ou em **Expandir todas**. No celular, os botões da rota só aparecem com ela aberta.'],
      ]],
      ['Entrar no painel', [
        ['p', 'Use o seu nome e a senha de 4 números. O acesso não vence. O seu nome fica registrado em tudo o que você alterar.'],
        ['l', ['Depois de 5 senhas erradas seguidas, o nome fica bloqueado por 30 minutos.', 'Para acesso novo ou senha esquecida, fale com o administrador.']],
      ]],
    ]],
    ['Acompanhar as rotas', [
      ['Enviar a rota para o freteiro', [
        ['n', ['Em **Acompanhamento**, toque em **Enviar Rota**.', 'Toque em **Abrir WhatsApp** ou **Copiar mensagem** e mande para a equipe. É a única mensagem de WhatsApp para o freteiro: as outras do painel são para o comercial.']],
        ['l', ['O link vale só para aquela rota e aquele dia. Não precisa de senha.', 'Se a rota mudar, não precisa mandar outro link: o app atualiza sozinho em até 1 minuto.']],
      ]],
      ['Início, término e validade do link', [
        ['l', ['O link abre às **7h do dia da rota**. Pode ser enviado na véspera: antes disso, o freteiro vê só o aviso do horário.', '**Início:** quando a equipe saiu.', '**Término:** quando voltou. Ao salvar, o link do freteiro fecha.', 'Sem término, o link fecha à **meia-noite** do dia da rota.', '**Reabrir rota** libera o mesmo link de novo, até a meia-noite do dia em que foi reaberta.', 'Se a rota encerrada receber um socorro ou um encaixe, ela reabre sozinha.']],
        ['a', 'Se a equipe ainda estiver na rua depois da meia-noite, toque em Reabrir rota para ela continuar.'],
      ]],
      ['Entender os horários', [
        ['l', ['**A partir:** o horário a partir do qual o cliente recebe.', '**Previsto:** o horário calculado na planilha.', '**Agora:** a previsão atual de chegada. Veja o tópico seguinte.', '**Conclusão** ou **Tentativa:** a hora em que a baixa foi dada.', '**Evento:** a hora do evento. Com data junto, o evento é em outro dia.']],
      ]],
      ['Como a previsão de chegada é calculada', [
        ['p', 'É o horário da coluna **Agora**. O app não rastreia o carro: a conta parte da hora da última baixa.'],
        ['n', ['**Próxima parada:** hora da última baixa + tempo de trajeto até ela.', '**Paradas seguintes:** chegada na parada anterior + tempo de atendimento + trajeto até a próxima. E assim por diante, na ordem da rota.', '**Volta à sede:** saída da última parada + trajeto até a sede.']],
        ['p', '**Tempo de atendimento usado na conta:** montagem e recolha 30 minutos, entrega 15 minutos, recarga ou descarga na sede 20 minutos, buscar a carga de um carro quebrado 30 minutos.'],
        ['p', '**Exemplo:** baixa às 10:00 e 25 minutos até uma montagem. Chega às 10:25 e termina às 10:55. Com mais 20 minutos de trajeto, chega na parada seguinte às 11:15.'],
        ['l', ['**Antes da primeira baixa:** a conta parte da sede, no **Início** informado. Sem o Início, vale o horário da planilha.', '**Quando recalcula:** a cada baixa e quando a rota muda (nova ordem, encaixe, carro quebrado, parada adiada).', '**Atrasou sem dar baixa:** quando a hora prevista passa, a próxima parada e as seguintes são empurradas junto com o relógio.', '**Trajeto:** usa o trânsito consultado no momento do cálculo. Se a consulta falhar, usa uma estimativa pelos horários da planilha.', '**A partir:** a conta não espera esse horário. Se a chegada for antes, aparece um aviso.']],
        ['a', 'A previsão depende da baixa na hora certa. Se o freteiro deixar para dar baixa depois, os horários seguintes ficam errados.'],
      ]],
      ['Ver o pedido e falar com o cliente', [
        ['p', 'Abra a rota e toque no **número do pedido**. Abre o detalhe com endereço, equipamentos, barris, telefone e a **OBS Pedido**. Use **Ligar** ou **WhatsApp** direto dali.'],
        ['a', 'Os avisos de dedicada, pagamento no dia e barril consignado são lidos da OBS Pedido. Se não estiver escrito lá, o aviso não aparece.'],
      ]],
      ['Dar baixa pelo painel', [
        ['p', 'O normal é o freteiro dar a baixa. Use o painel quando ele não conseguir.'],
        ['n', ['Abra a rota e, na parada, toque em **Fechar pedido**.', 'Escolha **Concluída** ou **Não realizada** e informe o motivo, se for o caso.', 'Se a equipe terminou antes, corrija a **Hora**.', 'Se recebeu a foto, use **Incluir foto**.', 'Toque em **Salvar**.']],
        ['l', ['**A equipe foi até o local?** Em uma parada não realizada, responda **Não** se ela caiu antes de a equipe chegar. A previsão das seguintes sai do último lugar visitado.', '**Mudar hora:** corrige a hora de uma parada já fechada e refaz a previsão. Só dá para fazer pelo painel, e fica registrado quem mudou.', '**Incluir foto:** serve também para parada já fechada, até o limite de 2 fotos.', '**Errou?** Toque em **Reabrir pedido** e dê a baixa de novo.']],
      ]],
    ]],
    ['Quando algo muda na rua', [
      ['Mudar a ordem das paradas', [
        ['n', ['Toque em **Reordenar**.', 'Use as setas para subir ou descer as paradas pendentes.', 'Confira o efeito nos horários e toque em **Salvar**.', 'Mande a mensagem que aparece no grupo do comercial. A equipe vê a nova ordem no app.']],
        ['p', 'Só uma pessoa por vez altera cada rota. Se outra estiver mexendo, o painel mostra o nome dela.'],
      ]],
      ['Freteiro ou ajudante não apareceu', [
        ['n', ['Na rota, toque em **Trocar equipe**.', 'Escolha ou digite o freteiro e o ajudante. O painel avisa se a pessoa já está em outra rota.', 'Toque em **Salvar** e depois em **Enviar Rota**, para mandar o link a quem entrou. O link é o mesmo de antes.']],
        ['p', 'A troca vale só para aquela rota, naquele dia. Se a planilha for publicada com outros nomes, vale a planilha.'],
      ]],
      ['Troca de equipamento', [
        ['p', 'Na montagem e na entrega, o freteiro registra a troca no app. O plantonista também pode, pelo painel.'],
        ['n', ['Abra a rota e, na parada, toque em **Alterações**, na opção **Equipamentos**. Em um encaixe, a opção se chama **Trocar equipamento**.', 'Escolha o **Equipamento**: chopeira, extratora, cilindro ou barril.', 'Confira o **Nº que sai**. Se houver mais de um, escolha. Se o pedido não tiver o número, o campo fica em branco para digitar. **Outro número** serve quando o equipamento no local é diferente do previsto.', 'Digite o **Nº que entra** e escolha o motivo.', 'Para mais de um, toque em **Trocar mais um equipamento**. Depois, **Salvar**.']],
        ['l', ['**Equipamento será reaproveitado no pedido nº...:** o que entrou estava previsto para uma parada seguinte da mesma rota. Dá para salvar assim mesmo, e a outra parada passa a mostrar que o equipamento já foi usado.', '**Onde ver:** a parada mostra **Equipamento trocado**. Toque para abrir os detalhes. Fica também no Histórico.', '**Recolha:** já aparece com o número novo.', '**App do freteiro:** mostra a mesma etiqueta **Equipamento trocado**, que abre os detalhes, mesmo quando a troca é feita pelo painel, para ele não se guiar pelo número da comanda impressa.', '**Errou?** Abra os detalhes e toque em **Desfazer**, no painel ou no app. No app, precisa de sinal e só vale para o que foi registrado naquele dia. Fica em **Alterações do dia**, com o nome de quem desfez.']],
        ['a', 'A troca não altera a planilha, a aba Barris nem o Beer Sales. Se o barril já estiver alocado, corrija lá também.'],
      ]],
      ['Cliente levou o equipamento para outro endereço', [
        ['p', 'Muda só o endereço da recolha, e só pelo painel. Pode ser feito já na parada da montagem ou da entrega, assim que o cliente avisar, ou na própria recolha.'],
        ['n', ['Na parada, toque em **Alterações** e escolha **Endereço da recolha**. Na própria recolha, a opção se chama só **Endereço**.', 'Preencha rua e número, bairro e cidade. O complemento é opcional.', 'Toque em **Salvar**.']],
        ['l', ['**App do freteiro:** a recolha mostra o endereço novo com o aviso **End. alterado**, que aparece mesmo com a parada recolhida. O mapa e a previsão de chegada também usam o novo.', '**Onde ver:** toque em **End. alterado**, na parada, para ver o endereço antigo, o novo e quem mudou, ou para **Desfazer**. Fica também no Histórico, em **Trocas e avarias**.', '**Conferir endereço da recolha:** aparece se a planilha trouxer um endereço diferente depois da mudança. Nesse caso, vale o da planilha.']],
      ]],
      ['Equipamento avariado na recolha', [
        ['p', 'Na recolha não há troca. Se algum equipamento voltar com problema, toque em **Informar avaria**, escolha o equipamento e o problema. A parada mostra **Equipamento com avaria**. Toque para ver o detalhe.'],
        ['l', ['**No app:** o botão aparece depois de tocar em **Concluir recolha**.', '**No painel:** na parada, toque em **Alterações**.']],
      ]],
      ['Carro quebrou', [
        ['n', ['Na rota do carro parado, toque em **Carro quebrou**.', 'As paradas pendentes ficam à esquerda e as outras rotas ao lado.', 'Em cada parada, toque no número da rota que vai assumir, ou arraste para a posição. **Outro dia** adia a parada.', 'Se precisar, marque **Passar na sede antes para descarregar**.', 'Confira os horários e toque em **Salvar**. Só salva com todas as paradas distribuídas.', 'Mande as mensagens que aparecem no grupo do comercial, uma para cada rota que mudou. Os pedidos que vieram do carro parado saem marcados com **NOVO**. As equipes veem a mudança no app.']],
        ['p', 'Nada vem escolhido: a distribuição é sua. Quem assume entrega ou montagem passa antes no carro parado para pegar a carga, e o horário já conta isso.'],
      ]],
      ['Parada não realizada: refazer ou adiar', [
        ['p', 'Quando a equipe marca **Não realizada**, a parada aparece em **Para decidir**, no topo do Acompanhamento.'],
        ['n', ['Toque em **Resolver**.', 'No topo do quadro, escolha o **Dia da rota**. Aparecem o próprio dia e os próximos já publicados.', 'Toque no número da rota ou arraste a parada para a posição desejada.', 'Confira os horários e toque em **Salvar**.', 'Mande a mensagem que aparece no grupo do comercial. Ela diz o que mudou, com o dia ou a rota de antes e a de agora.']],
        ['p', 'Para passar uma parada para outra rota ou outro dia antes de a equipe tentar, toque em **Reordenar** e depois em **Mudar rota ou dia**, na parada. No topo do quadro, escolha o mesmo dia para trocar só a rota.'],
        ['l', ['**Escolher depois:** a parada fica em **Para decidir** no dia escolhido.', '**Dia sem rota publicada:** a parada espera na fila daquele dia até as rotas saírem.']],
      ]],
      ['Encaixar um pedido novo', [
        ['n', ['Em **Encaixes**, escolha a data em **Pedidos com evento em**. Aparecem os pedidos do site que não estão em nenhuma rota.', 'Se o pedido veio pelo grupo, use **Colar mensagem** com o texto completo do pedido.', 'Em **Completar dados**, confira os produtos e preencha os números da chopeira, extratora, cilindro e barris.', 'Toque em **Ver nas rotas**, escolha a rota e a posição e toque em **Salvar**.', 'Mande a mensagem no grupo do comercial: ela já traz a confirmação do encaixe e a nova ordem da rota.']],
        ['l', ['Aparecem as rotas de hoje até a data do evento. O normal é montar no dia; para antecipar, troque o dia no topo do quadro.', 'Se não der para atender, toque em **Não dá** e informe o motivo.', '**Ainda não sabe os equipamentos?** Encaixe assim mesmo. Quando souber, abra a parada em **Acompanhamento**, toque em **Alterações** e em **Informar equipamentos**. Preencha chopeira, extratora, cilindro e barris e toque em **Salvar**. Dá para completar aos poucos. O app do freteiro e a recolha passam a mostrar os números.', '**Falta informar equipamentos:** aparece na parada do encaixe enquanto faltar o número de algum equipamento do pedido. Toque nele para preencher. Com a rota recolhida, o aviso é **encaixe sem equipamentos**.', '**Desfazer:** na parada, em Acompanhamento, toque em **Desfazer encaixe** e confirme. O pedido volta para a aba Encaixes, onde também dá para desfazer. Se a parada já tem baixa, reabra o pedido antes.', '**Etiqueta Encaixe:** marca, em Acompanhamento, os pedidos que entraram pelo painel.', 'A recolha do pedido encaixado aparece em Encaixes na data dela.']],
        ['a', 'O número de barril digitado no encaixe não vai para a aba Barris. Passe o encaixe para a planilha assim que puder.'],
      ]],
      ['A planilha foi publicada de novo', [
        ['l', ['**Paradas ou ordem mudaram na planilha:** todas as rotas daquele dia voltam a ser as da planilha. Reordenação e carro quebrado feitos no painel se perdem.', '**Só mudou endereço, horário ou motorista:** entra o dado novo, e a ordem do painel fica.', '**Baixas, fotos e motivos:** nunca se perdem.', '**Parada adiada:** se o pedido vier na planilha do novo dia, vale a rota da planilha.', '**Troca de equipe:** continua, a não ser que a planilha traga outros nomes.', '**Encaixe:** continua na rota até o pedido vir pela planilha. Aí vale a planilha. Se já teve baixa e vier em outro dia, fica nos dois dias com um aviso em vermelho.']],
        ['a', 'Se a mudança feita no painel precisa valer, passe para a planilha antes de publicar.'],
      ]],
    ]],
    ['App do freteiro', [
      ['Como o freteiro usa', [
        ['n', ['Abra o link recebido e escolha o seu nome.', 'Toque em **Abrir mapa da rota** para navegar.', 'As paradas começam recolhidas: toque na parada para abrir e veja equipamentos, contato e **OBS Pedido**.', 'Ao terminar, toque em **Concluir**, tire a foto se for montagem e toque em **Salvar**.', 'Se não der, toque em **Não realizada** e escolha o motivo.']],
        ['l', ['A foto é obrigatória só na montagem. Na entrega e na recolha é opcional. Pode ser tirada na hora ou escolhida na **Galeria**. São até **2 fotos** por parada.', 'Em **WhatsApp**, há mensagens prontas: a caminho, no local, vamos atrasar e outras.', 'Trocou algum equipamento? Use **Trocar equipamento**. Na recolha, toque em **Concluir recolha** e use **Informar avaria**.', 'Tocou errado? Use **Reabrir pedido**.', 'Se a rota mudar, aparece **Rota alterada**, com a próxima parada.', 'Fora do horário, o app mostra só o aviso: a rota abre às 7h do dia ou já foi encerrada.']],
      ]],
      ['Sem sinal', [
        ['p', 'Com a página já aberta, o freteiro pode dar baixa sem internet. Fica **Aguardando sinal** e é enviada quando o sinal voltar, com a hora em que ele salvou.'],
        ['a', 'Não feche a página enquanto houver baixa aguardando sinal.'],
      ]],
      ['Recolha: barril que voltou lacrado', [
        ['p', 'Depois de tocar em **Concluir recolha**, o freteiro usa **Informar barril lacrado**, marca quais voltaram fechados e informa o número, se faltar. É opcional, menos em pedido consignado: nesse caso, só salva depois de responder, nem que seja **Nenhum**.'],
        ['p', 'O comercial e o estoque veem em **Histórico**, na opção **Barris lacrados**.'],
      ]],
    ]],
    ['Outras abas', [
      ['Preencher o número dos barris', [
        ['n', ['Em **Barris**, veja os **Pendentes** ou busque pelo pedido ou cliente.', 'Digite o número de cada barril.', 'Toque em **Salvar este pedido** ou em **Salvar tudo**.']],
        ['p', 'Os números continuam salvos quando a planilha é publicada de novo. Na troca de semana, saem os dos pedidos já entregues. Se o item do pedido mudar, aparece para conferir.'],
        ['a', 'Ao trocar um número já salvo, corrija também no Beer Sales se o barril já estiver alocado lá.'],
      ]],
      ['Avisar o cliente pelo vendedor', [
        ['n', ['Em **Vendedor**, escolha o nome.', 'No pedido, toque em **WhatsApp** ou **Copiar mensagem**.']],
        ['p', 'A mensagem já traz a janela de horário e, quando há chopeira, as recomendações de uso.'],
      ]],
      ['Consultar o que já foi feito', [
        ['p', 'O **Histórico** guarda as baixas dos últimos 60 dias, com hora, responsável, motivo e foto. Busque por pedido, cliente, vendedor ou equipe. Limpar o painel não apaga o histórico.'],
        ['l', ['**Histórico das rotas:** tudo o que foi concluído ou não realizado.', '**Barris lacrados:** recolhas em que algum barril voltou fechado.', '**Trocas e avarias:** equipamentos trocados na rua e avarias vistas na recolha e endereços de recolha alterados.', '**Alterações do dia:** o que foi mudado no painel, com nome e horário de quem fez.']],
        ['p', 'Em todas as opções, escolha o **Dia da rota** ou toque em **Todos os dias**.'],
      ]],
    ]],
  ];
  const abertos = new Set();
  const txt = (t) => esc(t).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>');
  const bloco = ([k, v]) => k === 'n' ? `<ol>${v.map((x) => `<li>${txt(x)}</li>`).join('')}</ol>` : k === 'l' ? `<ul>${v.map((x) => `<li>${txt(x)}</li>`).join('')}</ul>` : k === 'a' ? `<p class="mn-a"><b>Atenção:</b> ${txt(v)}</p>` : `<p>${txt(v)}</p>`;
  const st = document.createElement('style');
  st.textContent = `
  .mn{font-size:14px;line-height:1.5;color:var(--ink)}.mn h2{font-family:'Bricolage Grotesque',sans-serif;font-size:18px;margin:22px 0 8px}.mn h2:first-of-type{margin-top:4px}
  .mn details{background:var(--card);border:1px solid var(--line-strong);border-radius:12px;margin-bottom:8px;overflow:hidden}.mn summary{list-style:none;cursor:pointer;display:flex;align-items:center;justify-content:space-between;gap:12px;min-height:46px;padding:8px 14px;font-weight:600;font-size:14.5px}.mn summary::-webkit-details-marker{display:none}
  .mn summary::after{content:'';flex:none;width:8px;height:8px;margin-top:-4px;border-right:2px solid var(--amber-deep);border-bottom:2px solid var(--amber-deep);transform:rotate(45deg)}.mn details[open]>summary::after{transform:rotate(225deg);margin-top:4px}.mn summary:hover{background:var(--paper-2)}.mn summary:focus-visible{outline:2px solid var(--amber);outline-offset:-2px}
  .mn details>div{padding:2px 16px 14px;max-width:68ch}.mn p{margin:8px 0 0}.mn ol,.mn ul{margin:8px 0 0;padding-left:22px}.mn li{margin:5px 0}.mn li::marker{color:var(--amber-deep);font-weight:700}.mn .mn-a{background:#F9E9C8;color:#5E3A06;border-radius:9px;padding:9px 12px;margin-top:11px}`;
  document.head.appendChild(st);
  document.addEventListener('toggle', (e) => { const k = e.target.dataset && e.target.dataset.mn; if (k) e.target.open ? abertos.add(k) : abertos.delete(k); }, true);
  return { tela: () => `<div class="mn"><div class="day-meta"><span class="title">Manual</span></div>${TOPICOS.map(([g, ts], a) => `<h2>${esc(g)}</h2>${ts.map(([t, bs], b) => `<details data-mn="${a}.${b}" ${abertos.has(a + '.' + b) ? 'open' : ''}><summary>${esc(t)}</summary><div>${bs.map(bloco).join('')}</div></details>`).join('')}`).join('')}</div>` };
})();
