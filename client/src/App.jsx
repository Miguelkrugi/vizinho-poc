import { useEffect, useState, useCallback } from 'react';
import { api, sessao } from './api.js';
import { useRota, ir } from './util.js';
import { Separadores, Topo } from './components/base.jsx';
import Entrar from './screens/Entrar.jsx';
import Inicio from './screens/Inicio.jsx';
import { ListaOcorrencias, DetalheOcorrencia } from './screens/Ocorrencias.jsx';
import { Consumos, ConsumoDia } from './screens/Consumos.jsx';
import Avisos from './screens/Avisos.jsx';
import Admin from './screens/Admin.jsx';

function EmConstrucao({ titulo }) {
  return (<><Topo titulo={titulo} comVoltar /><div className="conteudo"><p className="vazio">Ecrã em construção.</p></div></>);
}

function Ecra({ rota, utilizador, setUtilizador, porLer, atualizarAvisos }) {
  if (!utilizador) return <Entrar onEntrar={setUtilizador} />;
  let m;
  if ((m = rota.match(/^\/ocorrencias\/(\d+)$/))) return <DetalheOcorrencia id={m[1]} />;
  if (rota.startsWith('/ocorrencias')) return <ListaOcorrencias />;
  if ((m = rota.match(/^\/consumos\/(agua|luz|gas)\/dia\/(\d{4}-\d{2}-\d{2})$/))) return <ConsumoDia utilidade={m[1]} dia={m[2]} />;
  if ((m = rota.match(/^\/consumos(?:\/(agua|luz|gas))?$/))) return <Consumos utilidade={m[1] || 'agua'} />;
  if (rota.startsWith('/avisos')) return <Avisos onLidas={atualizarAvisos} />;
  if (rota.startsWith('/reportar')) return <EmConstrucao titulo="Reportar problema" />;
  if (rota.startsWith('/admin')) return <Admin />;
  return <Inicio utilizador={utilizador} porLer={porLer} />;
}

export default function App() {
  const rota = useRota();
  const [utilizador, setUtilizador] = useState(sessao.get());
  const [porLer, setPorLer] = useState(0);

  const atualizarAvisos = useCallback(() => {
    if (!sessao.get()) return;
    api('/notificacoes').then(l => setPorLer(l.filter(n => !n.lida).length)).catch(() => {});
  }, []);
  useEffect(() => { atualizarAvisos(); }, [utilizador, rota, atualizarAvisos]);

  useEffect(() => {
    if (rota === '/sair') { sessao.sair(); setUtilizador(null); ir('/inicio'); }
  }, [rota]);

  const hora = new Date().toLocaleTimeString('pt-PT', { hour: '2-digit', minute: '2-digit' });

  return (
    <div className="palco">
      <div className="telefone">
        <div className="ecra">
          <div className="barra-estado" aria-hidden="true"><span>{hora}</span><span>●●● ▮</span></div>
          <Ecra rota={rota} utilizador={utilizador} setUtilizador={setUtilizador} porLer={porLer} atualizarAvisos={atualizarAvisos} />
          {utilizador && <Separadores atual={rota} papel={utilizador.papel} avisosPorLer={porLer} />}
        </div>
      </div>
      <aside className="nota-lateral">
        <h1>Vizinho</h1>
        <p>Prova de conceito da app de condomínio (EUVI · ISCTE, grupo Vizinho).</p>
        <p>Abre este link no telemóvel para usar a app em ecrã inteiro.</p>
        {utilizador && <p><button className="ligacao" onClick={() => ir('/sair')}>Trocar de utilizador</button></p>}
      </aside>
    </div>
  );
}
