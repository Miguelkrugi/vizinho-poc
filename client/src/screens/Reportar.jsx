import { useEffect, useState } from 'react';
import { api } from '../api.js';
import { useDados, ir, tempoRelativo, CATEGORIAS } from '../util.js';
import { Topo, ChipEstado } from '../components/base.jsx';

const VAZIO = { categoria: '', local: '', titulo: '', descricao: '' };

// Ecrãs 04–06 · reportar em dois passos, com pedidos semelhantes antes de criar um novo
export default function Reportar({ passo }) {
  const [form, setForm] = useState(VAZIO);
  const [feito, setFeito] = useState(null); // { id, numero, junto }
  const muda = (campos) => setForm(f => ({ ...f, ...campos }));

  const invalido = (passo === 'detalhes' && !form.categoria) || (passo === 'feito' && !feito);
  useEffect(() => { if (invalido) window.location.replace('#/reportar'); }, [invalido]);
  if (invalido) return null;

  // replace: ao voltar atrás depois de enviar, não se repete o envio
  const concluir = (r) => { setFeito(r); setForm(VAZIO); window.location.replace('#/reportar/feito'); };

  if (passo === 'feito') return <Confirmacao feito={feito} />;
  if (passo === 'detalhes') return <Detalhes form={form} muda={muda} concluir={concluir} />;
  return <Categoria form={form} muda={muda} concluir={concluir} />;
}

function Passo({ n }) {
  return <p className="sub" style={{ margin: '0 0 12px', color: 'var(--texto-sec)', fontSize: 13 }}>Passo {n} de 2</p>;
}

// Ecrã 04 · o que se passa + pedidos semelhantes
function Categoria({ form, muda, concluir }) {
  const sem = useDados(() => (form.categoria ? api(`/ocorrencias/semelhantes?categoria=${encodeURIComponent(form.categoria)}`) : Promise.resolve([])), [form.categoria]);
  const [aEnviar, setAEnviar] = useState(false);
  const [erro, setErro] = useState('');
  const lista = form.categoria && !sem.aCarregar ? sem.dados || [] : [];

  const juntar = async (o) => {
    setAEnviar(true); setErro('');
    try { await api(`/ocorrencias/${o.id}/afeta`, { method: 'POST' }); concluir({ id: o.id, numero: o.numero, junto: true }); }
    catch (e) { setErro(e.message); setAEnviar(false); }
  };

  return (
    <>
      <Topo titulo="Reportar problema" comVoltar />
      <div className="conteudo">
        <Passo n={1} />
        <h2 className="pergunta" id="q-cat">O que se passa?</h2>
        <div className="opcoes" role="group" aria-labelledby="q-cat">
          {Object.entries(CATEGORIAS).map(([k, c]) => (
            <button key={k} aria-pressed={form.categoria === k} onClick={() => muda({ categoria: k, local: c.local })}>{c.nome}</button>
          ))}
        </div>

        {lista.length > 0 && (
          <section aria-live="polite">
            <h2 className="pergunta">Já foi reportado?</h2>
            <p className="sub-pergunta">Se for o mesmo problema, junta-te ao pedido: recebes as atualizações sem criar outro.</p>
            {lista.map(o => (
              <div key={o.id} className="cartao">
                <h2>{o.titulo}</h2>
                <div className="sub">{o.local} · {tempoRelativo(o.criada_em)}</div>
                <div className="linha-oc"><div className="meta" style={{ marginBottom: 10 }}>
                  <ChipEstado estado={o.estado} />
                  <span>{o.afetados} {o.afetados === 1 ? 'vizinho afetado' : 'vizinhos afetados'}</span>
                </div></div>
                {o.minha || o.me_afeta
                  ? <button className="ligacao" onClick={() => ir(`/ocorrencias/${o.id}`)}>{o.minha ? 'Foste tu que reportaste' : '✓ Já te juntaste'} · Ver pedido ›</button>
                  : <button className="botao secundario" disabled={aEnviar} onClick={() => juntar(o)}>Também me afeta</button>}
              </div>
            ))}
          </section>
        )}
        {(erro || (form.categoria && sem.erro)) && <p className="erro" role="alert">Não foi possível continuar. {erro || sem.erro}</p>}

        <button className={`botao${lista.length ? ' secundario' : ''}`} style={{ marginTop: 8 }}
          disabled={!form.categoria || sem.aCarregar} onClick={() => ir('/reportar/detalhes')}>
          {lista.length ? 'É outro problema' : 'Continuar'}
        </button>
      </div>
    </>
  );
}

// Ecrã 05 · detalhes e envio
function Detalhes({ form, muda, concluir }) {
  const [aEnviar, setAEnviar] = useState(false);
  const [erro, setErro] = useState('');
  const pronto = form.titulo.trim() && form.local.trim();

  const enviar = async (e) => {
    e.preventDefault();
    if (!pronto || aEnviar) return;
    setAEnviar(true); setErro('');
    try {
      const o = await api('/ocorrencias', { method: 'POST', body: { ...form, titulo: form.titulo.trim(), local: form.local.trim(), descricao: form.descricao.trim() } });
      concluir({ id: o.id, numero: o.numero, junto: false });
    } catch (x) { setErro(x.message); setAEnviar(false); }
  };

  return (
    <>
      <Topo titulo="Reportar problema" comVoltar />
      <form className="conteudo" onSubmit={enviar}>
        <Passo n={2} />
        <h2 className="pergunta">{CATEGORIAS[form.categoria].nome}: conta o que se passa</h2>
        <label className="campo">Resumo
          <input value={form.titulo} maxLength={60} placeholder="Ex.: Torneira da garagem a pingar" onChange={e => muda({ titulo: e.target.value })} />
        </label>
        <label className="campo">Onde
          <input value={form.local} maxLength={60} placeholder="Ex.: Escadas, 2.º andar" onChange={e => muda({ local: e.target.value })} />
        </label>
        <label className="campo">Mais detalhes (opcional)
          <textarea rows={4} maxLength={500} value={form.descricao} onChange={e => muda({ descricao: e.target.value })} />
        </label>
        {erro && <p className="erro" role="alert">Não foi possível enviar. {erro}</p>}
        <button className="botao" type="submit" disabled={!pronto || aEnviar}>{aEnviar ? 'A enviar…' : 'Enviar pedido'}</button>
      </form>
    </>
  );
}

// Ecrã 06 · confirmação
function Confirmacao({ feito }) {
  return (
    <>
      <Topo titulo={feito.junto ? 'Pedido seguido' : 'Pedido enviado'} />
      <div className="conteudo">
        <div className="cartao" role="status" style={{ textAlign: 'center', padding: '28px 16px' }}>
          <svg viewBox="0 0 48 48" width="56" height="56" aria-hidden="true">
            <circle cx="24" cy="24" r="22" fill="var(--sucesso)" />
            <path d="M14 25l7 7 13-14" fill="none" stroke="#fff" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          <h2 style={{ fontSize: 19, margin: '12px 0 4px' }}>{feito.junto ? 'Juntaste-te ao pedido' : 'O teu pedido foi registado'}</h2>
          <div className="sub">N.º do pedido</div>
          <div style={{ fontSize: 24, fontWeight: 700 }}>{feito.numero}</div>
          <p style={{ fontSize: 14, lineHeight: 1.5, margin: '12px 0 0' }}>
            A administração já o tem na lista. Recebes um aviso na app sempre que o estado mudar.
          </p>
        </div>
        <button className="botao" style={{ marginBottom: 10 }} onClick={() => ir(`/ocorrencias/${feito.id}`)}>Acompanhar pedido</button>
        <button className="botao secundario" onClick={() => ir('/inicio')}>Voltar ao início</button>
      </div>
    </>
  );
}
