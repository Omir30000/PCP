import React, { useEffect, useMemo, useState } from 'react';
import { supabase } from './lib/supabase';
import { Linha, Produto, RegistroProducao } from './types/database';
import {
  Calendar,
  Clock,
  Factory,
  Loader2,
  Printer,
  Search,
  ClipboardCheck,
  AlertOctagon,
} from 'lucide-react';

type Parada = {
  hora_inicio?: string | null;
  hora_fim?: string | null;
  tipo?: string;
  maquina?: string;
  maquina_id?: string;
  motivo?: string;
  duracao?: string | number;
};

type RegistroExpandido = RegistroProducao & {
  nome_linha?: string;
  nome_produto?: string;
  data_exibicao?: string;
  paradas_detalhadas?: Parada[];
};

const parseMinutos = (val: any): number => {
  if (val === null || val === undefined) return 0;
  if (typeof val === 'number' && !Number.isNaN(val)) return val;
  const m = String(val).match(/\d+/);
  return m ? parseInt(m[0], 10) : 0;
};

const calcDuracao = (inicio?: string | null, fim?: string | null): number => {
  if (!inicio || !fim) return 0;
  const [h1, m1] = inicio.split(':').map(Number);
  const [h2, m2] = fim.split(':').map(Number);
  if ([h1, m1, h2, m2].some((n) => Number.isNaN(n))) return 0;
  let diff = (h2 * 60 + m2) - (h1 * 60 + m1);
  if (diff < 0) diff += 24 * 60;
  return diff;
};

const formatMinHoras = (totalMin: number): string => {
  const min = Math.max(0, Math.round(totalMin || 0));
  const h = Math.floor(min / 60);
  const mm = min % 60;
  return `${h}h${String(mm).padStart(2, '0')}`;
};

const formatHoras = (horas: number): string => formatMinHoras((Number(horas) || 0) * 60);

const formatDuracao = (p: Parada): string => {
  const min = parseMinutos(p.duracao) || calcDuracao(p.hora_inicio, p.hora_fim);
  if (!min) return '-';
  const h = Math.floor(min / 60);
  const mm = min % 60;
  if (h > 0) return `${h}h${String(mm).padStart(2, '0')} (${min} min)`;
  return `${min} min`;
};

const RelatorioApontamentoConferencia: React.FC = () => {
  const hoje = new Date().toISOString().split('T')[0];
  const [data, setData] = useState(hoje);
  const [linhaFiltro, setLinhaFiltro] = useState('');
  const [turnoFiltro, setTurnoFiltro] = useState('');
  const [loading, setLoading] = useState(false);
  const [buscou, setBuscou] = useState(false);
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
        setLinhas(linhasRes.data);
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

  const norm = (v: any) => String(v || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();

  const turnoLabel = (v: string) => (v === '1' ? '1º Turno' : v === '2' ? '2º Turno' : v);

  const getInicioTurno = (t: string) => (t === '1' ? '06:00' : t === '2' ? '15:30' : '');
  const calcFimProducao = (inicio: string, cargaHoras: number) => {
    if (!inicio) return '';
    const [h, m] = inicio.split(':').map(Number);
    if (Number.isNaN(h) || Number.isNaN(m)) return '';
    const totalMin = h * 60 + m + Math.round((Number(cargaHoras) || 0) * 60);
    const normMin = ((totalMin % (24 * 60)) + (24 * 60)) % (24 * 60);
    const hh = Math.floor(normMin / 60);
    const mm = normMin % 60;
    return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
  };

  const fetchData = async () => {
    if (!data || !linhaFiltro || !turnoFiltro) return;
    setLoading(true);
    setBuscou(true);
    try {
      // Busca simples por data e filtra linha/turno no cliente (mais confiável)
      const { data: rows, error } = await supabase
        .from('registros_producao')
        .select('*')
        .eq('data_registro', data)
        .order('created_at', { ascending: true });

      if (error) throw error;

      const linhaNome = (linhasMap[linhaFiltro] || '').trim();

      const filtrados = (rows || []).filter((r: RegistroProducao) => {
        const rid = String(r.linha_id || '').trim();
        const rnome = String(r.linha_producao || '').trim();
        const matchLinha =
          rid === linhaFiltro ||
          rnome === linhaFiltro ||
          (linhaNome && (rnome.toLowerCase() === linhaNome.toLowerCase() || rid.toLowerCase() === linhaNome.toLowerCase()));

        // compara pelo número do turno (1 ou 2), independente de acentuação/símbolo
        const rt = norm(r.turno);
        const matchTurno = rt.startsWith(turnoFiltro) || rt.endsWith(` ${turnoFiltro}`) || rt.includes(` ${turnoFiltro} `) || rt === turnoFiltro;

        return matchLinha && matchTurno;
      });

      const enriquecidos: RegistroExpandido[] = filtrados.map((r: RegistroProducao) => {
        const [y, m, d] = (r.data_registro || '').split('-');
        const paradas = Array.isArray(r.paradas) ? (r.paradas as Parada[]) : [];
        const paradasOrdenadas = [...paradas].sort((a, b) => (a.hora_inicio || '').localeCompare(b.hora_inicio || ''));
        return {
          ...r,
          data_exibicao: y && m && d ? `${d}/${m}/${y}` : r.data_registro,
          nome_linha: linhasMap[r.linha_id || ''] || linhasMap[r.linha_producao] || r.linha_producao || '-',
          nome_produto: produtosMap[r.produto_id || ''] || produtosMap[r.produto_volume] || r.produto_volume || '-',
          paradas_detalhadas: paradasOrdenadas,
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

  const normTipo = (v: any) => String(v || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ').trim();
  const isParadaProgramada = (p: Parada) => normTipo(p.tipo).includes('parada programada');

  const totais = useMemo(() => {
    const produzido = registros.reduce((acc, r) => acc + (Number(r.quantidade_produzida) || 0), 0);
    const carga = registros.reduce((acc, r) => acc + (Number(r.carga_horaria) || 0), 0);
    const capacidadeBruta = registros.reduce((acc, r) => acc + (Number(r.capacidade_producao) || 0), 0);

    let paradasProgramadasMin = 0;
    let totalParadasMin = 0;
    registros.forEach((r) => {
      const ps = r.paradas_detalhadas || [];
      ps.forEach((p) => {
        const min = parseMinutos(p.duracao) || calcDuracao(p.hora_inicio, p.hora_fim);
        if (isParadaProgramada(p)) paradasProgramadasMin += min;
        else totalParadasMin += min;
      });
    });

    // Eficiência sem contar paradas programadas (desconta da capacidade proporcionalmente)
    const cargaMin = carga * 60;
    const cargaEfetivaMin = Math.max(0, cargaMin - paradasProgramadasMin);
    const fatorEfetivo = cargaMin > 0 ? (cargaEfetivaMin / cargaMin) : 1;
    const capacidadeEfetiva = capacidadeBruta * fatorEfetivo;
    const eficiencia = capacidadeEfetiva > 0 ? (produzido / capacidadeEfetiva) * 100 : 0;

    return { produzido, capacidade: capacidadeEfetiva, eficiencia, carga, registros: registros.length, totalParadasMin };
  }, [registros]);

  const paradasHoraAHora = useMemo(() => {
    const itens: Array<Parada & { registro_linha: string; registro_produto: string; registro_turno: string; duracao_min: number }> = [];
    registros.forEach((r) => {
      (r.paradas_detalhadas || []).forEach((p) => {
        // Não exibe paradas programadas
        if (isParadaProgramada(p)) return;
        itens.push({
          ...p,
          registro_linha: r.nome_linha || '-',
          registro_produto: r.nome_produto || '-',
          registro_turno: r.turno || '-',
          duracao_min: parseMinutos(p.duracao) || calcDuracao(p.hora_inicio, p.hora_fim),
        });
      });
    });
    return itens.sort((a, b) => (a.hora_inicio || '99:99').localeCompare(b.hora_inicio || '99:99'));
  }, [registros]);

  const formatarNumero = (v: number) => v.toLocaleString('pt-BR');
  const formatarDecimal = (v: number) => v.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });

  const dataLabel = () => {
    const [y, m, d] = data.split('-');
    return d ? `${d}/${m}/${y}` : data;
  };

  const filtrosOk = !!data && !!linhaFiltro && !!turnoFiltro;

  return (
    <div className="space-y-6 animate-in fade-in duration-500 print:space-y-2">
      <div className="flex flex-col xl:flex-row items-center justify-between gap-6 bg-slate-900/90 backdrop-blur-md p-6 rounded-2xl border border-white/10 shadow-2xl print:hidden">
        <div className="flex items-center gap-4 w-full xl:w-auto">
          <div className="p-3 bg-emerald-600 rounded-xl text-white shadow-lg shadow-emerald-500/20">
            <ClipboardCheck className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-xl font-bold uppercase tracking-tight text-white leading-tight">Apontamento Conferência</h2>
            <p className="text-[10px] font-semibold text-slate-400 uppercase tracking-widest leading-none mt-1">Conferência do apontamento e paradas (hora a hora)</p>
          </div>
        </div>

        <button
          onClick={() => window.print()}
          className="px-6 py-3 bg-slate-800 text-white rounded-xl text-xs font-black uppercase tracking-widest hover:bg-slate-700 transition-all flex items-center gap-2 border border-white/10 shadow-xl"
        >
          <Printer className="w-4 h-4" /> Imprimir
        </button>
      </div>

      <form
        onSubmit={(e) => { e.preventDefault(); fetchData(); }}
        className="bg-slate-900/50 backdrop-blur-md p-6 rounded-2xl border border-white/10 grid grid-cols-1 md:grid-cols-4 gap-4 items-end shadow-xl print:hidden"
      >
        <div className="flex flex-col gap-2">
          <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest flex items-center gap-2">
            <Calendar className="w-3 h-3 text-emerald-400" /> Data
          </label>
          <input
            type="date"
            value={data}
            onChange={(e) => setData(e.target.value)}
            className="w-full bg-white/10 border border-white/10 rounded-xl px-4 py-3 text-sm text-white focus:border-emerald-500 outline-none transition-all font-bold"
            required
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
            required
          >
            <option value="" className="bg-slate-900">Selecione a linha</option>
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
            required
          >
            <option value="" className="bg-slate-900">Selecione o turno</option>
            <option value="1" className="bg-slate-900">{'1º Turno'}</option>
            <option value="2" className="bg-slate-900">{'2º Turno'}</option>
          </select>
        </div>

        <button
          type="submit"
          disabled={loading || !filtrosOk}
          className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-black py-3.5 rounded-xl flex items-center justify-center gap-2 transition-all active:scale-95 shadow-lg shadow-emerald-500/20 disabled:opacity-50"
        >
          {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : <Search className="w-5 h-5" />}
          {loading ? 'BUSCANDO...' : 'FILTRAR'}
        </button>
      </form>

      {!filtrosOk && !buscou && (
        <div className="bg-slate-900/40 border border-white/10 rounded-2xl p-6 text-center text-slate-400 text-sm font-semibold print:hidden">
          Selecione a <span className="text-white">data</span>, a <span className="text-white">linha</span> e o <span className="text-white">turno</span> para exibir o apontamento.
        </div>
      )}

      {/* Área imprimível */}
      <div className="bg-white text-slate-900 rounded-2xl shadow-2xl overflow-hidden print:shadow-none print:rounded-none">
        <div className="p-6 border-b-2 border-slate-200">
          <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-4">
            <div>
              <p className="text-[10px] font-black uppercase tracking-[0.25em] text-emerald-700">Nexus PCP • Relatórios de Produção</p>
              <h1 className="text-2xl font-black uppercase tracking-tight text-slate-900 mt-1">Apontamento Conferência</h1>
              <p className="text-xs font-semibold text-slate-500 mt-2 uppercase tracking-wide">
                Data: <span className="text-slate-800">{dataLabel()}</span>
                &nbsp;|&nbsp; Linha: <span className="text-slate-800">{linhasMap[linhaFiltro] || 'Não selecionada'}</span>
                &nbsp;|&nbsp; Turno: <span className="text-slate-800">{turnoFiltro ? turnoLabel(turnoFiltro) : 'Não selecionado'}</span>
                {turnoFiltro && (
                  <>
                    &nbsp;|&nbsp; Início: <span className="text-slate-800">{getInicioTurno(turnoFiltro)}</span>
                    &nbsp;|&nbsp; Fim previsto: <span className="text-slate-800">{calcFimProducao(getInicioTurno(turnoFiltro), totais.carga) || '-'}</span>
                  </>
                )}
              </p>
            </div>
            <div className="text-right">
              <p className="text-[9px] font-black uppercase tracking-widest text-slate-400">Gerado em</p>
              <p className="text-sm font-bold text-slate-800">{new Date().toLocaleString('pt-BR')}</p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-6 gap-0 border-b border-slate-200 bg-slate-50">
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
          <div className="p-4 border-r border-slate-200">
            <p className="text-[9px] font-black uppercase tracking-widest text-slate-500">Carga horária (h)</p>
            <p className="text-xl font-black text-slate-900 mt-1">{formatHoras(totais.carga)}</p>
          </div>
          <div className="p-4">
            <p className="text-[9px] font-black uppercase tracking-widest text-slate-500">Paradas</p>
            <p className="text-xl font-black text-amber-600 mt-1">{formatarNumero(totais.totalParadasMin)} min</p>
            <p className="text-[10px] font-bold text-amber-700/80 mt-0.5">{formatMinHoras(totais.totalParadasMin)}</p>
          </div>
        </div>

        <div className="px-6 py-3 bg-slate-100 border-b border-slate-200">
          <h3 className="text-[11px] font-black uppercase tracking-widest text-slate-700 flex items-center gap-2">
            <ClipboardCheck className="w-4 h-4 text-emerald-700" /> Apontamento do turno
          </h3>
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
                <th className="px-3 py-3 text-[9px] font-black uppercase tracking-widest text-right">Carga</th>
                <th className="px-3 py-3 text-[9px] font-black uppercase tracking-widest text-center">Início</th>
                <th className="px-3 py-3 text-[9px] font-black uppercase tracking-widest text-center">Fim</th>
                <th className="px-3 py-3 text-[9px] font-black uppercase tracking-widest text-right">Produzido</th>
                <th className="px-3 py-3 text-[9px] font-black uppercase tracking-widest text-right">Capacidade</th>
                <th className="px-3 py-3 text-[9px] font-black uppercase tracking-widest text-right">Eficiência</th>
                <th className="px-3 py-3 text-[9px] font-black uppercase tracking-widest">Observações</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={12} className="px-4 py-12 text-center text-slate-500 font-bold uppercase tracking-widest text-xs">
                    <div className="flex items-center justify-center gap-3">
                      <Loader2 className="w-5 h-5 animate-spin text-emerald-600" /> Carregando apontamentos...
                    </div>
                  </td>
                </tr>
              ) : registros.length === 0 ? (
                <tr>
                  <td colSpan={12} className="px-4 py-12 text-center text-slate-500 font-bold uppercase tracking-widest text-xs">
                    {buscou ? 'Nenhum apontamento encontrado para os filtros selecionados.' : 'Selecione os filtros e clique em Filtrar.'}
                  </td>
                </tr>
              ) : (
                registros.map((r, idx) => {
                  const produzido = Number(r.quantidade_produzida) || 0;
                  const capacidadeBruta = Number(r.capacidade_producao) || 0;
                  const cargaMin = (Number(r.carga_horaria) || 0) * 60;
                  const progMin = (r.paradas_detalhadas || []).filter(isParadaProgramada).reduce((a, p) => a + (parseMinutos(p.duracao) || calcDuracao(p.hora_inicio, p.hora_fim)), 0);
                  const fator = cargaMin > 0 ? Math.max(0, cargaMin - progMin) / cargaMin : 1;
                  const capacidade = capacidadeBruta * fator;
                  const eficiencia = capacidade > 0 ? (produzido / capacidade) * 100 : 0;
                  return (
                    <tr key={r.id} className={idx % 2 === 0 ? 'bg-white' : 'bg-slate-50'}>
                      <td className="px-3 py-2.5 text-[11px] font-semibold text-slate-700 whitespace-nowrap border-b border-slate-100">{r.data_exibicao}</td>
                      <td className="px-3 py-2.5 text-[11px] font-semibold text-slate-700 whitespace-nowrap border-b border-slate-100 uppercase">{r.turno || '-'}</td>
                      <td className="px-3 py-2.5 text-[11px] font-bold text-slate-900 whitespace-nowrap border-b border-slate-100 uppercase">{r.nome_linha}</td>
                      <td className="px-3 py-2.5 text-[11px] font-semibold text-slate-700 border-b border-slate-100 uppercase">{r.nome_produto}</td>
                      <td className="px-3 py-2.5 text-[11px] font-mono font-semibold text-slate-600 whitespace-nowrap border-b border-slate-100 uppercase">{r.lote || '-'}</td>
                      <td className="px-3 py-2.5 text-[11px] font-semibold text-slate-700 text-right whitespace-nowrap border-b border-slate-100">{formatHoras(Number(r.carga_horaria) || 0)}</td>
                      <td className="px-3 py-2.5 text-[11px] font-mono font-semibold text-slate-700 text-center whitespace-nowrap border-b border-slate-100">{getInicioTurno(turnoFiltro)}</td>
                      <td className="px-3 py-2.5 text-[11px] font-mono font-semibold text-slate-700 text-center whitespace-nowrap border-b border-slate-100">{calcFimProducao(getInicioTurno(turnoFiltro), Number(r.carga_horaria) || 0) || '-'}</td>
                      <td className="px-3 py-2.5 text-[11px] font-black text-emerald-700 text-right whitespace-nowrap border-b border-slate-100">{formatarNumero(produzido)}</td>
                      <td className="px-3 py-2.5 text-[11px] font-semibold text-slate-700 text-right whitespace-nowrap border-b border-slate-100">{formatarNumero(Math.round(capacidade))}</td>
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
                  <td className="px-3 py-3 text-[11px] font-black text-slate-900 text-right">{formatHoras(totais.carga)}</td>
                  <td className="px-3 py-3 text-[11px] font-mono font-black text-slate-900 text-center">{getInicioTurno(turnoFiltro) || '-'}</td>
                  <td className="px-3 py-3 text-[11px] font-mono font-black text-slate-900 text-center">{calcFimProducao(getInicioTurno(turnoFiltro), totais.carga) || '-'}</td>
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

        <div className="px-6 py-3 bg-amber-50 border-y border-amber-200">
          <h3 className="text-[11px] font-black uppercase tracking-widest text-amber-800 flex items-center gap-2">
            <AlertOctagon className="w-4 h-4 text-amber-600" /> Paradas / Downtime (hora a hora)
          </h3>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[980px]">
            <thead>
              <tr className="bg-slate-800 text-white">
                <th className="px-3 py-3 text-[9px] font-black uppercase tracking-widest">Início</th>
                <th className="px-3 py-3 text-[9px] font-black uppercase tracking-widest">Fim</th>
                <th className="px-3 py-3 text-[9px] font-black uppercase tracking-widest">Duração</th>
                <th className="px-3 py-3 text-[9px] font-black uppercase tracking-widest">Tipo</th>
                <th className="px-3 py-3 text-[9px] font-black uppercase tracking-widest">Máquina</th>
                <th className="px-3 py-3 text-[9px] font-black uppercase tracking-widest">Motivo</th>
                <th className="px-3 py-3 text-[9px] font-black uppercase tracking-widest">Produto</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-slate-500 font-bold uppercase tracking-widest text-xs">
                    Carregando paradas...
                  </td>
                </tr>
              ) : paradasHoraAHora.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-slate-500 font-bold uppercase tracking-widest text-xs">
                    {buscou ? 'Nenhuma parada registrada para este apontamento.' : 'Selecione os filtros para visualizar as paradas.'}
                  </td>
                </tr>
              ) : (
                paradasHoraAHora.map((p, idx) => (
                  <tr key={`${p.hora_inicio}-${p.hora_fim}-${idx}`} className={idx % 2 === 0 ? 'bg-white' : 'bg-amber-50/40'}>
                    <td className="px-3 py-2.5 text-[11px] font-mono font-bold text-amber-700 whitespace-nowrap border-b border-slate-100">{p.hora_inicio || '--:--'}</td>
                    <td className="px-3 py-2.5 text-[11px] font-mono font-bold text-amber-700 whitespace-nowrap border-b border-slate-100">{p.hora_fim || '--:--'}</td>
                    <td className="px-3 py-2.5 text-[11px] font-semibold text-slate-700 whitespace-nowrap border-b border-slate-100">{formatDuracao(p)}</td>
                    <td className="px-3 py-2.5 text-[10px] font-bold text-slate-700 uppercase border-b border-slate-100">{p.tipo || '-'}</td>
                    <td className="px-3 py-2.5 text-[10px] font-bold text-slate-700 uppercase border-b border-slate-100">{p.maquina || p.maquina_id || 'GERAL'}</td>
                    <td className="px-3 py-2.5 text-[10px] text-slate-700 uppercase border-b border-slate-100">{p.motivo || '-'}</td>
                    <td className="px-3 py-2.5 text-[10px] text-slate-600 uppercase border-b border-slate-100">{p.registro_produto}</td>
                  </tr>
                ))
              )}
            </tbody>
            {paradasHoraAHora.length > 0 && (
              <tfoot>
                <tr className="bg-amber-50 border-t-2 border-amber-200">
                  <td colSpan={2} className="px-3 py-3 text-[10px] font-black uppercase tracking-widest text-amber-800">Total de paradas</td>
                  <td className="px-3 py-3 text-[11px] font-black text-amber-800">{formatarNumero(totais.totalParadasMin)} min ({formatMinHoras(totais.totalParadasMin)})</td>
                  <td colSpan={4} className="px-3 py-3 text-[10px] font-semibold text-amber-700">{paradasHoraAHora.length} registro(s) de parada</td>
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




