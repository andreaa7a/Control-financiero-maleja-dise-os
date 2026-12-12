import React, { useState, useRef, useEffect } from 'react';
import {
  Sale,
  Expense,
  ProductionCost,
  PurchaseOrder,
  Supplier,
  BusinessSettings,
  ServiceCategory,
  PaymentMethod,
  ExpenseType,
  MaterialTemplate,
  Quotation,
} from '../types/finance';
import { formatCOP, getTodayString } from '../utils/formatters';
import {
  generateUniqueId,
  validateSaleInput,
  validateExpenseInput,
  validatePaymentInput,
  isValidCalendarDate,
} from '../utils/validation';
import { getCurrentIdToken } from '../services/firebaseService';
import {
  Bot,
  X,
  Sparkles,
  Send,
  User,
  CheckCircle2,
  Loader2,
  AlertCircle,
  Paperclip,
  FileText,
  Image as ImageIcon,
  Trash2,
  Edit3,
} from 'lucide-react';

interface AiAssistantModalProps {
  isOpen: boolean;
  onClose: () => void;
  sales: Sale[];
  expenses: Expense[];
  productionCosts: ProductionCost[];
  purchaseOrders: PurchaseOrder[];
  suppliers: Supplier[];
  materialTemplates: MaterialTemplate[];
  settings: BusinessSettings;
  onAddSale: (sale: Sale) => Promise<void> | void;
  onAddExpense: (expense: Expense) => Promise<void> | void;
  onAddPurchaseOrder?: (po: PurchaseOrder) => Promise<void> | void;
  onAddSupplier?: (supplier: Supplier) => Promise<void> | void;
  onUpdateMaterial?: (mat: MaterialTemplate) => Promise<void> | void;
  onAddQuotation?: (q: Quotation) => Promise<void> | void;
  onRecordPaymentDirect?: (saleId: string, amount: number) => Promise<void>;
  onRecordPaymentModal: (saleId: string) => void;
}

interface ParsedInvoiceItem {
  name: string;
  quantity: number;
  unit: string;
  width?: number;
  length?: number;
  unitCost: number;
  totalCost: number;
}

interface ParsedInvoice {
  supplierName: string;
  nitOrPhone: string;
  date: string;
  items: ParsedInvoiceItem[];
  subtotal: number;
  vat: number;
  total: number;
  paymentMethod: string;
}

interface ChatMessage {
  id: string;
  sender: 'user' | 'assistant';
  text: string;
  isError?: boolean;
  pendingAction?: {
    type: 'SALE' | 'EXPENSE' | 'PAYMENT' | 'INVOICE_IMPORT' | 'QUOTATION';
    data: any;
    summary: string;
  };
}

interface AttachedFile {
  file: File;
  data: string;
  mimeType: string;
  name: string;
}

const QUICK_PROMPTS = [
  '¿Cuánto vendí este mes y cuánto dinero recibí?',
  '¿Cuánto debo cobrar a mis clientes?',
  '¿Qué servicio me deja mayor rentabilidad?',
  'Haz un diagnóstico financiero completo',
];

export const AiAssistantModal: React.FC<AiAssistantModalProps> = ({
  isOpen,
  onClose,
  sales,
  expenses,
  productionCosts,
  purchaseOrders,
  suppliers,
  materialTemplates,
  settings,
  onAddSale,
  onAddExpense,
  onAddPurchaseOrder,
  onAddSupplier,
  onUpdateMaterial,
  onAddQuotation,
  onRecordPaymentModal,
}) => {
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: '1',
      sender: 'assistant',
      text: '¡Hola! Soy tu asistente administrativo y financiero de Maleja Diseños. Puedes adjuntar varias imágenes de facturas o archivos PDF, o escribir indicaciones de ventas y gastos. Analizaré todo estructuradamente para que puedas revisarlo antes de guardar.',
    },
  ]);
  const [input, setInput] = useState('');
  const [attachedFiles, setAttachedFiles] = useState<AttachedFile[]>([]);
  const [loading, setLoading] = useState(false);
  const [confirmingActionId, setConfirmingActionId] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  if (!isOpen) return null;

  const handleFilesSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files || e.target.files.length === 0) return;
    const filesArray = Array.from(e.target.files);
    const newAttached: AttachedFile[] = [];

    for (const file of filesArray) {
      try {
        const base64Data = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => {
            const res = reader.result as string;
            const b64 = res.includes(',') ? res.split(',')[1] : res;
            resolve(b64);
          };
          reader.onerror = reject;
          reader.readAsDataURL(file);
        });

        newAttached.push({
          file,
          data: base64Data,
          mimeType: file.type || 'application/octet-stream',
          name: file.name,
        });
      } catch (err) {
        console.error('Error reading file:', err);
      }
    }

    setAttachedFiles((prev) => [...prev, ...newAttached]);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const removeAttachedFile = (index: number) => {
    setAttachedFiles((prev) => prev.filter((_, i) => i !== index));
  };

  const buildFinancialContext = (): string => {
    const today = getTodayString();
    const currentMonth = today.slice(0, 7);
    const totalSales = sales.reduce((acc, s) => acc + s.total, 0);
    const totalCollected = sales.reduce((acc, s) => acc + s.amountPaid, 0);
    const totalPending = Math.max(0, totalSales - totalCollected);
    const totalExpenses = expenses.reduce((acc, e) => acc + e.amount, 0);
    const totalProduction = productionCosts.reduce((acc, p) => acc + p.totalCost, 0);
    const totalPurchases = purchaseOrders.reduce((acc, p) => acc + p.amount, 0);

    const monthSales = sales.filter((s) => s.date.startsWith(currentMonth));
    const monthSalesTotal = monthSales.reduce((acc, s) => acc + s.total, 0);

    const materialsContext = materialTemplates.map(m => 
      `- ${m.name}: Costo ${formatCOP(m.unitPrice)} por base ${m.baseWidth}x${m.baseLength}cm, Margen ${Math.round(m.margin * 100)}%`
    ).join('\n');

    return `
Eres el asistente financiero, contador de costos y asesor de cotizaciones de "${settings.companyName || 'Maleja Diseños'}", un taller de impresión digital y diseño gráfico en Sevilla, Valle del Cauca, Colombia (${settings.currencyCode || 'COP'}).
Fecha actual local (Colombia): ${today}.

CATÁLOGO DE MATERIALES Y COSTOS VIGENTES:
${materialsContext}

DATOS FINANCIEROS ACTUALES:
- Ventas históricas facturadas: ${formatCOP(totalSales)} (${sales.length} ventas)
- Ventas del mes actual (${currentMonth}): ${formatCOP(monthSalesTotal)} (${monthSales.length} ventas)
- Dinero efectivamente recibido: ${formatCOP(totalCollected)}
- Cartera pendiente por cobrar: ${formatCOP(totalPending)}
- Gastos operativos totales: ${formatCOP(totalExpenses)}
- Costos directos de producción: ${formatCOP(totalProduction)}
- Proveedores conocidos: ${JSON.stringify(suppliers.map(s => s.name))}

INSTRUCCIONES Y REGLAS DE RESPUESTA:
1. Responde SIEMPRE en texto normal, claro y estructurado (con viñetas, explicaciones y desglose de costos/medidas) cuando el usuario haga preguntas sobre precios, medidas (ej. "CUANTO COBRAR POR 100 CMS ALTO X 330 DE LARGO VINILO"), cálculo de utilidades o estado del negocio. NO incluyas bloques JSON en este caso.
2. Solo usa bloques JSON estructurados (como CREATE_QUOTATION, CREATE_SALE, CREATE_EXPENSE) cuando el usuario pida EXPLÍCITAMENTE guardar, crear o registrar una venta, gasto o cotización en el sistema. Para preguntas consultivas o de precios/medidas, responde únicamente en texto conversacional detallado.
`;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if ((!input.trim() && attachedFiles.length === 0) || loading) return;

    const userText = input.trim() || (attachedFiles.length > 0 ? `Analizar ${attachedFiles.length} documento(s) adjunto(s).` : '');
    const currentFiles = [...attachedFiles];

    setMessages((prev) => [
      ...prev,
      {
        id: Date.now().toString(),
        sender: 'user',
        text: userText + (currentFiles.length > 0 ? `\n[Archivos adjuntos: ${currentFiles.map(f => f.name).join(', ')}]` : ''),
      },
    ]);

    setInput('');
    setAttachedFiles([]);
    setLoading(true);

    try {
      const idToken = await getCurrentIdToken();
      if (!idToken) {
        throw new Error('Tu sesión no está activa. Inicia sesión nuevamente.');
      }

      if (currentFiles.length > 0) {
        const res = await fetch('/api/ai/parse-invoice', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${idToken}`,
          },
          body: JSON.stringify({
            prompt: userText,
            files: currentFiles.map((f) => ({ data: f.data, mimeType: f.mimeType })),
          }),
        });

        const payload = (await res.json().catch(() => ({}))) as { text?: string; error?: string };
        if (!res.ok) {
          throw new Error(payload.error || 'No se pudo analizar los documentos con IA.');
        }

        const responseText = payload.text || '{}';
        const jsonMatch = responseText.match(/```json([\s\S]*?)```/) || responseText.match(/\{[\s\S]*\}/);
        
        let parsedData: any = null;
        if (jsonMatch) {
          try {
            const cleanJsonStr = jsonMatch[1] ? jsonMatch[1].trim() : jsonMatch[0].trim();
            parsedData = JSON.parse(cleanJsonStr);
          } catch (parseErr) {
            console.error('Failed to parse invoice JSON from AI:', parseErr);
          }
        }

        if (parsedData && Array.isArray(parsedData.invoices) && parsedData.invoices.length > 0) {
          setMessages((prev) => [
            ...prev,
            {
              id: (Date.now() + 1).toString(),
              sender: 'assistant',
              text: 'He analizado los documentos adjuntos y extraído la información estructurada. Por favor revisa y edita los datos si es necesario antes de confirmar:',
              pendingAction: {
                type: 'INVOICE_IMPORT',
                data: { invoices: parsedData.invoices },
                summary: `Importar ${parsedData.invoices.length} factura(s) de compra de proveedores.`,
              },
            },
          ]);
        } else {
          setMessages((prev) => [
            ...prev,
            {
              id: (Date.now() + 1).toString(),
              sender: 'assistant',
              text: responseText || 'No se pudieron detectar facturas estructuradas en los archivos adjuntos.',
            },
          ]);
        }
      } else {
        const res = await fetch('/api/ai/chat', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${idToken}`,
          },
          body: JSON.stringify({
            prompt: userText,
            systemContext: buildFinancialContext(),
          }),
        });

        const payload = (await res.json().catch(() => ({}))) as { text?: string; error?: string };
        if (!res.ok) {
          throw new Error(payload.error || 'No se pudo consultar el asistente IA.');
        }

        const responseText = payload.text || 'No se pudo procesar tu solicitud.';
        const jsonMatch = responseText.match(/```json([\s\S]*?)```/);
        if (jsonMatch) {
          try {
            const parsedAction = JSON.parse(jsonMatch[1].trim());
            const cleanText = responseText.replace(/```json[\s\S]*?```/, '').trim();
            const actionType = parsedAction.action;
            let mappedType: 'SALE' | 'EXPENSE' | 'PAYMENT' | 'QUOTATION' = 'SALE';
            if (actionType === 'CREATE_EXPENSE') mappedType = 'EXPENSE';
            else if (actionType === 'CREATE_PAYMENT') mappedType = 'PAYMENT';
            else if (actionType === 'CREATE_QUOTATION') mappedType = 'QUOTATION';

            setMessages((prev) => [
              ...prev,
              {
                id: (Date.now() + 1).toString(),
                sender: 'assistant',
                text: cleanText || 'He preparado el resumen de la operación. Por favor confirma antes de guardar:',
                pendingAction: {
                  type: mappedType,
                  data: parsedAction.data || {},
                  summary: parsedAction.summary || 'Confirmar registro de movimiento financiero.',
                },
              },
            ]);
            return;
          } catch (parseErr) {
            console.error('JSON parse error from AI action:', parseErr);
          }
        }

        setMessages((prev) => [
          ...prev,
          {
            id: (Date.now() + 1).toString(),
            sender: 'assistant',
            text: responseText,
          },
        ]);
      }
    } catch (err: any) {
      setMessages((prev) => [
        ...prev,
        {
          id: (Date.now() + 1).toString(),
          sender: 'assistant',
          isError: true,
          text: err?.message || 'Error de conexión con el asistente IA.',
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const handleConfirmAction = async (
    msgId: string,
    pendingAction: NonNullable<ChatMessage['pendingAction']>
  ) => {
    if (confirmingActionId) return;
    const { type, data } = pendingAction;
    const today = getTodayString();
    const year = today.slice(0, 4);

    setConfirmingActionId(msgId);
    try {
      if (type === 'INVOICE_IMPORT') {
        const invoicesList: ParsedInvoice[] = data.invoices || [];
        for (const inv of invoicesList) {
          const supName = String(inv.supplierName || 'Proveedor General').trim().slice(0, 150);
          const supPhone = String(inv.nitOrPhone || 'No especificado').trim().slice(0, 50);
          const invDate = isValidCalendarDate(inv.date) ? inv.date : today;
          const totalAmount = Number(inv.total) || inv.items.reduce((acc, i) => acc + (Number(i.totalCost) || 0), 0) || 0;
          const subtotal = Number(inv.subtotal) || totalAmount;
          const vat = Number(inv.vat) || 0;
          const payMethod = (inv.paymentMethod as PaymentMethod) || settings.paymentMethods[0] || 'Transferencia Bancaria';

          let existingSup = suppliers.find((s) => s.name.toLowerCase() === supName.toLowerCase());
          if (!existingSup && onAddSupplier) {
            existingSup = {
              id: generateUniqueId('SUP-', suppliers.map((s) => s.id)),
              name: supName,
              category: 'Insumos y Materiales',
              contactPerson: 'No especificado',
              phone: supPhone,
              email: '',
              notes: 'Creado automáticamente por Asistente IA al importar factura',
            };
            await onAddSupplier(existingSup);
          }

          const itemsDesc = inv.items.map((i) => `${i.quantity} ${i.unit} ${i.name}`).join('; ');
          const newExpense: Expense = {
            id: generateUniqueId(`EXP-${year}-`, expenses.map((e) => e.id)),
            date: invDate,
            category: settings.expenseCategories.Variable[0] || 'Materiales de impresión',
            type: 'Variable',
            description: `Compra a ${supName}: ${itemsDesc || 'Insumos gráficos'}`,
            amount: totalAmount,
            paymentMethod: payMethod,
            supplier: supName,
            status: 'Pagado',
            notes: `NIT/Tel: ${supPhone}. Subtotal: ${formatCOP(subtotal)}, IVA: ${formatCOP(vat)}`,
          };
          await onAddExpense(newExpense);

          if (onAddPurchaseOrder) {
            const newPo: PurchaseOrder = {
              id: generateUniqueId(`COM-${year}-`, purchaseOrders.map((p) => p.id)),
              date: invDate,
              supplierId: existingSup?.id || 'sup-unknown',
              supplierName: supName,
              itemsDescription: itemsDesc || 'Insumos y materiales gráficos',
              amount: totalAmount,
              status: 'Pagado',
              paymentMethod: payMethod,
              notes: `Subtotal: ${formatCOP(subtotal)} | IVA: ${formatCOP(vat)} | NIT/Tel: ${supPhone}`,
            };
            await onAddPurchaseOrder(newPo);
          }
        }

        setMessages((prev) => [
          ...prev.map((m) => (m.id === msgId ? { ...m, pendingAction: undefined } : m)),
          {
            id: Date.now().toString(),
            sender: 'assistant',
            text: `¡${invoicesList.length} factura(s) de compra guardadas exitosamente en Gastos y Proveedores!`,
          },
        ]);
      } else if (type === 'SALE') {
        const amount = Number(data.amount) || 0;
        const paid = Number(data.amountPaid) || amount;
        const items = [
          {
            id: `item-${Date.now()}`,
            category: (data.category as ServiceCategory) || settings.saleCategories[0] || 'Impresión digital',
            description: String(data.description || 'Servicio gráfico').trim().slice(0, 200),
            quantity: 1,
            unitPrice: amount,
            total: amount,
          },
        ];
        const newSale: Sale = {
          id: generateUniqueId(`VEN-${year}-`, sales.map((s) => s.id)),
          date: today,
          clientName: String(data.clientName || 'Cliente General').trim().slice(0, 150),
          items,
          subtotal: amount,
          discount: 0,
          total: amount,
          amountPaid: paid,
          paymentStatus: paid >= amount ? 'Pagado' : paid > 0 ? 'Parcial' : 'Pendiente',
          paymentMethod: (data.paymentMethod as PaymentMethod) || settings.paymentMethods[0] || 'Transferencia Bancaria',
          notes: 'Registrado mediante Asistente IA',
        };
        await onAddSale(newSale);
        setMessages((prev) => [
          ...prev.map((m) => (m.id === msgId ? { ...m, pendingAction: undefined } : m)),
          {
            id: Date.now().toString(),
            sender: 'assistant',
            text: `¡Venta #${newSale.id} guardada por ${formatCOP(newSale.total)}!`,
          },
        ]);
      } else if (type === 'EXPENSE') {
        const amount = Number(data.amount) || 0;
        const newExpense: Expense = {
          id: generateUniqueId(`EXP-${year}-`, expenses.map((e) => e.id)),
          date: today,
          category: String(data.category || 'Otros').trim().slice(0, 100),
          type: data.expenseType === 'Fijo' || data.expenseType === 'Extraordinario' ? data.expenseType : 'Variable',
          description: String(data.description || 'Gasto operativo').trim().slice(0, 200),
          amount,
          paymentMethod: (data.paymentMethod as PaymentMethod) || settings.paymentMethods[0] || 'Transferencia Bancaria',
          status: 'Pagado',
          notes: 'Registrado mediante Asistente IA',
        };
        await onAddExpense(newExpense);
        setMessages((prev) => [
          ...prev.map((m) => (m.id === msgId ? { ...m, pendingAction: undefined } : m)),
          {
            id: Date.now().toString(),
            sender: 'assistant',
            text: `¡Gasto guardado por ${formatCOP(newExpense.amount)}!`,
          },
        ]);
      } else if (type === 'QUOTATION' && onAddQuotation) {
        const newQ: Quotation = {
          id: generateUniqueId(`COT-${year}-`, []),
          date: today,
          clientName: String(data.clientName || 'Cliente General').trim().slice(0, 150),
          clientPhone: String(data.clientPhone || '').trim().slice(0, 50) || undefined,
          items: (data.items || []).map((it: any) => ({
            id: generateUniqueId('item-', [], 1),
            description: String(it.description || 'Ítem cotizado').trim().slice(0, 300),
            quantity: Number(it.quantity) || 1,
            unitPrice: Number(it.unitPrice) || 0,
            total: Number(it.total) || (Number(it.quantity) * Number(it.unitPrice)),
          })),
          subtotal: Number(data.subtotal) || Number(data.total) || 0,
          discount: Number(data.discount) || 0,
          total: Number(data.total) || 0,
          status: 'Pendiente',
          notes: 'Generado por Asistente IA',
        };
        await onAddQuotation(newQ);
        setMessages((prev) => [
          ...prev.map((m) => (m.id === msgId ? { ...m, pendingAction: undefined } : m)),
          {
            id: Date.now().toString(),
            sender: 'assistant',
            text: `¡Cotización ${newQ.id} guardada exitosamente en el Historial de Cotizaciones!`,
          },
        ]);
      }
    } catch (err: any) {
      setMessages((prev) => [
        ...prev,
        {
          id: Date.now().toString(),
          sender: 'assistant',
          isError: true,
          text: `No se pudo completar la operación: ${err?.message || 'Error al guardar en la base de datos.'}`,
        },
      ]);
    } finally {
      setConfirmingActionId(null);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 dark:bg-black/70 p-3 sm:p-4 backdrop-blur-sm animate-fadeIn">
      <div className="bg-white dark:bg-[#0d1322] border border-slate-200 dark:border-[#1e293b] rounded-3xl shadow-2xl w-full max-w-3xl overflow-hidden flex flex-col h-[90vh] max-h-[800px]">
        {/* Header */}
        <div className="bg-slate-50 dark:bg-[#111827] border-b border-slate-200 dark:border-[#1e293b] p-4 sm:p-5 flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 bg-blue-600 rounded-2xl flex items-center justify-center text-white shadow-lg shadow-blue-600/20 dark:shadow-blue-950 shrink-0">
              <Bot className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white flex items-center gap-2 flex-wrap">
                <span>Asistente IA - Maleja Diseños</span>
                <span className="px-2 py-0.5 bg-blue-50 dark:bg-blue-500/20 text-blue-600 dark:text-blue-400 rounded-full text-[10px] font-semibold border border-blue-200 dark:border-blue-500/30">
                  Multimodal & Facturas
                </span>
              </h3>
              <p className="text-[10px] text-slate-500 dark:text-slate-400">
                Sube fotos de facturas, PDFs o consulta finanzas por lenguaje natural
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-slate-700 dark:hover:text-white p-1.5 rounded-xl"
            aria-label="Cerrar asistente"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Quick Prompts */}
        <div className="px-4 py-2.5 bg-white dark:bg-[#0d1322] border-b border-slate-200 dark:border-[#1e293b] flex items-center gap-2 overflow-x-auto">
          {QUICK_PROMPTS.map((q) => (
            <button
              key={q}
              type="button"
              disabled={loading}
              onClick={() => {
                setInput(q);
              }}
              className="px-2.5 py-1 bg-slate-100 dark:bg-[#111827] hover:bg-blue-50 dark:hover:bg-blue-600/20 text-slate-700 dark:text-slate-300 hover:text-blue-600 dark:hover:text-blue-400 border border-slate-200 dark:border-[#1e293b] rounded-lg text-[11px] font-medium whitespace-nowrap transition-colors"
            >
              {q}
            </button>
          ))}
        </div>

        {/* Chat Messages */}
        <div className="flex-1 p-4 sm:p-6 overflow-y-auto space-y-4 text-xs bg-[#f8fafc] dark:bg-[#0b101d]">
          {messages.map((msg) => (
            <div key={msg.id} className={`flex ${msg.sender === 'user' ? 'justify-end' : 'justify-start'}`}>
              <div
                className={`max-w-[92%] p-4 rounded-2xl space-y-3 ${
                  msg.sender === 'user'
                    ? 'bg-blue-600 text-white rounded-br-none shadow-md'
                    : msg.isError
                    ? 'bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/30 text-rose-800 dark:text-rose-200 rounded-bl-none'
                    : 'bg-white dark:bg-[#111827] border border-slate-200 dark:border-[#1e293b] text-slate-800 dark:text-slate-200 rounded-bl-none shadow-sm dark:shadow-md'
                }`}
              >
                <div
                  className={`flex items-center space-x-2 pb-1 border-b text-[10px] font-semibold ${
                    msg.sender === 'user'
                      ? 'border-white/20 text-blue-100'
                      : 'border-slate-100 dark:border-white/10 text-slate-500 dark:text-slate-400'
                  }`}
                >
                  {msg.sender === 'user' ? (
                    <User className="w-3.5 h-3.5" />
                  ) : msg.isError ? (
                    <AlertCircle className="w-3.5 h-3.5 text-rose-500" />
                  ) : (
                    <Sparkles className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                  )}
                  <span>{msg.sender === 'user' ? 'Tú' : 'Asistente IA'}</span>
                </div>
                <p className="leading-relaxed whitespace-pre-line">{msg.text}</p>

                {/* Editable Invoice Import Preview Card */}
                {msg.pendingAction?.type === 'INVOICE_IMPORT' && (
                  <div className="p-4 bg-slate-50 dark:bg-[#070b14] border border-blue-200 dark:border-blue-500/30 rounded-2xl space-y-4 max-h-[450px] overflow-y-auto">
                    <div className="flex items-center gap-2 text-blue-600 dark:text-blue-400 font-bold">
                      <Edit3 className="w-4 h-4" />
                      <span>Vista Previa Editable de Facturas de Compra</span>
                    </div>

                    {msg.pendingAction.data.invoices.map((inv: ParsedInvoice, invIdx: number) => (
                      <div key={invIdx} className="p-3 bg-white dark:bg-[#0d1322] border border-slate-200 dark:border-[#1e293b] rounded-xl space-y-3">
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                          <div>
                            <label className="block text-[10px] font-bold text-slate-500 uppercase">Proveedor</label>
                            <input
                              type="text"
                              value={inv.supplierName}
                              onChange={(e) => {
                                const val = e.target.value;
                                setMessages((prev) =>
                                  prev.map((m) => {
                                    if (m.id !== msg.id) return m;
                                    const nextInvoices = [...m.pendingAction!.data.invoices];
                                    nextInvoices[invIdx] = { ...nextInvoices[invIdx], supplierName: val };
                                    return { ...m, pendingAction: { ...m.pendingAction!, data: { invoices: nextInvoices } } };
                                  })
                                );
                              }}
                              className="w-full px-2.5 py-1.5 bg-slate-50 dark:bg-[#111827] border border-slate-200 dark:border-[#1e293b] rounded-lg font-bold text-xs"
                            />
                          </div>
                          <div>
                            <label className="block text-[10px] font-bold text-slate-500 uppercase">NIT o Teléfono</label>
                            <input
                              type="text"
                              value={inv.nitOrPhone}
                              onChange={(e) => {
                                const val = e.target.value;
                                setMessages((prev) =>
                                  prev.map((m) => {
                                    if (m.id !== msg.id) return m;
                                    const nextInvoices = [...m.pendingAction!.data.invoices];
                                    nextInvoices[invIdx] = { ...nextInvoices[invIdx], nitOrPhone: val };
                                    return { ...m, pendingAction: { ...m.pendingAction!, data: { invoices: nextInvoices } } };
                                  })
                                );
                              }}
                              className="w-full px-2.5 py-1.5 bg-slate-50 dark:bg-[#111827] border border-slate-200 dark:border-[#1e293b] rounded-lg font-medium text-xs"
                            />
                          </div>
                          <div>
                            <label className="block text-[10px] font-bold text-slate-500 uppercase">Fecha</label>
                            <input
                              type="date"
                              value={inv.date}
                              onChange={(e) => {
                                const val = e.target.value;
                                setMessages((prev) =>
                                  prev.map((m) => {
                                    if (m.id !== msg.id) return m;
                                    const nextInvoices = [...m.pendingAction!.data.invoices];
                                    nextInvoices[invIdx] = { ...nextInvoices[invIdx], date: val };
                                    return { ...m, pendingAction: { ...m.pendingAction!, data: { invoices: nextInvoices } } };
                                  })
                                );
                              }}
                              className="w-full px-2.5 py-1.5 bg-slate-50 dark:bg-[#111827] border border-slate-200 dark:border-[#1e293b] rounded-lg font-medium text-xs"
                            />
                          </div>
                        </div>

                        {/* Items Table */}
                        <div className="space-y-2">
                          <span className="font-bold text-slate-600 dark:text-slate-400 uppercase text-[10px]">Materiales e Insumos</span>
                          <div className="space-y-1.5">
                            {inv.items.map((item, itemIdx) => (
                              <div key={itemIdx} className="grid grid-cols-12 gap-1.5 items-center bg-slate-50 dark:bg-[#111827] p-2 rounded-lg">
                                <input
                                  type="text"
                                  placeholder="Nombre material"
                                  value={item.name}
                                  onChange={(e) => {
                                    const val = e.target.value;
                                    setMessages((prev) =>
                                      prev.map((m) => {
                                        if (m.id !== msg.id) return m;
                                        const nextInvoices = [...m.pendingAction!.data.invoices];
                                        const nextItems = [...nextInvoices[invIdx].items];
                                        nextItems[itemIdx] = { ...nextItems[itemIdx], name: val };
                                        nextInvoices[invIdx] = { ...nextInvoices[invIdx], items: nextItems };
                                        return { ...m, pendingAction: { ...m.pendingAction!, data: { invoices: nextInvoices } } };
                                      })
                                    );
                                  }}
                                  className="col-span-4 px-2 py-1 bg-white dark:bg-[#0d1322] border rounded text-xs font-semibold"
                                />
                                <input
                                  type="number"
                                  placeholder="Cant"
                                  value={item.quantity || ''}
                                  onChange={(e) => {
                                    const val = parseFloat(e.target.value) || 0;
                                    setMessages((prev) =>
                                      prev.map((m) => {
                                        if (m.id !== msg.id) return m;
                                        const nextInvoices = [...m.pendingAction!.data.invoices];
                                        const nextItems = [...nextInvoices[invIdx].items];
                                        const uc = nextItems[itemIdx].unitCost || 0;
                                        nextItems[itemIdx] = { ...nextItems[itemIdx], quantity: val, totalCost: val * uc };
                                        nextInvoices[invIdx] = { ...nextInvoices[invIdx], items: nextItems };
                                        return { ...m, pendingAction: { ...m.pendingAction!, data: { invoices: nextInvoices } } };
                                      })
                                    );
                                  }}
                                  className="col-span-2 px-2 py-1 bg-white dark:bg-[#0d1322] border rounded text-xs"
                                />
                                <input
                                  type="text"
                                  placeholder="Unidad"
                                  value={item.unit}
                                  onChange={(e) => {
                                    const val = e.target.value;
                                    setMessages((prev) =>
                                      prev.map((m) => {
                                        if (m.id !== msg.id) return m;
                                        const nextInvoices = [...m.pendingAction!.data.invoices];
                                        const nextItems = [...nextInvoices[invIdx].items];
                                        nextItems[itemIdx] = { ...nextItems[itemIdx], unit: val };
                                        nextInvoices[invIdx] = { ...nextInvoices[invIdx], items: nextItems };
                                        return { ...m, pendingAction: { ...m.pendingAction!, data: { invoices: nextInvoices } } };
                                      })
                                    );
                                  }}
                                  className="col-span-2 px-2 py-1 bg-white dark:bg-[#0d1322] border rounded text-xs"
                                />
                                <input
                                  type="number"
                                  placeholder="Costo Total"
                                  value={item.totalCost || ''}
                                  onChange={(e) => {
                                    const val = parseFloat(e.target.value) || 0;
                                    setMessages((prev) =>
                                      prev.map((m) => {
                                        if (m.id !== msg.id) return m;
                                        const nextInvoices = [...m.pendingAction!.data.invoices];
                                        const nextItems = [...nextInvoices[invIdx].items];
                                        const qty = nextItems[itemIdx].quantity || 1;
                                        nextItems[itemIdx] = { ...nextItems[itemIdx], totalCost: val, unitCost: qty > 0 ? val / qty : val };
                                        nextInvoices[invIdx] = { ...nextInvoices[invIdx], items: nextItems };
                                        return { ...m, pendingAction: { ...m.pendingAction!, data: { invoices: nextInvoices } } };
                                      })
                                    );
                                  }}
                                  className="col-span-3 px-2 py-1 bg-white dark:bg-[#0d1322] border rounded text-xs font-bold text-blue-600"
                                />
                                <button
                                  type="button"
                                  onClick={() => {
                                    setMessages((prev) =>
                                      prev.map((m) => {
                                        if (m.id !== msg.id) return m;
                                        const nextInvoices = [...m.pendingAction!.data.invoices];
                                        nextInvoices[invIdx].items = nextInvoices[invIdx].items.filter((_item: ParsedInvoiceItem, idx: number) => idx !== itemIdx);
                                        return { ...m, pendingAction: { ...m.pendingAction!, data: { invoices: nextInvoices } } };
                                      })
                                    );
                                  }}
                                  className="col-span-1 text-rose-500 hover:text-rose-700 p-1 flex justify-center"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            ))}
                          </div>
                        </div>

                        {/* Totals */}
                        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200 dark:border-[#1e293b]">
                          <div className="flex items-center gap-2">
                            <span className="font-semibold text-slate-500">Valor Total Factura ($):</span>
                            <input
                              type="number"
                              value={inv.total || ''}
                              onChange={(e) => {
                                const val = parseFloat(e.target.value) || 0;
                                setMessages((prev) =>
                                  prev.map((m) => {
                                    if (m.id !== msg.id) return m;
                                    const nextInvoices = [...m.pendingAction!.data.invoices];
                                    nextInvoices[invIdx] = { ...nextInvoices[invIdx], total: val, subtotal: val };
                                    return { ...m, pendingAction: { ...m.pendingAction!, data: { invoices: nextInvoices } } };
                                  })
                                );
                              }}
                              className="w-32 px-2 py-1 bg-white dark:bg-[#111827] border rounded font-black text-blue-600 text-right"
                            />
                          </div>
                        </div>
                      </div>
                    ))}

                    <div className="flex justify-end space-x-2 pt-2 border-t border-slate-200 dark:border-[#1e293b]">
                      <button
                        type="button"
                        disabled={confirmingActionId === msg.id}
                        onClick={() =>
                          setMessages((prev) =>
                            prev.map((m) => (m.id === msg.id ? { ...m, pendingAction: undefined } : m))
                          )
                        }
                        className="px-3 py-1.5 bg-slate-200 dark:bg-[#111827] text-slate-700 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white rounded-lg font-semibold"
                      >
                        Cancelar
                      </button>
                      <button
                        type="button"
                        disabled={confirmingActionId === msg.id}
                        onClick={() => handleConfirmAction(msg.id, msg.pendingAction!)}
                        className="px-4 py-1.5 bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white font-bold rounded-lg shadow-md flex items-center gap-1.5"
                      >
                        {confirmingActionId === msg.id ? (
                          <>
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            <span>Guardando en Gastos y Proveedores...</span>
                          </>
                        ) : (
                          <>
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>Confirmar y Guardar</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                )}

                {/* Quotation Action Card */}
                {msg.pendingAction && msg.pendingAction.type === 'QUOTATION' && (
                  <div className="p-4 bg-slate-50 dark:bg-[#070b14] border border-blue-200 dark:border-blue-500/30 rounded-xl space-y-3">
                    <div className="flex items-center justify-between text-blue-600 dark:text-blue-400 font-bold">
                      <div className="flex items-center gap-2">
                        <CheckCircle2 className="w-4 h-4" />
                        <span>Propuesta de Cotización IA</span>
                      </div>
                      <span className="font-black text-slate-900 dark:text-white">{formatCOP(msg.pendingAction.data.total)}</span>
                    </div>
                    <p className="text-slate-700 dark:text-slate-300 font-medium">
                      Cliente: <strong className="text-slate-900 dark:text-white">{msg.pendingAction.data.clientName}</strong>
                    </p>
                    <div className="space-y-1">
                      {msg.pendingAction.data.items?.map((it: any, idx: number) => (
                        <div key={idx} className="flex justify-between text-[11px] bg-white dark:bg-[#111827] p-1.5 rounded border">
                          <span>{it.quantity}x {it.description}</span>
                          <span className="font-bold">{formatCOP(it.total)}</span>
                        </div>
                      ))}
                    </div>
                    <div className="flex justify-end space-x-2 pt-2 border-t">
                      <button
                        type="button"
                        onClick={() =>
                          setMessages((prev) =>
                            prev.map((m) => (m.id === msg.id ? { ...m, pendingAction: undefined } : m))
                          )
                        }
                        className="px-3 py-1.5 bg-slate-200 dark:bg-[#111827] text-slate-700 dark:text-slate-400 rounded-lg font-semibold"
                      >
                        Cancelar
                      </button>
                      <button
                        type="button"
                        disabled={confirmingActionId === msg.id}
                        onClick={() => handleConfirmAction(msg.id, msg.pendingAction!)}
                        className="px-4 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-lg shadow-md flex items-center gap-1.5"
                      >
                        {confirmingActionId === msg.id ? (
                          <>
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            <span>Guardando Cotización...</span>
                          </>
                        ) : (
                          <>
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>Guardar Cotización en el Historial</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                )}

                {/* Standard Action Confirmation Card */}
                {msg.pendingAction && msg.pendingAction.type !== 'INVOICE_IMPORT' && msg.pendingAction.type !== 'QUOTATION' && (
                  <div className="p-4 bg-slate-50 dark:bg-[#070b14] border border-blue-200 dark:border-blue-500/30 rounded-xl space-y-3">
                    <div className="flex items-center gap-2 text-blue-600 dark:text-blue-400 font-bold">
                      <CheckCircle2 className="w-4 h-4" />
                      <span>Resumen de Operación Detectada</span>
                    </div>
                    <p className="text-slate-700 dark:text-slate-300 font-medium">
                      {msg.pendingAction.summary}
                    </p>
                    <div className="flex justify-end space-x-2 pt-2 border-t border-slate-200 dark:border-[#1e293b]">
                      <button
                        type="button"
                        disabled={confirmingActionId === msg.id}
                        onClick={() =>
                          setMessages((prev) =>
                            prev.map((m) => (m.id === msg.id ? { ...m, pendingAction: undefined } : m))
                          )
                        }
                        className="px-3 py-1.5 bg-slate-200 dark:bg-[#111827] text-slate-700 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white rounded-lg font-semibold"
                      >
                        Cancelar
                      </button>
                      <button
                        type="button"
                        disabled={confirmingActionId === msg.id}
                        onClick={() => handleConfirmAction(msg.id, msg.pendingAction!)}
                        className="px-4 py-1.5 bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white font-bold rounded-lg shadow-md"
                      >
                        {confirmingActionId === msg.id ? 'Guardando...' : 'Confirmar y Guardar'}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          ))}

          {loading && (
            <div className="flex justify-start">
              <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-[#1e293b] p-4 rounded-2xl rounded-bl-none flex items-center space-x-3 text-slate-500 dark:text-slate-400">
                <Loader2 className="w-4 h-4 animate-spin text-blue-600 dark:text-blue-400" />
                <span>Analizando archivos e infiriendo datos financieros...</span>
              </div>
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>

        {/* Attached Files Preview Bar */}
        {attachedFiles.length > 0 && (
          <div className="px-4 py-2 bg-slate-100 dark:bg-[#111827] border-t border-slate-200 dark:border-[#1e293b] flex items-center gap-2 overflow-x-auto">
            <span className="text-[10px] font-bold text-slate-500 uppercase">Archivos listos ({attachedFiles.length}):</span>
            {attachedFiles.map((f, idx) => (
              <div key={idx} className="flex items-center gap-1 bg-white dark:bg-[#0d1322] px-2.5 py-1 rounded-lg border border-slate-200 dark:border-[#1e293b] text-[11px]">
                {f.mimeType.includes('image') ? <ImageIcon className="w-3.5 h-3.5 text-blue-500" /> : <FileText className="w-3.5 h-3.5 text-rose-500" />}
                <span className="max-w-[120px] truncate font-medium">{f.name}</span>
                <button
                  type="button"
                  onClick={() => removeAttachedFile(idx)}
                  className="text-slate-400 hover:text-rose-500 ml-1"
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
            ))}
          </div>
        )}

        {/* Input Bar with File Upload */}
        <form
          onSubmit={handleSubmit}
          className="p-3 sm:p-4 bg-white dark:bg-[#111827] border-t border-slate-200 dark:border-[#1e293b] flex items-center space-x-2 sm:space-x-3"
        >
          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept="image/*,application/pdf"
            className="hidden"
            onChange={handleFilesSelected}
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="p-3 bg-slate-100 dark:bg-[#070b14] hover:bg-slate-200 dark:hover:bg-[#1e293b] text-slate-600 dark:text-slate-300 rounded-xl border border-slate-200 dark:border-[#1e293b] transition-colors"
            title="Adjuntar imágenes o facturas PDF"
            aria-label="Adjuntar archivos"
          >
            <Paperclip className="w-4 h-4" />
          </button>

          <input
            type="text"
            placeholder="Escribe instrucciones o adjunta fotos de facturas y PDFs..."
            value={input}
            onChange={(e) => setInput(e.target.value)}
            className="flex-1 px-4 py-3 bg-slate-50 dark:bg-[#070b14] border border-slate-200 dark:border-[#1e293b] rounded-xl text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:border-blue-500 text-xs"
          />

          <button
            type="submit"
            disabled={loading || (!input.trim() && attachedFiles.length === 0)}
            className="p-3 bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white rounded-xl shadow-lg transition-colors flex items-center justify-center"
            aria-label="Enviar consulta o archivos"
          >
            <Send className="w-4 h-4" />
          </button>
        </form>
      </div>
    </div>
  );
};
