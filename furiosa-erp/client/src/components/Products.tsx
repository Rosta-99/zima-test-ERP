import { useState, useEffect, FormEvent } from 'react';
import { Plus, Pencil, Trash2, Search, Package, X } from 'lucide-react';
import { api } from '../api/client';

// ---------- Types ----------

interface Supplier {
  id: number;
  name: string;
}

interface Product {
  id: number;
  name: string;
  sku: string;
  description: string;
  category: string;
  price: number;
  cost_price: number;
  current_stock: number;
  min_stock: number;
  reorder_point: number;
  reorder_quantity: number;
  supplier_id: number | null;
  image_url: string;
  active: boolean;
}

interface ProductFormData {
  name: string;
  sku: string;
  description: string;
  category: string;
  price: string;
  cost_price: string;
  min_stock: string;
  reorder_point: string;
  reorder_quantity: string;
  supplier_id: string;
  image_url: string;
}

// ---------- Constants ----------

const CATEGORIES = [
  'Dámské oblečení',
  'Pánské oblečení',
  'Doplňky',
  'Obuv',
  'Tašky & Batohy',
  'Šperky',
] as const;

const ITEMS_PER_PAGE = 20;

const emptyForm: ProductFormData = {
  name: '',
  sku: '',
  description: '',
  category: CATEGORIES[0],
  price: '',
  cost_price: '',
  min_stock: '',
  reorder_point: '',
  reorder_quantity: '',
  supplier_id: '',
  image_url: '',
};

// ---------- Helpers ----------

function formatCZK(value: number): string {
  return new Intl.NumberFormat('cs-CZ', {
    style: 'currency',
    currency: 'CZK',
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(value);
}

function stockColor(product: Product): string {
  if (product.current_stock <= product.min_stock) return 'bg-red-500';
  if (product.current_stock <= product.reorder_point) return 'bg-yellow-500';
  return 'bg-green-500';
}

function stockLabel(product: Product): string {
  if (product.current_stock <= product.min_stock) return 'Kritický';
  if (product.current_stock <= product.reorder_point) return 'Nízký';
  return 'V pořádku';
}

// ---------- Component ----------

export default function Products() {
  // Data
  const [products, setProducts] = useState<Product[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Filters
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [activeOnly, setActiveOnly] = useState(true);

  // Pagination
  const [page, setPage] = useState(1);

  // Modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [form, setForm] = useState<ProductFormData>(emptyForm);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  // Delete confirmation
  const [deleteTarget, setDeleteTarget] = useState<Product | null>(null);
  const [deleting, setDeleting] = useState(false);

  // ---------- Fetch ----------

  const fetchProducts = async () => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams();
      if (categoryFilter) params.set('category', categoryFilter);
      if (search.trim()) params.set('search', search.trim());
      if (activeOnly) params.set('active', '1');
      const query = params.toString();
      const data = await api.get<Product[]>(`/products${query ? `?${query}` : ''}`);
      setProducts(data);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Nepodařilo se načíst produkty.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProducts();
    // Reset page on filter change
    setPage(1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search, categoryFilter, activeOnly]);

  useEffect(() => {
    api.get<Supplier[]>('/suppliers').then(setSuppliers).catch(() => {});
  }, []);

  // ---------- Pagination ----------

  const totalPages = Math.max(1, Math.ceil(products.length / ITEMS_PER_PAGE));
  const paginatedProducts = products.slice(
    (page - 1) * ITEMS_PER_PAGE,
    page * ITEMS_PER_PAGE,
  );

  // ---------- Modal ----------

  const openCreate = () => {
    setEditingProduct(null);
    setForm(emptyForm);
    setFormError('');
    setModalOpen(true);
  };

  const openEdit = (product: Product) => {
    setEditingProduct(product);
    setForm({
      name: product.name,
      sku: product.sku,
      description: product.description ?? '',
      category: product.category,
      price: String(product.price),
      cost_price: String(product.cost_price),
      min_stock: String(product.min_stock),
      reorder_point: String(product.reorder_point),
      reorder_quantity: String(product.reorder_quantity),
      supplier_id: product.supplier_id ? String(product.supplier_id) : '',
      image_url: product.image_url ?? '',
    });
    setFormError('');
    setModalOpen(true);
  };

  const closeModal = () => {
    setModalOpen(false);
    setEditingProduct(null);
  };

  const handleFormChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>,
  ) => {
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFormError('');

    const payload = {
      name: form.name,
      sku: form.sku,
      description: form.description,
      category: form.category,
      price: parseFloat(form.price) || 0,
      cost_price: parseFloat(form.cost_price) || 0,
      min_stock: parseInt(form.min_stock, 10) || 0,
      reorder_point: parseInt(form.reorder_point, 10) || 0,
      reorder_quantity: parseInt(form.reorder_quantity, 10) || 0,
      supplier_id: form.supplier_id ? parseInt(form.supplier_id, 10) : null,
      image_url: form.image_url,
    };

    try {
      if (editingProduct) {
        await api.put(`/products/${editingProduct.id}`, payload);
      } else {
        await api.post('/products', payload);
      }
      closeModal();
      fetchProducts();
    } catch (err: unknown) {
      setFormError(err instanceof Error ? err.message : 'Nepodařilo se uložit produkt.');
    } finally {
      setSaving(false);
    }
  };

  // ---------- Delete ----------

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.delete(`/products/${deleteTarget.id}`);
      setDeleteTarget(null);
      fetchProducts();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Nepodařilo se smazat produkt.');
    } finally {
      setDeleting(false);
    }
  };

  // ---------- Render ----------

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-red-600/20 rounded-lg">
            <Package className="w-6 h-6 text-red-500" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-white">Produkty</h1>
            <p className="text-sm text-gray-400">
              Celkem {products.length} produktů
            </p>
          </div>
        </div>
        <button
          onClick={openCreate}
          className="flex items-center gap-2 bg-red-600 hover:bg-red-700 text-white font-semibold py-2 px-4 rounded-lg transition-colors shadow-lg shadow-red-600/20"
        >
          <Plus className="w-4 h-4" />
          Nový produkt
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3 bg-gray-900/80 backdrop-blur-xl border border-gray-800 rounded-xl p-4">
        {/* Search */}
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Hledat podle názvu nebo SKU..."
            className="w-full pl-10 pr-4 py-2 bg-gray-800/50 border border-gray-700 rounded-lg text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-red-500 focus:border-transparent transition-all text-sm"
          />
        </div>

        {/* Category */}
        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="px-3 py-2 bg-gray-800/50 border border-gray-700 rounded-lg text-white text-sm focus:outline-none focus:ring-2 focus:ring-red-500 focus:border-transparent transition-all"
        >
          <option value="">Všechny kategorie</option>
          {CATEGORIES.map((cat) => (
            <option key={cat} value={cat}>
              {cat}
            </option>
          ))}
        </select>

        {/* Active toggle */}
        <button
          onClick={() => setActiveOnly((v) => !v)}
          className={`px-3 py-2 rounded-lg text-sm font-medium border transition-colors ${
            activeOnly
              ? 'bg-red-600/20 border-red-500/40 text-red-400'
              : 'bg-gray-800/50 border-gray-700 text-gray-400 hover:text-white'
          }`}
        >
          {activeOnly ? 'Pouze aktivní' : 'Všechny produkty'}
        </button>
      </div>

      {/* Error */}
      {error && (
        <div className="bg-red-500/10 border border-red-500/30 text-red-400 rounded-lg px-4 py-3 text-sm">
          {error}
        </div>
      )}

      {/* Table */}
      <div className="bg-gray-900/80 backdrop-blur-xl border border-gray-800 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead>
              <tr className="border-b border-gray-800 text-gray-400">
                <th className="px-4 py-3 font-medium">Obrázek</th>
                <th className="px-4 py-3 font-medium">Název</th>
                <th className="px-4 py-3 font-medium">SKU</th>
                <th className="px-4 py-3 font-medium">Kategorie</th>
                <th className="px-4 py-3 font-medium text-right">Cena</th>
                <th className="px-4 py-3 font-medium text-right">Nákupní cena</th>
                <th className="px-4 py-3 font-medium text-right">Sklad</th>
                <th className="px-4 py-3 font-medium">Stav</th>
                <th className="px-4 py-3 font-medium text-right">Akce</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={9} className="text-center py-12 text-gray-500">
                    <div className="flex items-center justify-center gap-2">
                      <div className="w-5 h-5 border-2 border-gray-600 border-t-red-500 rounded-full animate-spin" />
                      Načítání...
                    </div>
                  </td>
                </tr>
              ) : paginatedProducts.length === 0 ? (
                <tr>
                  <td colSpan={9} className="text-center py-12 text-gray-500">
                    <Package className="w-8 h-8 mx-auto mb-2 opacity-50" />
                    Žádné produkty nenalezeny.
                  </td>
                </tr>
              ) : (
                paginatedProducts.map((product) => (
                  <tr
                    key={product.id}
                    className="border-b border-gray-800/50 hover:bg-gray-800/30 transition-colors"
                  >
                    {/* Thumbnail */}
                    <td className="px-4 py-3">
                      {product.image_url ? (
                        <img
                          src={product.image_url}
                          alt={product.name}
                          className="w-10 h-10 rounded-lg object-cover border border-gray-700"
                        />
                      ) : (
                        <div className="w-10 h-10 rounded-lg bg-gray-800 border border-gray-700 flex items-center justify-center">
                          <Package className="w-4 h-4 text-gray-600" />
                        </div>
                      )}
                    </td>
                    {/* Name */}
                    <td className="px-4 py-3 text-white font-medium">{product.name}</td>
                    {/* SKU */}
                    <td className="px-4 py-3 text-gray-400 font-mono text-xs">
                      {product.sku}
                    </td>
                    {/* Category */}
                    <td className="px-4 py-3">
                      <span className="inline-block px-2 py-0.5 bg-gray-800 rounded text-xs text-gray-300">
                        {product.category}
                      </span>
                    </td>
                    {/* Price */}
                    <td className="px-4 py-3 text-right text-white">
                      {formatCZK(product.price)}
                    </td>
                    {/* Cost price */}
                    <td className="px-4 py-3 text-right text-gray-400">
                      {formatCZK(product.cost_price)}
                    </td>
                    {/* Stock */}
                    <td className="px-4 py-3 text-right text-white">
                      {product.current_stock}
                    </td>
                    {/* Status */}
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <span
                          className={`w-2 h-2 rounded-full ${stockColor(product)}`}
                        />
                        <span className="text-gray-300 text-xs">
                          {stockLabel(product)}
                        </span>
                      </div>
                    </td>
                    {/* Actions */}
                    <td className="px-4 py-3 text-right">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          onClick={() => openEdit(product)}
                          className="p-1.5 rounded-lg text-gray-400 hover:text-white hover:bg-gray-800 transition-colors"
                          title="Upravit"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => setDeleteTarget(product)}
                          className="p-1.5 rounded-lg text-gray-400 hover:text-red-400 hover:bg-red-500/10 transition-colors"
                          title="Smazat"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="flex items-center justify-between px-4 py-3 border-t border-gray-800">
            <p className="text-xs text-gray-500">
              Stránka {page} z {totalPages}
            </p>
            <div className="flex items-center gap-1">
              <button
                disabled={page <= 1}
                onClick={() => setPage((p) => p - 1)}
                className="px-3 py-1 rounded-lg text-sm text-gray-400 hover:text-white hover:bg-gray-800 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
              >
                Předchozí
              </button>
              {Array.from({ length: totalPages }, (_, i) => i + 1)
                .filter(
                  (p) =>
                    p === 1 ||
                    p === totalPages ||
                    (p >= page - 1 && p <= page + 1),
                )
                .reduce<(number | '...')[]>((acc, p, idx, arr) => {
                  if (idx > 0 && p - (arr[idx - 1] as number) > 1) acc.push('...');
                  acc.push(p);
                  return acc;
                }, [])
                .map((item, idx) =>
                  item === '...' ? (
                    <span key={`dots-${idx}`} className="px-2 text-gray-600 text-sm">
                      ...
                    </span>
                  ) : (
                    <button
                      key={item}
                      onClick={() => setPage(item as number)}
                      className={`w-8 h-8 rounded-lg text-sm transition-colors ${
                        page === item
                          ? 'bg-red-600 text-white'
                          : 'text-gray-400 hover:text-white hover:bg-gray-800'
                      }`}
                    >
                      {item}
                    </button>
                  ),
                )}
              <button
                disabled={page >= totalPages}
                onClick={() => setPage((p) => p + 1)}
                className="px-3 py-1 rounded-lg text-sm text-gray-400 hover:text-white hover:bg-gray-800 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
              >
                Další
              </button>
            </div>
          </div>
        )}
      </div>

      {/* ==================== Add / Edit Modal ==================== */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          {/* Overlay */}
          <div
            className="absolute inset-0 bg-black/60 backdrop-blur-sm"
            onClick={closeModal}
          />

          {/* Dialog */}
          <div className="relative w-full max-w-2xl max-h-[90vh] overflow-y-auto bg-gray-900 border border-gray-800 rounded-2xl shadow-2xl">
            {/* Header */}
            <div className="flex items-center justify-between px-6 py-4 border-b border-gray-800 sticky top-0 bg-gray-900 z-10">
              <h2 className="text-lg font-bold text-white">
                {editingProduct ? 'Upravit produkt' : 'Nový produkt'}
              </h2>
              <button
                onClick={closeModal}
                className="p-1.5 rounded-lg text-gray-400 hover:text-white hover:bg-gray-800 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Form */}
            <form onSubmit={handleSubmit} className="p-6 space-y-5">
              {formError && (
                <div className="bg-red-500/10 border border-red-500/30 text-red-400 rounded-lg px-4 py-3 text-sm">
                  {formError}
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Name */}
                <div className="md:col-span-2">
                  <label className="block text-sm font-medium text-gray-300 mb-1.5">
                    Název produktu
                  </label>
                  <input
                    name="name"
                    value={form.name}
                    onChange={handleFormChange}
                    required
                    placeholder="Např. Dámské šaty Elegance"
                    className="w-full px-4 py-2.5 bg-gray-800/50 border border-gray-700 rounded-lg text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-red-500 focus:border-transparent transition-all text-sm"
                  />
                </div>

                {/* SKU */}
                <div>
                  <label className="block text-sm font-medium text-gray-300 mb-1.5">
                    SKU
                  </label>
                  <input
                    name="sku"
                    value={form.sku}
                    onChange={handleFormChange}
                    required
                    placeholder="Např. DAM-SAT-001"
                    className="w-full px-4 py-2.5 bg-gray-800/50 border border-gray-700 rounded-lg text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-red-500 focus:border-transparent transition-all text-sm"
                  />
                </div>

                {/* Category */}
                <div>
                  <label className="block text-sm font-medium text-gray-300 mb-1.5">
                    Kategorie
                  </label>
                  <select
                    name="category"
                    value={form.category}
                    onChange={handleFormChange}
                    className="w-full px-4 py-2.5 bg-gray-800/50 border border-gray-700 rounded-lg text-white text-sm focus:outline-none focus:ring-2 focus:ring-red-500 focus:border-transparent transition-all"
                  >
                    {CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Price */}
                <div>
                  <label className="block text-sm font-medium text-gray-300 mb-1.5">
                    Prodejní cena (CZK)
                  </label>
                  <input
                    name="price"
                    type="number"
                    step="0.01"
                    min="0"
                    value={form.price}
                    onChange={handleFormChange}
                    required
                    placeholder="0"
                    className="w-full px-4 py-2.5 bg-gray-800/50 border border-gray-700 rounded-lg text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-red-500 focus:border-transparent transition-all text-sm"
                  />
                </div>

                {/* Cost price */}
                <div>
                  <label className="block text-sm font-medium text-gray-300 mb-1.5">
                    Nákupní cena (CZK)
                  </label>
                  <input
                    name="cost_price"
                    type="number"
                    step="0.01"
                    min="0"
                    value={form.cost_price}
                    onChange={handleFormChange}
                    required
                    placeholder="0"
                    className="w-full px-4 py-2.5 bg-gray-800/50 border border-gray-700 rounded-lg text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-red-500 focus:border-transparent transition-all text-sm"
                  />
                </div>

                {/* Min stock */}
                <div>
                  <label className="block text-sm font-medium text-gray-300 mb-1.5">
                    Minimální zásoba
                  </label>
                  <input
                    name="min_stock"
                    type="number"
                    min="0"
                    value={form.min_stock}
                    onChange={handleFormChange}
                    required
                    placeholder="0"
                    className="w-full px-4 py-2.5 bg-gray-800/50 border border-gray-700 rounded-lg text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-red-500 focus:border-transparent transition-all text-sm"
                  />
                </div>

                {/* Reorder point */}
                <div>
                  <label className="block text-sm font-medium text-gray-300 mb-1.5">
                    Bod objednání
                  </label>
                  <input
                    name="reorder_point"
                    type="number"
                    min="0"
                    value={form.reorder_point}
                    onChange={handleFormChange}
                    required
                    placeholder="0"
                    className="w-full px-4 py-2.5 bg-gray-800/50 border border-gray-700 rounded-lg text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-red-500 focus:border-transparent transition-all text-sm"
                  />
                </div>

                {/* Reorder quantity */}
                <div>
                  <label className="block text-sm font-medium text-gray-300 mb-1.5">
                    Množství objednávky
                  </label>
                  <input
                    name="reorder_quantity"
                    type="number"
                    min="0"
                    value={form.reorder_quantity}
                    onChange={handleFormChange}
                    required
                    placeholder="0"
                    className="w-full px-4 py-2.5 bg-gray-800/50 border border-gray-700 rounded-lg text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-red-500 focus:border-transparent transition-all text-sm"
                  />
                </div>

                {/* Supplier */}
                <div>
                  <label className="block text-sm font-medium text-gray-300 mb-1.5">
                    Dodavatel
                  </label>
                  <select
                    name="supplier_id"
                    value={form.supplier_id}
                    onChange={handleFormChange}
                    className="w-full px-4 py-2.5 bg-gray-800/50 border border-gray-700 rounded-lg text-white text-sm focus:outline-none focus:ring-2 focus:ring-red-500 focus:border-transparent transition-all"
                  >
                    <option value="">-- Bez dodavatele --</option>
                    {suppliers.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Description */}
                <div className="md:col-span-2">
                  <label className="block text-sm font-medium text-gray-300 mb-1.5">
                    Popis
                  </label>
                  <textarea
                    name="description"
                    value={form.description}
                    onChange={handleFormChange}
                    rows={3}
                    placeholder="Volitelný popis produktu..."
                    className="w-full px-4 py-2.5 bg-gray-800/50 border border-gray-700 rounded-lg text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-red-500 focus:border-transparent transition-all text-sm resize-none"
                  />
                </div>

                {/* Image URL */}
                <div className="md:col-span-2">
                  <label className="block text-sm font-medium text-gray-300 mb-1.5">
                    URL obrázku
                  </label>
                  <input
                    name="image_url"
                    type="url"
                    value={form.image_url}
                    onChange={handleFormChange}
                    placeholder="https://..."
                    className="w-full px-4 py-2.5 bg-gray-800/50 border border-gray-700 rounded-lg text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-red-500 focus:border-transparent transition-all text-sm"
                  />
                </div>
              </div>

              {/* Actions */}
              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={closeModal}
                  className="px-4 py-2 rounded-lg text-sm font-medium text-gray-400 hover:text-white hover:bg-gray-800 border border-gray-700 transition-colors"
                >
                  Zrušit
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="flex items-center gap-2 bg-red-600 hover:bg-red-700 disabled:bg-red-600/50 disabled:cursor-not-allowed text-white font-semibold py-2 px-5 rounded-lg transition-colors shadow-lg shadow-red-600/20 text-sm"
                >
                  {saving ? (
                    <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  ) : null}
                  {editingProduct ? 'Uložit změny' : 'Vytvořit produkt'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ==================== Delete Confirmation ==================== */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="absolute inset-0 bg-black/60 backdrop-blur-sm"
            onClick={() => setDeleteTarget(null)}
          />
          <div className="relative w-full max-w-sm bg-gray-900 border border-gray-800 rounded-2xl shadow-2xl p-6">
            <h3 className="text-lg font-bold text-white mb-2">Smazat produkt</h3>
            <p className="text-sm text-gray-400 mb-6">
              Opravdu chcete smazat produkt{' '}
              <span className="text-white font-medium">{deleteTarget.name}</span>?
              Tuto akci nelze vrátit zpět.
            </p>
            <div className="flex items-center justify-end gap-3">
              <button
                onClick={() => setDeleteTarget(null)}
                className="px-4 py-2 rounded-lg text-sm font-medium text-gray-400 hover:text-white hover:bg-gray-800 border border-gray-700 transition-colors"
              >
                Zrušit
              </button>
              <button
                onClick={handleDelete}
                disabled={deleting}
                className="flex items-center gap-2 bg-red-600 hover:bg-red-700 disabled:bg-red-600/50 disabled:cursor-not-allowed text-white font-semibold py-2 px-4 rounded-lg transition-colors text-sm"
              >
                {deleting ? (
                  <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                ) : (
                  <Trash2 className="w-4 h-4" />
                )}
                Smazat
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
