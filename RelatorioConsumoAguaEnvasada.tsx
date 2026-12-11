import React, { useState, useEffect, useMemo, useRef } from 'react';
import { supabase } from './lib/supabase';
import { Linha } from './types/database';
import {
  Printer,
  Calendar,
  Search,
  Loader2,
  Droplets,
  Package,
  Factory,
  Percent,
  AlertTriangle,
  Layers
} from 'lucide-react';

type SkuResumo = {
  id: string;
  nome: string;
  volume: string;
  litrosUnidade: number;
  unidades: number;
  litrosEnvasados: number;
};

type LinhaResumo = {
  id: string;
  nome: string;
  totalUnidades: number;
  totalLitros: number;
  totalHoras: number;
  litrosPorHora: number;
  skus: SkuResumo[];
};

const RelatorioConsumoAguaEnvasada: React.FC = () => {
  const getHoje = () => new Date().toISOString().split('T')[0];
  const [dataInicio, setDataInicio] = useState(getHoje());
  const [dataFim, setDataFim] = useState(getHoje());
  const [loading, setLoading] = useState(false);
  const [registros, setRegistros] = useState<any[]>([]);
  const [linhas, setLinhas] = useState<Linha[]>([]);
  const [produtos, setProdutos] = useState<any[]>([]);
  const [percentualSanitizacao, setPercentualSanitizacao] = useState<number>(20);
  const reportRef = useRef<HTMLDivElement>(null);
  const produtosMapRef = useRef<Record<string, any>>({});

  const extrairNumeroLinha = (valor: string): string | null => {
    const m = String(valor || '').match(/linha\s*0*(\d+)/i);
    return m ? m[1] : null;
  };

  const parseVolumeToLiters = (volumeStr: string | null): number => {
    if (!volumeStr) return 0;
    const cleanStr = volumeStr.toLowerCase().replace(/\s/g, '').replace(',', '.');
    const numericPart = parseFloat(cleanStr.match(/[\d.]+/)?.[0] || '0');
    if (!Number.isFinite(numericPart)) return 0;
    if (cleanStr.includes('ml')) return numericPart / 1000;
    return numericPart;
  };

  const fetchRelatorioData = async () => {
    setLoading(true);
    try {
      const [linesData, produtosData, registrosData] = await Promise.all([
        supabase.from('linhas').select('*').order('nome'),
        supabase.from('produtos').select('*'),
        supabase
          .from('registros_producao')
          .select('*')
          .gte('data_registro', dataInicio)
          .lte('data_registro', dataFim)
          .order('data_registro', { ascending: true })
      ]);

      if (linesData.data) setLinhas(linesData.data.filter((l: Linha) => /^linha\s/i.test(l.nome)));
      if (produtosData.data) {
        setProdutos(produtosData.data);
        const map: Record<string, any> = {};
        produtosData.data.forEach((p: any) => {
          map[p.id] = p;
          map[p.nome] = p;
        });
        produtosMapRef.current = map;
      }
      if (registrosData.error) throw registrosData.error;
      setRegistros(registrosData.data || []);
    } catch (err) {
      console.error('Erro ao carregar relatório de consumo de água:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRelatorioData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const formatarDataBR = (dateStr: string) => {
    if (!dateStr) return '';
    const [year, month, day] = dateStr.split('-');
    return `${day}/${month}/${year}`;
  };

  const formatNumber = (value: number, maxFraction = 0) =>
    value.toLocaleString('pt-BR', { maximumFractionDigits: maxFraction, minimumFractionDigits: 0 });

  const analytics = useMemo(() => {
    let idsLinhas = linhas
      .map((l) => extrairNumeroLinha(l.nome))
      .filter((n): n is string => n != null)
      .sort((a, b) => Number(a) - Number(b));

    // Garante linhas presentes nos registros mesmo sem cadastro
    const idsDosRegistros = Array.from(
      new Set(
        registros
          .map((r) => extrairNumeroLinha(r.linha_producao))
          .filter((n): n is string => n != null)
      )
    );
    idsLinhas = Array.from(new Set([...idsLinhas, ...idsDosRegistros])).sort((a, b) => Number(a) - Number(b));
    if (idsLinhas.length === 0) idsLinhas = ['1', '2', '3', '4', '5'];

    const linhasResumo: LinhaResumo[] = idsLinhas.map((num) => {
      const regsDaLinha = registros.filter((r) => extrairNumeroLinha(r.linha_producao) === num);
      const skusMap: Record<string, SkuResumo> = {};
      let totalHoras = 0;

      regsDaLinha.forEach((r) => {
        const prod = produtosMapRef.current[r.produto_id] || produtosMapRef.current[r.produto_volume];
        totalHoras += Number(r.carga_horaria) || 0;
        if (!prod) return;
        const litrosUnidade = parseVolumeToLiters(prod.volume);
        const qtd = Number(r.quantidade_produzida) || 0;
        if (!skusMap[prod.id]) {
          skusMap[prod.id] = {
            id: prod.id,
            nome: prod.nome,
            volume: prod.volume || '-',
            litrosUnidade,
            unidades: 0,
            litrosEnvasados: 0
          };
        }
        skusMap[prod.id].unidades += qtd;
        skusMap[prod.id].litrosEnvasados += qtd * litrosUnidade;
      });

      const skus = Object.values(skusMap).sort((a, b) => b.litrosEnvasados - a.litrosEnvasados);
      const totalUnidades = skus.reduce((acc, s) => acc + s.unidades, 0);
      const totalLitros = skus.reduce((acc, s) => acc + s.litrosEnvasados, 0);
      const litrosPorHora = totalHoras > 0 ? totalLitros / totalHoras : 0;

      return {
        id: num,
        nome: `Linha ${num}`,
        totalUnidades,
        totalLitros,
        totalHoras,
        litrosPorHora,
        skus
      };
    });

    const linhasComDados = linhasResumo.filter((l) => l.totalLitros > 0 || l.totalUnidades > 0);
    const totalUnidades = linhasResumo.reduce((acc, l) => acc + l.totalUnidades, 0);
    const totalLitros = linhasResumo.reduce((acc, l) => acc + l.totalLitros, 0);
    const totalHoras = linhasResumo.reduce((acc, l) => acc + l.totalHoras, 0);
    const litrosPorHoraGeral = totalHoras > 0 ? totalLitros / totalHoras : 0;

    return { linhasResumo, linhasComDados, totalUnidades, totalLitros, totalHoras, litrosPorHoraGeral };
  }, [registros, linhas, produtos]);

  const fatorSanitizacao = 1 + (Number(percentualSanitizacao) || 0) / 100;
  const totalComSanitizacao = analytics.totalLitros * fatorSanitizacao;
  const sanitizacaoLitros = totalComSanitizacao - analytics.totalLitros;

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
          <title>CONSUMO DE ÁGUA - ENVASADO - NEXUS PCP</title>
          <script src="https://cdn.tailwindcss.com"></script>
          <style>
            @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;700;900&display=swap');
            body { font-family: 'Inter', sans-serif; background: white !important; color: #1e293b; padding: 0; margin: 0; }
            @media print {
              @page { size: A4 portrait; margin: 0.8cm; }
              body { zoom: 0.92; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
              .print\\:hidden { display: none !important; }
              .break-inside-avoid { break-inside: avoid; page-break-inside: avoid; }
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

  return (
    <div className="w-full max-w-[98%] mx-auto space-y-8 animate-in fade-in duration-500 pb-12 font-sans text-slate-900 print:text-black">
      {/* Controles */}
      <div className="flex flex-col xl:flex-row items-center justify-between gap-6 bg-slate-900/90 backdrop-blur-md p-6 rounded-2xl border border-white/10 shadow-2xl print:hidden">
        <div className="flex items-center gap-4 w-full xl:w-auto">
          <div className="p-3 bg-cyan-600 rounded-xl text-white shadow-lg shadow-cyan-500/20">
            <Droplets className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-xl font-bold uppercase tracking-tight text-white leading-tight">Consumo de Água (Envasado)</h2>
            <p className="text-[10px] font-semibold text-slate-400 uppercase tracking-widest leading-none mt-1">
              Cálculo por SKU produzido no período, separado por linha
            </p>
          </div>
        </div>

        <div className="flex flex-col md:flex-row items-center gap-4 w-full xl:w-auto">
          <div className="flex items-center gap-3 bg-white/10 px-4 py-2 rounded-2xl border-2 border-white/5 focus-within:border-cyan-500 transition-all shadow-sm">
            <Calendar className="w-5 h-5 text-cyan-400" />
            <div className="flex flex-col">
              <span className="text-[8px] font-black text-slate-400 uppercase tracking-widest leading-none mb-1">Início / Fim</span>
              <div className="flex items-center gap-2">
                <input
                  type="date"
                  value={dataInicio}
                  onChange={(e) => setDataInicio(e.target.value)}
                  className="bg-transparent text-[11px] font-black outline-none uppercase text-white cursor-pointer hover:text-cyan-400 transition-colors"
                  title="Data Inicial"
                />
                <span className="text-slate-500 font-bold">-</span>
                <input
                  type="date"
                  value={dataFim}
                  onChange={(e) => setDataFim(e.target.value)}
                  className="bg-transparent text-[11px] font-black outline-none uppercase text-white cursor-pointer hover:text-cyan-400 transition-colors"
                  title="Data Final"
                />
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3 bg-white/10 px-4 py-2 rounded-2xl border-2 border-white/5 focus-within:border-amber-500 transition-all shadow-sm">
            <Percent className="w-5 h-5 text-amber-400" />
            <div className="flex flex-col">
              <span className="text-[8px] font-black text-slate-400 uppercase tracking-widest leading-none mb-1">Sanitização (%)</span>
              <input
                type="number"
                min={0}
                max={500}
                step={1}
                value={percentualSanitizacao}
                onChange={(e) => setPercentualSanitizacao(Number(e.target.value))}
                className="bg-transparent text-[13px] font-black outline-none text-white w-20"
                title="Percentual de sanitização"
              />
            </div>
          </div>

          <button
            onClick={fetchRelatorioData}
            disabled={loading}
            className="px-6 py-3 bg-cyan-600 text-white rounded-xl text-xs font-black uppercase tracking-widest hover:bg-cyan-700 active:scale-95 transition-all flex items-center gap-2 shadow-lg shadow-cyan-500/20 disabled:opacity-50 disabled:cursor-not-allowed"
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
        {/* Cabeçalho */}
        <header className="flex justify-between items-start border-b-2 border-slate-900 pb-6 break-inside-avoid">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 bg-cyan-600 rounded-lg flex items-center justify-center text-white">
              <Droplets className="w-7 h-7" />
            </div>
            <div>
              <h1 className="text-2xl font-black text-slate-900 uppercase tracking-tighter leading-none">Smart Production Hub</h1>
              <p className="text-[10px] font-bold text-slate-500 uppercase tracking-[0.2em] mt-1">
                Consumo de Água - Volume Envasado por SKU e por Linha
              </p>
            </div>
          </div>

          <div className="flex gap-4">
            <div className="border border-slate-200 rounded-lg px-4 py-2 text-right bg-slate-50">
              <p className="text-[8px] font-black text-slate-400 uppercase tracking-widest">Data de Emissão</p>
              <p className="text-xs font-black text-slate-900">{new Date().toLocaleDateString('pt-BR')}</p>
            </div>
            <div className="border border-cyan-600 rounded-lg px-6 py-2 text-right bg-cyan-600 text-white">
              <p className="text-[8px] font-black text-slate-900/70 uppercase tracking-widest">Período</p>
              <p className="text-sm font-black uppercase leading-none mt-1">
                {dataInicio === dataFim ? formatarDataBR(dataInicio) : `${formatarDataBR(dataInicio)} - ${formatarDataBR(dataFim)}`}
              </p>
            </div>
          </div>
        </header>

        {/* Resumo geral */}
        <section className="space-y-4 break-inside-avoid">
          <div className="flex items-center gap-4 mb-2">
            <div className="h-8 w-1.5 bg-cyan-600 rounded-full" />
            <h3 className="text-[12px] font-black text-slate-900 uppercase tracking-[0.3em]">
              I. Resumo Geral de Água Envasada
            </h3>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-5 gap-4">
            <div className="bg-slate-900 text-white p-6 rounded-3xl shadow-xl">
              <p className="text-[9px] font-black text-slate-400 uppercase tracking-[0.25em] mb-2">Volume Envasado</p>
              <p className="text-4xl font-black tracking-tighter leading-none">
                {formatNumber(analytics.totalLitros / 1000, 2)} <span className="text-sm text-cyan-400">m³</span>
              </p>
              <p className="text-[10px] font-bold text-slate-400 mt-2 uppercase tracking-widest">
                {formatNumber(analytics.totalLitros)} litros
              </p>
            </div>

            <div className="bg-white border-2 border-amber-200 p-6 rounded-3xl">
              <p className="text-[9px] font-black text-amber-600 uppercase tracking-[0.25em] mb-2 flex items-center gap-2">
                <AlertTriangle className="w-3.5 h-3.5" /> Sanitização ({formatNumber(Number(percentualSanitizacao) || 0)}%)
              </p>
              <p className="text-4xl font-black tracking-tighter leading-none text-amber-600">
                {formatNumber(sanitizacaoLitros / 1000, 2)} <span className="text-sm">m³</span>
              </p>
              <p className="text-[10px] font-bold text-slate-500 mt-2 uppercase tracking-widest">
                {formatNumber(sanitizacaoLitros)} litros
              </p>
            </div>

            <div className="bg-cyan-600 text-white p-6 rounded-3xl shadow-lg shadow-cyan-600/20">
              <p className="text-[9px] font-black text-cyan-100 uppercase tracking-[0.25em] mb-2">Total com Sanitização</p>
              <p className="text-4xl font-black tracking-tighter leading-none">
                {formatNumber(totalComSanitizacao / 1000, 2)} <span className="text-sm text-cyan-100">m³</span>
              </p>
              <p className="text-[10px] font-bold text-cyan-100 mt-2 uppercase tracking-widest">
                {formatNumber(totalComSanitizacao)} litros
              </p>
            </div>

            <div className="bg-slate-50 border-2 border-slate-100 p-6 rounded-3xl">
              <p className="text-[9px] font-black text-slate-500 uppercase tracking-[0.25em] mb-2">Produção Considerada</p>
              <p className="text-4xl font-black tracking-tighter leading-none text-slate-900">
                {formatNumber(analytics.totalUnidades)}
              </p>
              <p className="text-[10px] font-bold text-slate-500 mt-2 uppercase tracking-widest">unidades (SKUs)</p>
            </div>

            <div className="bg-white border-2 border-cyan-200 p-6 rounded-3xl">
              <p className="text-[9px] font-black text-cyan-700 uppercase tracking-[0.25em] mb-2">Consumo por Hora (Fábrica)</p>
              <p className="text-4xl font-black tracking-tighter leading-none text-cyan-700">
                {formatNumber(analytics.litrosPorHoraGeral / 1000, 2)} <span className="text-sm">m³/h</span>
              </p>
              <p className="text-[10px] font-bold text-slate-500 mt-2 uppercase tracking-widest">
                {formatNumber(analytics.litrosPorHoraGeral)} L/h • {formatNumber(analytics.totalHoras, 1)} h apuradas
              </p>
            </div>
          </div>

          <p className="text-[10px] text-slate-500 font-medium">
            Cálculo: <span className="font-bold">Envasado (L) = Quantidade Produzida × Volume do SKU</span>. 
            A sanitização (perdas de processo/limpeza) é aplicada sobre o envasado no percentual configurado ({formatNumber(Number(percentualSanitizacao) || 0)}%).
          </p>
        </section>

        {/* Por linha */}
        <section className="space-y-6">
          <div className="flex items-center gap-4 mb-2">
            <div className="h-8 w-1.5 bg-cyan-600 rounded-full" />
            <h3 className="text-[12px] font-black text-slate-900 uppercase tracking-[0.3em]">
              II. Consumo de Água por Linha (Detalhado por SKU)
            </h3>
          </div>

          <div className="space-y-6">
            {analytics.linhasResumo.map((linha) => {
              const linhaSanitizacao = linha.totalLitros * (fatorSanitizacao - 1);
              const linhaTotalComSanitizacao = linha.totalLitros * fatorSanitizacao;
              const semDados = linha.totalLitros <= 0 && linha.totalUnidades <= 0;

              return (
                <div key={linha.id} className={`border-2 rounded-3xl overflow-hidden break-inside-avoid ${semDados ? 'border-slate-100 bg-slate-50/50 opacity-70' : 'border-slate-100 bg-white shadow-sm'}`}>
                  <div className="px-6 py-4 bg-slate-900 text-white flex flex-col md:flex-row md:items-center md:justify-between gap-4">
                    <div className="flex items-center gap-3">
                      <div className="p-2 bg-cyan-600 rounded-lg">
                        <Factory className="w-4 h-4 text-white" />
                      </div>
                      <div>
                        <h4 className="text-lg font-black uppercase tracking-tight leading-none">{linha.nome}</h4>
                        <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest mt-1">
                          {semDados ? 'Sem produção no período' : `${linha.skus.length} SKU(s) produzido(s)`}
                        </p>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 md:grid-cols-5 gap-3 md:gap-6">
                      <div>
                        <p className="text-[8px] font-black text-slate-400 uppercase tracking-widest">Envasado</p>
                        <p className="text-sm font-black text-cyan-400">{formatNumber(linha.totalLitros)} L</p>
                      </div>
                      <div>
                        <p className="text-[8px] font-black text-slate-400 uppercase tracking-widest">Sanitização</p>
                        <p className="text-sm font-black text-amber-400">{formatNumber(linhaSanitizacao)} L</p>
                      </div>
                      <div>
                        <p className="text-[8px] font-black text-slate-400 uppercase tracking-widest">Total c/ Sanit.</p>
                        <p className="text-sm font-black text-white">{formatNumber(linhaTotalComSanitizacao)} L</p>
                      </div>
                      <div>
                        <p className="text-[8px] font-black text-slate-400 uppercase tracking-widest">Unidades</p>
                        <p className="text-sm font-black text-slate-200">{formatNumber(linha.totalUnidades)}</p>
                      </div>
                      <div>
                        <p className="text-[8px] font-black text-slate-400 uppercase tracking-widest">Consumo / Hora</p>
                        <p className="text-sm font-black text-emerald-400">{formatNumber(linha.litrosPorHora / 1000, 2)} m³/h</p>
                        <p className="text-[9px] font-bold text-slate-400">{formatNumber(linha.litrosPorHora)} L/h • {formatNumber(linha.totalHoras, 1)} h</p>
                      </div>
                    </div>
                  </div>

                  <div className="p-4 md:p-6">
                    {semDados ? (
                      <div className="text-center py-6 text-slate-400 text-xs font-bold uppercase tracking-widest">
                        Nenhum registro de produção encontrado para esta linha no período.
                      </div>
                    ) : (
                      <div className="overflow-x-auto">
                        <table className="w-full text-sm">
                          <thead>
                            <tr className="border-b-2 border-slate-100">
                              <th className="text-left py-3 px-2 text-[9px] font-black text-slate-500 uppercase tracking-widest">SKU / Produto</th>
                              <th className="text-left py-3 px-2 text-[9px] font-black text-slate-500 uppercase tracking-widest">Volume</th>
                              <th className="text-right py-3 px-2 text-[9px] font-black text-slate-500 uppercase tracking-widest">Qtd Produzida</th>
                              <th className="text-right py-3 px-2 text-[9px] font-black text-slate-500 uppercase tracking-widest">Envasado (L)</th>
                              <th className="text-right py-3 px-2 text-[9px] font-black text-slate-500 uppercase tracking-widest">+ {formatNumber(Number(percentualSanitizacao) || 0)}% Sanit. (L)</th>
                              <th className="text-right py-3 px-2 text-[9px] font-black text-slate-500 uppercase tracking-widest">Total (L)</th>
                              <th className="text-right py-3 px-2 text-[9px] font-black text-slate-500 uppercase tracking-widest">Total (m³)</th>
                            </tr>
                          </thead>
                          <tbody>
                            {linha.skus.map((sku) => {
                              const skuSanit = sku.litrosEnvasados * (fatorSanitizacao - 1);
                              const skuTotal = sku.litrosEnvasados * fatorSanitizacao;
                              return (
                                <tr key={sku.id} className="border-b border-slate-50 hover:bg-slate-50/60">
                                  <td className="py-3 px-2">
                                    <div className="flex items-center gap-2">
                                      <Package className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                                      <span className="font-bold text-slate-800 text-[12px] uppercase">{sku.nome}</span>
                                    </div>
                                  </td>
                                  <td className="py-3 px-2 text-[11px] font-semibold text-slate-600">{sku.volume}</td>
                                  <td className="py-3 px-2 text-right font-black text-slate-900 tabular-nums">{formatNumber(sku.unidades)}</td>
                                  <td className="py-3 px-2 text-right font-bold text-cyan-700 tabular-nums">{formatNumber(sku.litrosEnvasados, 1)}</td>
                                  <td className="py-3 px-2 text-right font-bold text-amber-600 tabular-nums">{formatNumber(skuSanit, 1)}</td>
                                  <td className="py-3 px-2 text-right font-black text-slate-900 tabular-nums">{formatNumber(skuTotal, 1)}</td>
                                  <td className="py-3 px-2 text-right font-black text-slate-700 tabular-nums">{formatNumber(skuTotal / 1000, 3)}</td>
                                </tr>
                              );
                            })}
                          </tbody>
                          <tfoot>
                            <tr className="bg-slate-50 border-t-2 border-slate-200">
                              <td className="py-3 px-2 font-black text-[10px] uppercase tracking-widest text-slate-700" colSpan={2}>
                                Total {linha.nome}
                              </td>
                              <td className="py-3 px-2 text-right font-black text-slate-900 tabular-nums">{formatNumber(linha.totalUnidades)}</td>
                              <td className="py-3 px-2 text-right font-black text-cyan-700 tabular-nums">{formatNumber(linha.totalLitros, 1)}</td>
                              <td className="py-3 px-2 text-right font-black text-amber-600 tabular-nums">{formatNumber(linhaSanitizacao, 1)}</td>
                              <td className="py-3 px-2 text-right font-black text-slate-900 tabular-nums">{formatNumber(linhaTotalComSanitizacao, 1)}</td>
                              <td className="py-3 px-2 text-right font-black text-slate-700 tabular-nums">{formatNumber(linhaTotalComSanitizacao / 1000, 3)}</td>
                            </tr>
                          </tfoot>
                        </table>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Totais finais */}
        <section className="break-inside-avoid border-2 border-slate-900 rounded-3xl overflow-hidden">
          <div className="bg-slate-900 text-white px-6 py-4 flex items-center gap-3">
            <Layers className="w-5 h-5 text-cyan-400" />
            <h3 className="text-sm font-black uppercase tracking-[0.2em]">Total Geral do Período (Todas as Linhas)</h3>
          </div>
          <div className="p-6 grid grid-cols-1 md:grid-cols-4 gap-4 bg-white">
            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-100">
              <p className="text-[9px] font-black text-slate-500 uppercase tracking-widest mb-1">Água Envasada</p>
              <p className="text-2xl font-black text-slate-900">{formatNumber(analytics.totalLitros)} <span className="text-sm text-slate-500">L</span></p>
              <p className="text-[10px] font-bold text-cyan-700 mt-1">{formatNumber(analytics.totalLitros / 1000, 3)} m³</p>
            </div>
            <div className="p-4 rounded-2xl bg-amber-50 border border-amber-100">
              <p className="text-[9px] font-black text-amber-700 uppercase tracking-widest mb-1">Sanitização ({formatNumber(Number(percentualSanitizacao) || 0)}%)</p>
              <p className="text-2xl font-black text-amber-700">{formatNumber(sanitizacaoLitros)} <span className="text-sm">L</span></p>
              <p className="text-[10px] font-bold text-amber-700 mt-1">{formatNumber(sanitizacaoLitros / 1000, 3)} m³</p>
            </div>
            <div className="p-4 rounded-2xl bg-cyan-600 text-white">
              <p className="text-[9px] font-black text-cyan-100 uppercase tracking-widest mb-1">Total Previsto (Envasado + Sanitização)</p>
              <p className="text-2xl font-black">{formatNumber(totalComSanitizacao)} <span className="text-sm text-cyan-100">L</span></p>
              <p className="text-[10px] font-bold text-cyan-100 mt-1">{formatNumber(totalComSanitizacao / 1000, 3)} m³</p>
            </div>
            <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-100">
              <p className="text-[9px] font-black text-emerald-700 uppercase tracking-widest mb-1">Consumo Médio por Hora (Fábrica)</p>
              <p className="text-2xl font-black text-emerald-700">{formatNumber(analytics.litrosPorHoraGeral / 1000, 2)} <span className="text-sm">m³/h</span></p>
              <p className="text-[10px] font-bold text-emerald-700 mt-1">{formatNumber(analytics.litrosPorHoraGeral)} L/h ({formatNumber(analytics.totalHoras, 1)} h)</p>
            </div>
          </div>
        </section>

        <footer className="pt-4 border-t border-slate-200 text-[9px] font-bold text-slate-400 uppercase tracking-widest flex justify-between">
          <span>Nexus PCP - Relatório de Consumo de Água (Envasado)</span>
          <span>Período: {formatarDataBR(dataInicio)} a {formatarDataBR(dataFim)}</span>
        </footer>
      </div>
    </div>
  );
};

export default RelatorioConsumoAguaEnvasada;
