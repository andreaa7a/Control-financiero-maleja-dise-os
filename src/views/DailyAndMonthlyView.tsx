import React, { useState } from 'react';
import {
  Sale,
  ProductionCost,
  Expense,
  PurchaseOrder,
  BusinessSettings,
  MonthlyClosing,
} from '../types/finance';
import { formatCOP, getTodayString } from '../utils/formatters';
import { generateUniqueId } from '../utils/validation';
import {
  Calendar,
  DollarSign,
  TrendingUp,
  ShoppingBag,
  CreditCard,
  Printer,
  Share2,
  CheckCircle2,
  Lock,
  Layers,
  Receipt,
  FileText,
  X,
  Award,
} from 'lucide-react';

interface DailyAndMonthlyViewProps {
  sales: Sale[];
  productionCosts: ProductionCost[];
  expenses: Expense[];
  purchaseOrders: PurchaseOrder[];
  settings: BusinessSettings;
  monthlyClosings: MonthlyClosing[];
  onAddMonthlyClosing: (closing: MonthlyClosing) => Promise<void> | void;
}

export const DailyAndMonthlyView: React.FC<DailyAndMonthlyViewProps> = ({
  sales,
  productionCosts,
  expenses,
  purchaseOrders,
  settings,
  monthlyClosings,
  onAddMonthlyClosing,
}) => {
  const [activeSubTab, setActiveSubTab] = useState<'daily' | 'monthly'>('daily');

  // Daily tab state
  const [selectedDate, setSelectedDate] = useState<string>(getTodayString());

  // Monthly tab state
  const currentYearMonth = getTodayString().slice(0, 7); // YYYY-MM
  const [selectedYearMonth, setSelectedYearMonth] = useState<string>(currentYearMonth);
  const [closingMessage, setClosingMessage] = useState<string | null>(null);

  // --- Daily Calculations ---
  const daySales = sales.filter((s) => s.date === selectedDate);
  const totalSoldDay = daySales.reduce((acc, s) => acc + s.total, 0);

  // Material costs for day's sales (from productionCosts linked or proportional)
  const dayProduction = productionCosts.filter((p) => p.date === selectedDate);
  const totalMaterialCostDay = dayProduction.reduce((acc, p) => acc + (p.materialTotalCost || 0), 0) ||
    daySales.reduce((acc, s) => {
      const itemCost = s.items.reduce((sum, it) => sum + (it.vinylConfig?.totalCost || it.total * 0.3), 0);
      return acc + itemCost;
    }, 0);

  const netUtilityDay = totalSoldDay - totalMaterialCostDay;
  const dailyGoal = (settings.monthlySalesGoal || 10000000) / 30;
  const goalContributionDay = dailyGoal > 0 ? (totalSoldDay / dailyGoal) * 100 : 0;

  // Breakdown by payment method
  const paymentMethodBreakdown: Record<string, number> = {};
  daySales.forEach((s) => {
    const pm = s.paymentMethod || 'Transferencia Bancaria';
    paymentMethodBreakdown[pm] = (paymentMethodBreakdown[pm] || 0) + (s.amountPaid || s.total);
  });

  const handleShareDaily = () => {
    const summaryText = `*CUADRE DE CAJA DIARIO - MALEJA DISEÑOS*
📅 Fecha: ${selectedDate}
💰 Total Vendido: ${formatCOP(totalSoldDay)}
📦 Costo Materiales: ${formatCOP(totalMaterialCostDay)}
✨ Utilidad Neta Día: ${formatCOP(netUtilityDay)}
🎯 Aporte a Meta Diaria: ${Math.round(goalContributionDay)}%

*Desglose por Método de Pago:*
${Object.entries(paymentMethodBreakdown)
  .map(([pm, amt]) => `- ${pm}: ${formatCOP(amt)}`)
  .join('\n')}

*Ventas del Día (${daySales.length}):*
${daySales.map((s) => `- ${s.clientName}: ${formatCOP(s.total)} (${s.paymentMethod})`).join('\n') || 'Ninguna venta registrada'}
`;
    if (navigator.clipboard) {
      navigator.clipboard.writeText(summaryText);
      alert('¡Resumen del día copiado al portapapeles para WhatsApp!');
    } else {
      window.print();
    }
  };

  // --- Monthly Calculations ---
  const [yearStr, monthStr] = selectedYearMonth.split('-');
  const monthSales = sales.filter((s) => s.date.startsWith(selectedYearMonth));
  const totalSalesMonth = monthSales.reduce((acc, s) => acc + s.total, 0);
  const totalCollectedMonth = monthSales.reduce((acc, s) => acc + s.amountPaid, 0);

  const monthProduction = productionCosts.filter((p) => p.date.startsWith(selectedYearMonth));
  const totalMaterialCostsMonth = monthProduction.reduce((acc, p) => acc + (p.materialTotalCost || 0), 0) ||
    monthSales.reduce((acc, s) => {
      const itemCost = s.items.reduce((sum, it) => sum + (it.vinylConfig?.totalCost || it.total * 0.3), 0);
      return acc + itemCost;
    }, 0);

  const monthExpenses = expenses.filter((e) => e.date.startsWith(selectedYearMonth));
  const totalExpensesMonth = monthExpenses.reduce((acc, e) => acc + e.amount, 0);

  const monthPurchases = purchaseOrders.filter((p) => p.date.startsWith(selectedYearMonth));
  const totalPurchasesMonth = monthPurchases.reduce((acc, p) => acc + p.amount, 0);

  const totalOperatingCostsMonth = totalExpensesMonth + totalPurchasesMonth;
  const netProfitMonth = totalSalesMonth - totalMaterialCostsMonth - totalOperatingCostsMonth;

  const monthlyGoal = settings.monthlySalesGoal || 10000000;
  const monthlyGoalPercentage = monthlyGoal > 0 ? (totalSalesMonth / monthlyGoal) * 100 : 0;

  // Find top selling material
  const materialCounts: Record<string, number> = {};
  monthSales.forEach((s) => {
    s.items.forEach((it) => {
      const matName = it.vinylConfig?.baseMaterialName || it.category || 'Impresión digital';
      materialCounts[matName] = (materialCounts[matName] || 0) + it.quantity;
    });
  });
  let topMaterial = 'Vinilo Normal / Impresión';
  let maxCount = -1;
  Object.entries(materialCounts).forEach(([mat, count]) => {
    if (count > maxCount) {
      maxCount = count;
      topMaterial = mat;
    }
  });

  const monthNamesMap: Record<string, string> = {
    '01': 'Enero', '02': 'Febrero', '03': 'Marzo', '04': 'Abril',
    '05': 'Mayo', '06': 'Junio', '07': 'Julio', '08': 'Agosto',
    '09': 'Septiembre', '10': 'Octubre', '11': 'Noviembre', '12': 'Diciembre',
  };
  const monthDisplayName = `${monthNamesMap[monthStr] || monthStr} de ${yearStr}`;

  const handlePerformMonthlyClosing = async () => {
    const closing: MonthlyClosing = {
      id: selectedYearMonth,
      yearMonth: selectedYearMonth,
      monthName: monthDisplayName,
      totalSales: totalSalesMonth,
      totalCollected: totalCollectedMonth,
      totalMaterialCosts: totalMaterialCostsMonth,
      totalOperatingExpenses: totalOperatingCostsMonth,
      totalSupplierPurchases: totalPurchasesMonth,
      netProfit: netProfitMonth,
      goalPercentage: Math.round(monthlyGoalPercentage * 10) / 10,
      topSellingMaterial: topMaterial,
      salesCount: monthSales.length,
      closedAt: new Date().toISOString(),
    };

    await onAddMonthlyClosing(closing);
    setClosingMessage(`¡Cierre para ${monthDisplayName} realizado y guardado exitosamente!`);
    setTimeout(() => setClosingMessage(null), 4000);
  };

  return (
    <div className="space-y-6 animate-fadeIn pb-12">
      {/* Header & SubTabs */}
      <div className="bg-white dark:bg-[#0d1322] border border-slate-200 dark:border-[#1e293b] rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 shadow-sm dark:shadow-xl">
        <div>
          <h2 className="text-xl font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
            <Calendar className="w-6 h-6 text-blue-600 dark:text-blue-400" />
            <span>Ventas Diarias y Cierre de Mes</span>
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Cuadre de caja diario por método de pago y cierres mensuales consolidados de utilidad neta y crecimiento.
          </p>
        </div>

        <div className="flex items-center space-x-2 bg-slate-100 dark:bg-[#111827] p-1.5 rounded-xl">
          <button
            onClick={() => setActiveSubTab('daily')}
            className={`px-4 py-2 rounded-lg text-xs font-bold transition-all ${
              activeSubTab === 'daily'
                ? 'bg-blue-600 text-white shadow-md'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            Cuadre de Caja Diario
          </button>
          <button
            onClick={() => setActiveSubTab('monthly')}
            className={`px-4 py-2 rounded-lg text-xs font-bold transition-all ${
              activeSubTab === 'monthly'
                ? 'bg-blue-600 text-white shadow-md'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            Cierre por Mes
          </button>
        </div>
      </div>

      {/* SUBTAB 1: DAILY CASH RECONCILIATION */}
      {activeSubTab === 'daily' && (
        <div className="space-y-6 animate-fadeIn">
          {/* Date Picker Bar */}
          <div className="bg-white dark:bg-[#0d1322] border border-slate-200 dark:border-[#1e293b] p-4 rounded-2xl shadow-sm flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <span className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase">Seleccionar Fecha:</span>
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                className="px-3 py-2 bg-slate-50 dark:bg-[#0f172a] border rounded-xl font-bold text-xs"
              />
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleShareDaily}
                className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-xl text-xs shadow-md flex items-center gap-2"
              >
                <Share2 className="w-4 h-4" />
                <span>Copiar / Compartir Resumen WhatsApp</span>
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="px-4 py-2 bg-slate-100 dark:bg-[#111827] text-slate-700 dark:text-slate-300 font-bold rounded-xl text-xs flex items-center gap-2"
              >
                <Printer className="w-4 h-4" />
                <span>Imprimir / PDF</span>
              </button>
            </div>
          </div>

          {/* Summary Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white dark:bg-[#0d1322] border border-slate-200 dark:border-[#1e293b] p-5 rounded-2xl shadow-sm space-y-2">
              <div className="flex items-center justify-between text-slate-500">
                <span className="text-xs font-bold uppercase">Total Vendido Hoy</span>
                <DollarSign className="w-5 h-5 text-blue-600" />
              </div>
              <p className="text-xl font-black text-slate-900 dark:text-white">{formatCOP(totalSoldDay)}</p>
              <p className="text-[10px] text-slate-500">{daySales.length} transacciones registradas</p>
            </div>

            <div className="bg-white dark:bg-[#0d1322] border border-slate-200 dark:border-[#1e293b] p-5 rounded-2xl shadow-sm space-y-2">
              <div className="flex items-center justify-between text-slate-500">
                <span className="text-xs font-bold uppercase">Costo Materiales Hoy</span>
                <Layers className="w-5 h-5 text-amber-500" />
              </div>
              <p className="text-xl font-black text-slate-900 dark:text-white">{formatCOP(totalMaterialCostDay)}</p>
              <p className="text-[10px] text-slate-500">Insumos y vinilos gastados</p>
            </div>

            <div className="bg-white dark:bg-[#0d1322] border border-slate-200 dark:border-[#1e293b] p-5 rounded-2xl shadow-sm space-y-2">
              <div className="flex items-center justify-between text-slate-500">
                <span className="text-xs font-bold uppercase">Utilidad Limpia Día</span>
                <TrendingUp className="w-5 h-5 text-emerald-500" />
              </div>
              <p className="text-xl font-black text-emerald-600 dark:text-emerald-400">{formatCOP(netUtilityDay)}</p>
              <p className="text-[10px] text-slate-500">Ventas menos costos</p>
            </div>

            <div className="bg-white dark:bg-[#0d1322] border border-slate-200 dark:border-[#1e293b] p-5 rounded-2xl shadow-sm space-y-2">
              <div className="flex items-center justify-between text-slate-500">
                <span className="text-xs font-bold uppercase">Aporte a Meta Diaria</span>
                <Award className="w-5 h-5 text-purple-500" />
              </div>
              <p className="text-xl font-black text-purple-600 dark:text-purple-400">{Math.round(goalContributionDay)}%</p>
              <p className="text-[10px] text-slate-500">Meta aprox. {formatCOP(dailyGoal)}/día</p>
            </div>
          </div>

          {/* Payment Method Breakdown for Cashier Reconciliation */}
          <div className="bg-white dark:bg-[#0d1322] border border-slate-200 dark:border-[#1e293b] p-6 rounded-2xl shadow-sm space-y-4">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <CreditCard className="w-4 h-4 text-blue-600" />
              <span>Cuadre de Caja por Método de Pago (Para cierre de jornada)</span>
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              {['Efectivo', 'Nequi / DaviPlata', 'Transferencia Bancaria', 'Tarjeta'].map((pm) => {
                const amt = paymentMethodBreakdown[pm] || 0;
                return (
                  <div key={pm} className="p-4 bg-slate-50 dark:bg-[#111827] border rounded-xl space-y-1">
                    <span className="text-[10px] font-bold text-slate-500 uppercase">{pm}</span>
                    <p className="text-base font-black text-slate-900 dark:text-white">{formatCOP(amt)}</p>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Transactions List */}
          <div className="bg-white dark:bg-[#0d1322] border border-slate-200 dark:border-[#1e293b] rounded-2xl shadow-sm overflow-hidden">
            <div className="p-4 bg-slate-50 dark:bg-[#111827] border-b font-bold text-xs uppercase text-slate-600 dark:text-slate-400">
              Detalle de Transacciones del Día ({selectedDate})
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-100 dark:bg-[#070b14] border-b text-[10px] font-bold text-slate-500 uppercase">
                    <th className="p-3">ID Venta</th>
                    <th className="p-3">Cliente</th>
                    <th className="p-3">Ítems / Servicio</th>
                    <th className="p-3 text-center">Método Pago</th>
                    <th className="p-3 text-right">Valor Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-[#1e293b] text-xs">
                  {daySales.map((s) => (
                    <tr key={s.id} className="hover:bg-slate-50 dark:hover:bg-[#111827]/50">
                      <td className="p-3 font-bold">{s.id}</td>
                      <td className="p-3 font-semibold text-slate-800 dark:text-slate-200">{s.clientName}</td>
                      <td className="p-3 max-w-xs truncate">{s.items.map((i) => i.description).join(', ')}</td>
                      <td className="p-3 text-center">
                        <span className="px-2 py-0.5 bg-blue-50 dark:bg-blue-500/20 text-blue-700 dark:text-blue-300 rounded font-semibold text-[10px]">
                          {s.paymentMethod}
                        </span>
                      </td>
                      <td className="p-3 text-right font-black text-slate-900 dark:text-white">{formatCOP(s.total)}</td>
                    </tr>
                  ))}
                  {daySales.length === 0 && (
                    <tr>
                      <td colSpan={5} className="text-center py-8 text-slate-500">
                        No hay ventas registradas en la fecha seleccionada.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* SUBTAB 2: MONTHLY CLOSING */}
      {activeSubTab === 'monthly' && (
        <div className="space-y-6 animate-fadeIn">
          {/* Month Selector Bar */}
          <div className="bg-white dark:bg-[#0d1322] border border-slate-200 dark:border-[#1e293b] p-4 rounded-2xl shadow-sm flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <span className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase">Seleccionar Mes / Año:</span>
              <input
                type="month"
                value={selectedYearMonth}
                onChange={(e) => setSelectedYearMonth(e.target.value)}
                className="px-3 py-2 bg-slate-50 dark:bg-[#0f172a] border rounded-xl font-bold text-xs"
              />
              <span className="font-extrabold text-blue-600 dark:text-blue-400 capitalize">({monthDisplayName})</span>
            </div>

            <button
              type="button"
              onClick={handlePerformMonthlyClosing}
              className="px-5 py-2.5 bg-blue-600 hover:bg-blue-500 text-white font-bold rounded-xl text-xs shadow-md flex items-center gap-2"
            >
              <Lock className="w-4 h-4" />
              <span>Realizar Cierre de Mes</span>
            </button>
          </div>

          {closingMessage && (
            <div className="p-4 bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/30 text-emerald-800 dark:text-emerald-200 rounded-xl font-bold flex items-center gap-2">
              <CheckCircle2 className="w-5 h-5 text-emerald-600" />
              <span>{closingMessage}</span>
            </div>
          )}

          {/* Monthly Financial Summary Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white dark:bg-[#0d1322] border border-slate-200 dark:border-[#1e293b] p-5 rounded-2xl shadow-sm space-y-2">
              <span className="text-xs font-bold text-slate-500 uppercase">Total Ingresos Mes</span>
              <p className="text-xl font-black text-slate-900 dark:text-white">{formatCOP(totalSalesMonth)}</p>
              <p className="text-[10px] text-slate-500">{monthSales.length} ventas facturadas</p>
            </div>

            <div className="bg-white dark:bg-[#0d1322] border border-slate-200 dark:border-[#1e293b] p-5 rounded-2xl shadow-sm space-y-2">
              <span className="text-xs font-bold text-slate-500 uppercase">Costos Materiales & Gastos</span>
              <p className="text-xl font-black text-amber-600 dark:text-amber-400">
                {formatCOP(totalMaterialCostsMonth + totalOperatingCostsMonth)}
              </p>
              <p className="text-[10px] text-slate-500">Insumos + arriendo + proveedores</p>
            </div>

            <div className="bg-white dark:bg-[#0d1322] border border-slate-200 dark:border-[#1e293b] p-5 rounded-2xl shadow-sm space-y-2">
              <span className="text-xs font-bold text-slate-500 uppercase">Utilidad Neta Real</span>
              <p className="text-xl font-black text-emerald-600 dark:text-emerald-400">{formatCOP(netProfitMonth)}</p>
              <p className="text-[10px] text-slate-500">Ingresos menos todos los costos</p>
            </div>

            <div className="bg-white dark:bg-[#0d1322] border border-slate-200 dark:border-[#1e293b] p-5 rounded-2xl shadow-sm space-y-2">
              <span className="text-xs font-bold text-slate-500 uppercase">Cumplimiento Meta Mes</span>
              <p className="text-xl font-black text-purple-600 dark:text-purple-400">
                {Math.round(monthlyGoalPercentage)}%
              </p>
              <p className="text-[10px] text-slate-500">Meta: {formatCOP(monthlyGoal)}</p>
            </div>
          </div>

          {/* Highlights & Top Material */}
          <div className="p-5 bg-blue-50 dark:bg-blue-500/10 border border-blue-200 dark:border-blue-500/30 rounded-2xl flex flex-col sm:flex-row items-center justify-between gap-4">
            <div>
              <h4 className="font-bold text-blue-900 dark:text-blue-300 text-sm">Análisis del Periodo ({monthDisplayName})</h4>
              <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
                Material / Servicio con mayor salida: <strong className="text-slate-900 dark:text-white">{topMaterial}</strong>.
                Dinero efectivamente recaudado: <strong className="text-slate-900 dark:text-white">{formatCOP(totalCollectedMonth)}</strong>.
              </p>
            </div>
            <button
              onClick={() => window.print()}
              className="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white font-bold rounded-xl text-xs shadow-md flex items-center gap-2"
            >
              <Printer className="w-4 h-4" />
              <span>Exportar Reporte Mensual PDF</span>
            </button>
          </div>

          {/* Historical Monthly Closings Table */}
          <div className="bg-white dark:bg-[#0d1322] border border-slate-200 dark:border-[#1e293b] rounded-2xl shadow-sm overflow-hidden">
            <div className="p-4 bg-slate-50 dark:bg-[#111827] border-b font-bold text-xs uppercase text-slate-600 dark:text-slate-400">
              Historial de Cierres Mensuales Guardados
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-100 dark:bg-[#070b14] border-b text-[10px] font-bold text-slate-500 uppercase">
                    <th className="p-3">Periodo</th>
                    <th className="p-3 text-right">Ventas Totales</th>
                    <th className="p-3 text-right">Costos Materiales</th>
                    <th className="p-3 text-right">Gastos Operativos</th>
                    <th className="p-3 text-right">Utilidad Neta</th>
                    <th className="p-3 text-center">% Meta</th>
                    <th className="p-3">Material Top</th>
                    <th className="p-3 text-center">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-[#1e293b] text-xs">
                  {monthlyClosings.map((mc) => (
                    <tr key={mc.id} className="hover:bg-slate-50 dark:hover:bg-[#111827]/50">
                      <td className="p-3 font-bold text-blue-600 dark:text-blue-400">{mc.monthName}</td>
                      <td className="p-3 text-right font-semibold">{formatCOP(mc.totalSales)}</td>
                      <td className="p-3 text-right text-amber-600">{formatCOP(mc.totalMaterialCosts)}</td>
                      <td className="p-3 text-right text-rose-600">{formatCOP(mc.totalOperatingExpenses)}</td>
                      <td className="p-3 text-right font-black text-emerald-600">{formatCOP(mc.netProfit)}</td>
                      <td className="p-3 text-center font-bold">
                        <span className="px-2 py-0.5 bg-purple-50 dark:bg-purple-500/20 text-purple-700 dark:text-purple-300 rounded text-[10px]">
                          {mc.goalPercentage}%
                        </span>
                      </td>
                      <td className="p-3 text-slate-600 dark:text-slate-300">{mc.topSellingMaterial}</td>
                      <td className="p-3 text-center">
                        <button
                          onClick={() => {
                            setSelectedYearMonth(mc.yearMonth);
                            setActiveSubTab('monthly');
                            window.print();
                          }}
                          className="px-2.5 py-1 bg-slate-100 dark:bg-[#111827] hover:bg-blue-50 text-slate-700 dark:text-slate-300 rounded-lg text-[11px] font-semibold flex items-center gap-1 mx-auto"
                        >
                          <Printer className="w-3.5 h-3.5" />
                          <span>PDF</span>
                        </button>
                      </td>
                    </tr>
                  ))}
                  {monthlyClosings.length === 0 && (
                    <tr>
                      <td colSpan={8} className="text-center py-10 text-slate-500">
                        Aún no se ha guardado ningún cierre de mes. Selecciona un mes arriba y haz clic en 'Realizar Cierre de Mes'.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
