// Pequeno cliente da API. O utilizador escolhido na entrada fica guardado no browser.
const CHAVE = 'vizinho.utilizador';

export const sessao = {
  get: () => { try { return JSON.parse(localStorage.getItem(CHAVE)); } catch { return null; } },
  set: (u) => { try { localStorage.setItem(CHAVE, JSON.stringify(u)); } catch { /* ignora */ } },
  sair: () => { try { localStorage.removeItem(CHAVE); } catch { /* ignora */ } },
};

export async function api(caminho, { method = 'GET', body } = {}) {
  const u = sessao.get();
  const res = await fetch(`/api${caminho}`, {
    method,
    headers: { 'Content-Type': 'application/json', ...(u ? { 'X-User-Id': String(u.id) } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const dados = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(dados.erro || `Erro ${res.status}`);
  return dados;
}
