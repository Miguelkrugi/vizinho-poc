import { api } from '../api.js';
import { useDados, tempoRelativo } from '../util.js';
import { Topo, ChipEstado, Carregamento } from '../components/base.jsx';

// Ecrã 15 · caixa única de ocorrências (versão inicial; juntar e atualizar vêm a seguir)
export default function Admin() {
  const estado = useDados(() => api('/admin/ocorrencias'), []);
  return (
    <>
      <Topo titulo="Caixa de ocorrências" />
      <div className="conteudo">
        <Carregamento estado={estado}>
          {(lista) => (
            <>
              <p className="sub" style={{ margin: '0 0 10px' }}>
                {lista.filter(o => o.estado !== 'resolvida').length} pedidos ativos
              </p>
              {lista.map(o => (
                <div key={o.id} className="cartao">
                  <div className="sub">{o.numero} · {o.autor} · {tempoRelativo(o.criada_em)}</div>
                  <h2 style={{ margin: '4px 0 6px' }}>{o.titulo}</h2>
                  <div className="linha-oc"><div className="meta" style={{ marginTop: 0 }}>
                    <ChipEstado estado={o.estado} />
                    <span>{o.afetados} afetados</span>
                    {o.semelhantes > 0 && o.estado !== 'resolvida' && (
                      <span style={{ color: 'var(--alerta-texto)' }}>⚠ {o.semelhantes} {o.semelhantes === 1 ? 'pedido parecido' : 'pedidos parecidos'}</span>
                    )}
                  </div></div>
                </div>
              ))}
            </>
          )}
        </Carregamento>
      </div>
    </>
  );
}
