
import React, { useState, useEffect, useMemo, useRef } from 'react';
import { supabase } from './lib/supabase';
import { Produto, Linha, RegistroProducao } from './types/database';
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip as RechartsTooltip,
  ResponsiveContainer
} from 'recharts';
import {
  Printer,
  Calendar,
  Search,
  Loader2,
  TrendingUp,
  Activity,
  ShieldCheck,
  Package,
  Layers,
  Calculator,
  Zap,
  Target,
  BarChart3,
  BrainCircuit,
  Sparkles,
  MessageSquareQuote,
  X,
  User,
  Phone,
  Send
} from 'lucide-react';
import { useToast } from './lib/toast';
import { sendWhatsAppMessage } from './lib/whatsapp';
import { chatNvidia } from './lib/nvidia';

interface Contato {
  id: string;
  nome: string;
  apelido: string | null;
  telefone: string;
  email: string | null;
  categoria: string;
}

const extrairNumeroLinha = (valor: string): string | null => {
  const m = String(valor || '').match(/linha\s*0*(\d+)/i);
  return m ? m[1] : null;
};

const limparMarkdown = (texto: string): string => {
  return String(texto || '')
    .replace(/```[\s\S]*?```/g, (bloco) => bloco.replace(/```[a-zA-Z]*\n?/g, '').replace(/```/g, ''))
    .replace(/\*\*(.*?)\*\*/g, '$1')
    .replace(/\*([^*]+)\*/g, '$1')
    .replace(/__(.*?)__/g, '$1')
    .replace(/_([^_]+)_/g, '$1')
    .replace(/`/g, '')
    .replace(/\r\n/g, '\n')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
};

const normalizarBoletim = (texto: string): string => {
  const limpo = limparMarkdown(texto);
  const inicio = limpo.indexOf('📊 PRINCIPAIS OCORRÊNCIAS PRODUÇÃO');
  const base = inicio >= 0 ? limpo.slice(inicio) : limpo;
  const sep = '━━━━━━━━━━━━━━━━━━━━━━';
  return base
    .split('\n')
    .map((l) => l.trimEnd())
    .join('\n')
    .replace(/[━—-]{10,}/g, sep)
    .replace(/\n{3,}/g, '\n\n')
    .trim();
};

const RelatorioBoletimAI: React.FC = () => {
  const { toast } = useToast();
  const getHoje = () => new Date().toISOString().split('T')[0];
  const [dataInicio, setDataInicio] = useState(getHoje());
  const [dataFim, setDataFim] = useState(getHoje());
  const [loading, setLoading] = useState(false);
  const [registros, setRegistros] = useState<any[]>([]);
  const [linhas, setLinhas] = useState<Linha[]>([]);
  const [produtos, setProdutos] = useState<any[]>([]);
  const [filtroTurno, setFiltroTurno] = useState<'GLOBAL' | '1º Turno' | '2º Turno'>('GLOBAL');

  // Estados para IA
  const [insights, setInsights] = useState<string>('');
  const [isGeneratingInsights, setIsGeneratingInsights] = useState(false);

  // Estados do Modal de Envio
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [contatos, setContatos] = useState<Contato[]>([]);
  const [selectedContact, setSelectedContact] = useState('');
  const [isSendingMessage, setIsSendingMessage] = useState(false);

  const reportRef = useRef<HTMLDivElement>(null);
  const produtosMapRef = useRef<Record<string, any>>({});

  const fetchRelatorioData = async () => {
    setLoading(true);
    try {
      const [linesData, produtosData, registrosData] = await Promise.all([
        supabase.from('linhas').select('*').order('nome'),
        supabase.from('produtos').select('*'),
        supabase.from('registros_producao').select('*')
          .gte('data_registro', dataInicio)
          .lte('data_registro', dataFim)
          .order('data_registro', { ascending: true })
      ]);

      if (linesData.data) setLinhas(linesData.data.filter(l => /^linha\s/i.test(l.nome)));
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
      setInsights(''); // Limpa insights ao buscar novos dados
    } catch (err) {
      console.error("Erro na consolidação do relatório:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRelatorioData();
    (async () => {
      try {
        const { data } = await supabase.from('contatos').select('*').order('nome');
        if (data) setContatos(data as Contato[]);
      } catch { }
    })();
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
          <title>BOLETIM INTELIGENTE - NEXUS PCP</title>
          <script src="https://cdn.tailwindcss.com"></script>
          <style>
            @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;700;900&display=swap');
            body { font-family: 'Inter', sans-serif; background: white !important; color: #1e293b; padding: 0; margin: 0; }
            @media print {
              @page { size: A4 portrait; margin: 0.5cm; }
              body { zoom: 0.85; }
              .print\\:hidden { display: none !important; }
              .break-inside-avoid { break-inside: avoid; page-break-inside: avoid; }
              .bg-slate-900 { background-color: #0f172a !important; color: white !important; -webkit-print-color-adjust: exact; }
              .bg-blue-600 { background-color: #2563eb !important; color: white !important; -webkit-print-color-adjust: exact; }
              .bg-indigo-600 { background-color: #4f46e5 !important; color: white !important; -webkit-print-color-adjust: exact; }
              .text-white { color: white !important; }
              .recharts-area { -webkit-print-color-adjust: exact; }
            }
          </style>
      </head>
      <body>
          <div class="p-4">${content}</div>
          <script>window.onload = () => { setTimeout(() => { window.print(); window.close(); }, 800); };</script>
      </body>
      </html>
    `);
    printWindow.document.close();
  };

  const enviarBoletimWhatsApp = async () => {
    if (!selectedContact) {
      toast("Selecione um contato", 'error');
      return;
    }
    if (!insights.trim()) {
      toast("O boletim está vazio", 'error');
      return;
    }
    setIsSendingMessage(true);
    try {
      const contato = contatos.find(c => c.id === selectedContact);
      if (!contato) {
        toast("Contato não encontrado", 'error');
        return;
      }
      await sendWhatsAppMessage({
        number: contato.telefone,
        message: insights.trim()
      });

      toast(`Boletim enviado para ${contato.nome}!`, 'success');
      setIsModalOpen(false);
    } catch (err) {
      toast("Erro de rede ao enviar mensagem", 'error');
    } finally {
      setIsSendingMessage(false);
    }
  };

  const formatarDataBR = (dateStr: string) => {
    if (!dateStr) return '';
    const [year, month, day] = dateStr.split('-');
    return `${day}/${month}/${year}`;
  };

  const analytics = useMemo(() => {
    let idsLinhas = linhas
      .map(l => extrairNumeroLinha(l.nome))
      .filter((n): n is string => n != null)
      .sort((a, b) => Number(a) - Number(b));
    if (idsLinhas.length === 0) idsLinhas = ['1', '2', '3', '4', '5'];

    const d1 = new Date(dataInicio);
    const d2 = new Date(dataFim);
    const diffTime = Math.abs(d2.getTime() - d1.getTime());
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24)) + 1;

    const diasNoPeriodo: string[] = [];
    for (let i = 0; i < diffDays; i++) {
      const d = new Date(d1);
      d.setDate(d1.getDate() + i);
      diasNoPeriodo.push(d.toISOString().split('T')[0]);
    }

    const registrosFiltradosTurno = filtroTurno === 'GLOBAL'
      ? registros
      : registros.filter(r => r.turno === filtroTurno);

    const linesSummary = idsLinhas.map(num => {
      const regsDaLinha = registrosFiltradosTurno.filter(r =>
        extrairNumeroLinha(r.linha_producao) === num
      );

      let totalQty = 0;
      let totalCapNominalLinha = 0;
      let totalCargaHorariaLinha = 0;
      let status: 'active' | 'inactive' = 'inactive';

      const skusMap: Record<string, {
        nome: string,
        unidades: number,
        pacotes: number,
        paletes: number,
        horas: number,
        unidadesPorFardo: number,
        fardosPorPalete: number
      }> = {};

      const serieHistorica = diasNoPeriodo.map(dia => {
        const regsDoDia = regsDaLinha.filter(r => r.data_registro === dia);
        const qtdDia = regsDoDia.reduce((acc, r) => acc + (Number(r.quantidade_produzida) || 0), 0);
        return {
          data: dia.split('-').reverse().join('/'),
          quantidade: qtdDia
        };
      }).filter(d => d.quantidade > 0);

      if (regsDaLinha.length > 0) {
        status = 'active';
        totalQty = regsDaLinha.reduce((acc, r) => acc + (Number(r.quantidade_produzida) || 0), 0);
        totalCapNominalLinha = regsDaLinha.reduce((acc, r) => {
          const cap = Number(r.capacidade_producao) || 0;
          return acc + cap;
        }, 0);
        totalCargaHorariaLinha = regsDaLinha.reduce((acc, r) => acc + (Number(r.carga_horaria) || 0), 0);

        regsDaLinha.forEach(r => {
          const prod = produtosMapRef.current[r.produto_id] || produtosMapRef.current[r.produto_volume];
          if (!prod) return;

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

          const qtd = Number(r.quantidade_produzida) || 0;
          const carga = Number(r.carga_horaria) || 0;
          skusMap[skuId].unidades += qtd;
          skusMap[skuId].horas += carga;
        });

        Object.values(skusMap).forEach(sku => {
          sku.pacotes = Math.floor(sku.unidades / sku.unidadesPorFardo);
          sku.paletes = sku.pacotes / sku.fardosPorPalete;
        });
      }

      const skusSummary = Object.values(skusMap).sort((a, b) => b.unidades - a.unidades);
      const totalBundles = skusSummary.reduce((acc, s) => acc + s.pacotes, 0);
      const totalPallets = skusSummary.reduce((acc, s) => acc + s.paletes, 0);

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
        serieHistorica,
        skusSummary
      };
    });

    const totalProduzidoGeral = linesSummary.reduce((acc, l) => acc + l.producaoTotal, 0);
    const totalCapNominalGeral = linesSummary.reduce((acc, l) => acc + l.capNominal, 0);
    const avgEfficiency = totalCapNominalGeral > 0 ? (totalProduzidoGeral / totalCapNominalGeral) * 100 : 0;

    const factoryTotals = {
      totalUnits: totalProduzidoGeral,
      bundles: linesSummary.reduce((acc, l) => acc + l.totalBundles, 0),
      pallets: parseFloat(linesSummary.reduce((acc, l) => acc + l.totalPallets, 0).toFixed(1)),
      avgEfficiency
    };

    return { linesSummary, factoryTotals, diffDays };
  }, [registros, dataInicio, dataFim, filtroTurno, linhas]);

  const montarBoletimLocal = () => {
    if (analytics.factoryTotals.totalUnits === 0) {
      toast('Não há dados de produção para analisar no período selecionado.', 'warning');
      return;
    }

    const parseMinutos = (valor: any): number => {
      if (valor == null) return 0;
      if (typeof valor === 'number') return valor;
      const s = String(valor).toLowerCase().trim();
      if (s.includes('h') && !s.includes('min')) return Math.round((parseFloat(s) || 0) * 60);
      if (s.includes('min')) return parseInt(s, 10) || 0;
      return parseInt(s, 10) || 0;
    };

    const registrosFiltradosTurno = filtroTurno === 'GLOBAL'
      ? registros
      : registros.filter(r => r.turno === filtroTurno);

    const linhasParaRelatorio = analytics.linesSummary
      .filter(l => l.status === 'active')
      .map(l => {
        const numero = l.id;
        const regsDaLinha = registrosFiltradosTurno.filter(r => extrairNumeroLinha(r.linha_producao) === numero);
        const metaUnidades = Math.round(l.capNominal);
        const turnosMap: Record<string, {
          equipamentos: Record<string, { totalMin: number; quantidade: number; tipos: string[]; motivos: string[] }>;
          observacoes: string[];
        }> = {};

        regsDaLinha.forEach(r => {
          const nomeTurno = r.turno || 'NÃO INFORMADO';
          if (!turnosMap[nomeTurno]) turnosMap[nomeTurno] = { equipamentos: {}, observacoes: [] };
          (Array.isArray(r.paradas) ? r.paradas : []).forEach((p: any) => {
            const chave = String(p.maquina || p.maquina_id || p.equipamento || 'GERAL').toUpperCase();
            if (!turnosMap[nomeTurno].equipamentos[chave]) {
              turnosMap[nomeTurno].equipamentos[chave] = { totalMin: 0, quantidade: 0, tipos: [], motivos: [] };
            }
            const slot = turnosMap[nomeTurno].equipamentos[chave];
            slot.totalMin += parseMinutos(p.duracao);
            slot.quantidade += 1;
            const tipo = String(p.tipo || 'Não Planejada');
            if (!slot.tipos.includes(tipo)) slot.tipos.push(tipo);
            const motivo = String(p.motivo || 'NÃO INFORMADO');
            if (!slot.motivos.includes(motivo)) slot.motivos.push(motivo);
          });
          if (r.observacoes) turnosMap[nomeTurno].observacoes.push(String(r.observacoes));
        });

        const turnos = Object.entries(turnosMap).map(([nomeTurno, v]) => {
          const turnoLabel = nomeTurno === '1º Turno' ? 'Dia' : nomeTurno === '2º Turno' ? 'Noite' : nomeTurno;
          return {
            nome: nomeTurno,
            rotulo: turnoLabel,
            emoji: nomeTurno === '1º Turno' ? '🌞' : nomeTurno === '2º Turno' ? '🌙' : '🔸',
            ocorrencias: Object.entries(v.equipamentos).map(([equip, dados]) => ({
              equipamento: equip,
              totalMin: dados.totalMin,
              quantidade: dados.quantidade,
              tipos: dados.tipos,
              motivos: dados.motivos
            })),
            observacoes: v.observacoes
          };
        });

        const realUnidades = Math.round(l.producaoTotal);
        const aderencia = metaUnidades > 0 ? Math.round((realUnidades / metaUnidades) * 100) : 0;
        return {
          numero,
          nome: `LINHA ${String(numero).padStart(2, '0')}`,
          rotuloCurto: `L${numero}`,
          metaUnidades,
          realUnidades,
          aderencia,
          atingiuMeta: aderencia >= 100,
          produtoPrincipal: l.skusSummary[0]?.nome || null,
          producaoGarrafas: l.producaoTotal,
          turnos
        };
      });

    const realGeralUnidades = linhasParaRelatorio.reduce((acc, l) => acc + l.realUnidades, 0);
    const metaGeralUnidades = linhasParaRelatorio.reduce((acc, l) => acc + l.metaUnidades, 0);
    const aderenciaGeral = metaGeralUnidades > 0 ? Math.round((realGeralUnidades / metaGeralUnidades) * 100) : 0;
    const gapGeral = metaGeralUnidades - realGeralUnidades;
    const ranking = [...linhasParaRelatorio]
      .sort((a, b) => b.aderencia - a.aderencia)
      .map((l, i) => ({
        linha: l.rotuloCurto,
        aderencia: l.aderencia,
        medalha: i === 0 ? '🥇' : i === 1 ? '🥈' : i === 2 ? '🥉' : String(i + 1),
        atingiuMeta: l.atingiuMeta
      }));

    const formatarNumero = (n: number) => new Intl.NumberFormat('pt-BR').format(Math.round(n || 0));
    const periodoLabel = formatarDataBR(dataInicio);
    const linhaSep = '━━━━━━━━━━━━━━━━━━━━━━';

    const blocoLinhas = linhasParaRelatorio.map((linha) => {
      const turnosTxt = linha.turnos.map((turno) => {
        const equipamentosBase = ['SOPRO', 'ENCHEDORA', 'ROTULADORA', 'EMPACOTADORA', 'PALETIZADORA'];
        const mapa = new Map(turno.ocorrencias.map((o) => [o.equipamento.toUpperCase(), o]));
        const nomes = [...equipamentosBase, ...turno.ocorrencias.map(o => o.equipamento.toUpperCase()).filter(n => !equipamentosBase.includes(n))];
        const unicos = Array.from(new Set(nomes));
        const linhasEq = unicos.map((nome) => {
          const oc = mapa.get(nome);
          const label = nome.charAt(0) + nome.slice(1).toLowerCase();
          if (!oc || !oc.totalMin) return `${label}: sem ocorrências.`;
          const motivos = oc.motivos.filter(m => m && m !== 'NÃO INFORMADO').join(', ');
          const tipoTxt = oc.tipos.length ? ` (${oc.tipos.join(', ')})` : '';
          const motivoTxt = motivos ? ` por ${motivos}` : '';
          return `${label}: ${oc.totalMin} minutos de parada${oc.quantidade > 1 ? 's' : ''}${tipoTxt}${motivoTxt}.`;
        }).join('\n');
        return `${turno.emoji} Turno ${turno.rotulo}\n${linhasEq}`;
      }).join('\n\n');

      const todasOc = linha.turnos.flatMap(t => t.ocorrencias);
      const maior = [...todasOc].sort((a, b) => b.totalMin - a.totalMin)[0];
      const impacto = maior && maior.totalMin > 0
        ? `${maior.equipamento.charAt(0) + maior.equipamento.slice(1).toLowerCase()} concentrou ${maior.totalMin} minutos de parada, reduzindo a aderência para ${linha.aderencia}% (${formatarNumero(linha.metaUnidades - linha.realUnidades)} unidades abaixo da meta).`
        : `Sem paradas registradas relevantes; desempenho ficou em ${linha.aderencia}% da meta.`;

      return [
        `🏭 ${linha.nome} | Meta: ${formatarNumero(linha.metaUnidades)} | Real: ${formatarNumero(linha.realUnidades)} (${linha.aderencia}%)`,
        `📦 Produto: ${linha.produtoPrincipal || 'NÃO INFORMADO'}`,
        `🥤 Produção: ${formatarNumero(linha.realUnidades)} unidades`,
        turnosTxt || '🔸 Turno Não informado\nSopro: sem ocorrências.\nEnchedora: sem ocorrências.\nRotuladora: sem ocorrências.\nEmpacotadora: sem ocorrências.\nPaletizadora: sem ocorrências.',
        `⚠️ Principal impacto: ${impacto}`
      ].join('\n');
    }).join(`\n${linhaSep}\n`);

    const ocorrenciasGerais = linhasParaRelatorio.flatMap(l => l.turnos.flatMap(t => t.ocorrencias.map(o => ({ ...o, linha: l.rotuloCurto }))));
    const topOc = [...ocorrenciasGerais].sort((a, b) => b.totalMin - a.totalMin).slice(0, 3);
    const padroes = [
      topOc[0] ? `${topOc[0].equipamento} na ${topOc[0].linha} foi o maior foco de perda, com ${topOc[0].totalMin} minutos acumulados.` : `Não houve paradas significativas registradas no período.`,
      topOc[1] ? `${topOc[1].equipamento} na ${topOc[1].linha} também impactou o resultado, somando ${topOc[1].totalMin} minutos.` : `As linhas com produção ativa mantiveram ocorrências pontuais.`,
      ...ranking.slice(0, 2).map(r => `${r.linha} encerrou com ${r.aderencia}% de aderência ao plano.`),
      `Gap total do período: ${formatarNumero(gapGeral)} unidades (${aderenciaGeral}% de aderência geral).`
    ].slice(0, 5);

    const resumo = `No período de ${periodoLabel}${dataInicio !== dataFim ? ` a ${formatarDataBR(dataFim)}` : ''}, a fábrica produziu ${formatarNumero(realGeralUnidades)} de ${formatarNumero(metaGeralUnidades)} unidades, com aderência geral de ${aderenciaGeral}% e gap de ${formatarNumero(gapGeral)} unidades. ` +
      linhasParaRelatorio.map(l => `${l.nome} entregou ${formatarNumero(l.realUnidades)} unidades (${l.aderencia}% da meta de ${formatarNumero(l.metaUnidades)}), com gap de ${formatarNumero(Math.max(l.metaUnidades - l.realUnidades, 0))} unidades.`).join(' ') +
      ` Recomenda-se priorizar a eliminação das principais causas de parada para recuperação do volume planejado.`;

    const texto = [
      `📊 PRINCIPAIS OCORRÊNCIAS PRODUÇÃO – ${periodoLabel}`,
      linhaSep,
      blocoLinhas,
      linhaSep,
      `📈 RESULTADO GERAL – ${periodoLabel}`,
      `🎯 Meta: ${formatarNumero(metaGeralUnidades)} unidades`,
      `📦 Real: ${formatarNumero(realGeralUnidades)} unidades`,
      `📊 Aderência ao Plano: ${aderenciaGeral}%`,
      `📉 Gap: ${formatarNumero(gapGeral)} unidades`,
      linhaSep,
      '🏆 RANKING DE ADERÊNCIA',
      ...ranking.map(r => `${r.medalha} ${r.linha} – ${r.aderencia}%${r.atingiuMeta ? ' ✅' : ''}`),
      linhaSep,
      '📌 PADRÕES DO DIA',
      ...padroes.map((p, i) => `${i + 1} ${p}`),
      linhaSep,
      '🎯 RESUMO GERENCIAL',
      resumo
    ].join('\n');

    setInsights(normalizarBoletim(texto));
    setSelectedContact('');
    setIsModalOpen(true);
  };

  const generateAIInsights = async () => {
    if (analytics.factoryTotals.totalUnits === 0) {
      toast('Não há dados de produção para analisar no período selecionado.', 'warning');
      return;
    }

    setIsGeneratingInsights(true);
    setInsights('');

    const parseMinutos = (valor: any): number => {
      if (valor == null) return 0;
      if (typeof valor === 'number') return valor;
      const s = String(valor).toLowerCase().trim();
      if (s.includes('h') && !s.includes('min')) return Math.round((parseFloat(s) || 0) * 60);
      if (s.includes('min')) return parseInt(s, 10) || 0;
      return parseInt(s, 10) || 0;
    };

    const registrosFiltradosTurno = filtroTurno === 'GLOBAL'
      ? registros
      : registros.filter(r => r.turno === filtroTurno);

    const linhasParaRelatorio = analytics.linesSummary
      .filter(l => l.status === 'active')
      .map(l => {
        const numero = l.id;
        const regsDaLinha = registrosFiltradosTurno.filter(r => extrairNumeroLinha(r.linha_producao) === numero);

        const metaUnidades = Math.round(l.capNominal);

        const turnosMap: Record<string, {
          equipamentos: Record<string, { totalMin: number; quantidade: number; tipos: string[]; motivos: string[] }>;
          observacoes: string[];
        }> = {};
        regsDaLinha.forEach(r => {
          const nomeTurno = r.turno || 'NÃO INFORMADO';
          if (!turnosMap[nomeTurno]) turnosMap[nomeTurno] = { equipamentos: {}, observacoes: [] };
          (Array.isArray(r.paradas) ? r.paradas : []).forEach((p: any) => {
            const chave = String(p.maquina || p.maquina_id || p.equipamento || 'GERAL').toUpperCase();
            if (!turnosMap[nomeTurno].equipamentos[chave]) {
              turnosMap[nomeTurno].equipamentos[chave] = { totalMin: 0, quantidade: 0, tipos: [], motivos: [] };
            }
            const slot = turnosMap[nomeTurno].equipamentos[chave];
            slot.totalMin += parseMinutos(p.duracao);
            slot.quantidade += 1;
            const tipo = String(p.tipo || 'Não Planejada');
            if (!slot.tipos.includes(tipo)) slot.tipos.push(tipo);
            const motivo = String(p.motivo || 'NÃO INFORMADO');
            if (!slot.motivos.includes(motivo)) slot.motivos.push(motivo);
          });
          if (r.observacoes) turnosMap[nomeTurno].observacoes.push(String(r.observacoes));
        });

        const turnos = Object.entries(turnosMap).map(([nomeTurno, v]) => {
          const turnoLabel = nomeTurno === '1º Turno' ? 'Dia' : nomeTurno === '2º Turno' ? 'Noite' : nomeTurno;
          return {
            nome: nomeTurno,
            rotulo: turnoLabel,
            emoji: nomeTurno === '1º Turno' ? '🌞' : nomeTurno === '2º Turno' ? '🌙' : '🔸',
            ocorrencias: Object.entries(v.equipamentos).map(([equip, dados]) => ({
              equipamento: equip,
              totalMin: dados.totalMin,
              quantidade: dados.quantidade,
              tipos: dados.tipos,
              motivos: dados.motivos
            })),
            observacoes: v.observacoes
          };
        });

        const realUnidades = Math.round(l.producaoTotal);
        const aderencia = metaUnidades > 0 ? Math.round((realUnidades / metaUnidades) * 100) : 0;

        return {
          numero,
          nome: `LINHA ${String(numero).padStart(2, '0')}`,
          rotuloCurto: `L${numero}`,
          metaUnidades,
          realUnidades,
          aderencia,
          atingiuMeta: aderencia >= 100,
          produtoPrincipal: l.skusSummary[0]?.nome || null,
          producaoGarrafas: l.producaoTotal,
          turnos
        };
      });

    const realGeralUnidades = linhasParaRelatorio.reduce((acc, l) => acc + l.realUnidades, 0);
    const metaGeralUnidades = linhasParaRelatorio.reduce((acc, l) => acc + l.metaUnidades, 0);
    const aderenciaGeral = metaGeralUnidades > 0 ? Math.round((realGeralUnidades / metaGeralUnidades) * 100) : 0;
    const gapGeral = metaGeralUnidades - realGeralUnidades;

    const ranking = [...linhasParaRelatorio]
      .sort((a, b) => b.aderencia - a.aderencia)
      .map((l, i) => ({
        linha: l.rotuloCurto,
        aderencia: l.aderencia,
        medalha: i === 0 ? '🥇' : i === 1 ? '🥈' : i === 2 ? '🥉' : String(i + 1),
        atingiuMeta: l.atingiuMeta
      }));

    const formatarNumero = (n: number) => new Intl.NumberFormat('pt-BR').format(Math.round(n || 0));
    const periodoLabel = formatarDataBR(dataInicio);
    const linhaSep = '━━━━━━━━━━━━━━━━━━━━━━';

    const blocoLinhas = linhasParaRelatorio.map((linha) => {
      const turnosTxt = linha.turnos.map((turno) => {
        const equipamentosTxt = turno.ocorrencias.map((oc) => {
          if (!oc.totalMin) return `${oc.equipamento}: sem ocorrências.`;
          const motivos = oc.motivos.filter(m => m && m !== 'NÃO INFORMADO').join(', ');
          const motivoTxt = motivos ? ` (${motivos})` : '';
          return `${oc.equipamento}: ${oc.totalMin} min de parada${oc.quantidade > 1 ? 's' : ''}${motivoTxt}.`;
        }).join('\n');
        return `${turno.emoji} Turno ${turno.rotulo}\n${equipamentosTxt}`;
      }).join('\n\n');

      return [
        `🏭 ${linha.nome} | Meta: ${formatarNumero(linha.metaUnidades)} | Real: ${formatarNumero(linha.realUnidades)} (${linha.aderencia}%)`,
        `📦 Produto: ${linha.produtoPrincipal || 'NÃO INFORMADO'}`,
        `🥤 Produção: ${formatarNumero(linha.realUnidades)} unidades`,
        turnosTxt,
        '⚠️ Principal impacto: <descrever objetivamente o maior impacto da linha com base nos dados>'
      ].join('\n');
    }).join(`\n${linhaSep}\n`);

    const prompt = `Você é um analista sênior de produção industrial. Gere APENAS o boletim final em texto puro, pronto para WhatsApp, sem comentários, sem markdown e sem texto antes/depois.

DADOS REAIS (use somente estes dados):
Período: ${periodoLabel}${dataInicio !== dataFim ? ` até ${formatarDataBR(dataFim)}` : ''}
${JSON.stringify(linhasParaRelatorio, null, 2)}

RESULTADO GERAL CALCULADO:
- Meta total: ${formatarNumero(metaGeralUnidades)} unidades
- Real total: ${formatarNumero(realGeralUnidades)} unidades
- Aderência ao plano: ${aderenciaGeral}%
- Gap: ${formatarNumero(gapGeral)} unidades

RANKING CALCULADO (ordem obrigatória):
${ranking.map(r => `${r.medalha} ${r.linha} – ${r.aderencia}%${r.atingiuMeta ? ' ✅' : ''}`).join('\n')}

MODELO OBRIGATÓRIO (mantenha estrutura, emojis e separadores; preencha os campos <>):
📊 PRINCIPAIS OCORRÊNCIAS PRODUÇÃO – ${periodoLabel}
${linhaSep}
${blocoLinhas}
${linhaSep}
📈 RESULTADO GERAL – ${periodoLabel}
🎯 Meta: ${formatarNumero(metaGeralUnidades)} unidades
📦 Real: ${formatarNumero(realGeralUnidades)} unidades
📊 Aderência ao Plano: ${aderenciaGeral}%
📉 Gap: ${formatarNumero(gapGeral)} unidades
${linhaSep}
🏆 RANKING DE ADERÊNCIA
${ranking.map(r => `${r.medalha} ${r.linha} – ${r.aderencia}%${r.atingiuMeta ? ' ✅' : ''}`).join('\n')}
${linhaSep}
📌 PADRÕES DO DIA
1 <padrão 1>
2 <padrão 2>
3 <padrão 3>
4 <padrão 4>
5 <padrão 5>
${linhaSep}
🎯 RESUMO GERENCIAL
<4 a 6 frases objetivas, citando linhas e números, sem comparar turnos>

REGRAS:
- Português do Brasil.
- Texto puro (proibido markdown, asteriscos, underscores, crases, tabelas).
- Não invente dados, horários, causas ou números.
- Não liste horários início/fim de paradas; só tempo total por equipamento (já fornecido).
- Use ponto como separador de milhar.
- Use apenas UNIDADES; nunca paletes.
- No ranking, use exatamente as linhas e ordem fornecidas, sem repetir.
- Substitua apenas os trechos entre <>; mantenha o restante do formato.`;
    try {
      const content = await chatNvidia([{ role: 'user', content: prompt }], { temperature: 0.2, max_tokens: 4000 });
      setInsights(normalizarBoletim(content));
      setSelectedContact('');
      setIsModalOpen(true);
    } catch (err: any) {
      console.error('Erro ao gerar insights:', err);
      setInsights(`Ops! Ocorreu um erro: ${err.message || 'Conexão falhou'}. Verifique a chave NVIDIA_API_KEY no servidor.`);
    } finally {
      setIsGeneratingInsights(false);
    }
  };

  return (
    <div className="w-full max-w-[98%] mx-auto space-y-8 animate-in fade-in duration-500 pb-12 font-sans text-slate-900 print:text-black">

      {/* Controles do Relatório Premium com IA */}
      <div className="flex flex-col lg:flex-row items-center justify-between gap-6 bg-slate-900/90 backdrop-blur-md p-6 rounded-2xl border border-white/10 shadow-2xl print:hidden">
        <div className="flex items-center gap-4 w-full lg:w-auto">
          <div className="p-3 bg-indigo-600 rounded-xl text-white shadow-lg shadow-indigo-500/20">
            <BrainCircuit className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-xl font-bold uppercase tracking-tight text-white leading-tight">Boletim Inteligente</h2>
            <p className="text-[10px] font-semibold text-slate-400 uppercase tracking-widest leading-none mt-1">Insights via NVIDIA</p>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row items-center gap-4 w-full lg:w-auto">
          <div className="flex bg-white/10 p-1 rounded-xl border border-white/10 backdrop-blur-sm">
            {(['GLOBAL', '1º Turno', '2º Turno'] as const).map((t) => (
              <button
                key={t}
                onClick={() => setFiltroTurno(t)}
                className={`px-4 py-2 text-[10px] font-black uppercase tracking-widest rounded-lg transition-all ${filtroTurno === t ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-500/20' : 'text-slate-400 hover:text-white'}`}
              >
                {t}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-3 bg-white/10 px-4 py-2 rounded-2xl border-2 border-white/5 focus-within:border-indigo-500 transition-all shadow-sm">
            <Calendar className="w-5 h-5 text-indigo-400" />
            <div className="flex flex-col">
              <span className="text-[8px] font-black text-slate-400 uppercase tracking-widest leading-none mb-1">Início / Fim</span>
              <div className="flex items-center gap-2">
                <input
                  type="date"
                  value={dataInicio}
                  onChange={e => setDataInicio(e.target.value)}
                  className="bg-transparent text-[11px] font-black outline-none uppercase text-white cursor-pointer hover:text-indigo-400 transition-colors"
                />
                <span className="text-slate-500 font-bold">-</span>
                <input
                  type="date"
                  value={dataFim}
                  onChange={e => setDataFim(e.target.value)}
                  className="bg-transparent text-[11px] font-black outline-none uppercase text-white cursor-pointer hover:text-indigo-400 transition-colors"
                />
              </div>
            </div>
          </div>

          <button
            onClick={fetchRelatorioData}
            disabled={loading}
            className="px-6 py-3 bg-slate-800 text-white rounded-xl text-xs font-black uppercase tracking-widest hover:bg-slate-700 active:scale-95 transition-all flex items-center gap-2 border border-white/10 shadow-xl disabled:opacity-50"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
            Sincronizar
          </button>

          <button
            onClick={generateAIInsights}
            disabled={isGeneratingInsights || analytics.factoryTotals.totalUnits === 0}
            className="px-6 py-3 bg-indigo-600 text-white rounded-xl text-xs font-black uppercase tracking-widest hover:bg-indigo-700 active:scale-95 transition-all flex items-center gap-2 shadow-lg shadow-indigo-500/20 disabled:opacity-50"
          >
            {isGeneratingInsights ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
            Gerar Insights
          </button>

          <button
            onClick={montarBoletimLocal}
            disabled={isGeneratingInsights || analytics.factoryTotals.totalUnits === 0}
            className="px-6 py-3 bg-emerald-600 text-white rounded-xl text-xs font-black uppercase tracking-widest hover:bg-emerald-700 active:scale-95 transition-all flex items-center gap-2 shadow-lg shadow-emerald-500/20 disabled:opacity-50"
            title="Gera o boletim direto pelo sistema, sem IA"
          >
            <MessageSquareQuote className="w-4 h-4" />
            Insight 2
          </button>

          <button
            onClick={handlePrint}
            className="p-3 bg-slate-800 text-white rounded-xl hover:bg-slate-700 transition-all border border-white/10 shadow-xl"
            title="Imprimir Relatório"
          >
            <Printer className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Container do Relatório para Impressão */}
      <div ref={reportRef} className="bg-white p-0 space-y-8 print:p-0">
        {/* Cabeçalho Institucional */}
        <header className="flex justify-between items-start border-b-2 border-slate-900 pb-6 break-inside-avoid">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 bg-slate-900 rounded-lg flex items-center justify-center font-black text-white text-3xl shadow-xl">P</div>
            <div>
              <h1 className="text-2xl font-black text-slate-900 uppercase tracking-tighter leading-none">Smart Production Hub</h1>
              <p className="text-[10px] font-bold text-slate-500 uppercase tracking-[0.2em] mt-1">Boletim Inteligente de Operações (AI-Enhanced)</p>
            </div>
          </div>

          <div className="flex gap-4">
            <div className="border border-slate-200 rounded-lg px-4 py-2 text-right bg-slate-50">
              <p className="text-[8px] font-black text-slate-400 uppercase tracking-widest">Data de Emissão</p>
              <p className="text-xs font-black text-slate-900">{new Date().toLocaleDateString('pt-BR')}</p>
            </div>
            <div className="border border-slate-900 rounded-lg px-6 py-2 text-right bg-slate-900 text-white shadow-xl">
              <p className="text-[8px] font-black text-indigo-400 uppercase tracking-widest">Período / Turno</p>
              <p className="text-sm font-black uppercase leading-none mt-1">
                {dataInicio === dataFim ? formatarDataBR(dataInicio) : `${formatarDataBR(dataInicio)} - ${formatarDataBR(dataFim)}`}
                {filtroTurno !== 'GLOBAL' && <span className="ml-2 text-[10px] font-bold uppercase opacity-60">({filtroTurno})</span>}
              </p>
            </div>
          </div>
        </header>

        {/* TOTALIZAÇÃO GLOBAL DE FÁBRICA - ALICERCE */}
        <section className="space-y-6 break-inside-avoid">
          <div className="flex items-center gap-4 mb-2">
            <div className="h-8 w-1.5 bg-indigo-600 rounded-full" />
            <h3 className="text-[12px] font-black text-slate-900 uppercase tracking-[0.3em]">
              III. TOTALIZAÇÃO GLOBAL DE FÁBRICA (ALICERCE OPERACIONAL)
            </h3>
          </div>

          <div className="grid grid-cols-12 gap-6 w-full">
            <div className="col-span-12 lg:col-span-8 bg-slate-900 text-white p-10 rounded-[40px] shadow-2xl relative overflow-hidden group">
              <div className="absolute top-0 right-0 w-96 h-96 bg-indigo-600/10 rounded-full -mr-48 -mt-48 blur-3xl pointer-events-none" />
              <div className="relative z-10 flex flex-col md:flex-row justify-between items-center gap-8">
                <div className="text-center md:text-left">
                  <p className="text-[11px] font-black text-slate-400 uppercase tracking-[0.4em] mb-4">Volume Consolidado Total</p>
                  <h4 className="text-7xl font-black tracking-tighter leading-none mb-2">
                    {analytics.factoryTotals.totalUnits.toLocaleString()}
                  </h4>
                  <p className="text-[10px] font-bold text-indigo-400 uppercase tracking-widest flex items-center justify-center md:justify-start gap-2">
                    <Package className="w-3.5 h-3.5" /> Total de Unidades Produzidas
                  </p>
                </div>
                <div className="h-24 w-px bg-white/10 hidden md:block" />
                <div className="text-center md:text-right">
                  <p className="text-[11px] font-black text-slate-400 uppercase tracking-[0.4em] mb-4">Eficiência de Planta (Sincro)</p>
                  <h4 className="text-6xl font-black text-emerald-400 tracking-tighter leading-none mb-2">
                    {analytics.factoryTotals.avgEfficiency.toFixed(1)}%
                  </h4>
                  <div className="w-48 h-3 bg-white/5 rounded-full overflow-hidden mt-4 inline-block">
                    <div className="h-full bg-emerald-500 rounded-full" style={{ width: `${analytics.factoryTotals.avgEfficiency}%` }} />
                  </div>
                </div>
              </div>
            </div>

            <div className="col-span-12 lg:col-span-4 grid grid-cols-1 gap-6">
              <div className="bg-white border-2 border-slate-100 p-8 rounded-[40px] shadow-sm flex items-center justify-between">
                <div>
                  <p className="text-[9px] font-black text-slate-400 uppercase tracking-[0.3em] mb-2">Média Diária</p>
                  <h5 className="text-3xl font-black text-slate-900">
                    {Math.round(analytics.factoryTotals.totalUnits / analytics.diffDays).toLocaleString()}
                  </h5>
                  <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">UN / DIA</p>
                </div>
                <div className="p-4 bg-slate-50 rounded-2xl">
                  <BarChart3 className="w-8 h-8 text-indigo-600" />
                </div>
              </div>

              <div className="bg-slate-50 p-8 rounded-[40px] flex items-center justify-between border-2 border-transparent">
                <div>
                  <p className="text-[9px] font-black text-slate-400 uppercase tracking-[0.3em] mb-2">Expedição (PLT)</p>
                  <h5 className="text-3xl font-black text-indigo-600">
                    {analytics.factoryTotals.pallets.toFixed(1)}
                  </h5>
                  <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">PALETES CONSOLIDADO</p>
                </div>
                <div className="p-4 bg-white rounded-2xl shadow-sm">
                  <Layers className="w-8 h-8 text-indigo-400" />
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* DESEMPENHO E EVOLUÇÃO POR CT */}
        <section className="space-y-8">
          <div className="flex items-center gap-4 mb-2">
            <div className="h-8 w-1.5 bg-indigo-600 rounded-full" />
            <h3 className="text-[12px] font-black text-slate-900 uppercase tracking-[0.3em]">
              I. EVOLUÇÃO E PERFORMANCE POR CENTRO DE TRABALHO
            </h3>
          </div>

          <div className="grid grid-cols-1 gap-8">
            {analytics.linesSummary.map(line => (
              <div
                key={line.id}
                className={`p-8 border-2 rounded-[40px] flex flex-col lg:flex-row gap-10 break-inside-avoid shadow-sm transition-all ${line.status === 'active' ? 'border-slate-100 bg-white hover:border-indigo-100' : 'border-slate-50 bg-slate-50/50 opacity-60 grayscale'
                  }`}
              >
                <div className="lg:w-1/3 space-y-6">
                  <div className="flex justify-between items-center pb-4 border-b border-slate-100">
                    <div>
                      <h4 className="text-2xl font-black text-slate-900 uppercase tracking-tighter leading-none">{line.nome}</h4>
                      <p className="text-[9px] font-black text-slate-400 uppercase tracking-[0.3em] mt-1 italic">
                        {line.status === 'active' ? 'Linha em Operação' : 'Sem Registros no Período'}
                      </p>
                    </div>
                    <div className={`p-3 rounded-xl ${line.eficiencia >= 80 ? 'bg-emerald-50 text-emerald-600' : 'bg-indigo-50 text-indigo-600'}`}>
                      <Activity className="w-6 h-6" />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div className="bg-slate-50 p-6 rounded-3xl">
                      <p className="text-[8px] font-black text-slate-500 uppercase tracking-widest mb-1">Carga / Meta</p>
                      <p className="text-sm font-black text-slate-900">{(line.cargaHoraria || 0).toFixed(2)}h / {line.capNominal.toLocaleString()}</p>
                    </div>
                    <div className="bg-slate-50 p-6 rounded-3xl">
                      <p className="text-[8px] font-black text-slate-500 uppercase tracking-widest mb-1">Eficiência (Sincro)</p>
                      <p className={`text-2xl font-black ${line.eficiencia >= 80 ? 'text-emerald-500' : 'text-indigo-600'}`}>
                        {line.eficiencia.toFixed(1)}%
                      </p>
                    </div>
                  </div>

                  <div className="bg-slate-900 p-6 rounded-3xl text-white shadow-lg">
                    <p className="text-[8px] font-black text-slate-400 uppercase tracking-widest mb-1">Produção Realizada Total</p>
                    <p className="text-3xl font-black leading-none">
                      {line.producaoTotal.toLocaleString()} <span className="text-xs text-indigo-400 font-bold">UN</span>
                    </p>
                  </div>


                  <div className="space-y-3">
                    <div className="flex justify-between text-[10px] font-black uppercase tracking-widest">
                      <span className="text-slate-400 flex items-center gap-1.5"><Package className="w-3.5 h-3.5" /> {line.totalBundles.toLocaleString()} PK</span>
                      <span className="text-slate-400 flex items-center gap-1.5"><Layers className="w-3.5 h-3.5" /> {line.totalPallets.toFixed(1)} PLT</span>
                    </div>
                    <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full ${line.eficiencia >= 80 ? 'bg-emerald-500' : 'bg-indigo-600'}`}
                        style={{ width: `${Math.min(100, line.eficiencia)}%` }}
                      />
                    </div>
                  </div>
                </div>

                <div className="lg:w-2/3 space-y-6">
                  <div className="h-[220px] bg-slate-50/50 rounded-3xl p-4 border border-slate-100">
                    <p className="text-[9px] font-black text-slate-400 uppercase tracking-[0.4em] mb-6 text-center">
                      <TrendingUp className="w-3 h-3 inline mr-2 text-indigo-500" /> Tendência de Evolução Produtiva (Dia a Dia)
                    </p>
                    <ResponsiveContainer width="100%" height="80%">
                      <AreaChart data={line.serieHistorica} margin={{ top: 5, right: 10, left: 10, bottom: 0 }}>
                        <defs>
                          <linearGradient id={`colorQty-${line.id}`} x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#4f46e5" stopOpacity={0.3} />
                            <stop offset="95%" stopColor="#4f46e5" stopOpacity={0} />
                          </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                        <XAxis
                          dataKey="data"
                          axisLine={false}
                          tickLine={false}
                          tick={{ fontSize: 8, fontWeight: 900, fill: '#94a3b8' }}
                          interval={'preserveStartEnd'}
                        />
                        <YAxis hide={true} />
                        <RechartsTooltip
                          contentStyle={{ backgroundColor: '#0f172a', border: 'none', borderRadius: '12px', fontSize: '9px', fontWeight: 900, color: '#fff' }}
                          itemStyle={{ color: '#818cf8' }}
                        />
                        <Area
                          type="monotone"
                          dataKey="quantidade"
                          stroke="#4f46e5"
                          strokeWidth={3}
                          fillOpacity={1}
                          fill={`url(#colorQty-${line.id})`}
                          animationDuration={1500}
                        />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>

                  {line.status === 'active' && line.skusSummary.length > 0 && (
                    <div className="bg-white border border-slate-100 rounded-3xl shadow-sm overflow-hidden">
                      <div className="bg-slate-50 px-6 py-3 border-b border-slate-100 flex justify-between items-center text-[8px] font-black text-slate-400 uppercase tracking-widest">
                        <div className="flex items-center gap-2 text-slate-900">
                          <Package className="w-3.5 h-3.5 text-indigo-600" /> Detalhamento por SKU
                        </div>
                        <div className="flex gap-4 pr-2">
                          <span className="w-14 text-right">UN</span>
                          <span className="w-10 text-right">H</span>
                          <span className="w-16 text-right">UN/H</span>
                          <span className="w-10 text-right">PK</span>
                          <span className="w-10 text-right">PLT</span>
                        </div>
                      </div>
                      <div className="divide-y divide-slate-50">
                        {line.skusSummary.map((sku, idx) => (
                          <div key={idx} className="px-6 py-3 flex justify-between items-center hover:bg-indigo-50/30 transition-colors">
                            <div className="flex-1 min-w-0 mr-4">
                              <p className="text-[11px] font-black text-slate-800 uppercase truncate" title={sku.nome}>
                                {sku.nome}
                              </p>
                            </div>
                            <div className="flex gap-4 items-center">
                              <span className="text-[11px] font-black text-slate-900 w-14 text-right">
                                {sku.unidades.toLocaleString()}
                              </span>
                              <span className="text-[11px] font-bold text-slate-500 w-10 text-right">
                                {sku.horas.toFixed(1)}h
                              </span>
                              <span className="text-[11px] font-black text-emerald-600 w-16 text-right">
                                {sku.horas > 0 ? Math.round(sku.unidades / sku.horas).toLocaleString() : '0'}
                              </span>
                              <span className="text-[11px] font-bold text-slate-500 w-10 text-right">
                                {sku.pacotes.toLocaleString()}
                              </span>
                              <span className="text-[11px] font-bold text-indigo-600 w-10 text-right">
                                {sku.paletes.toFixed(1)}
                              </span>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>

        <footer className="pt-12 border-t-2 border-slate-900 break-inside-avoid">
          <div className="flex justify-between items-end mb-20">
            <div className="flex items-center gap-5">
              <ShieldCheck className="w-10 h-10 text-slate-400" />
              <div>
                <p className="text-[11px] font-black text-slate-800 uppercase tracking-widest leading-none mb-1">Consolidação Industrial Nexus PCP AI</p>
                <p className="text-[8px] font-bold text-slate-400 uppercase tracking-[0.3em]">Motor Analítico NVIDIA • Dashboard v2.6</p>
              </div>
            </div>
            <div className="text-right">
              <p className="text-[10px] font-black text-indigo-900 uppercase tracking-widest italic">Nexus Intelligence AI Core</p>
              <p className="text-[8px] font-bold text-slate-400 uppercase mt-1 tracking-widest">{new Date().toLocaleString('pt-BR')}</p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-32">
            <div className="text-center">
              <div className="border-t border-slate-900 pt-3"></div>
              <p className="text-[11px] font-black text-slate-900 uppercase tracking-[0.2em]">Gestão de PCP</p>
            </div>
            <div className="text-center">
              <div className="border-t border-slate-900 pt-3"></div>
              <p className="text-[11px] font-black text-slate-900 uppercase tracking-[0.2em]">Gerência Industrial</p>
            </div>
          </div>
        </footer>
      </div>

      {/* MODAL DE BOLETIM DA IA */}
      {isModalOpen && (
        <div className="fixed inset-0 z-[200] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 animate-in fade-in duration-200">
          <div className="bg-gradient-to-b from-[#1a1a1a] to-[#141414] border border-white/5 rounded-[32px] w-full max-w-2xl max-h-[90vh] overflow-y-auto shadow-2xl shadow-violet-900/10 relative">
            {/* Header */}
            <div className="p-5 md:p-6 border-b border-white/5 flex items-center justify-between sticky top-0 bg-[#1a1a1a]/95 backdrop-blur-xl z-10">
              <div className="flex items-center gap-4">
                <div className="w-11 h-11 rounded-2xl flex items-center justify-center ring-1 bg-violet-500/20 text-violet-400 ring-violet-500/20">
                  <BrainCircuit className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-base font-black text-white uppercase tracking-wider">Boletim de Ocorrências</h2>
                  <p className="text-[9px] font-bold text-slate-600 uppercase tracking-widest">
                    Gerado por IA NVIDIA — Nexus PCP
                  </p>
                </div>
              </div>
              <button
                onClick={() => setIsModalOpen(false)}
                className="w-9 h-9 rounded-xl bg-white/5 hover:bg-white/10 flex items-center justify-center text-slate-500 hover:text-white transition-all"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 md:p-6 space-y-5">
              {/* Selecionar Contato */}
              <div className="space-y-1.5">
                <label className="text-[9px] font-black text-slate-500 uppercase tracking-[0.15em] flex items-center gap-2">
                  <User className="w-3 h-3 text-violet-400/70" /> Contato
                </label>
                <div className="relative">
                  <select
                    value={selectedContact}
                    onChange={(e) => setSelectedContact(e.target.value)}
                    className="w-full bg-black/40 border border-white/5 rounded-2xl px-4 py-3 text-sm text-white focus:border-violet-500/50 outline-none transition-all uppercase font-bold appearance-none pl-10"
                  >
                    <option value="" className="bg-slate-900">Selecione um contato...</option>
                    {contatos.map(c => (
                      <option key={c.id} value={c.id} className="bg-slate-900">
                        {c.nome}{c.categoria ? ` (${c.categoria})` : ''}
                      </option>
                    ))}
                  </select>
                  <Phone className="w-4 h-4 text-slate-600 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                </div>
                {selectedContact && (
                  <p className="text-[10px] text-violet-400/60 font-bold font-mono">
                    → {contatos.find(c => c.id === selectedContact)?.telefone}
                  </p>
                )}
              </div>

              {/* Boletim */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="text-[9px] font-black text-slate-500 uppercase tracking-[0.15em] flex items-center gap-2">
                    <MessageSquareQuote className="w-3 h-3 text-violet-400/70" /> Boletim
                  </label>
                  {!isGeneratingInsights && insights && (
                    <div className="flex items-center gap-3">
                      <button
                        onClick={montarBoletimLocal}
                        disabled={isGeneratingInsights || analytics.factoryTotals.totalUnits === 0}
                        className="text-[9px] font-black text-emerald-400 hover:text-emerald-300 uppercase tracking-wider transition-colors flex items-center gap-1.5"
                      >
                        <MessageSquareQuote className="w-3 h-3" />
                        Regenerar (Sistema)
                      </button>
                      <button
                        onClick={generateAIInsights}
                        disabled={isGeneratingInsights || analytics.factoryTotals.totalUnits === 0}
                        className="text-[9px] font-black text-violet-400 hover:text-violet-300 uppercase tracking-wider transition-colors flex items-center gap-1.5"
                      >
                        <Sparkles className="w-3 h-3" />
                        Regenerar (IA)
                      </button>
                    </div>
                  )}
                </div>

                {isGeneratingInsights ? (
                  <div className="w-full bg-black/40 border border-violet-500/20 rounded-2xl p-8 min-h-[200px] flex flex-col items-center justify-center gap-4">
                    <div className="relative">
                      <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-violet-500/20 to-purple-500/10 flex items-center justify-center ring-1 ring-violet-500/30">
                        <BrainCircuit className="w-7 h-7 text-violet-400 animate-pulse" />
                      </div>
                      <div className="absolute -top-1 -right-1">
                        <div className="w-4 h-4 rounded-full bg-violet-500 flex items-center justify-center">
                          <Sparkles className="w-2.5 h-2.5 text-white animate-pulse" />
                        </div>
                      </div>
                    </div>
                    <div className="text-center">
                      <p className="text-violet-400 font-black text-xs uppercase tracking-wider">Gerando boletim com IA</p>
                      <p className="text-slate-600 text-[9px] font-bold uppercase tracking-widest mt-1.5">IA (NVIDIA) analisando os dados...</p>
                    </div>
                    <div className="flex gap-1.5">
                      <div className="w-2 h-2 rounded-full bg-violet-500/60 animate-bounce" style={{ animationDelay: '0ms' }} />
                      <div className="w-2 h-2 rounded-full bg-violet-500/60 animate-bounce" style={{ animationDelay: '150ms' }} />
                      <div className="w-2 h-2 rounded-full bg-violet-500/60 animate-bounce" style={{ animationDelay: '300ms' }} />
                    </div>
                  </div>
                ) : (
                  <textarea
                    value={insights}
                    onChange={(e) => setInsights(e.target.value)}
                    className="w-full bg-white border border-slate-200 rounded-2xl p-4 text-xs font-bold text-slate-900 transition-all outline-none min-h-[320px] focus:border-violet-500/50 placeholder-slate-400 resize-none leading-relaxed font-mono"
                    placeholder="O boletim gerado pela IA será exibido aqui..."
                  />
                )}
              </div>

              {/* Ações */}
              <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-white/5">
                <button
                  onClick={() => setIsModalOpen(false)}
                  className="px-5 py-2.5 rounded-xl bg-white/5 text-slate-400 font-bold uppercase tracking-widest text-[10px] hover:bg-white/10 hover:text-white transition-all"
                >
                  Cancelar
                </button>
                <button
                  onClick={enviarBoletimWhatsApp}
                  disabled={isSendingMessage || !selectedContact || !insights.trim()}
                  className="px-6 py-2.5 rounded-xl font-bold uppercase tracking-widest text-[10px] transition-all flex items-center gap-2 shadow-lg bg-gradient-to-r from-violet-600 to-purple-500 text-white hover:from-violet-500 hover:to-purple-400 shadow-violet-900/30 disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  {isSendingMessage ? (
                    <><Loader2 className="w-3.5 h-3.5 animate-spin" /> Enviando...</>
                  ) : (
                    <><Send className="w-3.5 h-3.5" /> Enviar Boletim</>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};

export default RelatorioBoletimAI;
