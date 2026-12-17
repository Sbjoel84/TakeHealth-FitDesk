import React, { useState, useEffect } from 'react';
import { useApp } from '../../context/AppContext';
import {
  Package,
  Plus,
  AlertTriangle,
  MapPin,
  User,
  X
} from 'lucide-react';
import { InventoryMovement } from '../../types';

export const InventoryView: React.FC = () => {
  const { currentUser, departments, inventory, movements, addInventoryItem, recordInventoryMovement } = useApp();

  const [activeTab, setActiveTab] = useState<'items' | 'movements'>('items');
  const [showMovementModal, setShowMovementModal] = useState(false);
  const [showAddItemModal, setShowAddItemModal] = useState(false);

  // Movement Form
  const [selectedItemId, setSelectedItemId] = useState(inventory[0]?.id || '');
  const [movType, setMovType] = useState<InventoryMovement['type']>('Usage');
  const [quantity, setQuantity] = useState(1);
  const [reason, setReason] = useState('');

  // Add Stock Item Form
  const [sku, setSku] = useState('');
  const [itemName, setItemName] = useState('');
  const [itemDeptId, setItemDeptId] = useState(departments[0]?.id || '');
  const [itemCategory, setItemCategory] = useState('Consumables');
  const [itemQty, setItemQty] = useState(10);
  const [itemUnit, setItemUnit] = useState('units');
  const [itemMinLevel, setItemMinLevel] = useState(5);
  const [itemReorderLevel, setItemReorderLevel] = useState(10);
  const [itemLocation, setItemLocation] = useState('Main Store');
  const [itemCustodian, setItemCustodian] = useState(currentUser.name || '');

  useEffect(() => {
    if (!selectedItemId && inventory[0]?.id) {
      setSelectedItemId(inventory[0].id);
    }
  }, [inventory, selectedItemId]);

  useEffect(() => {
    if (!itemDeptId && departments[0]?.id) {
      setItemDeptId(departments[0].id);
    }
  }, [departments, itemDeptId]);

  const handleRecordMovement = (e: React.FormEvent) => {
    e.preventDefault();
    const targetId = selectedItemId || inventory[0]?.id;
    if (!targetId || quantity <= 0) return;

    const delta = movType === 'Usage' || movType === 'Wastage' ? -quantity : quantity;
    recordInventoryMovement(targetId, movType, delta, reason || `Operational ${movType.toLowerCase()}`);
    setShowMovementModal(false);
    setReason('');
  };

  const handleCreateItem = (e: React.FormEvent) => {
    e.preventDefault();
    if (!itemName.trim() || !sku.trim()) return;
    const dept = departments.find(d => d.id === itemDeptId);
    const created = addInventoryItem({
      sku: sku.trim().toUpperCase(),
      name: itemName.trim(),
      departmentId: dept?.id || itemDeptId || 'dept-general',
      departmentName: dept?.name || currentUser.departmentName || 'General Operations',
      category: itemCategory.trim() || 'Consumables',
      quantity: Math.max(0, Number(itemQty) || 0),
      unit: itemUnit.trim() || 'units',
      minLevel: Math.max(0, Number(itemMinLevel) || 0),
      reorderLevel: Math.max(0, Number(itemReorderLevel) || 0),
      location: itemLocation.trim() || 'Main Store',
      custodian: itemCustodian.trim() || currentUser.name
    });
    setSelectedItemId(created.id);
    setSku('');
    setItemName('');
    setShowAddItemModal(false);
  };

  return (
    <div className="space-y-6 pb-12">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black tracking-tight text-slate-900 dark:text-white">
            Inventory &amp; Supply Movement Ledger
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Transaction-driven stock calculation • Auditable usage, receipt, transfer &amp; wastage records
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setShowAddItemModal(true)}
            className="flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2 text-xs font-bold text-slate-700 dark:text-slate-200 hover:border-[#82C326] shadow-xs cursor-pointer"
          >
            <Package className="h-4 w-4 text-[#15803D] dark:text-[#82C326]" />
            <span>Add Stock Item</span>
          </button>

          <button
            onClick={() => setShowMovementModal(true)}
            disabled={inventory.length === 0}
            className={`flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold text-white shadow-xs ${
              inventory.length === 0
                ? 'bg-slate-300 dark:bg-slate-700 cursor-not-allowed'
                : 'bg-[#15803D] hover:bg-[#166534] cursor-pointer'
            }`}
          >
            <Plus className="h-4 w-4" />
            <span>Record Stock Movement</span>
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-2 border-b border-slate-200 dark:border-slate-800 pb-3">
        <button
          onClick={() => setActiveTab('items')}
          className={`rounded-xl px-4 py-2 text-xs font-bold transition-all cursor-pointer ${
            activeTab === 'items'
              ? 'bg-[#15803D] text-white shadow-xs'
              : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:bg-slate-100'
          }`}
        >
          Stock Items Catalog ({inventory.length})
        </button>
        <button
          onClick={() => setActiveTab('movements')}
          className={`rounded-xl px-4 py-2 text-xs font-bold transition-all cursor-pointer ${
            activeTab === 'movements'
              ? 'bg-[#15803D] text-white shadow-xs'
              : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:bg-slate-100'
          }`}
        >
          Movement History Ledger ({movements.length})
        </button>
      </div>

      {/* Tab: Items */}
      {activeTab === 'items' && (
        inventory.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-10 text-center space-y-2">
            <Package className="h-9 w-9 text-slate-300 dark:text-slate-600 mx-auto" />
            <p className="text-sm font-extrabold text-slate-800 dark:text-white">
              No inventory items registered yet
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Click "Add Stock Item" to create your live supplies catalog and start tracking stock movements.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {inventory.map(item => {
              const isLow = item.quantity <= item.minLevel;
              return (
                <div
                  key={item.id}
                  className={`flex flex-col justify-between rounded-3xl border bg-white dark:bg-slate-900 p-5 shadow-xs transition-all ${
                    isLow ? 'border-amber-300 ring-2 ring-amber-300/40' : 'border-slate-200 dark:border-slate-800 hover:border-emerald-300'
                  }`}
                >
                  <div>
                    <div className="flex items-start justify-between">
                      <div>
                        <span className="font-mono text-[10px] font-bold text-slate-400">
                          {item.sku}
                        </span>
                        <h4 className="text-sm font-extrabold text-slate-900 dark:text-white mt-0.5">{item.name}</h4>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 font-semibold">{item.departmentName}</p>
                      </div>
                      {isLow && (
                        <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800 flex items-center gap-1">
                          <AlertTriangle className="h-3 w-3" /> Low Stock
                        </span>
                      )}
                    </div>

                    <div className="my-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 p-4 text-center">
                      <span className="text-3xl font-black text-slate-900 dark:text-white">{item.quantity}</span>
                      <span className="text-xs font-bold text-slate-500 dark:text-slate-400 ml-1.5">{item.unit}</span>
                      <div className="mt-2 flex justify-center gap-4 text-[10px] font-semibold text-slate-400">
                        <span>Min: {item.minLevel}</span>
                        <span>•</span>
                        <span>Reorder: {item.reorderLevel}</span>
                      </div>
                    </div>

                    <div className="space-y-1 text-xs text-slate-600 dark:text-slate-300">
                      <p className="flex items-center gap-1.5">
                        <MapPin className="h-3.5 w-3.5 text-slate-400" />
                        <span>{item.location}</span>
                      </p>
                      <p className="flex items-center gap-1.5">
                        <User className="h-3.5 w-3.5 text-slate-400" />
                        <span>Custodian: <strong>{item.custodian}</strong></span>
                      </p>
                    </div>
                  </div>

                  <div className="mt-4 border-t border-slate-100 dark:border-slate-800 pt-3 flex justify-between items-center">
                    <span className="text-[10px] text-slate-400">Updated: {item.lastUpdated}</span>
                    <button
                      onClick={() => {
                        setSelectedItemId(item.id);
                        setShowMovementModal(true);
                      }}
                      className="text-xs font-bold text-[#15803D] dark:text-[#82C326] hover:underline cursor-pointer"
                    >
                      + Log Movement
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )
      )}

      {/* Tab: Movements */}
      {activeTab === 'movements' && (
        <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-x-auto shadow-xs">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 text-[10px] font-bold uppercase tracking-wider text-slate-400">
              <tr>
                <th className="py-3 pl-6 pr-3">Timestamp</th>
                <th className="px-3 py-3">Item / SKU</th>
                <th className="px-3 py-3">Movement Type</th>
                <th className="px-3 py-3">Change</th>
                <th className="px-3 py-3">New Balance</th>
                <th className="px-3 py-3">Reason / Context</th>
                <th className="py-3 pl-3 pr-6 text-right">Actor</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-medium text-slate-700 dark:text-slate-300">
              {movements.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-slate-400">
                    No inventory stock movements logged yet.
                  </td>
                </tr>
              ) : (
                movements.map(m => (
                  <tr key={m.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <td className="py-3 pl-6 pr-3 font-mono text-[11px] text-slate-400">
                      {m.timestamp}
                    </td>
                    <td className="px-3 py-3 font-bold text-slate-900 dark:text-white">{m.itemName}</td>
                    <td className="px-3 py-3">
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                          m.type === 'Receipt'
                            ? 'bg-emerald-100 text-emerald-800'
                            : m.type === 'Wastage'
                            ? 'bg-rose-100 text-rose-800'
                            : 'bg-blue-100 text-blue-800'
                        }`}
                      >
                        {m.type}
                      </span>
                    </td>
                    <td className="px-3 py-3 font-black text-slate-800 dark:text-slate-200">
                      {m.quantityChange > 0 ? `+${m.quantityChange}` : m.quantityChange}
                    </td>
                    <td className="px-3 py-3 font-bold text-[#15803D] dark:text-[#82C326]">{m.newQuantity}</td>
                    <td className="px-3 py-3 text-slate-500 dark:text-slate-400">{m.reason}</td>
                    <td className="py-3 pl-3 pr-6 text-right font-semibold text-slate-800 dark:text-slate-200">
                      {m.performedBy}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* Add Stock Item Modal */}
      {showAddItemModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-lg rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">Add New Stock Item</h3>
              <button
                onClick={() => setShowAddItemModal(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleCreateItem} className="mt-4 space-y-3.5 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">SKU Code *</label>
                  <input
                    type="text"
                    required
                    value={sku}
                    onChange={e => setSku(e.target.value)}
                    placeholder="e.g. FIT-MAT-01"
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 p-2 font-mono font-bold text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Item Name *</label>
                  <input
                    type="text"
                    required
                    value={itemName}
                    onChange={e => setItemName(e.target.value)}
                    placeholder="e.g. Sanitizing Wipes Pack"
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 p-2 font-semibold text-slate-900 dark:text-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Department</label>
                  <select
                    value={itemDeptId}
                    onChange={e => setItemDeptId(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 p-2 font-semibold text-slate-900 dark:text-white"
                  >
                    {departments.length === 0 ? (
                      <option value="dept-general">General Operations</option>
                    ) : (
                      departments.map(d => (
                        <option key={d.id} value={d.id}>{d.name}</option>
                      ))
                    )}
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Category</label>
                  <input
                    type="text"
                    value={itemCategory}
                    onChange={e => setItemCategory(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 p-2 font-semibold text-slate-900 dark:text-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-4 gap-2.5">
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Qty</label>
                  <input
                    type="number"
                    min="0"
                    value={itemQty}
                    onChange={e => setItemQty(Number(e.target.value))}
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 p-2 font-semibold text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Unit</label>
                  <input
                    type="text"
                    value={itemUnit}
                    onChange={e => setItemUnit(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 p-2 font-semibold text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Min</label>
                  <input
                    type="number"
                    min="0"
                    value={itemMinLevel}
                    onChange={e => setItemMinLevel(Number(e.target.value))}
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 p-2 font-semibold text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Reorder</label>
                  <input
                    type="number"
                    min="0"
                    value={itemReorderLevel}
                    onChange={e => setItemReorderLevel(Number(e.target.value))}
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 p-2 font-semibold text-slate-900 dark:text-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Location</label>
                  <input
                    type="text"
                    value={itemLocation}
                    onChange={e => setItemLocation(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 p-2 font-semibold text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Custodian</label>
                  <input
                    type="text"
                    value={itemCustodian}
                    onChange={e => setItemCustodian(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 p-2 font-semibold text-slate-900 dark:text-white"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setShowAddItemModal(false)}
                  className="rounded-xl px-4 py-2 font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-[#15803D] px-5 py-2 font-bold text-white hover:bg-[#166534] cursor-pointer"
                >
                  Save Stock Item
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Log Movement Modal */}
      {showMovementModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">Record Stock Movement</h3>
              <button
                onClick={() => setShowMovementModal(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleRecordMovement} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Stock Item</label>
                <select
                  value={selectedItemId}
                  onChange={e => setSelectedItemId(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 p-2 text-xs font-semibold text-slate-800 dark:text-white"
                >
                  {inventory.map(i => (
                    <option key={i.id} value={i.id}>
                      {i.name} ({i.quantity} {i.unit} in stock)
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Action Type</label>
                  <select
                    value={movType}
                    onChange={e => setMovType(e.target.value as InventoryMovement['type'])}
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 p-2 text-xs font-semibold text-slate-800 dark:text-white"
                  >
                    <option value="Usage">Usage (Dispense)</option>
                    <option value="Receipt">Receipt (Restock)</option>
                    <option value="Transfer">Transfer</option>
                    <option value="Wastage">Wastage / Damaged</option>
                    <option value="Correction">Audit Correction</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Quantity</label>
                  <input
                    type="number"
                    min="1"
                    value={quantity}
                    onChange={e => setQuantity(Number(e.target.value))}
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 p-2 text-xs font-semibold text-slate-800 dark:text-white"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Reason / Notes</label>
                <textarea
                  rows={2}
                  value={reason}
                  onChange={e => setReason(e.target.value)}
                  placeholder="e.g. Dispensed to studio floor..."
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 p-2 text-xs font-semibold text-slate-800 dark:text-white"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setShowMovementModal(false)}
                  className="rounded-xl px-4 py-2 text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-[#15803D] px-5 py-2 text-xs font-bold text-white hover:bg-[#166534] cursor-pointer"
                >
                  Commit Movement
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
