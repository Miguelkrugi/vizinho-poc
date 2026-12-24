import { ir, voltar, ESTADOS } from '../util.js';

// Ícones de estado: a forma muda com o estado (não depende só da cor — WCAG 1.4.1)
export function IconeEstado({ estado }) {
  const c = { reportada: 'var(--est-reportada)', em_analise: 'var(--est-analise)',
              em_resolucao: 'var(--est-resolucao)', resolvida: 'var(--est-resolvida)' }[estado];
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true">
      {estado === 'resolvida' ? (
        <>
          <circle cx="8" cy="8" r="7" fill={c} />
          <path d="M4.6 8.2l2.2 2.2 4.6-4.8" fill="none" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        </>
      ) : (
        <>
          <circle cx="8" cy="8" r="6.2" fill="none" stroke={c} strokeWidth="1.8" />
          {estado === 'em_analise' && <path d="M8 8V1.8A6.2 6.2 0 0 1 14.2 8Z" fill={c} />}
          {estado === 'em_resolucao' && <path d="M8 1.8A6.2 6.2 0 1 1 1.8 8H8Z" fill={c} />}
        </>
      )}
    </svg>
  );
}

// Estado = ícone + texto, texto sempre na cor de texto
export function ChipEstado({ estado }) {
  return (
    <span className="chip-estado">
      <IconeEstado estado={estado} />
      {ESTADOS[estado]?.nome ?? estado}
    </span>
  );
}

const ICONES = {
  inicio: <path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" />,
  ocorrencias: <><path d="M5 4h14v16H5z" /><path d="M9 9h6M9 13h6M9 17h3" /></>,
  consumos: <path d="M4 20V10M10 20V4M16 20v-8M22 20H2" />,
  avisos: <><path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4z" /><path d="M10 20a2 2 0 0 0 4 0" /></>,
  gestao: <><path d="M4 6h16M4 12h16M4 18h10" /></>,
};

function Icone({ nome }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {ICONES[nome]}
    </svg>
  );
}

export function Separadores({ atual, papel, avisosPorLer }) {
  const itens = papel === 'administrador'
    ? [['gestao', 'Gestão', '/admin'], ['ocorrencias', 'Ocorrências', '/ocorrencias'], ['avisos', 'Avisos', '/avisos'], ['inicio', 'Sair', '/sair']]
    : [['inicio', 'Início', '/inicio'], ['ocorrencias', 'Ocorrências', '/ocorrencias'], ['consumos', 'Consumos', '/consumos'], ['avisos', 'Avisos', '/avisos']];
  return (
    <nav className="separadores" aria-label="Navegação principal">
      {itens.map(([icone, nome, rota]) => (
        <button key={rota} aria-current={atual.startsWith(rota) ? 'page' : undefined} onClick={() => ir(rota)}>
          <Icone nome={icone} />
          {nome}
          {icone === 'avisos' && avisosPorLer > 0 && <span className="ponto" aria-label={`${avisosPorLer} por ler`} />}
        </button>
      ))}
    </nav>
  );
}

export function Topo({ titulo, comVoltar, direita }) {
  return (
    <header className="topo">
      {comVoltar && <button className="voltar" onClick={voltar} aria-label="Voltar">‹</button>}
      <h1>{titulo}</h1>
      {direita}
    </header>
  );
}

export function Carregamento({ estado, children }) {
  if (estado.aCarregar && !estado.dados) return <p className="vazio">A carregar…</p>;
  if (estado.erro) return <p className="vazio">Não foi possível carregar. {estado.erro}</p>;
  return children(estado.dados);
}
