import React, { useState } from 'react';
import {
  InvoiceDocument,
  InvoiceItem,
  BusinessSettings,
  Sale,
  Quotation,
  PaymentMethod,
} from '../types/finance';
import { formatCOP, getTodayString } from '../utils/formatters';
import { generateUniqueId } from '../utils/validation';
import {
  FileText,
  Plus,
  Search,
  Trash2,
  Edit3,
  CheckCircle2,
  Printer,
  Download,
  ShoppingBag,
  X,
  AlertCircle,
  Building2,
  DollarSign,
  Phone,
  MapPin,
  Mail,
  User,
} from 'lucide-react';

interface InvoicesViewProps {
  invoices: InvoiceDocument[];
  sales: Sale[];
  quotations: Quotation[];
  settings: BusinessSettings;
  onAddInvoice: (inv: InvoiceDocument) => Promise<void> | void;
  onUpdateInvoice: (inv: InvoiceDocument) => Promise<void> | void;
  onDeleteInvoice: (id: string) => Promise<void> | void;
  onAddSaleFromInvoice?: (sale: Sale) => Promise<void> | void;
}

export const InvoicesView: React.FC<InvoicesViewProps> = ({
  invoices,
  sales,
  quotations,
  settings,
  onAddInvoice,
  onUpdateInvoice,
  onDeleteInvoice,
  onAddSaleFromInvoice,
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [typeFilter, setTypeFilter] = useState<string>('all');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isHeaderModalOpen, setIsHeaderModalOpen] = useState(false);
  const [previewInvoice, setPreviewInvoice] = useState<InvoiceDocument | null>(null);
  const [editingInvoice, setEditingInvoice] = useState<InvoiceDocument | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<InvoiceDocument | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Business Header custom state
  const [businessHeader, setBusinessHeader] = useState({
    name: settings.companyName || 'Maleja Diseños y Publicidad',
    nit: settings.nit || '1113654892-1',
    phone: settings.phone || '+57 310 456 7890',
    city: 'Sevilla, Valle del Cauca',
    address: settings.address || 'Calle Principal # 12-34',
    paymentInfo: 'Nequi / DaviPlata: 310 456 7890 | Bancolombia Ahorros: 123-456789-01',
  });

  // Form state
  const nextNumber = generateUniqueId(
    `FAC-${new Date().getFullYear()}-`,
    invoices.map((i) => i.id)
  );

  const [formId, setFormId] = useState(nextNumber);
  const [formType, setFormType] = useState<'Factura de Venta' | 'Cuenta de Cobro' | 'Cotización Formal'>('Factura de Venta');
  const [formDate, setFormDate] = useState(getTodayString());
  const [formDueDate, setFormDueDate] = useState(getTodayString());
  const [clientName, setClientName] = useState('');
  const [clientNit, setClientNit] = useState('');
  const [clientPhone, setClientPhone] = useState('');
  const [clientAddress, setClientAddress] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('Transferencia Bancaria');
  const [isPaid, setIsPaid] = useState(false);
  const [notes, setNotes] = useState('');
  const [items, setItems] = useState<InvoiceItem[]>([
    {
      id: '1',
      description: '',
      quantity: 1,
      unitPrice: 0,
      discount: 0,
      taxRate: 0,
      total: 0,
    },
  ]);

  const handleOpenNew = () => {
    setEditingInvoice(null);
    setFormId(generateUniqueId(`FAC-${new Date().getFullYear()}-`, invoices.map((i) => i.id)));
    setFormType('Factura de Venta');
    setFormDate(getTodayString());
    setFormDueDate(getTodayString());
    setClientName('');
    setClientNit('');
    setClientPhone('');
    setClientAddress('');
    setPaymentMethod('Transferencia Bancaria');
    setIsPaid(false);
    setNotes('');
    setItems([
      {
        id: Date.now().toString(),
        description: '',
        quantity: 1,
        unitPrice: 0,
        discount: 0,
        taxRate: 0,
        total: 0,
      },
    ]);
    setFormError(null);
    setIsModalOpen(true);
  };

  const handleOpenEdit = (inv: InvoiceDocument) => {
    setEditingInvoice(inv);
    setFormId(inv.id);
    setFormType(inv.type);
    setFormDate(inv.date);
    setFormDueDate(inv.dueDate || inv.date);
    setClientName(inv.clientName);
    setClientNit(inv.clientNit || '');
    setClientPhone(inv.clientPhone || '');
    setClientAddress(inv.clientAddress || '');
    setPaymentMethod((inv.paymentMethod as PaymentMethod) || 'Transferencia Bancaria');
    setIsPaid(inv.isPaid);
    setNotes(inv.notes || '');
    setItems(inv.items.map((i) => ({ ...i })));
    if (inv.businessHeader) {
      setBusinessHeader({ ...inv.businessHeader });
    }
    setFormError(null);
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
        discount: 0,
        taxRate: 0,
        total: 0,
      },
    ]);
  };

  const handleRemoveItem = (id: string) => {
    if (items.length === 1) return;
    setItems(items.filter((i) => i.id !== id));
  };

  const handleItemChange = (id: string, field: keyof InvoiceItem, value: any) => {
    setItems(
      items.map((item) => {
        if (item.id === id) {
          const updated = { ...item, [field]: value };
          const qty = Number(updated.quantity) || 0;
          const price = Number(updated.unitPrice) || 0;
          const disc = Number(updated.discount) || 0;
          const tax = Number(updated.taxRate) || 0;
          const base = qty * price - disc;
          const taxAmt = base * (tax / 100);
          updated.total = Math.max(0, base + taxAmt);
          return updated;
        }
        return item;
      })
    );
  };

  const handleImportFromQuotation = (q: Quotation) => {
    setClientName(q.clientName);
    setClientPhone(q.clientPhone || '');
    const importedItems: InvoiceItem[] = q.items.map((qi) => ({
      id: generateUniqueId('it-', [], 1),
      description: qi.description,
      quantity: qi.quantity,
      unitPrice: qi.unitPrice,
      discount: 0,
      taxRate: 0,
      total: qi.total,
    }));
    setItems(importedItems);
  };

  const handleImportFromSale = (s: Sale) => {
    setClientName(s.clientName);
    setClientPhone(s.clientPhone || '');
    const importedItems: InvoiceItem[] = s.items.map((si) => ({
      id: generateUniqueId('it-', [], 1),
      description: `${si.category}: ${si.description}`,
      quantity: si.quantity,
      unitPrice: si.unitPrice,
      discount: 0,
      taxRate: 0,
      total: si.total,
    }));
    setItems(importedItems);
    setIsPaid(s.paymentStatus === 'Pagado');
    setPaymentMethod(s.paymentMethod);
  };

  const subtotal = items.reduce((acc, i) => acc + (Number(i.quantity) || 0) * (Number(i.unitPrice) || 0), 0);
  const discountTotal = items.reduce((acc, i) => acc + (Number(i.discount) || 0), 0);
  const taxTotal = items.reduce((acc, i) => {
    const base = ((Number(i.quantity) || 0) * (Number(i.unitPrice) || 0)) - (Number(i.discount) || 0);
    return acc + Math.max(0, base * ((Number(i.taxRate) || 0) / 100));
  }, 0);
  const total = items.reduce((acc, i) => acc + i.total, 0);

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

    const docData: InvoiceDocument = {
      id: formId.trim() || generateUniqueId('FAC-', invoices.map((i) => i.id)),
      type: formType,
      date: formDate,
      dueDate: formDueDate,
      clientName: clientName.trim().slice(0, 150),
      clientNit: clientNit.trim().slice(0, 50) || undefined,
      clientPhone: clientPhone.trim().slice(0, 50) || undefined,
      clientAddress: clientAddress.trim().slice(0, 200) || undefined,
      items: items.map((i) => ({
        ...i,
        description: i.description.trim().slice(0, 300),
      })),
      subtotal,
      discountTotal,
      taxTotal,
      total,
      status: isPaid ? 'Emitida' : 'Emitida',
      isPaid,
      paymentMethod,
      notes: notes.trim().slice(0, 500) || undefined,
      businessHeader: { ...businessHeader },
    };

    setIsSubmitting(true);
    try {
      if (editingInvoice) {
        await onUpdateInvoice(docData);
      } else {
        await onAddInvoice(docData);
      }

      // If marked as paid, also register as a Sale if not already
      if (isPaid && onAddSaleFromInvoice) {
        const saleId = `VEN-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;
        const newSale: Sale = {
          id: saleId,
          date: formDate,
          clientName: docData.clientName,
          clientPhone: docData.clientPhone,
          items: docData.items.map((it) => ({
            id: generateUniqueId('item-', [], 1),
            category: 'Impresión digital',
            description: it.description,
            quantity: it.quantity,
            unitPrice: it.unitPrice,
            total: it.total,
          })),
          subtotal: docData.subtotal,
          discount: docData.discountTotal,
          total: docData.total,
          amountPaid: docData.total,
          paymentStatus: 'Pagado',
          paymentMethod: docData.paymentMethod as PaymentMethod,
          notes: `Generado automáticamente desde ${docData.type} ${docData.id}`,
        };
        await onAddSaleFromInvoice(newSale);
      }

      setIsModalOpen(false);
    } catch (err: any) {
      setFormError(err?.message || 'Error al guardar el documento.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleMarkAsPaid = async (inv: InvoiceDocument) => {
    const updated: InvoiceDocument = {
      ...inv,
      isPaid: true,
      status: 'Emitida',
    };
    await onUpdateInvoice(updated);

    if (onAddSaleFromInvoice) {
      const saleId = `VEN-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;
      const newSale: Sale = {
        id: saleId,
        date: getTodayString(),
        clientName: inv.clientName,
        clientPhone: inv.clientPhone,
        items: inv.items.map((it) => ({
          id: generateUniqueId('item-', [], 1),
          category: 'Impresión digital',
          description: it.description,
          quantity: it.quantity,
          unitPrice: it.unitPrice,
          total: it.total,
        })),
        subtotal: inv.subtotal,
        discount: inv.discountTotal,
        total: inv.total,
        amountPaid: inv.total,
        paymentStatus: 'Pagado',
        paymentMethod: (inv.paymentMethod as PaymentMethod) || 'Transferencia Bancaria',
        notes: `Marcado como pagado desde ${inv.type} ${inv.id}`,
      };
      await onAddSaleFromInvoice(newSale);
    }
  };

  const filteredInvoices = invoices.filter((inv) => {
    const matchesSearch =
      inv.clientName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      inv.id.toLowerCase().includes(searchTerm.toLowerCase()) ||
      inv.items.some((i) => i.description.toLowerCase().includes(searchTerm.toLowerCase()));

    const matchesType = typeFilter === 'all' || inv.type === typeFilter;
    return matchesSearch && matchesType;
  });

  return (
    <div className="space-y-6 animate-fadeIn pb-12">
      {/* Header */}
      <div className="bg-white dark:bg-[#0d1322] border border-slate-200 dark:border-[#1e293b] rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 shadow-sm dark:shadow-xl">
        <div>
          <h2 className="text-xl font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
            <FileText className="w-6 h-6 text-blue-600 dark:text-blue-400" />
            <span>Facturas y Cuentas de Cobro</span>
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Crea facturas de venta, cuentas de cobro y cotizaciones formales con membrete personalizado, edítalas e imprímelas en PDF.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setIsHeaderModalOpen(true)}
            className="px-3.5 py-2.5 bg-slate-100 dark:bg-[#111827] hover:bg-slate-200 dark:hover:bg-[#1e293b] text-slate-700 dark:text-slate-300 font-semibold rounded-xl text-xs flex items-center gap-2 transition-all"
          >
            <Building2 className="w-4 h-4 text-blue-600" />
            <span>Configurar Encabezado</span>
          </button>
          <button
            type="button"
            onClick={handleOpenNew}
            className="px-4 py-2.5 bg-blue-600 hover:bg-blue-500 text-white font-semibold rounded-xl text-xs shadow-md flex items-center justify-center gap-2 transition-all"
          >
            <Plus className="w-4 h-4" />
            <span>Nuevo Documento</span>
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white dark:bg-[#0d1322] border border-slate-200 dark:border-[#1e293b] p-4 rounded-2xl shadow-sm flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4">
        <div className="relative w-full sm:w-80">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
          <input
            type="text"
            placeholder="Buscar por cliente, nº o descripción..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-10 pr-4 py-2 bg-slate-50 dark:bg-[#0f172a] border border-slate-200 dark:border-[#1e293b] rounded-xl text-xs text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:border-blue-500"
          />
        </div>

        <div className="flex items-center space-x-2 overflow-x-auto pb-1 sm:pb-0">
          <span className="text-xs font-semibold text-slate-500 uppercase">Tipo:</span>
          {['all', 'Factura de Venta', 'Cuenta de Cobro', 'Cotización Formal'].map((typeOpt) => (
            <button
              key={typeOpt}
              onClick={() => setTypeFilter(typeOpt)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                typeFilter === typeOpt
                  ? 'bg-blue-600 text-white shadow-md'
                  : 'bg-slate-100 dark:bg-[#111827] text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-[#1e293b]'
              }`}
            >
              {typeOpt === 'all' ? 'Todos' : typeOpt}
            </button>
          ))}
        </div>
      </div>

      {/* Invoices Table */}
      <div className="bg-white dark:bg-[#0d1322] border border-slate-200 dark:border-[#1e293b] rounded-2xl shadow-sm dark:shadow-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 dark:bg-[#111827] border-b border-slate-200 dark:border-[#1e293b] text-xs font-bold text-slate-500 uppercase">
                <th className="p-4">Nº / Tipo / Fecha</th>
                <th className="p-4">Cliente</th>
                <th className="p-4">Ítems</th>
                <th className="p-4 text-right">Valor Total</th>
                <th className="p-4 text-center">Estado Pago</th>
                <th className="p-4 text-center">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-[#1e293b] text-xs">
              {filteredInvoices.map((inv) => (
                <tr key={inv.id} className="hover:bg-slate-50 dark:hover:bg-[#111827]/50 transition-colors">
                  <td className="p-4">
                    <span className="font-bold text-slate-900 dark:text-white">{inv.id}</span>
                    <p className="text-[10px] font-semibold text-blue-600 dark:text-blue-400">{inv.type}</p>
                    <p className="text-[10px] text-slate-500">{inv.date}</p>
                  </td>
                  <td className="p-4">
                    <p className="font-semibold text-slate-800 dark:text-slate-200">{inv.clientName}</p>
                    {inv.clientPhone && <p className="text-[10px] text-slate-500">{inv.clientPhone}</p>}
                  </td>
                  <td className="p-4 max-w-xs text-slate-600 dark:text-slate-300">
                    <p className="truncate font-medium">
                      {inv.items.map((i) => `${i.quantity}x ${i.description}`).join(' | ')}
                    </p>
                  </td>
                  <td className="p-4 text-right font-black text-slate-900 dark:text-white">
                    {formatCOP(inv.total)}
                  </td>
                  <td className="p-4 text-center">
                    <span
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[10px] font-semibold ${
                        inv.isPaid
                          ? 'bg-emerald-50 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-500/30'
                          : 'bg-amber-50 dark:bg-amber-500/20 text-amber-700 dark:text-amber-400 border border-amber-200 dark:border-amber-500/30'
                      }`}
                    >
                      {inv.isPaid ? <CheckCircle2 className="w-3 h-3" /> : <DollarSign className="w-3 h-3" />}
                      <span>{inv.isPaid ? 'Pagada / Registrada' : 'Pendiente'}</span>
                    </span>
                  </td>
                  <td className="p-4 text-center">
                    <div className="flex items-center justify-center space-x-2">
                      <button
                        onClick={() => setPreviewInvoice(inv)}
                        title="Ver / Imprimir PDF"
                        className="px-2.5 py-1 bg-blue-600 hover:bg-blue-500 text-white rounded-lg font-semibold text-[11px] flex items-center gap-1 shadow-sm transition-all"
                      >
                        <Printer className="w-3.5 h-3.5" />
                        <span>PDF</span>
                      </button>
                      {!inv.isPaid && (
                        <button
                          onClick={() => handleMarkAsPaid(inv)}
                          title="Marcar como Pagada y Registrar Venta"
                          className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg font-semibold text-[11px] flex items-center gap-1 shadow-sm transition-all"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Pagar</span>
                        </button>
                      )}
                      <button
                        onClick={() => handleOpenEdit(inv)}
                        title="Editar Documento"
                        className="p-1.5 bg-slate-100 dark:bg-[#111827] text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white rounded-lg transition-colors"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => setDeleteTarget(inv)}
                        title="Eliminar Documento"
                        className="p-1.5 bg-rose-50 dark:bg-rose-500/20 text-rose-600 dark:text-rose-400 hover:bg-rose-100 rounded-lg transition-colors"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {filteredInvoices.length === 0 && (
                <tr>
                  <td colSpan={6} className="text-center py-10 text-slate-500">
                    No hay facturas o cuentas de cobro registradas.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Business Header Config Modal */}
      {isHeaderModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm animate-fadeIn">
          <div className="bg-white dark:bg-[#0d1322] border rounded-2xl shadow-2xl w-full max-w-lg p-6 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b">
              <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Building2 className="w-5 h-5 text-blue-600" />
                <span>Configurar Encabezado del Negocio</span>
              </h3>
              <button onClick={() => setIsHeaderModalOpen(false)} className="text-slate-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-bold text-slate-500 uppercase mb-1">Nombre del Negocio</label>
                <input
                  type="text"
                  value={businessHeader.name}
                  onChange={(e) => setBusinessHeader({ ...businessHeader, name: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-[#0f172a] border rounded-xl font-bold"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-500 uppercase mb-1">NIT / Cédula</label>
                  <input
                    type="text"
                    value={businessHeader.nit}
                    onChange={(e) => setBusinessHeader({ ...businessHeader, nit: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-[#0f172a] border rounded-xl font-medium"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-500 uppercase mb-1">Teléfono / WhatsApp</label>
                  <input
                    type="text"
                    value={businessHeader.phone}
                    onChange={(e) => setBusinessHeader({ ...businessHeader, phone: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-[#0f172a] border rounded-xl font-medium"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-500 uppercase mb-1">Ciudad</label>
                  <input
                    type="text"
                    value={businessHeader.city}
                    onChange={(e) => setBusinessHeader({ ...businessHeader, city: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-[#0f172a] border rounded-xl font-medium"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-500 uppercase mb-1">Dirección</label>
                  <input
                    type="text"
                    value={businessHeader.address}
                    onChange={(e) => setBusinessHeader({ ...businessHeader, address: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-[#0f172a] border rounded-xl font-medium"
                  />
                </div>
              </div>
              <div>
                <label className="block font-bold text-slate-500 uppercase mb-1">Datos de Pago (Nequi, DaviPlata, Bancolombia)</label>
                <textarea
                  rows={2}
                  value={businessHeader.paymentInfo}
                  onChange={(e) => setBusinessHeader({ ...businessHeader, paymentInfo: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-[#0f172a] border rounded-xl font-medium"
                />
              </div>
            </div>
            <div className="flex justify-end pt-3 border-t">
              <button
                type="button"
                onClick={() => setIsHeaderModalOpen(false)}
                className="px-5 py-2 bg-blue-600 text-white font-bold rounded-xl text-xs shadow-md"
              >
                Guardar Configuración
              </button>
            </div>
          </div>
        </div>
      )}

      {/* New / Edit Invoice Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm animate-fadeIn">
          <div className="bg-white dark:bg-[#0d1322] border rounded-2xl shadow-2xl w-full max-w-4xl overflow-hidden flex flex-col max-h-[95vh]">
            <div className="bg-slate-50 dark:bg-[#111827] p-4 flex items-center justify-between border-b">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                {editingInvoice ? `Editar Documento (${editingInvoice.id})` : `Crear Nuevo Documento (${formId})`}
              </h3>
              <button onClick={() => setIsModalOpen(false)} className="text-slate-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-6 overflow-y-auto space-y-6 flex-1 text-xs">
              {formError && (
                <div className="p-3 bg-rose-50 text-rose-700 rounded-xl font-medium flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{formError}</span>
                </div>
              )}

              {/* Quick Importers from Quotations or Sales */}
              <div className="p-3 bg-blue-50 dark:bg-blue-500/10 border border-blue-200 dark:border-blue-500/30 rounded-xl flex flex-wrap items-center justify-between gap-3">
                <span className="font-bold text-blue-800 dark:text-blue-300">Importar ítems desde:</span>
                <div className="flex flex-wrap gap-2">
                  <select
                    onChange={(e) => {
                      const qId = e.target.value;
                      const found = quotations.find((q) => q.id === qId);
                      if (found) handleImportFromQuotation(found);
                    }}
                    defaultValue=""
                    className="px-2 py-1 bg-white dark:bg-[#111827] border rounded-lg font-medium text-xs"
                  >
                    <option value="" disabled>Seleccionar Cotización...</option>
                    {quotations.map((q) => (
                      <option key={q.id} value={q.id}>
                        {q.id} - {q.clientName} ({formatCOP(q.total)})
                      </option>
                    ))}
                  </select>

                  <select
                    onChange={(e) => {
                      const sId = e.target.value;
                      const found = sales.find((s) => s.id === sId);
                      if (found) handleImportFromSale(found);
                    }}
                    defaultValue=""
                    className="px-2 py-1 bg-white dark:bg-[#111827] border rounded-lg font-medium text-xs"
                  >
                    <option value="" disabled>Seleccionar Venta...</option>
                    {sales.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.id} - {s.clientName} ({formatCOP(s.total)})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Document Meta */}
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                <div>
                  <label className="block font-bold text-slate-500 uppercase mb-1">Tipo de Documento</label>
                  <select
                    value={formType}
                    onChange={(e) => setFormType(e.target.value as any)}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-[#0f172a] border rounded-xl font-bold"
                  >
                    <option value="Factura de Venta">Factura de Venta</option>
                    <option value="Cuenta de Cobro">Cuenta de Cobro</option>
                    <option value="Cotización Formal">Cotización Formal</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-500 uppercase mb-1">Nº Documento *</label>
                  <input
                    type="text"
                    value={formId}
                    onChange={(e) => setFormId(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-[#0f172a] border rounded-xl font-black text-blue-600"
                    required
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-500 uppercase mb-1">Fecha Emisión</label>
                  <input
                    type="date"
                    value={formDate}
                    onChange={(e) => setFormDate(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-[#0f172a] border rounded-xl font-medium"
                    required
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-500 uppercase mb-1">Fecha Vencimiento</label>
                  <input
                    type="date"
                    value={formDueDate}
                    onChange={(e) => setFormDueDate(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-[#0f172a] border rounded-xl font-medium"
                  />
                </div>
              </div>

              {/* Client Info */}
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                <div>
                  <label className="block font-bold text-slate-500 uppercase mb-1">Cliente / Empresa *</label>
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
                  <label className="block font-bold text-slate-500 uppercase mb-1">NIT / Cédula Cliente</label>
                  <input
                    type="text"
                    placeholder="Ej. 12345678-9"
                    value={clientNit}
                    onChange={(e) => setClientNit(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-[#0f172a] border rounded-xl font-medium"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-500 uppercase mb-1">Teléfono</label>
                  <input
                    type="text"
                    placeholder="+57 310..."
                    value={clientPhone}
                    onChange={(e) => setClientPhone(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-[#0f172a] border rounded-xl font-medium"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-500 uppercase mb-1">Dirección</label>
                  <input
                    type="text"
                    placeholder="Ciudad / Dirección"
                    value={clientAddress}
                    onChange={(e) => setClientAddress(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-[#0f172a] border rounded-xl font-medium"
                  />
                </div>
              </div>

              {/* Items Table */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="font-bold text-slate-600 dark:text-slate-400 uppercase">Detalle de Ítems (100% Editables)</h4>
                  <button
                    type="button"
                    onClick={handleAddItem}
                    className="px-3 py-1 bg-blue-600 text-white font-bold rounded-lg flex items-center space-x-1"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Agregar Fila</span>
                  </button>
                </div>

                <div className="space-y-2">
                  {items.map((item) => (
                    <div key={item.id} className="p-3 bg-slate-50 dark:bg-[#111827] border rounded-xl grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
                      <div className="sm:col-span-5">
                        <label className="block text-[10px] font-bold text-slate-400 uppercase">Descripción</label>
                        <input
                          type="text"
                          placeholder="Descripción del producto o servicio"
                          value={item.description}
                          onChange={(e) => handleItemChange(item.id, 'description', e.target.value)}
                          className="w-full px-2.5 py-1.5 bg-white dark:bg-[#070b14] border rounded-lg font-medium text-xs"
                          required
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <label className="block text-[10px] font-bold text-slate-400 uppercase">Cantidad</label>
                        <input
                          type="number"
                          min="1"
                          value={item.quantity || ''}
                          onChange={(e) => handleItemChange(item.id, 'quantity', parseFloat(e.target.value) || 1)}
                          className="w-full px-2.5 py-1.5 bg-white dark:bg-[#070b14] border rounded-lg font-bold text-xs"
                          required
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <label className="block text-[10px] font-bold text-slate-400 uppercase">Precio Unit ($)</label>
                        <input
                          type="number"
                          min="0"
                          value={item.unitPrice === 0 ? '' : item.unitPrice}
                          onChange={(e) => handleItemChange(item.id, 'unitPrice', parseFloat(e.target.value) || 0)}
                          className="w-full px-2.5 py-1.5 bg-white dark:bg-[#070b14] border rounded-lg font-bold text-xs"
                          required
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <label className="block text-[10px] font-bold text-slate-400 uppercase">Total Fila</label>
                        <div className="px-2.5 py-1.5 bg-white dark:bg-[#070b14] border rounded-lg font-black text-xs text-blue-600">
                          {formatCOP(item.total)}
                        </div>
                      </div>
                      <div className="sm:col-span-1 flex justify-center pt-3">
                        {items.length > 1 && (
                          <button
                            type="button"
                            onClick={() => handleRemoveItem(item.id)}
                            className="p-1.5 text-rose-500 hover:bg-rose-50 rounded-lg"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Payment & Totals */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t">
                <div className="space-y-3">
                  <div className="flex items-center gap-3">
                    <label className="flex items-center gap-2 cursor-pointer font-bold text-slate-700 dark:text-slate-300">
                      <input
                        type="checkbox"
                        checked={isPaid}
                        onChange={(e) => setIsPaid(e.target.checked)}
                        className="w-4 h-4 text-blue-600 rounded"
                      />
                      <span>Marcar como Pagada (Registrar ingreso en Finanzas)</span>
                    </label>
                  </div>
                  <div>
                    <label className="block font-bold text-slate-500 uppercase mb-1">Método de Pago</label>
                    <select
                      value={paymentMethod}
                      onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                      className="w-full px-3 py-2 bg-slate-50 dark:bg-[#0f172a] border rounded-xl font-bold"
                    >
                      {settings.paymentMethods.map((pm) => (
                        <option key={pm} value={pm}>{pm}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block font-bold text-slate-500 uppercase mb-1">Notas / Observaciones</label>
                    <textarea
                      rows={2}
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      className="w-full px-3 py-2 bg-slate-50 dark:bg-[#0f172a] border rounded-xl font-medium"
                      placeholder="Condiciones de entrega, garantía, etc."
                    />
                  </div>
                </div>

                <div className="bg-slate-50 dark:bg-[#111827] p-5 rounded-2xl border space-y-2 flex flex-col justify-center">
                  <div className="flex justify-between">
                    <span>Subtotal:</span>
                    <span className="font-bold">{formatCOP(subtotal)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Descuentos / Impuestos:</span>
                    <span className="font-bold">{formatCOP(taxTotal - discountTotal)}</span>
                  </div>
                  <div className="flex justify-between font-black text-base pt-2 border-t">
                    <span>Total a Pagar:</span>
                    <span className="text-blue-600">{formatCOP(total)}</span>
                  </div>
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
                  className="px-6 py-2.5 bg-blue-600 hover:bg-blue-500 text-white font-semibold rounded-xl shadow-md"
                >
                  {isSubmitting ? 'Guardando...' : 'Guardar Documento'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* PDF / Print Preview Modal */}
      {previewInvoice && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm animate-fadeIn">
          <div className="bg-white text-slate-900 border rounded-2xl shadow-2xl w-full max-w-3xl overflow-hidden flex flex-col max-h-[95vh]">
            <div className="bg-slate-100 p-4 flex items-center justify-between border-print-none">
              <div className="flex items-center gap-2">
                <FileText className="w-5 h-5 text-blue-600" />
                <span className="font-bold text-sm">Vista Previa - {previewInvoice.type} {previewInvoice.id}</span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => window.print()}
                  className="px-3 py-1.5 bg-blue-600 hover:bg-blue-500 text-white font-bold rounded-lg text-xs flex items-center gap-1 shadow-sm"
                >
                  <Printer className="w-4 h-4" />
                  <span>Imprimir / Descargar PDF</span>
                </button>
                <button onClick={() => setPreviewInvoice(null)} className="text-slate-500 hover:text-slate-900 p-1">
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Printable Area */}
            <div className="p-8 overflow-y-auto space-y-6 text-xs bg-white text-slate-900 print:p-0">
              {/* Business Header */}
              <div className="flex items-start justify-between pb-6 border-b-2 border-slate-900">
                <div className="space-y-1">
                  <h1 className="text-xl font-black uppercase tracking-wide text-blue-900">
                    {previewInvoice.businessHeader?.name || businessHeader.name}
                  </h1>
                  <p className="font-medium text-slate-700">NIT: {previewInvoice.businessHeader?.nit || businessHeader.nit}</p>
                  <p className="text-slate-600">{previewInvoice.businessHeader?.address || businessHeader.address} - {previewInvoice.businessHeader?.city || businessHeader.city}</p>
                  <p className="text-slate-600">Tel: {previewInvoice.businessHeader?.phone || businessHeader.phone}</p>
                </div>
                <div className="text-right space-y-1">
                  <span className="px-3 py-1 bg-blue-600 text-white font-black uppercase text-sm rounded-lg inline-block">
                    {previewInvoice.type}
                  </span>
                  <p className="font-bold text-sm text-slate-900 mt-2">{previewInvoice.id}</p>
                  <p className="text-slate-600">Fecha: {previewInvoice.date}</p>
                  {previewInvoice.dueDate && <p className="text-slate-600">Vencimiento: {previewInvoice.dueDate}</p>}
                </div>
              </div>

              {/* Client Info */}
              <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 grid grid-cols-2 gap-4">
                <div>
                  <span className="font-bold text-slate-500 uppercase block text-[10px]">Datos del Cliente:</span>
                  <p className="font-bold text-sm text-slate-900">{previewInvoice.clientName}</p>
                  {previewInvoice.clientNit && <p className="text-slate-700">NIT / Cédula: {previewInvoice.clientNit}</p>}
                </div>
                <div className="text-right">
                  {previewInvoice.clientPhone && <p className="text-slate-700">Teléfono: {previewInvoice.clientPhone}</p>}
                  {previewInvoice.clientAddress && <p className="text-slate-700">Dirección: {previewInvoice.clientAddress}</p>}
                </div>
              </div>

              {/* Items Table */}
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-900 text-white text-[11px] uppercase">
                    <th className="p-2.5">Descripción</th>
                    <th className="p-2.5 text-center">Cant</th>
                    <th className="p-2.5 text-right">P. Unitario</th>
                    <th className="p-2.5 text-right">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {previewInvoice.items.map((it, idx) => (
                    <tr key={idx} className="hover:bg-slate-50">
                      <td className="p-2.5 font-medium">{it.description}</td>
                      <td className="p-2.5 text-center font-bold">{it.quantity}</td>
                      <td className="p-2.5 text-right">{formatCOP(it.unitPrice)}</td>
                      <td className="p-2.5 text-right font-black">{formatCOP(it.total)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>

              {/* Totals & Payment Info */}
              <div className="flex flex-col sm:flex-row justify-between items-start gap-6 pt-4 border-t border-slate-300">
                <div className="w-full sm:w-1/2 p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-1">
                  <span className="font-bold uppercase text-[10px] text-slate-500 block">Forma y Datos de Pago:</span>
                  <p className="font-semibold text-slate-800">Método: {previewInvoice.paymentMethod || 'Transferencia'}</p>
                  <p className="text-slate-600 whitespace-pre-line text-[11px]">
                    {previewInvoice.businessHeader?.paymentInfo || businessHeader.paymentInfo}
                  </p>
                  {previewInvoice.notes && (
                    <p className="text-slate-600 text-[11px] mt-1 pt-1 border-t">
                      <strong>Notas:</strong> {previewInvoice.notes}
                    </p>
                  )}
                </div>

                <div className="w-full sm:w-1/3 space-y-1.5 p-3 bg-slate-50 rounded-xl border border-slate-200">
                  <div className="flex justify-between">
                    <span>Subtotal:</span>
                    <span className="font-bold">{formatCOP(previewInvoice.subtotal)}</span>
                  </div>
                  {previewInvoice.discountTotal > 0 && (
                    <div className="flex justify-between text-rose-600">
                      <span>Descuentos:</span>
                      <span className="font-bold">-{formatCOP(previewInvoice.discountTotal)}</span>
                    </div>
                  )}
                  <div className="flex justify-between font-black text-sm pt-2 border-t border-slate-300">
                    <span>Total:</span>
                    <span className="text-blue-700">{formatCOP(previewInvoice.total)}</span>
                  </div>
                </div>
              </div>

              {/* Signature / Footer */}
              <div className="pt-12 flex justify-between items-end text-center">
                <div className="w-48 border-t border-slate-400 pt-1">
                  <p className="font-bold text-slate-700">Elaborado por</p>
                  <p className="text-[10px] text-slate-500">Maleja Diseños</p>
                </div>
                <div className="w-48 border-t border-slate-400 pt-1">
                  <p className="font-bold text-slate-700">Aceptada / Recibida</p>
                  <p className="text-[10px] text-slate-500">Firma o Sello</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Delete Modal */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm animate-fadeIn">
          <div className="bg-white dark:bg-[#0d1322] border rounded-2xl shadow-2xl w-full max-w-sm p-6 text-center space-y-4">
            <h3 className="text-base font-bold text-slate-900 dark:text-white">¿Eliminar Documento?</h3>
            <p className="text-xs text-slate-500">Se eliminará el documento {deleteTarget.id} de {deleteTarget.clientName}.</p>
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
                  await onDeleteInvoice(id);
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
