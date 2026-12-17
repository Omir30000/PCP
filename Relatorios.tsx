
import React, { useState, useEffect, useMemo, useRef } from 'react';
import { supabase } from './lib/supabase';
import { Produto, Linha, RegistroProducao } from './types/database';
import {
  Printer,
  Calendar,
  Search,
  Loader2,
  TrendingUp,
  AlertCircle,
  Activity,
  ShieldCheck,
  Package,
  Layers,
  Factory,
  MessageSquare as MessageSquareIcon,
  Calculator,
  UserCheck,
  FileText,
  AlertTriangle
} from 'lucide-react';

const Relatorios: React.FC = () => {
  const getHoje = () => new Date().toISOString().split('T')[0];
  const [dataInicio, setDataInicio] = useState(getHoje());
  const [dataFim, setDataFim] = useState(getHoje());
  const [loading, setLoading] = useState(false);
  const [registros, setRegistros] = useState<any[]>([]);
  const [linhas, setLinhas] = useState<Linha[]>([]);
  const reportRef = useRef<HTMLDivElement>(null);

  // Helper técnico para extração segura de minutos do JSONB
  const parseMinutos = (val: any): number => {
    if (val === null || val === undefined) return 0;
    if (typeof val === 'number') return val;
    const match = String(val).match(/\d+/);
    return match ? parseInt(match[0]) : 0;
  };

  const [produtos, setProdutos] = useState<any[]>([]);
  const produtosMapRef = useRef<Record<string, any>>({});

  const fetchRelatorioData = async () => {
    setLoading(true);
    try {
      const [linesData, produtosData] = await Promise.all([
        supabase.from('linhas').select('*').order('nome'),
        supabase.from('produtos').select('*')
      ]);

      // Busca paginada para superar o limite padr?o de 1000 linhas do Supabase
      const pageSize = 1000;
      let allRegs: any[] = [];
      let from = 0;
      while (true) {
        const { data, error } = await supabase
          .from('registros_producao')
          .select('*')
          .gte('data_registro', dataInicio)
          .lte('data_registro', dataFim)
          .order('data_registro', { ascending: true })
          .range(from, from + pageSize - 1);
        if (error) throw error;
        if (!data || data.length === 0) break;
        allRegs = allRegs.concat(data);
        if (data.length < pageSize) break;
        from += pageSize;
      }

      if (linesData.data) setLinhas(linesData.data);
      if (produtosData.data) {
        setProdutos(produtosData.data);
        const map: Record<string, any> = {};
        produtosData.data.forEach((p: any) => {
          map[p.id] = p;
          map[p.nome] = p;
        });
        produtosMapRef.current = map;
      }
      setRegistros(allRegs);
    } catch (err) {
      console.error("Erro na consolidação do relatório:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRelatorioData();
  }, []);

  const handlePrint = () => {
    if (!reportRef.current) return;
    const printWindow = window.open('', '_blank');
    if (!printWindow) return;

    const content = reportRef.current.innerHTML;
    printWindow.document.write(`
      <!DOCTYPE html>
      <html lang="pt-BR">
      <head>
          <meta charset="UTF-8">
          <title>BOLETIM DIÁRIO - NEXUS PCP</title>
          <script src="https://cdn.tailwindcss.com"></script>
          <style>
            @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;700;900&display=swap');
            body { font-family: 'Inter', sans-serif; background: white !important; color: #1e293b; padding: 0; margin: 0; }
            @media print {
              @page { size: A4 portrait; margin: 1cm; }
              body { zoom: 0.95; }
              .print\\:hidden { display: none !important; }
              .break-inside-avoid { break-inside: avoid; page-break-inside: avoid; }
              .bg-slate-900 { background-color: #0f172a !important; color: white !important; -webkit-print-color-adjust: exact; }
            }
          </style>
      </head>
      <body>
          <div class="p-4">${content}</div>
          <script>window.onload = () => { setTimeout(() => { window.print(); window.close(); }, 600); };</script>
      </body>
      </html>
    `);
    printWindow.document.close();
  };

  const formatarDataBR = (dateStr: string) => {
    if (!dateStr) return '';
    const [year, month, day] = dateStr.split('-');
    return `${day}/${month}/${year}`;
  };

  const extrairNumeroLinha = (valor: string): string | null => {
    const s = String(valor || '').trim();
    if (!s) return null;
    const m = s.match(/linha\s*0*(\d+)/i);
    if (m) return m[1];
    const onlyNum = s.match(/^0*(\d+)$/);
    if (onlyNum) return onlyNum[1];
    return null;
  };

  const analytics = useMemo(() => {
    const linhaIdToNum: Record<string, string> = {};
    linhas.forEach(l => {
      const n = extrairNumeroLinha(l.nome);
      if (n) linhaIdToNum[l.id] = n;
    });

    const resolverNumeroLinha = (r: any): string | null => {
      // 1) tenta pelo nome/texto da linha_producao
      const n = extrairNumeroLinha(r.linha_producao);
      if (n) return n;
      // 2) se linha_producao guarda o ID da linha
      if (r.linha_producao && linhaIdToNum[r.linha_producao]) return linhaIdToNum[r.linha_producao];
      // 3) tenta pelo linha_id
      if (r.linha_id && linhaIdToNum[r.linha_id]) return linhaIdToNum[r.linha_id];
      // 4) tenta casar linha_producao com nome exato de alguma linha
      if (r.linha_producao) {
        const regNome = String(r.linha_producao).toUpperCase().trim();
        const found = linhas.find(l => String(l.nome || '').toUpperCase().trim() === regNome);
        if (found) return extrairNumeroLinha(found.nome);
      }
      return null;
    };

    const idsSet = new Set<string>();
    linhas.forEach(l => { const n = extrairNumeroLinha(l.nome); if (n) idsSet.add(n); });
    registros.forEach(r => { const n = resolverNumeroLinha(r); if (n) idsSet.add(n); });
    let idsLinhas = Array.from(idsSet).sort((a, b) => Number(a) - Number(b));
    if (idsLinhas.length === 0) idsLinhas = ['1', '2', '3', '4', '5'];

    const d1 = new Date(dataInicio);
    const d2 = new Date(dataFim);
    const diffTime = Math.abs(d2.getTime() - d1.getTime());
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24)) + 1;

    let totalCargaHorariaGlobalMin = 0;
    const bottlenecksMap: Record<string, number> = {};

    const linesSummary = idsLinhas.map(num => {
      const regsDaLinha = registros.filter(r => resolverNumeroLinha(r) === num);

      let totalQty = 0;
      let totalDowntimeLinha = 0;
      let totalCapNominalLinha = 0;
      let totalCargaHorariaLinha = 0;
      let status: 'active' | 'inactive' = 'inactive';
      
      // Detalhamento por SKU
      const skusMap: Record<string, { 
        nome: string, 
        unidades: number, 
        pacotes: number, 
        paletes: number,
        horas: number,
        unidadesPorFardo: number,
        fardosPorPalete: number
      }> = {};

      if (regsDaLinha.length > 0) {
        status = 'active';
        totalQty = regsDaLinha.reduce((acc, r) => acc + (Number(r.quantidade_produzida) || 0), 0);

        regsDaLinha.forEach(r => {
          const cap = Number(r.capacidade_producao) || 0;
          totalCapNominalLinha += cap;
          totalCargaHorariaLinha += (Number(r.carga_horaria) || 0);

          const paradas = Array.isArray(r.paradas) ? r.paradas : [];
          const downtimeRegMin = paradas.reduce((a: number, b: any) => {
            const min = parseMinutos(b.duracao || b.tempo || b.total_min || 0);
            const motivo = (b.motivo || b.equipamento || 'OUTROS').toUpperCase();
            bottlenecksMap[motivo] = (bottlenecksMap[motivo] || 0) + min;
            return a + min;
          }, 0);
          totalDowntimeLinha += downtimeRegMin;

          const cargaHoras = Number(r.carga_horaria) || 8;
          totalCargaHorariaGlobalMin += (cargaHoras * 60);

          // Agrupamento por SKU
          const prod = produtosMapRef.current[r.produto_id] || produtosMapRef.current[r.produto_volume];
          if (prod) {
            const skuId = prod.id;
            if (!skusMap[skuId]) {
              skusMap[skuId] = {
                nome: prod.nome,
                unidades: 0,
                pacotes: 0,
                paletes: 0,
                horas: 0,
                unidadesPorFardo: Number(prod.unidades_por_fardo) || 12,
                fardosPorPalete: Number(prod.fardos_por_palete) || 100
              };
            }
            skusMap[skuId].unidades += (Number(r.quantidade_produzida) || 0);
            skusMap[skuId].horas += (Number(r.carga_horaria) || 0);
          }
        });

        // Calcular PK e PLT para cada SKU
        Object.values(skusMap).forEach(sku => {
          sku.pacotes = Math.floor(sku.unidades / sku.unidadesPorFardo);
          sku.paletes = sku.pacotes / sku.fardosPorPalete;
        });
      }

      const skusSummary = Object.values(skusMap).sort((a, b) => b.unidades - a.unidades);
      const totalBundles = skusSummary.reduce((acc, s) => acc + s.pacotes, 0);
      const totalPallets = skusSummary.reduce((acc, s) => acc + s.paletes, 0);

      // SINCRO COM BOLETIM IA: Efici?ncia = Produzido / Capacidade Nominal
      const eficiencia = totalCapNominalLinha > 0 ? (totalQty / totalCapNominalLinha) * 100 : 0;

      return {
        id: num,
        nome: `Linha ${num}`,
        status,
        producaoTotal: totalQty,
        totalBundles,
        totalPallets: parseFloat(totalPallets.toFixed(1)),
        eficiencia,
        capNominal: totalCapNominalLinha,
        cargaHoraria: totalCargaHorariaLinha,
        downtime: totalDowntimeLinha || 0,
        skusSummary
      };
    });

    // Totais calculados sobre TODOS os registros do per?odo (fonte ?nica, sem perder registro n?o resolvido por linha)
    const totalProduzidoGeral = registros.reduce((acc, r) => acc + (Number(r.quantidade_produzida) || 0), 0);
    const totalCapNominalGeral = registros.reduce((acc, r) => acc + (Number(r.capacidade_producao) || 0), 0);
    const avgEfficiency = totalCapNominalGeral > 0 ? (totalProduzidoGeral / totalCapNominalGeral) * 100 : 0;

    const factoryTotals = {
      totalUnits: totalProduzidoGeral,
      bundles: linesSummary.reduce((acc, l) => acc + l.totalBundles, 0),
      pallets: parseFloat(linesSummary.reduce((acc, l) => acc + l.totalPallets, 0).toFixed(1)),
      avgEfficiency
    };

    // Matriz de Gargalos Formatada
    const bottlenecks = Object.entries(bottlenecksMap)
      .map(([name, value]) => ({
        name,
        value,
        impacto: totalCargaHorariaGlobalMin > 0 ? (value / totalCargaHorariaGlobalMin) * 100 : 0
      }))
      .sort((a, b) => b.value - a.value)
      .slice(0, 5);

    const observations = registros
      .filter(r => r.observacoes && r.observacoes.trim() !== '')
      .map(r => ({
        data: r.data_registro,
        linha: r.linha_producao,
        texto: r.observacoes,
        turno: r.turno
      }));

    return { linesSummary, bottlenecks, factoryTotals, observations, diffDays };
  }, [registros, dataInicio, dataFim, linhas]);

  return (
    <div className="w-full max-w-[98%] mx-auto space-y-4 lg:space-y-6 animate-in fade-in duration-500 pb-12 font-sans text-slate-900 print:text-black">

      {/* Controles do Relatório Premium */}
      <div className="flex flex-col lg:flex-row items-center justify-between gap-6 bg-slate-900/90 backdrop-blur-md p-6 rounded-2xl border border-white/10 shadow-2xl print:hidden">
        <div className="flex items-center gap-4 w-full lg:w-auto">
          <div className="p-3 bg-blue-600 rounded-xl text-white shadow-lg shadow-blue-500/20">
            <Calculator className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-xl font-bold uppercase tracking-tight text-white leading-tight">Gerador de Boletim</h2>
            <p className="text-[10px] font-semibold text-slate-400 uppercase tracking-widest">Consolidação Industrial em A4</p>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row items-center gap-4 w-full lg:w-auto">
          <div className="flex items-center gap-3 bg-white/10 px-4 py-2 rounded-2xl border-2 border-white/5 focus-within:border-blue-500 transition-all shadow-sm">
            <Calendar className="w-5 h-5 text-blue-400" />
            <div className="flex flex-col">
              <span className="text-[8px] font-black text-slate-400 uppercase tracking-widest leading-none mb-1">Início / Fim</span>
              <div className="flex items-center gap-2">
                <input
                  type="date"
                  value={dataInicio}
                  onChange={e => setDataInicio(e.target.value)}
                  className="bg-transparent text-[11px] font-black outline-none uppercase text-white cursor-pointer hover:text-blue-400 transition-colors"
                  title="Data Inicial"
                />
                <span className="text-slate-500 font-bold">-</span>
                <input
                  type="date"
                  value={dataFim}
                  onChange={e => setDataFim(e.target.value)}
                  className="bg-transparent text-[11px] font-black outline-none uppercase text-white cursor-pointer hover:text-blue-400 transition-colors"
                  title="Data Final"
                />
              </div>
            </div>
          </div>

          <button
            onClick={fetchRelatorioData}
            disabled={loading}
            className="px-6 py-3 bg-blue-600 text-white rounded-xl text-xs font-black uppercase tracking-widest hover:bg-blue-700 active:scale-95 transition-all flex items-center gap-2 shadow-lg shadow-blue-500/20 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
            {loading ? 'Sincronizando...' : 'Sincronizar'}
          </button>

          <button
            onClick={handlePrint}
            className="px-6 py-3 bg-slate-800 text-white rounded-xl text-xs font-black uppercase tracking-widest hover:bg-slate-700 transition-all flex items-center gap-2 border border-white/10 shadow-xl"
          >
            <Printer className="w-4 h-4" />
            Imprimir A4
          </button>
        </div>
      </div>

      <div ref={reportRef} className="bg-white p-0 space-y-8 print:p-0">

        {/* Cabeçalho Institucional */}
        <header className="flex justify-between items-start border-b-2 border-slate-900 pb-6 break-inside-avoid">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 bg-slate-900 rounded-lg flex items-center justify-center font-black text-white text-3xl">P</div>
            <div>
              <h1 className="text-2xl font-black text-slate-900 uppercase tracking-tighter leading-none">Smart Production Hub</h1>
              <p className="text-[10px] font-bold text-slate-500 uppercase tracking-[0.2em] mt-1">Boletim Diário de Operações Industriais</p>
            </div>
          </div>

          <div className="flex gap-4">
            <div className="border border-slate-200 rounded-lg px-4 py-2 text-right bg-slate-50">
              <p className="text-[8px] font-black text-slate-400 uppercase tracking-widest">Data de Emissão</p>
              <p className="text-xs font-black text-slate-900">{new Date().toLocaleDateString('pt-BR')}</p>
            </div>
            <div className="border border-slate-900 rounded-lg px-6 py-2 text-right bg-slate-900 text-white">
              <p className="text-[8px] font-black text-slate-400 uppercase tracking-widest">Período Fiscal</p>
              <p className="text-sm font-black uppercase leading-none mt-1">
                {dataInicio === dataFim ? formatarDataBR(dataInicio) : `${formatarDataBR(dataInicio)} - ${formatarDataBR(dataFim)}`}
              </p>
            </div>
          </div>
        </header>

        {/* Grade de Desempenho por CT */}
        <section className="space-y-4">
          <h3 className="text-[10px] font-black text-slate-800 uppercase tracking-[0.3em] flex items-center gap-2">
            <Activity className="w-3.5 h-3.5 text-blue-600" /> I. Desempenho Isolado por Centro de Trabalho
          </h3>

          <div className="grid grid-cols-2 gap-4">
            {analytics.linesSummary.map(line => (
              <div
                key={line.id}
                className={`p-4 border rounded-xl space-y-3 break-inside-avoid ${line.status === 'active' ? 'border-slate-200 bg-white shadow-sm' : 'border-slate-100 bg-slate-50 opacity-60 grayscale'
                  }`}
              >
                <div className="flex justify-between items-center border-b border-slate-100 pb-2">
                  <span className="text-[10px] font-black text-slate-500 uppercase tracking-widest">{line.nome}</span>
                  <span className={`text-[8px] font-black px-2 py-0.5 rounded ${line.status === 'active' ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-200 text-slate-500'} uppercase`}>
                    {line.status === 'active' ? 'Operante' : 'Inativa'}
                  </span>
                </div>

                <div className="flex justify-between items-end">
                  <div>
                    <p className="text-[8px] font-black text-slate-400 uppercase mb-0.5">Produção Realizada</p>
                    <p className="text-xl font-black text-slate-900 leading-none">
                      {line.producaoTotal.toLocaleString()} <span className="text-[10px] text-slate-400 uppercase font-bold">un</span>
                    </p>
                  </div>
                  <div className="text-center">
                    <p className="text-[8px] font-black text-slate-400 uppercase mb-0.5">Carga</p>
                    <p className="text-sm font-bold text-slate-900 leading-none">{(line.cargaHoraria || 0).toFixed(2)}h</p>
                  </div>
                  <div className="text-right">
                    <p className="text-[8px] font-black text-slate-400 uppercase mb-0.5">Downtime JSONB</p>
                    <p className="text-sm font-bold text-red-600">{line.downtime || 0}m</p>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2 py-2 bg-slate-50 rounded-lg px-3">
                  <div className="flex items-center gap-2">
                    <Package className="w-3 h-3 text-slate-400" />
                    <span className="text-[10px] font-black text-slate-700">{line.totalBundles.toLocaleString()} <span className="text-slate-400 font-bold">PK</span></span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Layers className="w-3 h-3 text-slate-400" />
                    <span className="text-[10px] font-black text-slate-700">{line.totalPallets.toFixed(1)} <span className="text-slate-400 font-bold">PLT</span></span>
                  </div>
                </div>

                {line.status === 'active' && line.skusSummary.length > 0 && (
                  <div className="bg-slate-50/50 rounded-lg overflow-hidden border border-slate-100">
                    <div className="bg-slate-100/50 px-3 py-1 flex justify-between items-center text-[7px] font-black text-slate-400 uppercase tracking-widest border-b border-slate-100">
                      <span>Detalhamento SKU</span>
                      <div className="flex gap-3 pr-1">
                        <span className="w-10 text-right">UN</span>
                        <span className="w-8 text-right">H</span>
                        <span className="w-12 text-right">UN/H</span>
                        <span className="w-8 text-right">PK</span>
                        <span className="w-8 text-right">PLT</span>
                      </div>
                    </div>
                    <div className="divide-y divide-slate-100/50 max-h-[120px] overflow-y-auto no-scrollbar">
                      {line.skusSummary.map((sku, idx) => (
                        <div key={idx} className="px-3 py-1.5 flex justify-between items-center">
                          <span className="text-[9px] font-bold text-slate-700 truncate mr-2" title={sku.nome}>{sku.nome}</span>
                          <div className="flex gap-3 items-center shrink-0">
                            <span className="text-[9px] font-black text-slate-900 w-10 text-right">{sku.unidades.toLocaleString()}</span>
                            <span className="text-[9px] font-bold text-slate-500 w-8 text-right">{sku.horas.toFixed(1)}h</span>
                            <span className="text-[9px] font-black text-emerald-600 w-12 text-right">
                              {sku.horas > 0 ? Math.round(sku.unidades / sku.horas).toLocaleString() : '0'}
                            </span>
                            <span className="text-[9px] font-bold text-slate-500 w-8 text-right">{sku.pacotes.toLocaleString()}</span>
                            <span className="text-[9px] font-bold text-blue-600 w-8 text-right">{sku.paletes.toFixed(1)}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}


                <div className="space-y-1">
                  <div className="flex justify-between items-center">
                    <span className="text-[8px] font-black text-slate-400 uppercase tracking-widest">Eficiência (Sincro)</span>
                    <span className={`text-[10px] font-black ${line.eficiencia >= 80 ? 'text-emerald-600' : 'text-blue-600'}`}>
                      {line.eficiencia > 0 ? line.eficiencia.toFixed(1) : '0.0'}%
                    </span>
                  </div>
                  <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-1000 ${line.eficiencia >= 80 ? 'bg-emerald-500' : 'bg-blue-600'}`}
                      style={{ width: `${Math.min(100, line.eficiencia)}%` }}
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Matrix de Gargalos e Totais Globais */}
        <div className="grid grid-cols-2 gap-6 items-start">
          <section className="space-y-4 break-inside-avoid">
            <h3 className="text-[10px] font-black text-slate-800 uppercase tracking-[0.3em] flex items-center gap-2">
              <AlertTriangle className="w-3.5 h-3.5 text-red-600" /> II. Matriz de Gargalos Operacionais (JSONB)
            </h3>
            <div className="border border-slate-200 rounded-xl overflow-hidden shadow-sm bg-white">
              <table className="w-full text-left">
                <thead className="bg-slate-900 text-white text-[8px] font-black uppercase tracking-widest">
                  <tr>
                    <th className="px-4 py-3">Motivo da Inatividade</th>
                    <th className="px-4 py-3 text-right">Downtime</th>
                    <th className="px-4 py-3 text-center">Impacto</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {analytics.bottlenecks.length > 0 ? analytics.bottlenecks.map((item, idx) => (
                    <tr key={idx} className="hover:bg-slate-50 transition-colors">
                      <td className="px-4 py-2.5 text-[10px] font-bold text-slate-700 uppercase">{item.name}</td>
                      <td className="px-4 py-2.5 text-[10px] font-black text-red-600 text-right">{item.value || 0}m</td>
                      <td className="px-4 py-2.5 text-[10px] font-bold text-slate-400 text-center">{item.impacto.toFixed(1)}%</td>
                    </tr>
                  )) : (
                    <tr><td colSpan={3} className="px-4 py-8 text-center text-slate-300 uppercase text-[9px] font-bold italic">Sem inatividade reportada via JSON</td></tr>
                  )}
                </tbody>
              </table>
            </div>
            <p className="text-[8px] text-slate-400 italic">Impacto calculado sobre a carga horária bruta consolidada do período.</p>
          </section>

          <section className="space-y-4 break-inside-avoid">
            <h3 className="text-[10px] font-black text-slate-800 uppercase tracking-[0.3em] flex items-center gap-2">
              <TrendingUp className="w-3.5 h-3.5 text-emerald-600" /> III. Totalização Global de Fábrica
            </h3>
            <div className="grid grid-cols-1 gap-3">
              <div className="p-5 bg-slate-900 rounded-xl text-white flex justify-between items-center shadow-lg">
                <div>
                  <p className="text-[8px] font-black text-slate-400 uppercase tracking-widest mb-1">Volume Consolidado</p>
                  <p className="text-4xl font-black tracking-tighter leading-none">{analytics.factoryTotals.totalUnits.toLocaleString()}</p>
                </div>
                <div className="text-right">
                  <p className="text-[8px] font-black text-slate-400 uppercase tracking-widest mb-1">OEE Médio</p>
                  <p className="text-2xl font-bold text-emerald-400 leading-none">{analytics.factoryTotals.avgEfficiency.toFixed(1)}%</p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="p-4 border border-slate-200 rounded-xl bg-slate-50">
                  <p className="text-[8px] font-black text-slate-400 uppercase tracking-widest mb-1">Média Industrial</p>
                  <p className="text-xl font-black text-slate-800 tracking-tight leading-none mt-1">
                    {Math.round(analytics.factoryTotals.totalUnits / analytics.diffDays).toLocaleString()} <span className="text-[10px] font-bold text-slate-400">un/dia</span>
                  </p>
                </div>
                <div className="p-4 border border-slate-200 rounded-xl bg-slate-50 text-right">
                  <p className="text-[8px] font-black text-slate-400 uppercase tracking-widest mb-1">Total Paletes</p>
                  <p className="text-xl font-black text-blue-600 tracking-tight leading-none mt-1">{analytics.factoryTotals.pallets.toFixed(1)} <span className="text-[10px] font-bold text-slate-400">PLT</span></p>
                </div>
              </div>
            </div>
          </section>
        </div>

        {/* Notas de Turno e Cruzamento */}
        <section className="space-y-4 break-inside-avoid">
          <h3 className="text-[10px] font-black text-slate-800 uppercase tracking-[0.3em] flex items-center gap-2">
            <MessageSquareIcon className="w-3.5 h-3.5 text-slate-400" /> IV. Notas de Turno e Cruzamento de Gargalos
          </h3>
          <div className="grid grid-cols-2 gap-4">
            {analytics.observations.length > 0 ? analytics.observations.map((obs, idx) => {
              const linhaEncontrada = linhas.find(l => l.id === obs.linha || l.nome === obs.linha);
              return (
                <div key={idx} className="p-4 border border-slate-100 rounded-xl bg-slate-50/50 flex items-start gap-4">
                  <div className="w-8 h-8 bg-slate-200 rounded-lg flex items-center justify-center shrink-0">
                    <FileText className="w-4 h-4 text-slate-500" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2 mb-1">
                      <span className="text-[8px] font-black text-blue-600 uppercase tracking-wider">{linhaEncontrada?.nome || obs.linha}</span>
                      <span className="text-[8px] font-bold text-slate-300">•</span>
                      <span className="text-[8px] font-black text-slate-500 uppercase tracking-wider">{formatarDataBR(obs.data)} - T{obs.turno}</span>
                    </div>
                    <p className="text-[11px] text-slate-600 leading-relaxed font-medium">"{obs.texto}"</p>
                  </div>
                </div>
              );
            }) : (
              <div className="col-span-2 py-8 text-center border-2 border-dashed border-slate-100 rounded-xl">
                <span className="text-slate-300 font-bold uppercase text-[9px] tracking-widest italic">Sem observações técnicas registradas no período</span>
              </div>
            )}
          </div>
        </section>

        {/* Rodapé Nexus */}
        <footer className="pt-8 border-t-2 border-slate-900 break-inside-avoid">
          <div className="flex justify-between items-end mb-8">
            <div className="flex items-center gap-4">
              <ShieldCheck className="w-8 h-8 text-slate-400" />
              <div>
                <p className="text-[10px] font-black text-slate-800 uppercase tracking-widest">Consolidação Industrial Nexus PCP - v2.5</p>
                <p className="text-[8px] font-bold text-slate-400 uppercase tracking-[0.3em]">Autenticação de Dados: {Math.random().toString(36).substring(7).toUpperCase()}</p>
              </div>
            </div>
            <div className="text-right">
              <p className="text-[9px] font-black text-slate-800 uppercase tracking-widest">Relatório emitido em: {new Date().toLocaleString('pt-BR')}</p>
              <p className="text-[8px] font-bold text-slate-400 uppercase mt-1">Página 1 de 1</p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-12">
            <div className="text-center">
              <div className="border-t border-slate-900 pt-2 mb-1"></div>
              <p className="text-[10px] font-black text-slate-900 uppercase tracking-widest">Gestão de PCP / Planejamento</p>
            </div>
            <div className="text-center">
              <div className="border-t border-slate-900 pt-2 mb-1"></div>
              <p className="text-[10px] font-black text-slate-900 uppercase tracking-widest">Gerência de Operações Industriais</p>
            </div>
          </div>
        </footer>
      </div>

    </div>
  );
};

export default Relatorios;
