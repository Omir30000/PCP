import React, { useEffect, useMemo, useState } from 'react';
import { supabase } from './lib/supabase';
import { Linha, Produto, RegistroProducao } from './types/database';
import {
  Calendar,
  Filter,
  Loader2,
  Printer,
  Search,
  ClipboardCheck,
  Clock,
  Package,
  Factory,
} from 'lucide-react';

type RegistroExpandido = RegistroProducao & {
  nome_linha?: string;
  nome_produto?: string;
  data_exibicao?: string;
};

const RelatorioApontamentoConferencia: React.FC = () => {
  const hoje = new Date().toISOString().split('T')[0];
  const [dataInicio, setDataInicio] = useState(hoje);
  const [dataFim, setDataFim] = useState(hoje);
  const [linhaFiltro, setLinhaFiltro] = useState('');
  const [turnoFiltro, setTurnoFiltro] = useState('');
  const [loading, setLoading] = useState(false);
  const [registros, setRegistros] = useState<RegistroExpandido[]>([]);
  const [linhas, setLinhas] = useState<Linha[]>([]);
  const [produtosMap, setProdutosMap] = useState<Record<string, string>>({});
  const [linhasMap, setLinhasMap] = useState<Record<string, string>>({});

  useEffect(() => {
    const carregarAuxiliares = async () => {
      const [linhasRes, produtosRes] = await Promise.all([
        supabase.from('linhas').select('*').order('nome'),
        supabase.from('produtos').select('*').order('nome'),
      ]);

      if (linhasRes.data) {
        setLinhas(linhasRes.data.filter((l) => /^linha\s/i.test(l.nome) || true));
        const lMap: Record<string, string> = {};
        linhasRes.data.forEach((l) => {
          lMap[l.id] = l.nome;
          lMap[l.nome] = l.nome;
        });
        setLinhasMap(lMap);
      }

      if (produtosRes.data) {
        const pMap: Record<string, string> = {};
        produtosRes.data.forEach((p: Produto) => {
          const nome = [p.nome, p.volume].filter(Boolean).join(' ');
          pMap[p.id] = nome || p.nome;
          pMap[p.nome] = nome || p.nome;
        });
        setProdutosMap(pMap);
      }
    };

    carregarAuxiliares();
  }, []);

  const fetchData = async () => {
    setLoading(true);
    try {
      let query = supabase
        .from('registros_producao')
        .select('*')
        .gte('data_registro', dataInicio)
        .lte('data_registro', dataFim)
        .order('data_registro', { ascending: true })
        .order('turno', { ascending: true })
        .order('created_at', { ascending: true });

      if (linhaFiltro) {
        query = query.or(`linha_id.eq.${linhaFiltro},linha_producao.eq.${linhaFiltro}`);
      }
      if (turnoFiltro) {
        query = query.eq('turno', turnoFiltro);
      }

      const { data, error } = await query;
      if (error) throw error;

      const enriquecidos: RegistroExpandido[] = (data || []).map((r: RegistroProducao) => {
        const [y, m, d] = (r.data_registro || '').split('-');
        return {
          ...r,
          data_exibicao: y && m && d ? `${d}/${m}/${y}` : r.data_registro,
          nome_linha: linhasMap[r.linha_id || ''] || linhasMap[r.linha_producao] || r.linha_producao || '-',
          nome_produto: produtosMap[r.produto_id || ''] || produtosMap[r.produto_volume] || r.produto_volume || '-',
        };
      });

      setRegistros(enriquecidos);
    } catch (err) {
      console.error('Erro ao buscar apontamentos:', err);
      setRegistros([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (Object.keys(linhasMap).length > 0 || Object.keys(produtosMap).length > 0) {
      fetchData();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [linhasMap, produtosMap]);

  const totais = useMemo(() => {
    const produzido = registros.reduce((acc, r) => acc + (Number(r.quantidade_produzida) || 0), 0);
    const capacidade = registros.reduce((acc, r) => acc + (Number(r.capacidade_producao) || 0), 0);
    const eficiencia = capacidade > 0 ? (produzido / capacidade) * 100 : 0;
    const carga = registros.reduce((acc, r) => acc + (Number(r.carga_horaria) || 0), 0);
    return { produzido, capacidade, eficiencia, carga, registros: registros.length };
  }, [registros]);

  const formatarNumero = (v: number) => v.toLocaleString('pt-BR');
  const formatarDecimal = (v: number) => v.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });

  const periodoLabel = () => {
    const [y1, m1, d1] = dataInicio.split('-');
    const [y2, m2, d2] = dataFim.split('-');
    const ini = d1 ? `${d1}/${m1}/${y1}` : dataInicio;
    const fim = d2 ? `${d2}/${m2}/${y2}` : dataFim;
    return ini === fim ? ini : `${ini} a ${fim}`;
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-500 print:space-y-2">
      <div className="flex flex-col xl:flex-row items-center justify-between gap-6 bg-slate-900/90 backdrop-blur-md p-6 rounded-2xl border border-white/10 shadow-2xl print:hidden">
        <div className="flex items-center gap-4 w-full xl:w-auto">
          <div className="p-3 bg-emerald-600 rounded-xl text-white shadow-lg shadow-emerald-500/20">
            <ClipboardCheck className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-xl font-bold uppercase tracking-tight text-white leading-tight">Apontamento Conferência</h2>
            <p className="text-[10px] font-semibold text-slate-400 uppercase tracking-widest leading-none mt-1">Conferência de apontamentos por linha, data e turno</p>
          </div>
        </div>

        <button
          onClick={handlePrint}
          className="px-6 py-3 bg-slate-800 text-white rounded-xl text-xs font-black uppercase tracking-widest hover:bg-slate-700 transition-all flex items-center gap-2 border border-white/10 shadow-xl"
        >
          <Printer className="w-4 h-4" /> Imprimir
        </button>
      </div>

      <form
        onSubmit={(e) => { e.preventDefault(); fetchData(); }}
        className="bg-slate-900/50 backdrop-blur-md p-6 rounded-2xl border border-white/10 grid grid-cols-1 md:grid-cols-5 gap-4 items-end shadow-xl print:hidden"
      >
        <div className="flex flex-col gap-2">
          <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest flex items-center gap-2">
            <Calendar className="w-3 h-3 text-emerald-400" /> Data inicial
          </label>
          <input
            type="date"
            value={dataInicio}
            onChange={(e) => setDataInicio(e.target.value)}
            className="w-full bg-white/10 border border-white/10 rounded-xl px-4 py-3 text-sm text-white focus:border-emerald-500 outline-none transition-all font-bold"
          />
        </div>

        <div className="flex flex-col gap-2">
          <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest flex items-center gap-2">
            <Calendar className="w-3 h-3 text-emerald-400" /> Data final
          </label>
          <input
            type="date"
            value={dataFim}
            onChange={(e) => setDataFim(e.target.value)}
            className="w-full bg-white/10 border border-white/10 rounded-xl px-4 py-3 text-sm text-white focus:border-emerald-500 outline-none transition-all font-bold"
          />
        </div>

        <div className="flex flex-col gap-2">
          <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest flex items-center gap-2">
            <Factory className="w-3 h-3 text-emerald-400" /> Linha
          </label>
          <select
            value={linhaFiltro}
            onChange={(e) => setLinhaFiltro(e.target.value)}
            className="w-full bg-white/10 border border-white/10 rounded-xl px-4 py-3 text-sm text-white focus:border-emerald-500 outline-none transition-all uppercase font-bold"
          >
            <option value="" className="bg-slate-900">Todas as linhas</option>
            {linhas.map((l) => (
              <option key={l.id} value={l.id} className="bg-slate-900">{l.nome}</option>
            ))}
          </select>
        </div>

        <div className="flex flex-col gap-2">
          <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest flex items-center gap-2">
            <Clock className="w-3 h-3 text-emerald-400" /> Turno
          </label>
          <select
            value={turnoFiltro}
            onChange={(e) => setTurnoFiltro(e.target.value)}
            className="w-full bg-white/10 border border-white/10 rounded-xl px-4 py-3 text-sm text-white focus:border-emerald-500 outline-none transition-all uppercase font-bold"
          >
            <option value="" className="bg-slate-900">Todos os turnos</option>
            <option value="1º Turno" className="bg-slate-900">1º Turno</option>
            <option value="2º Turno" className="bg-slate-900">2º Turno</option>
          </select>
        </div>

        <button
          type="submit"
          disabled={loading}
          className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-black py-3.5 rounded-xl flex items-center justify-center gap-2 transition-all active:scale-95 shadow-lg shadow-emerald-500/20 disabled:opacity-50"
        >
          {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : <Search className="w-5 h-5" />}
          {loading ? 'BUSCANDO...' : 'FILTRAR'}
        </button>
      </form>

      {/* Área imprimível */}
      <div className="bg-white text-slate-900 rounded-2xl shadow-2xl overflow-hidden print:shadow-none print:rounded-none">
        <div className="p-6 border-b-2 border-slate-200">
          <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-4">
            <div>
              <p className="text-[10px] font-black uppercase tracking-[0.25em] text-emerald-700">Nexus PCP • Relatórios de Produção</p>
              <h1 className="text-2xl font-black uppercase tracking-tight text-slate-900 mt-1">Apontamento Conferência</h1>
              <p className="text-xs font-semibold text-slate-500 mt-2 uppercase tracking-wide">
                Período: <span className="text-slate-800">{periodoLabel()}</span>
                {linhaFiltro ? <> &nbsp;|&nbsp; Linha: <span className="text-slate-800">{linhasMap[linhaFiltro] || 'Selecionada'}</span></> : <> &nbsp;|&nbsp; Linha: <span className="text-slate-800">Todas</span></>}
                {turnoFiltro ? <> &nbsp;|&nbsp; Turno: <span className="text-slate-800">{turnoFiltro}</span></> : <> &nbsp;|&nbsp; Turno: <span className="text-slate-800">Todos</span></>}
              </p>
            </div>
            <div className="text-right">
              <p className="text-[9px] font-black uppercase tracking-widest text-slate-400">Gerado em</p>
              <p className="text-sm font-bold text-slate-800">{new Date().toLocaleString('pt-BR')}</p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-5 gap-0 border-b border-slate-200 bg-slate-50">
          <div className="p-4 border-r border-slate-200">
            <p className="text-[9px] font-black uppercase tracking-widest text-slate-500">Registros</p>
            <p className="text-xl font-black text-slate-900 mt-1">{totais.registros}</p>
          </div>
          <div className="p-4 border-r border-slate-200">
            <p className="text-[9px] font-black uppercase tracking-widest text-slate-500">Produzido (UN)</p>
            <p className="text-xl font-black text-emerald-700 mt-1">{formatarNumero(totais.produzido)}</p>
          </div>
          <div className="p-4 border-r border-slate-200">
            <p className="text-[9px] font-black uppercase tracking-widest text-slate-500">Capacidade (UN)</p>
            <p className="text-xl font-black text-slate-900 mt-1">{formatarNumero(totais.capacidade)}</p>
          </div>
          <div className="p-4 border-r border-slate-200">
            <p className="text-[9px] font-black uppercase tracking-widest text-slate-500">Eficiência</p>
            <p className={`text-xl font-black mt-1 ${totais.eficiencia >= 90 ? 'text-emerald-700' : totais.eficiencia >= 70 ? 'text-amber-600' : 'text-red-600'}`}>
              {formatarDecimal(totais.eficiencia)}%
            </p>
          </div>
          <div className="p-4">
            <p className="text-[9px] font-black uppercase tracking-widest text-slate-500">Carga horária (h)</p>
            <p className="text-xl font-black text-slate-900 mt-1">{formatarDecimal(totais.carga)}</p>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[980px]">
            <thead>
              <tr className="bg-slate-900 text-white">
                <th className="px-3 py-3 text-[9px] font-black uppercase tracking-widest">Data</th>
                <th className="px-3 py-3 text-[9px] font-black uppercase tracking-widest">Turno</th>
                <th className="px-3 py-3 text-[9px] font-black uppercase tracking-widest">Linha</th>
                <th className="px-3 py-3 text-[9px] font-black uppercase tracking-widest">Produto</th>
                <th className="px-3 py-3 text-[9px] font-black uppercase tracking-widest">Lote</th>
                <th className="px-3 py-3 text-[9px] font-black uppercase tracking-widest text-right">Carga (h)</th>
                <th className="px-3 py-3 text-[9px] font-black uppercase tracking-widest text-right">Produzido</th>
                <th className="px-3 py-3 text-[9px] font-black uppercase tracking-widest text-right">Capacidade</th>
                <th className="px-3 py-3 text-[9px] font-black uppercase tracking-widest text-right">Eficiência</th>
                <th className="px-3 py-3 text-[9px] font-black uppercase tracking-widest">Observações</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={10} className="px-4 py-12 text-center text-slate-500 font-bold uppercase tracking-widest text-xs">
                    <div className="flex items-center justify-center gap-3">
                      <Loader2 className="w-5 h-5 animate-spin text-emerald-600" /> Carregando apontamentos...
                    </div>
                  </td>
                </tr>
              ) : registros.length === 0 ? (
                <tr>
                  <td colSpan={10} className="px-4 py-12 text-center text-slate-500 font-bold uppercase tracking-widest text-xs">
                    Nenhum apontamento encontrado para os filtros selecionados.
                  </td>
                </tr>
              ) : (
                registros.map((r, idx) => {
                  const produzido = Number(r.quantidade_produzida) || 0;
                  const capacidade = Number(r.capacidade_producao) || 0;
                  const eficiencia = capacidade > 0 ? (produzido / capacidade) * 100 : 0;
                  return (
                    <tr key={r.id} className={idx % 2 === 0 ? 'bg-white' : 'bg-slate-50'}>
                      <td className="px-3 py-2.5 text-[11px] font-semibold text-slate-700 whitespace-nowrap border-b border-slate-100">{r.data_exibicao}</td>
                      <td className="px-3 py-2.5 text-[11px] font-semibold text-slate-700 whitespace-nowrap border-b border-slate-100 uppercase">{r.turno || '-'}</td>
                      <td className="px-3 py-2.5 text-[11px] font-bold text-slate-900 whitespace-nowrap border-b border-slate-100 uppercase">{r.nome_linha}</td>
                      <td className="px-3 py-2.5 text-[11px] font-semibold text-slate-700 border-b border-slate-100 uppercase">{r.nome_produto}</td>
                      <td className="px-3 py-2.5 text-[11px] font-mono font-semibold text-slate-600 whitespace-nowrap border-b border-slate-100 uppercase">{r.lote || '-'}</td>
                      <td className="px-3 py-2.5 text-[11px] font-semibold text-slate-700 text-right whitespace-nowrap border-b border-slate-100">{formatarDecimal(Number(r.carga_horaria) || 0)}</td>
                      <td className="px-3 py-2.5 text-[11px] font-black text-emerald-700 text-right whitespace-nowrap border-b border-slate-100">{formatarNumero(produzido)}</td>
                      <td className="px-3 py-2.5 text-[11px] font-semibold text-slate-700 text-right whitespace-nowrap border-b border-slate-100">{formatarNumero(capacidade)}</td>
                      <td className="px-3 py-2.5 text-[11px] font-bold text-right whitespace-nowrap border-b border-slate-100">
                        <span className={eficiencia >= 90 ? 'text-emerald-700' : eficiencia >= 70 ? 'text-amber-600' : 'text-red-600'}>
                          {formatarDecimal(eficiencia)}%
                        </span>
                      </td>
                      <td className="px-3 py-2.5 text-[10px] text-slate-600 border-b border-slate-100 max-w-[260px]">
                        <span className="line-clamp-2">{r.observacoes || '-'}</span>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
            {registros.length > 0 && (
              <tfoot>
                <tr className="bg-slate-100 border-t-2 border-slate-300">
                  <td colSpan={5} className="px-3 py-3 text-[10px] font-black uppercase tracking-widest text-slate-700">Total geral</td>
                  <td className="px-3 py-3 text-[11px] font-black text-slate-900 text-right">{formatarDecimal(totais.carga)}</td>
                  <td className="px-3 py-3 text-[11px] font-black text-emerald-700 text-right">{formatarNumero(totais.produzido)}</td>
                  <td className="px-3 py-3 text-[11px] font-black text-slate-900 text-right">{formatarNumero(totais.capacidade)}</td>
                  <td className="px-3 py-3 text-[11px] font-black text-right">
                    <span className={totais.eficiencia >= 90 ? 'text-emerald-700' : totais.eficiencia >= 70 ? 'text-amber-600' : 'text-red-600'}>
                      {formatarDecimal(totais.eficiencia)}%
                    </span>
                  </td>
                  <td className="px-3 py-3"></td>
                </tr>
              </tfoot>
            )}
          </table>
        </div>

        <div className="p-4 border-t border-slate-200 flex items-center justify-between gap-4 text-[9px] font-bold uppercase tracking-widest text-slate-500">
          <span>Documento para conferência operacional</span>
          <span>Assinatura: ________________________________________</span>
        </div>
      </div>

      <style dangerouslySetInnerHTML={{ __html: `
        @media print {
          body { background: white !important; }
          aside, nav, .print\\:hidden { display: none !important; }
          main { overflow: visible !important; height: auto !important; }
          .lg\\:pb-10 { padding-bottom: 0 !important; }
          @page { size: A4 landscape; margin: 8mm; }
        }
      `}} />
    </div>
  );
};

export default RelatorioApontamentoConferencia;
