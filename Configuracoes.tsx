import React from 'react';
import { KeyRound, ShieldCheck, Server } from 'lucide-react';
import { NVIDIA_MODEL } from './lib/nvidia';

const Configuracoes: React.FC = () => {
  return (
    <div className="max-w-3xl mx-auto space-y-6 animate-in fade-in duration-500">
      <div className="bg-gradient-to-br from-slate-900/80 to-slate-900/60 border border-white/5 rounded-3xl p-6 shadow-xl">
        <div className="flex items-center gap-4 mb-6">
          <div className="p-3 bg-gradient-to-br from-indigo-500 to-violet-600 rounded-2xl text-white shadow-lg">
            <KeyRound className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-xl font-black uppercase tracking-tight text-white">Configurações</h2>
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mt-1">Integração de IA (NVIDIA)</p>
          </div>
        </div>

        <div className="space-y-4 text-sm text-slate-300">
          <div className="bg-white/5 border border-white/5 rounded-xl p-4 space-y-2">
            <div className="flex items-center gap-2 text-white font-bold"><Server className="w-4 h-4 text-indigo-400" /> Configuração interna</div>
            <p>A IA usa NVIDIA via proxy interno <code className="text-indigo-300">/api/nvidia-chat</code>. Não há chave de LLM salva no banco de dados.</p>
            <p>Defina a variável de ambiente no servidor/Vercel: <code className="text-indigo-300">NVIDIA_API_KEY</code>.</p>
            <p>Modelo configurado no código: <code className="text-indigo-300">{NVIDIA_MODEL}</code>.</p>
          </div>

          <div className="flex items-center gap-2 text-[11px] text-slate-400 bg-white/5 border border-white/5 rounded-xl p-3">
            <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>A chave fica somente no ambiente do servidor. O frontend não lê nem envia segredos de LLM.</span>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Configuracoes;
