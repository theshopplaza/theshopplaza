import { useEffect, useState, type FormEvent } from 'react';
import {
  addDoc,
  collection,
  doc,
  increment,
  limit,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  updateDoc,
} from 'firebase/firestore';
import { Check, Copy, Image as ImageIcon, Send, X } from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../../lib/firebase';
import { formatCurrency, formatTimeShort, formatTimestamp } from '../../lib/validation';
import {
  ORDER_STATUS_LABELS,
  type ChatMessage,
  type Conversation,
  type Order,
  type OrderStatus,
  type UserProfile,
} from '../../types';

interface OrdersManagerProps {
  orders: Order[];
  currencySymbol: string;
  notify: (text: string, tone?: 'neutral' | 'success' | 'error') => void;
}

export function OrdersManager({ orders, currencySymbol, notify }: OrdersManagerProps) {
  const [filter, setFilter] = useState<'all' | OrderStatus>('all');
  const [previewScreenshot, setPreviewScreenshot] = useState<{
    orderNumber: string;
    url: string;
  } | null>(null);
  const [copiedRef, setCopiedRef] = useState<string | null>(null);
  const filtered = filter === 'all' ? orders : orders.filter((o) => o.status === filter);

  const copyTrxId = async (trxId: string) => {
    try {
      await navigator.clipboard?.writeText(trxId);
      setCopiedRef(trxId);
      notify(`Copied Transaction ID: ${trxId}`, 'success');
      window.setTimeout(() => setCopiedRef((prev) => (prev === trxId ? null : prev)), 1800);
    } catch {
      notify(trxId);
    }
  };

  const handleStatusChange = async (order: Order, nextStatus: OrderStatus) => {
    try {
      await runTransaction(db, async (tx) => {
        const orderRef = doc(db, 'orders', order.id);
        const trackingRef = doc(db, 'orderTracking', order.orderNumber);
        const [snap, trackingSnap] = await Promise.all([
          tx.get(orderRef),
          tx.get(trackingRef),
        ]);
        if (!snap.exists()) return;
        const current = snap.data() as Order;
        const nextPaymentStatus = nextStatus === 'delivered' ? 'paid' : current.paymentStatus;

        // Read product docs if we need to restore stock upon cancellation
        const shouldRestore = nextStatus === 'cancelled' && !current.stockRestored;
        let prodSnaps: Awaited<ReturnType<typeof tx.get>>[] = [];
        if (shouldRestore) {
          prodSnaps = await Promise.all(
            current.items.map((item) => tx.get(doc(db, 'products', item.productId)))
          );
        }

        // Perform all writes after reads
        if (shouldRestore) {
          prodSnaps.forEach((pSnap, i) => {
            if (!pSnap.exists()) return;
            const pData = pSnap.data() as { stock?: number; soldCount?: number };
            const qty = current.items[i].quantity;
            tx.update(doc(db, 'products', pSnap.id), {
              stock: Number(pData.stock || 0) + qty,
              soldCount: Math.max(0, Number(pData.soldCount || 0) - qty),
              updatedAt: serverTimestamp(),
            });
          });
        }

        tx.update(orderRef, {
          status: nextStatus,
          stockRestored: shouldRestore ? true : current.stockRestored,
          paymentStatus: nextPaymentStatus,
          updatedAt: serverTimestamp(),
        });

        if (trackingSnap.exists()) {
          tx.update(trackingRef, {
            status: nextStatus,
            paymentStatus: nextPaymentStatus,
            updatedAt: serverTimestamp(),
          });
        }
      });
      notify(
        nextStatus === 'cancelled'
          ? `Order ${order.orderNumber} cancelled & stock restored`
          : `Order ${order.orderNumber} marked ${ORDER_STATUS_LABELS[nextStatus]}`,
        'success'
      );
    } catch (err) {
      notify('Could not update order status.', 'error');
      handleFirestoreError(err, OperationType.UPDATE, `orders/${order.id}`);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <h2 className="font-serif text-3xl text-[#0F3A2B]">Orders</h2>
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          {(['all', 'pending', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled'] as const).map(
            (st) => (
              <button
                key={st}
                type="button"
                onClick={() => setFilter(st)}
                className={`px-3 py-1.5 text-[11px] font-bold border whitespace-nowrap cursor-pointer ${
                  filter === st
                    ? 'bg-[#16A34A] text-white border-[#16A34A]'
                    : 'bg-white text-[#52665D] border-[#E6E6E2] hover:border-[#16A34A]'
                }`}
              >
                {st === 'all' ? 'All' : ORDER_STATUS_LABELS[st]}
              </button>
            )
          )}
        </div>
      </div>

      <div className="space-y-4">
        {filtered.length === 0 ? (
          <div className="bg-white border border-[#E6E6E2] soft-card-shadow py-14 text-center text-xs text-[#52665D]">
            No orders match this filter yet.
          </div>
        ) : (
          filtered.map((order) => (
            <div key={order.id} className="bg-white border border-[#E6E6E2] soft-card-shadow p-5 space-y-4">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-[#DCECE4] pb-4">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-[#5C7268]">
                    <span className="font-mono font-semibold text-[#0F3A2B]">
                      {order.orderNumber}
                    </span>
                    <span>·</span>
                    <span>{formatTimestamp(order.createdAt)}</span>
                    <span>·</span>
                    <span className="uppercase font-semibold">{order.paymentMethod}</span>
                    {order.paymentReference && (
                      <>
                        <span>·</span>
                        <button
                          type="button"
                          onClick={() => copyTrxId(order.paymentReference)}
                          className="inline-flex items-center gap-1 font-mono text-[#15803D] hover:text-[#16A34A] font-semibold cursor-pointer"
                        >
                          TrxID: {order.paymentReference}
                          {copiedRef === order.paymentReference ? (
                            <Check className="w-3 h-3" />
                          ) : (
                            <Copy className="w-3 h-3" />
                          )}
                        </button>
                      </>
                    )}
                  </div>
                  <p className="text-sm font-medium text-[#0F3A2B]">
                    {order.customerName} — <span className="font-mono text-xs">{order.phone}</span>
                  </p>
                  <p className="text-xs text-[#5C7268]">
                    {order.address}, {order.district}
                  </p>
                  {order.paymentScreenshotUrl && (
                    <button
                      type="button"
                      onClick={() =>
                        setPreviewScreenshot({
                          orderNumber: order.orderNumber,
                          url: order.paymentScreenshotUrl!,
                        })
                      }
                      className="mt-1.5 inline-flex items-center gap-2 px-2.5 py-1.5 bg-[#ECFDF3] border border-[#BBF7D0] text-[11px] font-semibold text-[#15803D] hover:bg-[#DCFCE7] cursor-pointer transition-colors"
                    >
                      <ImageIcon className="w-3.5 h-3.5" />
                      View Payment Screenshot
                    </button>
                  )}
                </div>

                <div className="flex items-center gap-4 shrink-0">
                  <span className="font-mono tabular-nums text-base font-semibold text-[#0F3A2B]">
                    {formatCurrency(order.total, currencySymbol)}
                  </span>
                  <select
                    value={order.status}
                    onChange={(e) => handleStatusChange(order, e.target.value as OrderStatus)}
                    className="h-9 px-3 bg-[#F7F7F5] border border-[#DCECE4] text-xs font-medium text-[#0F3A2B] cursor-pointer"
                  >
                    {(Object.keys(ORDER_STATUS_LABELS) as OrderStatus[]).map((st) => (
                      <option key={st} value={st}>
                        {ORDER_STATUS_LABELS[st]}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="space-y-1 text-xs text-[#5C7268]">
                {order.items.map((item, i) => (
                  <div key={`${item.productId}-${i}`} className="flex justify-between gap-4">
                    <span className="text-[#0F3A2B]">
                      {item.name} × {item.quantity}
                    </span>
                    <span className="font-mono tabular-nums">
                      {formatCurrency(item.lineTotal, currencySymbol)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          ))
        )}
      </div>

      {previewScreenshot && (
        <div
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setPreviewScreenshot(null)}
        >
          <div
            className="bg-white rounded-[20px] max-w-lg w-full overflow-hidden soft-card-shadow"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-3.5 border-b border-[#E6E6E2] flex items-center justify-between gap-3">
              <p className="text-sm font-bold text-[#0E241C]">
                Payment Proof · <span className="font-mono">{previewScreenshot.orderNumber}</span>
              </p>
              <button
                type="button"
                onClick={() => setPreviewScreenshot(null)}
                aria-label="Close screenshot preview"
                className="w-8 h-8 rounded-full bg-[#F7F7F5] text-[#0E241C] flex items-center justify-center hover:bg-[#E6E6E2] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 bg-[#F7F7F5] flex items-center justify-center max-h-[75vh] overflow-auto">
              <img
                src={previewScreenshot.url}
                alt={`Payment screenshot for ${previewScreenshot.orderNumber}`}
                referrerPolicy="no-referrer"
                className="max-w-full max-h-[68vh] object-contain rounded-lg border border-[#E6E6E2]"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

interface CustomersManagerProps {
  customers: UserProfile[];
  orders: Order[];
  currencySymbol: string;
  notify: (text: string, tone?: 'neutral' | 'success' | 'error') => void;
}

export function CustomersManager({
  customers,
  orders,
  currencySymbol,
  notify,
}: CustomersManagerProps) {
  const toggleActive = async (c: UserProfile) => {
    try {
      await updateDoc(doc(db, 'users', c.uid), {
        isActive: !c.isActive,
        updatedAt: serverTimestamp(),
      });
      notify(`${c.displayName} ${c.isActive ? 'deactivated' : 'activated'}`);
    } catch (err) {
      notify('Could not update customer.', 'error');
      handleFirestoreError(err, OperationType.UPDATE, `users/${c.uid}`);
    }
  };

  return (
    <div className="space-y-6">
      <h2 className="font-serif text-3xl text-[#0F3A2B]">Customers</h2>
      <div className="bg-white border border-[#E6E6E2] soft-card-shadow overflow-x-auto">
        <table className="w-full text-left border-collapse min-w-[640px]">
          <thead>
            <tr className="border-b border-[#DCECE4] text-[11px] uppercase tracking-[0.06em] text-[#5C7268]">
              <th className="py-3 px-4 font-medium">Customer</th>
              <th className="py-3 px-4 font-medium">District</th>
              <th className="py-3 px-4 font-medium text-right">Orders</th>
              <th className="py-3 px-4 font-medium text-right">Total Spend</th>
              <th className="py-3 px-4 font-medium text-right">Account</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#DCECE4] text-xs">
            {customers.length === 0 ? (
              <tr>
                <td colSpan={5} className="py-10 text-center text-[#5C7268]">
                  No registered customers yet.
                </td>
              </tr>
            ) : (
              customers.map((c) => {
                const cOrders = orders.filter((o) => o.userId === c.uid && o.status !== 'cancelled');
                const spent = cOrders.reduce((s, o) => s + o.total, 0);
                return (
                  <tr key={c.uid} className="hover:bg-[#F7F7F5]">
                    <td className="py-3 px-4">
                      <p className="font-medium text-[#0F3A2B]">{c.displayName}</p>
                      <p className="text-[#5C7268]">{c.email}</p>
                    </td>
                    <td className="py-3 px-4 text-[#5C7268]">{c.district || '—'}</td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums">{cOrders.length}</td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums">
                      {formatCurrency(spent, currencySymbol)}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => toggleActive(c)}
                        className={`text-xs underline-offset-2 hover:underline cursor-pointer ${
                          c.isActive ? 'text-[#0F3A2B]' : 'text-[#9F3A2F]'
                        }`}
                      >
                        {c.isActive ? 'Active (Deactivate)' : 'Suspended (Activate)'}
                      </button>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

interface AdminChatInboxProps {
  conversations: Conversation[];
  adminUid: string;
  adminName: string;
  notify: (text: string, tone?: 'neutral' | 'success' | 'error') => void;
}

export function AdminChatInbox({
  conversations,
  adminUid,
  adminName,
  notify,
}: AdminChatInboxProps) {
  const [selectedId, setSelectedId] = useState<string | null>(conversations[0]?.id ?? null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [reply, setReply] = useState('');

  const activeConvo = conversations.find((c) => c.id === selectedId) ?? conversations[0] ?? null;

  useEffect(() => {
    if (!activeConvo) {
      setMessages([]);
      return;
    }
    if (activeConvo.unreadForAdmin > 0) {
      void updateDoc(doc(db, 'conversations', activeConvo.id), {
        unreadForAdmin: 0,
        updatedAt: serverTimestamp(),
      });
    }
    const q = query(
      collection(db, 'conversations', activeConvo.id, 'messages'),
      orderBy('createdAt', 'asc'),
      limit(100)
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        setMessages(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ChatMessage, 'id'>) })));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, `conversations/${activeConvo.id}/messages`)
    );
    return unsub;
  }, [activeConvo?.id]);

  const handleSend = async (e: FormEvent) => {
    e.preventDefault();
    if (!activeConvo || !reply.trim()) return;
    const text = reply.trim().slice(0, 2000);
    setReply('');
    try {
      await updateDoc(doc(db, 'conversations', activeConvo.id), {
        lastMessage: text.slice(0, 500),
        lastSenderRole: 'admin',
        unreadForCustomer: increment(1),
        unreadForAdmin: 0,
        updatedAt: serverTimestamp(),
      });
      await addDoc(collection(db, 'conversations', activeConvo.id, 'messages'), {
        conversationId: activeConvo.id,
        senderId: adminUid,
        senderName: adminName,
        senderRole: 'admin',
        text,
        createdAt: serverTimestamp(),
      });
    } catch (err) {
      setReply(text);
      notify('Could not send reply.', 'error');
      handleFirestoreError(err, OperationType.WRITE, `conversations/${activeConvo.id}/messages`);
    }
  };

  return (
    <div className="space-y-5">
      <h2 className="font-serif text-3xl text-[#0F3A2B]">Client Messages</h2>
      <div className="grid grid-cols-1 md:grid-cols-12 border border-[#E6E6E2] soft-card-shadow bg-white min-h-[460px]">
        <div className="md:col-span-4 border-b md:border-b-0 md:border-r border-[#DCECE4] divide-y divide-[#DCECE4] overflow-y-auto max-h-[520px]">
          {conversations.length === 0 ? (
            <p className="p-6 text-xs text-[#5C7268]">No customer conversations yet.</p>
          ) : (
            conversations.map((c) => {
              const selected = activeConvo?.id === c.id;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setSelectedId(c.id)}
                  className={`w-full p-4 text-left space-y-1 transition-colors cursor-pointer ${
                    selected ? 'bg-[#E6F6EE]' : 'hover:bg-[#F7F7F5]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-medium text-[#0F3A2B] truncate">{c.customerName}</p>
                    {c.unreadForAdmin > 0 && (
                      <span className="font-mono text-[10px] px-1.5 py-0.5 bg-[#16A34A] text-white tabular-nums">
                        {c.unreadForAdmin}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-[#5C7268] truncate">{c.lastMessage}</p>
                </button>
              );
            })
          )}
        </div>

        <div className="md:col-span-8 flex flex-col max-h-[520px]">
          {!activeConvo ? (
            <div className="flex-1 flex items-center justify-center text-xs text-[#5C7268]">
              Select a conversation to reply.
            </div>
          ) : (
            <>
              <div className="px-5 py-3 border-b border-[#DCECE4]">
                <p className="text-sm font-semibold text-[#0F3A2B]">{activeConvo.customerName}</p>
                <p className="text-[11px] text-[#5C7268]">{activeConvo.customerEmail}</p>
              </div>
              <div className="flex-1 overflow-y-auto p-5 space-y-3 bg-[#F7F7F5]">
                {messages.map((m) => {
                  const mine = m.senderRole === 'admin';
                  return (
                    <div key={m.id} className={`flex flex-col ${mine ? 'items-end' : 'items-start'}`}>
                      <div
                        className={`max-w-[80%] px-3.5 py-2.5 text-xs leading-relaxed border ${
                          mine
                            ? 'bg-[#16A34A] text-white border-[#16A34A]'
                            : 'bg-white text-[#0E241C] border-[#E6E6E2]'
                        }`}
                      >
                        {m.text}
                      </div>
                      <span className="text-[10px] text-[#52665D] font-mono mt-1">
                        {mine ? 'Admin' : m.senderName} · {formatTimeShort(m.createdAt)}
                      </span>
                    </div>
                  );
                })}
              </div>
              <form onSubmit={handleSend} className="p-3 border-t border-[#E6E6E2] flex gap-2 bg-white">
                <input
                  value={reply}
                  onChange={(e) => setReply(e.target.value)}
                  placeholder="Write reply..."
                  className="flex-1 h-10 px-3 bg-[#F7F7F5] border border-[#E6E6E2] text-xs focus:outline-none focus:border-[#16A34A]"
                />
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 px-4 h-10 bg-[#16A34A] hover:bg-[#15803D] text-white text-xs font-bold cursor-pointer transition-colors"
                >
                  <Send className="w-3.5 h-3.5" />
                  Reply
                </button>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
