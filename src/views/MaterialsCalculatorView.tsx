import React, { useState } from 'react';
import { MaterialTemplate } from '../types/finance';
import { formatCOP } from '../utils/formatters';
import { generateUniqueId } from '../utils/validation';
import { Calculator, Layers, Plus, Edit2, Trash2, Check, X, Sparkles, DollarSign } from 'lucide-react';

interface MaterialsCalculatorViewProps {
  materialTemplates: MaterialTemplate[];
  onAddMaterial: (mat: MaterialTemplate) => Promise<void> | void;
  onUpdateMaterial: (mat: MaterialTemplate) => Promise<void> | void;
  onDeleteMaterial: (id: string) => Promise<void> | void;
  onPassToSale?: (quoteData: {
    material: MaterialTemplate;
    orderWidth: number;
    orderHeight: number;
    orderQuantity: number;
    suggestedPrice: number;
    totalCost: number;
    utility: number;
  }) => void;
}

export const MaterialsCalculatorView: React.FC<MaterialsCalculatorViewProps> = ({
  materialTemplates,
  onAddMaterial,
  onUpdateMaterial,
  onDeleteMaterial,
  onPassToSale,
}) => {
  // New Material Form State
  const [showNewModal, setShowNewModal] = useState(false);
  const [newName, setNewName] = useState('');
  const [newUnit, setNewUnit] = useState('metro');
  const [newUnitPrice, setNewUnitPrice] = useState<number>(10000);
  const [newBaseWidth, setNewBaseWidth] = useState<number>(100);
  const [newBaseLength, setNewBaseLength] = useState<number>(100);
  const [newMargin, setNewMargin] = useState<number>(1.0);
  const [formError, setFormError] = useState('');

  // Editing Material State
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editUnit, setEditUnit] = useState('');
  const [editUnitPrice, setEditUnitPrice] = useState<number>(0);
  const [editBaseWidth, setEditBaseWidth] = useState<number>(100);
  const [editBaseLength, setEditBaseLength] = useState<number>(100);
  const [editMargin, setEditMargin] = useState<number>(1.0);

  // Calculator State
  const [selectedMatId, setSelectedMatId] = useState<string>(materialTemplates[0]?.id || '');
  const [orderWidth, setOrderWidth] = useState<number>(50);
  const [orderHeight, setOrderHeight] = useState<number>(50);
  const [orderQuantity, setOrderQuantity] = useState<number>(1);

  const selectedMaterial = materialTemplates.find((m) => m.id === selectedMatId) || materialTemplates[0];

  // Calculator Formulas
  const baseWidth = selectedMaterial?.baseWidth || 100;
  const baseLength = selectedMaterial?.baseLength || 100;
  const unitPrice = selectedMaterial?.unitPrice || 0;
  const margin = selectedMaterial?.margin ?? 1.0;

  const baseAreaCm2 = Math.max(1, baseWidth * baseLength);
  const costPerCm2 = unitPrice / baseAreaCm2;
  const totalAreaCm2 = Math.max(0, orderWidth) * Math.max(0, orderHeight) * Math.max(1, orderQuantity);
  const totalCost = totalAreaCm2 * costPerCm2;
  const suggestedPrice = totalCost * (1 + margin);
  const utility = suggestedPrice - totalCost;
  const contributionToGoal = utility; // 100% of Utility

  const handleCreateMaterial = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) {
      setFormError('Ingrese el nombre del material.');
      return;
    }
    const newMat: MaterialTemplate = {
      id: generateUniqueId('mat-', materialTemplates.map((m) => m.id), 1),
      name: newName.trim(),
      unit: newUnit.trim() || 'metro',
      unitPrice: Math.max(0, newUnitPrice),
      baseWidth: Math.max(1, newBaseWidth),
      baseLength: Math.max(1, newBaseLength),
      margin: Math.max(0, newMargin),
    };
    await onAddMaterial(newMat);
    setNewName('');
    setNewUnitPrice(10000);
    setNewBaseWidth(100);
    setNewBaseLength(100);
    setNewMargin(1.0);
    setFormError('');
    setShowNewModal(false);
  };

  const startEditing = (mat: MaterialTemplate) => {
    setEditingId(mat.id);
    setEditName(mat.name);
    setEditUnit(mat.unit);
    setEditUnitPrice(mat.unitPrice);
    setEditBaseWidth(mat.baseWidth || 100);
    setEditBaseLength(mat.baseLength || 100);
    setEditMargin(mat.margin ?? 1.0);
  };

  const saveEditing = async (id: string) => {
    const updated: MaterialTemplate = {
      id,
      name: editName.trim() || 'Material',
      unit: editUnit.trim() || 'metro',
      unitPrice: Math.max(0, editUnitPrice),
      baseWidth: Math.max(1, editBaseWidth),
      baseLength: Math.max(1, editBaseLength),
      margin: Math.max(0, editMargin),
    };
    await onUpdateMaterial(updated);
    setEditingId(null);
  };

  return (
    <div className="space-y-6 animate-fadeIn pb-12">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 bg-white dark:bg-[#0d1322] p-6 rounded-3xl border border-slate-200 dark:border-[#1e293b] shadow-xl">
        <div>
          <h2 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white flex items-center gap-2">
            <Layers className="w-6 h-6 text-blue-600 dark:text-blue-400" />
            <span>Lista de Materiales y Cotizador de Vinilos</span>
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
            Gestiona los costos por metro, anchos base y márgenes de ganancia con actualización automática desde facturas.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowNewModal(true)}
          className="px-4 py-2.5 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-xs sm:text-sm font-bold shadow-lg shadow-blue-600/20 flex items-center justify-center gap-2 transition-all"
        >
          <Plus className="w-4 h-4" />
          <span>Nuevo Material</span>
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Material Table (7 cols) */}
        <div className="lg:col-span-7 bg-white dark:bg-[#0d1322] border border-slate-200 dark:border-[#1e293b] rounded-3xl shadow-xl overflow-hidden flex flex-col">
          <div className="p-5 border-b border-slate-200 dark:border-[#1e293b] flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Layers className="w-4 h-4 text-blue-600" />
              <span>Base de Materiales y Costos Vigentes</span>
            </h3>
            <span className="text-xs px-2.5 py-1 bg-blue-50 dark:bg-blue-600/20 text-blue-600 dark:text-blue-400 rounded-lg font-semibold">
              {materialTemplates.length} materiales
            </span>
          </div>

          <div className="overflow-x-auto flex-1">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 dark:bg-[#111827] text-[10px] font-bold text-slate-500 uppercase tracking-wider border-b border-slate-200 dark:border-[#1e293b]">
                  <th className="py-3 px-4">Material</th>
                  <th className="py-3 px-3">Costo x Metro</th>
                  <th className="py-3 px-3">Base (An x Al)</th>
                  <th className="py-3 px-3">Margen</th>
                  <th className="py-3 px-4 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-[#1e293b] text-xs">
                {materialTemplates.map((mat) => {
                  const isEditing = editingId === mat.id;
                  return (
                    <tr key={mat.id} className="hover:bg-slate-50/50 dark:hover:bg-[#111827]/50 transition-colors">
                      <td className="py-3.5 px-4 font-bold text-slate-900 dark:text-white">
                        {isEditing ? (
                          <input
                            type="text"
                            value={editName}
                            onChange={(e) => setEditName(e.target.value)}
                            className="w-full px-2 py-1 bg-white dark:bg-[#070b14] border rounded text-xs font-bold"
                          />
                        ) : (
                          mat.name
                        )}
                      </td>
                      <td className="py-3.5 px-3 font-extrabold text-blue-600 dark:text-blue-400">
                        {isEditing ? (
                          <input
                            type="number"
                            min="0"
                            value={editUnitPrice === 0 ? '' : editUnitPrice}
                            onChange={(e) => setEditUnitPrice(parseFloat(e.target.value) || 0)}
                            className="w-24 px-2 py-1 bg-white dark:bg-[#070b14] border rounded text-xs font-bold"
                          />
                        ) : (
                          formatCOP(mat.unitPrice)
                        )}
                      </td>
                      <td className="py-3.5 px-3 text-slate-600 dark:text-slate-300">
                        {isEditing ? (
                          <div className="flex items-center gap-1">
                            <input
                              type="number"
                              min="1"
                              value={editBaseWidth}
                              onChange={(e) => setEditBaseWidth(parseFloat(e.target.value) || 100)}
                              className="w-14 px-1 py-1 bg-white dark:bg-[#070b14] border rounded text-xs"
                            />
                            <span>×</span>
                            <input
                              type="number"
                              min="1"
                              value={editBaseLength}
                              onChange={(e) => setEditBaseLength(parseFloat(e.target.value) || 100)}
                              className="w-14 px-1 py-1 bg-white dark:bg-[#070b14] border rounded text-xs"
                            />
                            <span>cm</span>
                          </div>
                        ) : (
                          `${mat.baseWidth || 100} × ${mat.baseLength || 100} cm`
                        )}
                      </td>
                      <td className="py-3.5 px-3 font-semibold text-emerald-600 dark:text-emerald-400">
                        {isEditing ? (
                          <input
                            type="number"
                            step="0.05"
                            min="0"
                            value={editMargin}
                            onChange={(e) => setEditMargin(parseFloat(e.target.value) || 0)}
                            className="w-20 px-2 py-1 bg-white dark:bg-[#070b14] border rounded text-xs font-bold"
                          />
                        ) : (
                          `${Math.round((mat.margin ?? 1.0) * 100)}%`
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        {isEditing ? (
                          <div className="flex items-center justify-end gap-1">
                            <button
                              type="button"
                              onClick={() => saveEditing(mat.id)}
                              className="p-1.5 bg-emerald-600 text-white rounded-lg hover:bg-emerald-500"
                              title="Guardar"
                            >
                              <Check className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingId(null)}
                              className="p-1.5 bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300 rounded-lg"
                              title="Cancelar"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ) : (
                          <div className="flex items-center justify-end gap-1">
                            <button
                              type="button"
                              onClick={() => startEditing(mat)}
                              className="p-1.5 text-slate-500 hover:text-blue-600 dark:hover:text-blue-400 rounded-lg"
                              title="Editar"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onDeleteMaterial(mat.id)}
                              className="p-1.5 text-slate-500 hover:text-rose-600 rounded-lg"
                              title="Eliminar"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Right: Vinyl & Material Calculator (5 cols) */}
        <div className="lg:col-span-5 bg-white dark:bg-[#0d1322] border border-slate-200 dark:border-[#1e293b] rounded-3xl shadow-xl p-5 sm:p-6 flex flex-col justify-between space-y-6">
          <div className="space-y-4">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2 pb-3 border-b border-slate-200 dark:border-[#1e293b]">
              <Calculator className="w-4 h-4 text-blue-600" />
              <span>Cotizador Rápido de Vinilos y Materiales</span>
            </h3>

            <div className="space-y-3">
              <div>
                <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Seleccionar Material</label>
                <select
                  value={selectedMatId}
                  onChange={(e) => setSelectedMatId(e.target.value)}
                  className="w-full px-3 py-2.5 bg-slate-50 dark:bg-[#0f172a] border border-slate-200 dark:border-[#1e293b] rounded-xl text-slate-900 dark:text-white font-bold text-xs"
                >
                  {materialTemplates.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name} ({formatCOP(m.unitPrice)} / {m.unit})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Ancho Pedido (cm)</label>
                  <input
                    type="number"
                    min="1"
                    value={orderWidth === 0 ? '' : orderWidth}
                    onChange={(e) => setOrderWidth(parseFloat(e.target.value) || 0)}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-[#0f172a] border border-slate-200 dark:border-[#1e293b] rounded-xl font-bold text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Alto Pedido (cm)</label>
                  <input
                    type="number"
                    min="1"
                    value={orderHeight === 0 ? '' : orderHeight}
                    onChange={(e) => setOrderHeight(parseFloat(e.target.value) || 0)}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-[#0f172a] border border-slate-200 dark:border-[#1e293b] rounded-xl font-bold text-xs"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Cantidad</label>
                <input
                  type="number"
                  min="1"
                  value={orderQuantity === 0 ? '' : orderQuantity}
                  onChange={(e) => setOrderQuantity(parseInt(e.target.value, 10) || 1)}
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-[#0f172a] border border-slate-200 dark:border-[#1e293b] rounded-xl font-bold text-xs"
                />
              </div>
            </div>
          </div>

          {/* Calculation Results Card */}
          <div className="bg-slate-50 dark:bg-[#111827] border border-slate-200 dark:border-[#1e293b] p-4 rounded-2xl space-y-2.5 text-xs">
            <div className="flex justify-between text-slate-600 dark:text-slate-400">
              <span>Costo por cm²:</span>
              <span className="font-bold text-slate-900 dark:text-white">${costPerCm2.toFixed(4)}</span>
            </div>
            <div className="flex justify-between text-slate-600 dark:text-slate-400">
              <span>Área Total (cm²):</span>
              <span className="font-bold text-slate-900 dark:text-white">{totalAreaCm2.toLocaleString()} cm²</span>
            </div>
            <div className="flex justify-between text-slate-600 dark:text-slate-400">
              <span>Costo Total:</span>
              <span className="font-bold text-slate-900 dark:text-white">{formatCOP(totalCost)}</span>
            </div>
            <div className="flex justify-between text-slate-600 dark:text-slate-400">
              <span>Margen Aplicado:</span>
              <span className="font-bold text-emerald-600 dark:text-emerald-400">{Math.round(margin * 100)}%</span>
            </div>
            <div className="flex justify-between text-slate-600 dark:text-slate-400 pt-2 border-t border-slate-200 dark:border-[#1e293b]">
              <span>Utilidad Estimada:</span>
              <span className="font-bold text-emerald-600 dark:text-emerald-400">{formatCOP(utility)}</span>
            </div>
            <div className="flex justify-between text-slate-600 dark:text-slate-400">
              <span>Aporte a Meta (100% Utilidad):</span>
              <span className="font-bold text-blue-600 dark:text-blue-400">{formatCOP(contributionToGoal)}</span>
            </div>
            <div className="flex justify-between font-black text-sm text-slate-900 dark:text-white pt-3 border-t-2 border-blue-500/30">
              <span>Precio Sugerido:</span>
              <span className="text-blue-600 dark:text-blue-400 text-base">{formatCOP(suggestedPrice)}</span>
            </div>
          </div>

          {onPassToSale && (
            <button
              type="button"
              onClick={() => {
                onPassToSale({
                  material: selectedMaterial,
                  orderWidth,
                  orderHeight,
                  orderQuantity,
                  suggestedPrice,
                  totalCost,
                  utility,
                });
              }}
              className="w-full py-3 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold shadow-lg flex items-center justify-center gap-2 transition-all"
            >
              <DollarSign className="w-4 h-4" />
              <span>Pasar Cotización a Venta</span>
            </button>
          )}
        </div>
      </div>

      {/* New Material Modal */}
      {showNewModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 dark:bg-black/70 p-4 backdrop-blur-xs animate-fadeIn">
          <div className="bg-white dark:bg-[#0d1322] border border-slate-200 dark:border-[#1e293b] rounded-3xl shadow-2xl w-full max-w-md overflow-hidden p-6 space-y-4">
            <div className="flex items-center justify-between border-b pb-3">
              <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-blue-600" />
                <span>Agregar Nuevo Material</span>
              </h3>
              <button type="button" onClick={() => setShowNewModal(false)} className="text-slate-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            {formError && (
              <div className="p-3 bg-rose-50 text-rose-700 text-xs rounded-xl font-medium">
                {formError}
              </div>
            )}

            <form onSubmit={handleCreateMaterial} className="space-y-3 text-xs">
              <div>
                <label className="block font-bold uppercase text-slate-500 mb-1">Nombre del Material *</label>
                <input
                  type="text"
                  placeholder="Ej. Vinilo Reflectivo Premium"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-[#0f172a] border rounded-xl font-semibold text-slate-900 dark:text-white"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold uppercase text-slate-500 mb-1">Costo por Metro ($) *</label>
                  <input
                    type="number"
                    min="0"
                    value={newUnitPrice === 0 ? '' : newUnitPrice}
                    onChange={(e) => setNewUnitPrice(parseFloat(e.target.value) || 0)}
                    className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-[#0f172a] border rounded-xl font-bold text-slate-900 dark:text-white"
                    required
                  />
                </div>
                <div>
                  <label className="block font-bold uppercase text-slate-500 mb-1">Margen (decimal) *</label>
                  <input
                    type="number"
                    step="0.05"
                    min="0"
                    value={newMargin}
                    onChange={(e) => setNewMargin(parseFloat(e.target.value) || 0)}
                    className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-[#0f172a] border rounded-xl font-bold text-slate-900 dark:text-white"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold uppercase text-slate-500 mb-1">Ancho Base (cm) *</label>
                  <input
                    type="number"
                    min="1"
                    value={newBaseWidth}
                    onChange={(e) => setNewBaseWidth(parseFloat(e.target.value) || 100)}
                    className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-[#0f172a] border rounded-xl font-bold text-slate-900 dark:text-white"
                    required
                  />
                </div>
                <div>
                  <label className="block font-bold uppercase text-slate-500 mb-1">Largo Base (cm) *</label>
                  <input
                    type="number"
                    min="1"
                    value={newBaseLength}
                    onChange={(e) => setNewBaseLength(parseFloat(e.target.value) || 100)}
                    className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-[#0f172a] border rounded-xl font-bold text-slate-900 dark:text-white"
                    required
                  />
                </div>
              </div>

              <div className="flex justify-end space-x-2 pt-3 border-t">
                <button
                  type="button"
                  onClick={() => setShowNewModal(false)}
                  className="px-4 py-2 bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300 rounded-xl font-bold"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-xl font-bold shadow-md"
                >
                  Guardar Material
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
