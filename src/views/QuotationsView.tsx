import React, { useState } from 'react';
import { Quotation, QuotationItem, BusinessSettings, Sale, SaleItem } from '../types/finance';
import { formatCOP, getTodayString } from '../utils/formatters';
import { generateUniqueId } from '../utils/validation';
import { 
  FileText, 
  Plus, 
  Search, 
  Trash2, 
  Edit3, 
  CheckCircle2, 
  XCircle, 
  Clock, 
  ShoppingBag, 
  X,
  AlertCircle,
  Layers,
} from 'lucide-react';

interface QuotationsViewProps {
  quotations: Quotation[];
  settings: BusinessSettings;
  onAddQuotation: (q: Quotation) => Promise<void> | void;
  onUpdateQuotation: (q: Quotation) => Promise<void> | void;
  onDeleteQuotation: (id: string) => Promise<void> | void;
  onConvertToSale: (sale: Sale, quotationId: string) => Promise<void> | void;
}

export const QuotationsView: React.FC<QuotationsViewProps> = ({
  quotations,
  settings,
  onAddQuotation,
  onUpdateQuotation,
  onDeleteQuotation,
  onConvertToSale,
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingQuotation, setEditingQuotation] = useState<Quotation | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Quotation | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Form state
  const [formDate, setFormDate] = useState(getTodayString());
  const [clientName, setClientName] = useState('');
  const [clientPhone, setClientPhone] = useState('');
  const [status, setStatus] = useState<'Pendiente' | 'Aprobada' | 'Rechazada'>('Pendiente');
  const [notes, setNotes] = useState('');
  const [items, setItems] = useState<QuotationItem[]>([
    {
      id: '1',
      description: '',
      quantity: 1,
      unitPrice: 0,
      total: 0,
    },
  ]);
  const [discount, setDiscount] = useState<number>(0);

  const nextQuotationNumber = generateUniqueId(
    `COT-${new Date().getFullYear()}-`,
    quotations.map((q) => q.id)
  );

  const handleOpenNewModal = () => {
    setEditingQuotation(null);
    setFormError(null);
    setIsSubmitting(false);
    setFormDate(getTodayString());
    setClientName('');
    setClientPhone('');
    setStatus('Pendiente');
    setNotes('');
    setItems([
      {
        id: Date.now().toString(),
        description: '',
        quantity: 1,
        unitPrice: 0,
        total: 0,
      },
    ]);
    setDiscount(0);
    setIsModalOpen(true);
  };

  const handleOpenEditModal = (q: Quotation) => {
    setEditingQuotation(q);
    setFormError(null);
    setIsSubmitting(false);
    setFormDate(q.date);
    setClientName(q.clientName);
    setClientPhone(q.clientPhone || '');
    setStatus(q.status);
    setNotes(q.notes || '');
    setItems(q.items.map((it) => ({ ...it })));
    setDiscount(q.discount);
    setIsModalOpen(true);
  };

  const handleAddItem = () => {
    setItems([
      ...items,
      {
        id: Date.now().toString(),
        description: '',
        quantity: 1,
        unitPrice: 0,
        total: 0,
      },
    ]);
  };

  const handleRemoveItem = (id: string) => {
    if (items.length === 1) return;
    setItems(items.filter((item) => item.id !== id));
  };

  const handleItemChange = (id: string, field: keyof QuotationItem, value: any) => {
    setFormError(null);
    setItems(
      items.map((item) => {
        if (item.id === id) {
          const updated = { ...item, [field]: value };
          if (field === 'quantity' || field === 'unitPrice') {
            updated.total = Number(updated.quantity) * Number(updated.unitPrice);
          }
          return updated;
        }
        return item;
      })
    );
  };

  const subtotal = items.reduce((acc, item) => acc + item.total, 0);
  const total = Math.max(0, subtotal - discount);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    setFormError(null);

    if (!clientName.trim()) {
      setFormError('Ingrese el nombre del cliente.');
      return;
    }
    if (items.length === 0 || items.some((i) => !i.description.trim() || i.total <= 0)) {
      setFormError('Verifique que todos los ítems tengan descripción y valor válidos.');
      return;
    }

    const quotationData: Quotation = {
      id: editingQuotation ? editingQuotation.id : nextQuotationNumber,
      date: formDate,
      clientName: clientName.trim().slice(0, 150),
      clientPhone: clientPhone.trim().slice(0, 50) || undefined,
      items: items.map((it) => ({
        ...it,
        description: it.description.trim().slice(0, 300),
        total: Number(it.quantity) * Number(it.unitPrice),
      })),
      subtotal,
      discount,
      total,
      status,
      notes: notes.trim().slice(0, 500) || undefined,
    };

    setIsSubmitting(true);
    try {
      if (editingQuotation) {
        await onUpdateQuotation(quotationData);
      } else {
        await onAddQuotation(quotationData);
      }
      setIsModalOpen(false);
    } catch (err: any) {
      setFormError(err?.message || 'Error al guardar la cotización.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleConvert = async (q: Quotation) => {
    const saleId = `VEN-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;
    const saleItems: SaleItem[] = q.items.map((it) => ({
      id: generateUniqueId('item-', [], 1),
      category: 'Vinilos e Impresiones',
      description: it.description,
      quantity: it.quantity,
      unitPrice: it.unitPrice,
      total: it.total,
    }));

    const newSale: Sale = {
      id: saleId,
      date: getTodayString(),
      clientName: q.clientName,
      clientPhone: q.clientPhone,
      items: saleItems,
      subtotal: q.subtotal,
      discount: q.discount,
      total: q.total,
      amountPaid: 0,
      paymentStatus: 'Pendiente',
      paymentMethod: 'Transferencia Bancaria',
      notes: `Convertido desde cotización ${q.id}`,
    };

    await onConvertToSale(newSale, q.id);
  };

  const filteredQuotations = quotations.filter((q) => {
    const matchesSearch =
      q.clientName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      q.id.toLowerCase().includes(searchTerm.toLowerCase()) ||
      q.items.some((i) => i.description.toLowerCase().includes(searchTerm.toLowerCase()));

    const matchesStatus = statusFilter === 'all' || q.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  return (
    <div className="space-y-6 animate-fadeIn pb-12">
      {/* Header */}
      <div className="bg-white dark:bg-[#0d1322] border border-slate-200 dark:border-[#1e293b] rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 shadow-sm dark:shadow-xl">
        <div>
          <h2 className="text-xl font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
            <FileText className="w-6 h-6 text-blue-600 dark:text-blue-400" />
            <span>Historial de Cotizaciones</span>
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Gestiona cotizaciones manuales y generadas por IA, edítalas y conviértelas en ventas con un clic.
          </p>
        </div>
        <button
          type="button"
          onClick={handleOpenNewModal}
          className="px-4 py-2.5 bg-blue-600 hover:bg-blue-500 text-white font-semibold rounded-xl text-xs shadow-md flex items-center justify-center gap-2 transition-all"
        >
          <Plus className="w-4 h-4" />
          <span>Nueva Cotización</span>
        </button>
      </div>

      {/* Filters */}
      <div className="bg-white dark:bg-[#0d1322] border border-slate-200 dark:border-[#1e293b] p-4 rounded-2xl shadow-sm flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4">
        <div className="relative w-full sm:w-80">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
          <input
            type="text"
            placeholder="Buscar por cliente, ID o descripción..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-10 pr-4 py-2 bg-slate-50 dark:bg-[#0f172a] border border-slate-200 dark:border-[#1e293b] rounded-xl text-xs text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:border-blue-500"
          />
        </div>

        <div className="flex items-center space-x-2 overflow-x-auto pb-1 sm:pb-0">
          <span className="text-xs font-semibold text-slate-500 uppercase">Estado:</span>
          {['all', 'Pendiente', 'Aprobada', 'Rechazada'].map((statusOpt) => (
            <button
              key={statusOpt}
              onClick={() => setStatusFilter(statusOpt)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                statusFilter === statusOpt
                  ? 'bg-blue-600 text-white shadow-md'
                  : 'bg-slate-100 dark:bg-[#111827] text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-[#1e293b]'
              }`}
            >
              {statusOpt === 'all' ? 'Todas' : statusOpt}
            </button>
          ))}
        </div>
      </div>

      {/* Quotations Table */}
      <div className="bg-white dark:bg-[#0d1322] border border-slate-200 dark:border-[#1e293b] rounded-2xl shadow-sm dark:shadow-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 dark:bg-[#111827] border-b border-slate-200 dark:border-[#1e293b] text-xs font-bold text-slate-500 uppercase">
                <th className="p-4">Nº Cotización / Fecha</th>
                <th className="p-4">Cliente</th>
                <th className="p-4">Detalle / Ítems</th>
                <th className="p-4 text-right">Valor Total</th>
                <th className="p-4 text-center">Estado</th>
                <th className="p-4 text-center">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-[#1e293b] text-xs">
              {filteredQuotations.map((q) => (
                <tr key={q.id} className="hover:bg-slate-50 dark:hover:bg-[#111827]/50 transition-colors">
                  <td className="p-4">
                    <span className="font-bold text-slate-900 dark:text-white">{q.id}</span>
                    <p className="text-[10px] text-slate-500">{q.date}</p>
                  </td>
                  <td className="p-4">
                    <p className="font-semibold text-slate-800 dark:text-slate-200">{q.clientName}</p>
                    {q.clientPhone && <p className="text-[10px] text-slate-500">{q.clientPhone}</p>}
                  </td>
                  <td className="p-4 max-w-xs text-slate-600 dark:text-slate-300">
                    <p className="truncate font-medium">
                      {q.items.map((i) => `${i.quantity}x ${i.description}`).join(' | ')}
                    </p>
                  </td>
                  <td className="p-4 text-right font-black text-slate-900 dark:text-white">
                    {formatCOP(q.total)}
                  </td>
                  <td className="p-4 text-center">
                    <span
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[10px] font-semibold ${
                        q.status === 'Aprobada'
                          ? 'bg-emerald-50 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-500/30'
                          : q.status === 'Pendiente'
                          ? 'bg-amber-50 dark:bg-amber-500/20 text-amber-700 dark:text-amber-400 border border-amber-200 dark:border-amber-500/30'
                          : 'bg-rose-50 dark:bg-rose-500/20 text-rose-700 dark:text-rose-400 border border-rose-200 dark:border-rose-500/30'
                      }`}
                    >
                      {q.status === 'Aprobada' && <CheckCircle2 className="w-3 h-3" />}
                      {q.status === 'Pendiente' && <Clock className="w-3 h-3" />}
                      {q.status === 'Rechazada' && <XCircle className="w-3 h-3" />}
                      <span>{q.status}</span>
                    </span>
                  </td>
                  <td className="p-4 text-center">
                    <div className="flex items-center justify-center space-x-2">
                      {q.status !== 'Aprobada' && (
                        <button
                          onClick={() => handleConvert(q)}
                          title="Convertir en Venta"
                          className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg font-semibold text-[11px] flex items-center gap-1 shadow-sm transition-all"
                        >
                          <ShoppingBag className="w-3.5 h-3.5" />
                          <span>Convertir a Venta</span>
                        </button>
                      )}
                      <button
                        onClick={() => handleOpenEditModal(q)}
                        title="Editar Cotización"
                        className="p-1.5 bg-slate-100 dark:bg-[#111827] text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white rounded-lg transition-colors"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => setDeleteTarget(q)}
                        title="Eliminar Cotización"
                        className="p-1.5 bg-rose-50 dark:bg-rose-500/20 text-rose-600 dark:text-rose-400 hover:bg-rose-100 rounded-lg transition-colors"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {filteredQuotations.length === 0 && (
                <tr>
                  <td colSpan={6} className="text-center py-10 text-slate-500">
                    No hay cotizaciones registradas.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* New / Edit Quotation Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 dark:bg-black/70 p-4 backdrop-blur-sm animate-fadeIn">
          <div className="bg-white dark:bg-[#0d1322] border border-slate-200 dark:border-[#1e293b] rounded-2xl shadow-2xl w-full max-w-3xl overflow-hidden flex flex-col max-h-[90vh]">
            <div className="bg-slate-50 dark:bg-[#111827] text-slate-900 dark:text-white p-5 flex items-center justify-between border-b border-slate-200 dark:border-[#1e293b]">
              <div>
                <h3 className="text-lg font-bold">
                  {editingQuotation ? `Editar Cotización (${editingQuotation.id})` : `Nueva Cotización (${nextQuotationNumber})`}
                </h3>
              </div>
              <button
                onClick={() => setIsModalOpen(false)}
                className="text-slate-400 hover:text-slate-700 dark:hover:text-white p-1 rounded-lg"
              >
                <X className="w-6 h-6" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-6 overflow-y-auto space-y-6 flex-1 text-xs">
              {formError && (
                <div className="p-3 bg-rose-50 text-rose-700 rounded-xl font-medium flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{formError}</span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block font-bold text-slate-600 dark:text-slate-400 uppercase mb-1">Fecha</label>
                  <input
                    type="date"
                    value={formDate}
                    onChange={(e) => setFormDate(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-[#0f172a] border rounded-xl font-medium"
                    required
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-600 dark:text-slate-400 uppercase mb-1">Cliente *</label>
                  <input
                    type="text"
                    placeholder="Nombre del cliente"
                    value={clientName}
                    onChange={(e) => setClientName(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-[#0f172a] border rounded-xl font-medium"
                    required
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-600 dark:text-slate-400 uppercase mb-1">Teléfono</label>
                  <input
                    type="text"
                    placeholder="+57 310..."
                    value={clientPhone}
                    onChange={(e) => setClientPhone(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-[#0f172a] border rounded-xl font-medium"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-600 dark:text-slate-400 uppercase mb-1">Estado</label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value as any)}
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-[#0f172a] border rounded-xl font-bold"
                >
                  <option value="Pendiente">Pendiente</option>
                  <option value="Aprobada">Aprobada</option>
                  <option value="Rechazada">Rechazada</option>
                </select>
              </div>

              {/* Items */}
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h4 className="font-bold text-slate-600 dark:text-slate-400 uppercase">Ítems de la Cotización</h4>
                  <button
                    type="button"
                    onClick={handleAddItem}
                    className="px-3 py-1 bg-blue-600 text-white font-bold rounded-lg flex items-center space-x-1"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Agregar Ítem</span>
                  </button>
                </div>

                <div className="space-y-3">
                  {items.map((item) => (
                    <div key={item.id} className="p-4 bg-slate-50 dark:bg-[#111827] border rounded-xl space-y-3">
                      <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-center">
                        <div className="sm:col-span-11">
                          <label className="block font-semibold text-slate-500 uppercase mb-1">Descripción *</label>
                          <input
                            type="text"
                            placeholder="Ej. 3x Calcomanías vinilo tornasol 25x30 cm"
                            value={item.description}
                            onChange={(e) => handleItemChange(item.id, 'description', e.target.value)}
                            className="w-full px-3 py-2 bg-white dark:bg-[#070b14] border rounded-lg"
                            required
                          />
                        </div>
                        <div className="sm:col-span-1 flex justify-end">
                          {items.length > 1 && (
                            <button
                              type="button"
                              onClick={() => handleRemoveItem(item.id)}
                              className="p-2 text-rose-500 hover:bg-rose-50 rounded-lg mt-5"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </div>

                      <div className="grid grid-cols-3 gap-3">
                        <div>
                          <label className="block font-semibold text-slate-500 uppercase">Cantidad *</label>
                          <input
                            type="number"
                            min="1"
                            value={item.quantity || ''}
                            onChange={(e) => handleItemChange(item.id, 'quantity', parseInt(e.target.value, 10) || 1)}
                            className="w-full px-3 py-1.5 bg-white dark:bg-[#070b14] border rounded-lg font-bold"
                            required
                          />
                        </div>
                        <div>
                          <label className="block font-semibold text-slate-500 uppercase">Precio Unitario ($) *</label>
                          <input
                            type="number"
                            min="0"
                            value={item.unitPrice === 0 ? '' : item.unitPrice}
                            onChange={(e) => handleItemChange(item.id, 'unitPrice', parseFloat(e.target.value) || 0)}
                            className="w-full px-3 py-1.5 bg-white dark:bg-[#070b14] border rounded-lg font-bold"
                            required
                          />
                        </div>
                        <div>
                          <label className="block font-semibold text-slate-500 uppercase">Subtotal</label>
                          <div className="px-3 py-1.5 bg-white dark:bg-[#070b14] border rounded-lg font-black mt-0.5">
                            {formatCOP(item.total)}
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Summary */}
              <div className="bg-slate-50 dark:bg-[#111827] p-5 rounded-2xl border space-y-2">
                <div className="flex justify-between">
                  <span>Subtotal:</span>
                  <span className="font-bold">{formatCOP(subtotal)}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span>Descuento ($):</span>
                  <input
                    type="number"
                    min="0"
                    value={discount === 0 ? '' : discount}
                    onChange={(e) => setDiscount(parseFloat(e.target.value) || 0)}
                    className="w-28 px-2 py-1 bg-white dark:bg-[#070b14] border rounded-lg font-bold text-right"
                  />
                </div>
                <div className="flex justify-between font-black text-sm pt-2 border-t">
                  <span>Total Cotización:</span>
                  <span className="text-blue-600">{formatCOP(total)}</span>
                </div>
              </div>

              <div className="flex justify-end space-x-3 pt-4 border-t">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-5 py-2.5 bg-slate-100 dark:bg-[#1e293b] text-slate-700 dark:text-slate-200 font-semibold rounded-xl"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-6 py-2.5 bg-blue-600 text-white font-semibold rounded-xl shadow-md"
                >
                  {isSubmitting ? 'Guardando...' : 'Guardar Cotización'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Modal */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm animate-fadeIn">
          <div className="bg-white dark:bg-[#0d1322] border rounded-2xl shadow-2xl w-full max-w-sm p-6 text-center space-y-4">
            <h3 className="text-base font-bold text-slate-900 dark:text-white">¿Eliminar Cotización?</h3>
            <p className="text-xs text-slate-500">Se eliminará la cotización {deleteTarget.id} de {deleteTarget.clientName}.</p>
            <div className="flex justify-center space-x-3">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="px-4 py-2 bg-slate-100 dark:bg-[#111827] text-slate-700 dark:text-slate-300 font-semibold rounded-xl text-xs"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={async () => {
                  const id = deleteTarget.id;
                  setDeleteTarget(null);
                  await onDeleteQuotation(id);
                }}
                className="px-4 py-2 bg-rose-600 text-white font-semibold rounded-xl text-xs shadow-md"
              >
                Sí, eliminar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
