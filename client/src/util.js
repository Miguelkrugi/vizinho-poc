import { useEffect, useState, useCallback } from 'react';

export const UTILIDADES = {
  agua: { nome: 'Água', cor: 'var(--agua)', hex: '#1F6FB2' },
  luz:  { nome: 'Luz',  cor: 'var(--luz)',  hex: '#B07A00' },
  gas:  { nome: 'Gás',  cor: 'var(--gas)',  hex: '#B8327A' },
};

export const CATEGORIAS = {
  elevador: { nome: 'Elevador', local: 'Elevador' },
  'água':   { nome: 'Água', local: '' },
  luz:      { nome: 'Luz', local: '' },
  limpeza:  { nome: 'Limpeza', local: '' },
  'ruído':  { nome: 'Ruído', local: '' },
  outro:    { nome: 'Outro', local: '' },
};

export const LOCAIS = ['Elevador', 'Entrada', 'Escadas', 'Garagem', 'Cobertura', 'Outro local'];

export const ESTADOS = {
  reportada:    { nome: 'Reportada' },
  em_analise:   { nome: 'Em análise' },
  em_resolucao: { nome: 'Em resolução' },
  resolvida:    { nome: 'Resolvida' },
};

const nf = new Intl.NumberFormat('pt-PT', { maximumFractionDigits: 1 });
export const num = (x) => (x == null ? '—' : nf.format(x));

const DIAS_CURTOS = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
const DIAS_LONGOS = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
const dataLocal = (iso) => new Date(`${iso}T12:00:00`);
export const diaCurto = (iso) => DIAS_CURTOS[dataLocal(iso).getDay()];
export const diaLongo = (iso) => DIAS_LONGOS[dataLocal(iso).getDay()];
export const dataCurta = (iso) => dataLocal(iso).toLocaleDateString('pt-PT', { day: 'numeric', month: 'short' });

// Relógio da app: segue a data do servidor, que pode estar fixa num dia de demonstração
export const relogio = { desvio: 0, dataDemo: null };
export const acertarRelogio = ({ agora: a, data_demo }) => {
  relogio.desvio = new Date(a).getTime() - Date.now();
  relogio.dataDemo = data_demo;
};
export const agora = () => Date.now() + relogio.desvio;

export function tempoRelativo(ts) {
  const min = Math.round((agora() - new Date(ts).getTime()) / 60000);
  if (min < 60) return `há ${Math.max(min, 1)} min`;
  const h = Math.round(min / 60);
  if (h < 24) return `há ${h} h`;
  const d = Math.round(h / 24);
  return d === 1 ? 'ontem' : `há ${d} dias`;
}

// Router mínimo por hash (#/inicio, #/ocorrencias/3 ...): funciona no Render sem configuração extra
export function useRota() {
  const ler = () => (window.location.hash.replace(/^#/, '') || '/inicio');
  const [rota, setRota] = useState(ler);
  useEffect(() => {
    const f = () => setRota(ler());
    window.addEventListener('hashchange', f);
    return () => window.removeEventListener('hashchange', f);
  }, []);
  return rota;
}
export const ir = (r) => { window.location.hash = r; };
export const voltar = () => window.history.back();

// Carregar dados da API com estado de loading/erro
export function useDados(fn, deps) {
  const [estado, setEstado] = useState({ dados: null, erro: null, aCarregar: true });
  const carregar = useCallback(() => {
    setEstado(e => ({ ...e, aCarregar: true }));
    fn().then(dados => setEstado({ dados, erro: null, aCarregar: false }))
        .catch(erro => setEstado({ dados: null, erro: erro.message, aCarregar: false }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  useEffect(() => { carregar(); }, [carregar]);
  return { ...estado, recarregar: carregar };
}
