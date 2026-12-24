import { useEffect, useState, useCallback } from 'react';
import { api, sessao } from './api.js';
import { useRota, ir, agora, acertarRelogio, relogio, dataCurta } from './util.js';
import { Separadores } from './components/base.jsx';
import Entrar from './screens/Entrar.jsx';
import Inicio from './screens/Inicio.jsx';
import { ListaOcorrencias, DetalheOcorrencia } from './screens/Ocorrencias.jsx';
import { Consumos, ConsumoDia } from './screens/Consumos.jsx';
import Avisos from './screens/Avisos.jsx';
import Admin, { AtualizarOcorrencia } from './screens/Admin.jsx';
import Reportar from './screens/Reportar.jsx';

function Ecra({ rota, utilizador, setUtilizador, porLer, atualizarAvisos }) {
  if (!utilizador) return <Entrar onEntrar={setUtilizador} />;
  let m;
  if ((m = rota.match(/^\/ocorrencias\/(\d+)$/))) return <DetalheOcorrencia id={m[1]} />;
  if (rota.startsWith('/ocorrencias')) return <ListaOcorrencias />;
  if ((m = rota.match(/^\/consumos\/(agua|luz|gas)\/dia\/(\d{4}-\d{2}-\d{2})$/))) return <ConsumoDia utilidade={m[1]} dia={m[2]} />;
  if ((m = rota.match(/^\/consumos(?:\/(agua|luz|gas))?$/))) return <Consumos utilidade={m[1] || 'agua'} />;
  if (rota.startsWith('/avisos')) return <Avisos onLidas={atualizarAvisos} />;
  if (rota.startsWith('/reportar')) return <Reportar passo={rota.split('/')[2] || ''} />;
  if ((m = rota.match(/^\/admin\/ocorrencias\/(\d+)$/))) return <AtualizarOcorrencia key={m[1]} id={m[1]} />;
  if (rota.startsWith('/admin')) return <Admin />;
  return <Inicio utilizador={utilizador} porLer={porLer} />;
}

export default function App() {
  const rota = useRota();
  const [utilizador, setUtilizador] = useState(sessao.get());
  const [porLer, setPorLer] = useState(0);
  const [pronto, setPronto] = useState(false);

  // Acertar o relógio antes de mostrar datas; se falhar, a app segue com a data do dispositivo
  useEffect(() => { api('/config').then(acertarRelogio).catch(() => {}).finally(() => setPronto(true)); }, []);

  const atualizarAvisos = useCallback(() => {
    if (!sessao.get()) return;
    api('/notificacoes').then(l => setPorLer(l.filter(n => !n.lida).length)).catch(() => {});
  }, []);
  useEffect(() => { atualizarAvisos(); }, [utilizador, rota, atualizarAvisos]);

  useEffect(() => {
    if (rota === '/sair') { sessao.sair(); setUtilizador(null); ir('/inicio'); }
  }, [rota]);

  const hora = new Date(agora()).toLocaleTimeString('pt-PT', { hour: '2-digit', minute: '2-digit' });

  return (
    <div className="palco">
      <div className="telefone">
        <div className="ecra">
          <div className="barra-estado" aria-hidden="true"><span>{hora}</span><span>●●● ▮</span></div>
          {pronto && <Ecra rota={rota} utilizador={utilizador} setUtilizador={setUtilizador} porLer={porLer} atualizarAvisos={atualizarAvisos} />}
          {utilizador && <Separadores atual={rota} papel={utilizador.papel} avisosPorLer={porLer} />}
        </div>
      </div>
      <aside className="nota-lateral">
        <h1>Vizinho</h1>
        <p>Prova de conceito da app de condomínio (EUVI · ISCTE, grupo Vizinho).</p>
        <p>Abre este link no telemóvel para usar a app em ecrã inteiro.</p>
        {relogio.dataDemo && <p>A demonstração está fixa no dia {dataCurta(relogio.dataDemo)}, para os testes serem iguais para todos.</p>}
        {utilizador && <p><button className="ligacao" onClick={() => ir('/sair')}>Trocar de utilizador</button></p>}
      </aside>
    </div>
  );
}
