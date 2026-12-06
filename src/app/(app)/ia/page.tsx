'use client';
import { Sparkles } from 'lucide-react';
import { useEffect, useState } from 'react';
import { api } from '@/lib/client';
import { PageShell } from '@/components/page';
import { Button, Card, ErrorText, Field, Input, PageHeader, Select, Textarea, Toggle, cx } from '@/components/ui';

type Model = { nome: string; rota: string };
type Config = { enabled: boolean; baseUrl: string; apiKey: string; models: string[]; instructions: string; assistEnabled: boolean };

const EXAMPLE = `Somos um provedor de internet fibra óptica em Manaus.
Planos: 300 Mega R$ 89,90 · 500 Mega R$ 99,90 · 1 Giga R$ 129,90 (instalação grátis).
Atendimento: segunda a sexta 8h–18h, sábado 8h–12h.
Vencimentos disponíveis: dias 5, 10, 15 e 20.
Sem internet? Peça para o cliente reiniciar o roteador (tirar da tomada por 30 segundos).
Para 2ª via do boleto, oriente digitar 0 e escolher a opção Financeiro.`;

export default function IaPage() {
  const [models, setModels] = useState<Model[]>([]);
  const [f, setF] = useState<Config>({ enabled: false, baseUrl: 'https://zone.api.br', apiKey: '', models: [], instructions: '', assistEnabled: true });
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [question, setQuestion] = useState('Quais planos vocês têm?');
  const [testModel, setTestModel] = useState('');
  const [test, setTest] = useState<{ text: string; model: string; ms: number } | null>(null);
  const [testing, setTesting] = useState(false);

  useEffect(() => {
    api<{ config: Config | null; models: Model[] }>('/api/ai').then((r) => {
      setModels(r.models);
      if (r.config) setF(r.config);
    });
  }, []);

  const allOn = f.models.length === 0;
  const isOn = (rota: string) => allOn || f.models.includes(rota);
  function toggleModel(rota: string) {
    const current = allOn ? models.map((m) => m.rota) : f.models;
    const next = current.includes(rota) ? current.filter((r) => r !== rota) : models.map((m) => m.rota).filter((r) => r === rota || current.includes(r));
    setF({ ...f, models: next.length === models.length ? [] : next });
  }

  async function save() {
    setError(null);
    if (!allOn && f.models.length === 0) return setError('Deixe pelo menos um modelo marcado');
    try {
      setF(await api<Config>('/api/ai', { method: 'PUT', body: f }));
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    } catch (e) {
      setError((e as Error).message);
    }
  }

  async function runTest() {
    setTesting(true);
    setTest(null);
    setError(null);
    try {
      setTest(await api('/api/ai/test', { body: { question, model: testModel || undefined } }));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setTesting(false);
    }
  }

  return (
    <PageShell>
      <PageHeader title="Inteligência artificial" subtitle="Assistente virtual no chatbot e ajuda para os atendentes responderem" />
      <div className="grid gap-6 lg:grid-cols-[1fr_380px]">
        <div className="space-y-6">
          <Card className="space-y-4 p-4 sm:p-5">
            <Toggle checked={f.enabled} onChange={(v) => setF({ ...f, enabled: v })} label="IA ativada" />
            <Field label="Chave da API (Zone)" hint="Fica salva só no banco de dados, nunca aparece de novo na tela">
              <Input type="password" value={f.apiKey} onChange={(e) => setF({ ...f, apiKey: e.target.value })} placeholder="Cole sua apikey" autoComplete="off" />
            </Field>
            <Field label="Endereço da API"><Input value={f.baseUrl} onChange={(e) => setF({ ...f, baseUrl: e.target.value })} /></Field>
            <Field label="Informações da empresa para a IA" hint="Planos, preços, horários, regras. A IA responde os clientes só com base nisso.">
              <Textarea rows={9} value={f.instructions} onChange={(e) => setF({ ...f, instructions: e.target.value })} placeholder={EXAMPLE} />
            </Field>
            <Toggle checked={f.assistEnabled} onChange={(v) => setF({ ...f, assistEnabled: v })} label="Ferramentas de IA para atendentes (sugerir, melhorar e resumir)" />
            <ErrorText error={error} />
            <Button onClick={save} className="w-full sm:w-auto">{saved ? 'Salvo ✓' : 'Salvar'}</Button>
          </Card>

          <Card className="p-4 sm:p-5">
            <div className="mb-1 font-semibold">Modelos (cascata)</div>
            <p className="mb-3 text-sm text-slate-500">Tenta na ordem abaixo; se um falhar ou demorar, passa para o próximo. Desmarque os que não quiser usar.</p>
            <div className="grid gap-1.5 sm:grid-cols-2">
              {models.map((m, i) => (
                <label key={m.rota} className={cx('flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-sm', isOn(m.rota) ? 'border-violet-200 bg-violet-50' : 'bg-surface text-slate-400')}>
                  <input type="checkbox" checked={isOn(m.rota)} onChange={() => toggleModel(m.rota)} className="accent-violet-600" />
                  <span className="w-5 text-xs text-slate-400">{i + 1}.</span>
                  <span className="truncate">{m.nome}</span>
                </label>
              ))}
            </div>
          </Card>
        </div>

        <div className="space-y-6">
          <Card className="space-y-3 p-4 sm:p-5">
            <div className="flex items-center gap-2 font-semibold"><Sparkles size={16} className="text-violet-600" /> Testar</div>
            <Field label="Pergunta"><Textarea rows={3} value={question} onChange={(e) => setQuestion(e.target.value)} /></Field>
            <Field label="Modelo">
              <Select value={testModel} onChange={(e) => setTestModel(e.target.value)}>
                <option value="">Cascata (como os clientes vão receber)</option>
                {models.map((m) => <option key={m.rota} value={m.rota}>{m.nome}</option>)}
              </Select>
            </Field>
            <Button onClick={runTest} disabled={testing || !question.trim()} className="w-full">{testing ? 'Perguntando…' : 'Perguntar'}</Button>
            <p className="text-xs text-slate-400">Salve antes de testar. O teste usa a pergunta direto, sem as informações da empresa.</p>
            {test && (
              <div className="rounded-lg bg-violet-50 p-3 text-sm">
                <div className="mb-1 text-xs text-violet-700">{test.model} · {(test.ms / 1000).toFixed(1)}s</div>
                <div className="whitespace-pre-wrap">{test.text}</div>
              </div>
            )}
          </Card>
          <Card className="space-y-2 p-4 text-sm text-slate-600 sm:p-5">
            <p className="font-semibold text-slate-800">Onde a IA aparece</p>
            <p><b>No chatbot:</b> em Chatbot / URA, crie uma opção do tipo <b>Assistente IA</b>. O cliente conversa com ela; se pedir um humano, vai para o setor escolhido.</p>
            <p><b>No atendimento:</b> o botão <Sparkles size={13} className="inline text-violet-600" /> ao lado da mensagem sugere uma resposta, melhora o texto que você escreveu ou resume a conversa.</p>
          </Card>
        </div>
      </div>
    </PageShell>
  );
}
