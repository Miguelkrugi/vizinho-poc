import { api, sessao } from '../api.js';
import { useDados, ir } from '../util.js';
import { Carregamento } from '../components/base.jsx';

// Ecrã de entrada simplificado da PoC: escolher a persona com que se testa
export default function Entrar({ onEntrar }) {
  const estado = useDados(() => api('/utilizadores'), []);
  return (
    <div className="conteudo" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
      <div style={{ textAlign: 'center', marginBottom: 28 }}>
        <div style={{ width: 64, height: 64, borderRadius: 18, background: 'var(--primaria)', margin: '0 auto 12px',
          display: 'grid', placeItems: 'center', color: '#fff', fontSize: 30, fontWeight: 700 }}>V</div>
        <h1 style={{ margin: 0, fontSize: 26 }}>Vizinho</h1>
        <p style={{ color: 'var(--texto-sec)', margin: '6px 0 0' }}>O teu condomínio, sem complicações.</p>
      </div>
      <p style={{ fontSize: 14, color: 'var(--texto-sec)', margin: '0 0 8px' }}>Entrar como:</p>
      <Carregamento estado={estado}>
        {(us) => us.map(u => (
          <button key={u.id} className="cartao cartao-link" onClick={() => {
            sessao.set(u); onEntrar(u); ir(u.papel === 'administrador' ? '/admin' : '/inicio');
          }}>
            <h2>{u.nome}</h2>
            <div className="sub">{u.papel === 'administrador' ? 'Administrador do condomínio' : `Moradora · ${u.fracao}`}</div>
          </button>
        ))}
      </Carregamento>
    </div>
  );
}
