import React, { useEffect, useState } from 'react';
import { KeyRound, Save, Loader2, ShieldCheck, Eye, EyeOff } from 'lucide-react';
import { supabase } from './lib/supabase';
import { useToast } from './lib/toast';

const Configuracoes: React.FC = () => {
  const { toast } = useToast();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [showKey, setShowKey] = useState(false);
  const [mistralKey, setMistralKey] = useState('');
  const [envKeyHint, setEnvKeyHint] = useState<string>('');

  useEffect(() => {
    const envKey = (import.meta.env.VITE_MISTRAL_API_KEY as string) || '';
    if (envKey) setEnvKeyHint('Chave definida no .env (usada como fallback)');
    else setEnvKeyHint('Nenhuma chave no .env');
    carregar();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const carregar = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('configuracoes_app')
        .select('mistral_api_key')
        .eq('id', 'default')
        .single();

      if (error && (error as any).code !== 'PGRST116') {
        throw error;
      }
      if (data?.mistral_api_key) {
        setMistralKey(data.mistral_api_key);
      } else {
        setMistralKey((import.meta.env.VITE_MISTRAL_API_KEY as string) || '');
      }
    } catch (e: any) {
      toast('Erro ao carregar configurações: ' + (e?.message || 'desconhecido'), 'error');
      setMistralKey((import.meta.env.VITE_MISTRAL_API_KEY as string) || '');
    } finally {
      setLoading(false);
    }
  };

  const salvar = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        id: 'default',
        mistral_api_key: mistralKey.trim() || null,
        updated_at: new Date().toISOString(),
      };
      const { error } = await supabase
        .from('configuracoes_app')
        .upsert(payload, { onConflict: 'id' });

      if (error) throw error;
      toast('Configurações salvas com sucesso!', 'success');
    } catch (e: any) {
      toast('Erro ao salvar: ' + (e?.message || 'desconhecido'), 'error');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[300px] text-slate-400 gap-2">
        <Loader2 className="w-5 h-5 animate-spin" /> Carregando...
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto space-y-6 animate-in fade-in duration-500">
      <div className="bg-gradient-to-br from-slate-900/80 to-slate-900/60 border border-white/5 rounded-3xl p-6 shadow-xl">
        <div className="flex items-center gap-4 mb-6">
          <div className="p-3 bg-gradient-to-br from-indigo-500 to-violet-600 rounded-2xl text-white shadow-lg">
            <KeyRound className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-xl font-black uppercase tracking-tight text-white">Configurações</h2>
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mt-1">Integrações e chaves de API</p>
          </div>
        </div>

        <form onSubmit={salvar} className="space-y-5">
          <div className="space-y-2">
            <label className="text-[9px] font-black text-slate-500 uppercase tracking-[0.15em]">
              Chave API Mistral
            </label>
            <div className="flex gap-2">
              <div className="relative flex-1">
                <input
                  type={showKey ? 'text' : 'password'}
                  value={mistralKey}
                  onChange={(e) => setMistralKey(e.target.value)}
                  placeholder="Cole a chave da Mistral aqui"
                  className="w-full bg-black/40 border border-white/10 rounded-2xl px-4 py-3 pr-12 text-sm text-white focus:border-indigo-500/50 outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowKey((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-white"
                  aria-label={showKey ? 'Ocultar' : 'Mostrar'}
                >
                  {showKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>
            <p className="text-[10px] text-slate-500 font-medium">
              {envKeyHint}. Se preencher aqui, o sistema usa esta chave (salva no banco). Deixe vazio para voltar ao .env.
            </p>
          </div>

          <div className="flex items-center gap-2 text-[10px] text-slate-500 bg-white/5 border border-white/5 rounded-xl p-3">
            <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>Por segurança, evite compartilhar telas com esta chave visível. Recomenda-se restringir acesso à tela de Configurações por perfil (admin).</span>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="px-6 py-3 rounded-2xl bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 text-white font-black text-xs uppercase tracking-wider transition-all disabled:opacity-50 flex items-center gap-2"
            >
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
              Salvar
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default Configuracoes;
