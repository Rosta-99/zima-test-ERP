import { useState, useEffect, useCallback } from 'react';
import {
  Users,
  Building2,
  Truck,
  Plus,
  Pencil,
  Trash2,
  Search,
  X,
  Phone,
  Mail,
  MapPin,
} from 'lucide-react';
import { api } from '../api/client';

/* ------------------------------------------------------------------ */
/*  Types                                                              */
/* ------------------------------------------------------------------ */

interface Contact {
  id: number;
  type: 'zákazník' | 'dodavatel';
  company_name: string;
  contact_person: string;
  email: string;
  phone: string;
  address: string;
  city: string;
  zip: string;
  ico: string;
  dic: string;
  delivery_days?: number;
  notes: string;
}

type TabFilter = 'all' | 'zákazník' | 'dodavatel';

const emptyContact: Omit<Contact, 'id'> = {
  type: 'zákazník',
  company_name: '',
  contact_person: '',
  email: '',
  phone: '',
  address: '',
  city: '',
  zip: '',
  ico: '',
  dic: '',
  delivery_days: undefined,
  notes: '',
};

/* ------------------------------------------------------------------ */
/*  Component                                                          */
/* ------------------------------------------------------------------ */

export default function Contacts() {
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<TabFilter>('all');
  const [search, setSearch] = useState('');

  // Modals
  const [showForm, setShowForm] = useState(false);
  const [editingContact, setEditingContact] = useState<Contact | null>(null);
  const [form, setForm] = useState<Omit<Contact, 'id'>>(emptyContact);

  const [detailContact, setDetailContact] = useState<Contact | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Contact | null>(null);

  /* ---- Fetch ---- */
  const fetchContacts = useCallback(async () => {
    setLoading(true);
    try {
      const query = tab === 'all' ? '' : `?type=${tab}`;
      const data = await api.get<Contact[]>(`/contacts${query}`);
      setContacts(data);
    } catch (e) {
      console.error('Chyba při načítání kontaktů:', e);
    } finally {
      setLoading(false);
    }
  }, [tab]);

  useEffect(() => {
    fetchContacts();
  }, [fetchContacts]);

  /* ---- Filtered list ---- */
  const filtered = contacts.filter((c) => {
    const q = search.toLowerCase();
    return (
      c.company_name.toLowerCase().includes(q) ||
      c.contact_person.toLowerCase().includes(q) ||
      c.email.toLowerCase().includes(q)
    );
  });

  /* ---- Form helpers ---- */
  const openNew = () => {
    setEditingContact(null);
    setForm({ ...emptyContact });
    setShowForm(true);
  };

  const openEdit = (c: Contact) => {
    setEditingContact(c);
    setForm({
      type: c.type,
      company_name: c.company_name,
      contact_person: c.contact_person,
      email: c.email,
      phone: c.phone,
      address: c.address,
      city: c.city,
      zip: c.zip,
      ico: c.ico,
      dic: c.dic,
      delivery_days: c.delivery_days,
      notes: c.notes,
    });
    setShowForm(true);
  };

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>,
  ) => {
    const { name, value } = e.target;
    setForm((prev) => ({
      ...prev,
      [name]: name === 'delivery_days' ? (value === '' ? undefined : Number(value)) : value,
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editingContact) {
        await api.put(`/contacts/${editingContact.id}`, form);
      } else {
        await api.post('/contacts', form);
      }
      setShowForm(false);
      fetchContacts();
    } catch (err) {
      console.error('Chyba při ukládání kontaktu:', err);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await api.delete(`/contacts/${deleteTarget.id}`);
      setDeleteTarget(null);
      fetchContacts();
    } catch (err) {
      console.error('Chyba při mazání kontaktu:', err);
    }
  };

  /* ---- Badge ---- */
  const typeBadge = (type: Contact['type']) => {
    const cls =
      type === 'zákazník'
        ? 'bg-blue-500/15 text-blue-400 border-blue-500/25'
        : 'bg-green-500/15 text-green-400 border-green-500/25';
    return (
      <span className={`inline-flex items-center gap-1 text-xs font-medium px-2 py-0.5 rounded-full border ${cls}`}>
        {type === 'zákazník' ? <Building2 className="w-3 h-3" /> : <Truck className="w-3 h-3" />}
        {type === 'zákazník' ? 'Zákazník' : 'Dodavatel'}
      </span>
    );
  };

  /* ---- Tabs ---- */
  const tabs: { key: TabFilter; label: string }[] = [
    { key: 'all', label: 'Všechny' },
    { key: 'zákazník', label: 'Zákazníci' },
    { key: 'dodavatel', label: 'Dodavatelé' },
  ];

  /* ---------------------------------------------------------------- */
  /*  Render                                                           */
  /* ---------------------------------------------------------------- */

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-blue-600/15 flex items-center justify-center">
            <Users className="w-5 h-5 text-blue-500" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-white">Kontakty</h1>
            <p className="text-sm text-gray-400">Správa zákazníků a dodavatelů</p>
          </div>
        </div>
        <button
          onClick={openNew}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white text-sm font-medium transition-colors"
        >
          <Plus className="w-4 h-4" />
          Nový kontakt
        </button>
      </div>

      {/* Tabs + Search */}
      <div className="flex flex-col sm:flex-row sm:items-center gap-4">
        <div className="flex gap-1 bg-gray-800/50 rounded-lg p-1">
          {tabs.map((t) => (
            <button
              key={t.key}
              onClick={() => setTab(t.key)}
              className={`px-4 py-1.5 rounded-md text-sm font-medium transition-colors ${
                tab === t.key
                  ? 'bg-gray-700 text-white'
                  : 'text-gray-400 hover:text-gray-200'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="relative flex-1 max-w-xs">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
          <input
            type="text"
            placeholder="Hledat kontakt…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-4 py-2 rounded-lg bg-gray-800 border border-gray-700 text-sm text-gray-200 placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-red-600/50 focus:border-red-600/50"
          />
        </div>
      </div>

      {/* Table */}
      <div className="bg-gray-900 border border-gray-800 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead>
              <tr className="border-b border-gray-800 text-gray-400 text-xs uppercase tracking-wider">
                <th className="px-4 py-3 font-medium">Firma</th>
                <th className="px-4 py-3 font-medium">Kontaktní osoba</th>
                <th className="px-4 py-3 font-medium">Email</th>
                <th className="px-4 py-3 font-medium">Telefon</th>
                <th className="px-4 py-3 font-medium">Město</th>
                <th className="px-4 py-3 font-medium">Typ</th>
                <th className="px-4 py-3 font-medium text-right">Akce</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-800">
              {loading ? (
                <tr>
                  <td colSpan={7} className="px-4 py-12 text-center text-gray-500">
                    Načítání…
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-12 text-center text-gray-500">
                    Žádné kontakty nenalezeny
                  </td>
                </tr>
              ) : (
                filtered.map((c) => (
                  <tr
                    key={c.id}
                    className="hover:bg-gray-800/50 transition-colors cursor-pointer"
                    onClick={() => setDetailContact(c)}
                  >
                    <td className="px-4 py-3 font-medium text-white">{c.company_name}</td>
                    <td className="px-4 py-3 text-gray-300">{c.contact_person}</td>
                    <td className="px-4 py-3 text-gray-300">{c.email}</td>
                    <td className="px-4 py-3 text-gray-300">{c.phone}</td>
                    <td className="px-4 py-3 text-gray-300">{c.city}</td>
                    <td className="px-4 py-3">{typeBadge(c.type)}</td>
                    <td className="px-4 py-3 text-right">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            openEdit(c);
                          }}
                          className="p-1.5 rounded-lg text-gray-400 hover:bg-gray-700 hover:text-white transition-colors"
                          title="Upravit"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            setDeleteTarget(c);
                          }}
                          className="p-1.5 rounded-lg text-gray-400 hover:bg-red-600/15 hover:text-red-400 transition-colors"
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
      </div>

      {/* ============================================================ */}
      {/*  Add / Edit Modal                                            */}
      {/* ============================================================ */}
      {showForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
          <div className="bg-gray-900 border border-gray-800 rounded-2xl shadow-xl w-full max-w-lg mx-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between px-6 py-4 border-b border-gray-800">
              <h2 className="text-lg font-semibold text-white">
                {editingContact ? 'Upravit kontakt' : 'Nový kontakt'}
              </h2>
              <button
                onClick={() => setShowForm(false)}
                className="p-1.5 rounded-lg text-gray-400 hover:bg-gray-800 hover:text-white transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              {/* Type */}
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-1">Typ</label>
                <select
                  name="type"
                  value={form.type}
                  onChange={handleChange}
                  className="w-full px-3 py-2 rounded-lg bg-gray-800 border border-gray-700 text-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-red-600/50"
                >
                  <option value="zákazník">Zákazník</option>
                  <option value="dodavatel">Dodavatel</option>
                </select>
              </div>

              {/* Company + Contact person */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-300 mb-1">Název firmy</label>
                  <input
                    name="company_name"
                    value={form.company_name}
                    onChange={handleChange}
                    required
                    className="w-full px-3 py-2 rounded-lg bg-gray-800 border border-gray-700 text-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-red-600/50"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-300 mb-1">Kontaktní osoba</label>
                  <input
                    name="contact_person"
                    value={form.contact_person}
                    onChange={handleChange}
                    className="w-full px-3 py-2 rounded-lg bg-gray-800 border border-gray-700 text-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-red-600/50"
                  />
                </div>
              </div>

              {/* Email + Phone */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-300 mb-1">Email</label>
                  <input
                    name="email"
                    type="email"
                    value={form.email}
                    onChange={handleChange}
                    className="w-full px-3 py-2 rounded-lg bg-gray-800 border border-gray-700 text-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-red-600/50"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-300 mb-1">Telefon</label>
                  <input
                    name="phone"
                    value={form.phone}
                    onChange={handleChange}
                    className="w-full px-3 py-2 rounded-lg bg-gray-800 border border-gray-700 text-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-red-600/50"
                  />
                </div>
              </div>

              {/* Address */}
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-1">Adresa</label>
                <input
                  name="address"
                  value={form.address}
                  onChange={handleChange}
                  className="w-full px-3 py-2 rounded-lg bg-gray-800 border border-gray-700 text-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-red-600/50"
                />
              </div>

              {/* City + ZIP */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-300 mb-1">Město</label>
                  <input
                    name="city"
                    value={form.city}
                    onChange={handleChange}
                    className="w-full px-3 py-2 rounded-lg bg-gray-800 border border-gray-700 text-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-red-600/50"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-300 mb-1">PSČ</label>
                  <input
                    name="zip"
                    value={form.zip}
                    onChange={handleChange}
                    className="w-full px-3 py-2 rounded-lg bg-gray-800 border border-gray-700 text-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-red-600/50"
                  />
                </div>
              </div>

              {/* ICO + DIC */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-300 mb-1">IČO</label>
                  <input
                    name="ico"
                    value={form.ico}
                    onChange={handleChange}
                    className="w-full px-3 py-2 rounded-lg bg-gray-800 border border-gray-700 text-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-red-600/50"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-300 mb-1">DIČ</label>
                  <input
                    name="dic"
                    value={form.dic}
                    onChange={handleChange}
                    className="w-full px-3 py-2 rounded-lg bg-gray-800 border border-gray-700 text-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-red-600/50"
                  />
                </div>
              </div>

              {/* Delivery days – only for dodavatel */}
              {form.type === 'dodavatel' && (
                <div>
                  <label className="block text-sm font-medium text-gray-300 mb-1">
                    Dodací lhůta (dny)
                  </label>
                  <input
                    name="delivery_days"
                    type="number"
                    min={0}
                    value={form.delivery_days ?? ''}
                    onChange={handleChange}
                    className="w-full px-3 py-2 rounded-lg bg-gray-800 border border-gray-700 text-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-red-600/50"
                  />
                </div>
              )}

              {/* Notes */}
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-1">Poznámky</label>
                <textarea
                  name="notes"
                  rows={3}
                  value={form.notes}
                  onChange={handleChange}
                  className="w-full px-3 py-2 rounded-lg bg-gray-800 border border-gray-700 text-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-red-600/50 resize-none"
                />
              </div>

              {/* Actions */}
              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowForm(false)}
                  className="px-4 py-2 rounded-lg text-sm font-medium text-gray-300 hover:bg-gray-800 transition-colors"
                >
                  Zrušit
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white text-sm font-medium transition-colors"
                >
                  {editingContact ? 'Uložit změny' : 'Vytvořit kontakt'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ============================================================ */}
      {/*  Detail Modal                                                */}
      {/* ============================================================ */}
      {detailContact && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
          <div className="bg-gray-900 border border-gray-800 rounded-2xl shadow-xl w-full max-w-md mx-4">
            <div className="flex items-center justify-between px-6 py-4 border-b border-gray-800">
              <h2 className="text-lg font-semibold text-white">Detail kontaktu</h2>
              <button
                onClick={() => setDetailContact(null)}
                className="p-1.5 rounded-lg text-gray-400 hover:bg-gray-800 hover:text-white transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-4">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-xl bg-gray-800 flex items-center justify-center">
                  {detailContact.type === 'zákazník' ? (
                    <Building2 className="w-6 h-6 text-blue-400" />
                  ) : (
                    <Truck className="w-6 h-6 text-green-400" />
                  )}
                </div>
                <div>
                  <h3 className="text-white font-semibold">{detailContact.company_name}</h3>
                  {typeBadge(detailContact.type)}
                </div>
              </div>

              <div className="space-y-3 text-sm">
                {detailContact.contact_person && (
                  <div className="flex items-center gap-3 text-gray-300">
                    <Users className="w-4 h-4 text-gray-500 shrink-0" />
                    <span>{detailContact.contact_person}</span>
                  </div>
                )}
                {detailContact.email && (
                  <div className="flex items-center gap-3 text-gray-300">
                    <Mail className="w-4 h-4 text-gray-500 shrink-0" />
                    <span>{detailContact.email}</span>
                  </div>
                )}
                {detailContact.phone && (
                  <div className="flex items-center gap-3 text-gray-300">
                    <Phone className="w-4 h-4 text-gray-500 shrink-0" />
                    <span>{detailContact.phone}</span>
                  </div>
                )}
                {(detailContact.address || detailContact.city) && (
                  <div className="flex items-center gap-3 text-gray-300">
                    <MapPin className="w-4 h-4 text-gray-500 shrink-0" />
                    <span>
                      {[detailContact.address, detailContact.city, detailContact.zip]
                        .filter(Boolean)
                        .join(', ')}
                    </span>
                  </div>
                )}
                {detailContact.ico && (
                  <div className="flex items-center gap-3 text-gray-300">
                    <span className="w-4 text-center text-gray-500 text-xs font-bold shrink-0">IČ</span>
                    <span>{detailContact.ico}</span>
                  </div>
                )}
                {detailContact.dic && (
                  <div className="flex items-center gap-3 text-gray-300">
                    <span className="w-4 text-center text-gray-500 text-xs font-bold shrink-0">DI</span>
                    <span>{detailContact.dic}</span>
                  </div>
                )}
                {detailContact.type === 'dodavatel' && detailContact.delivery_days != null && (
                  <div className="flex items-center gap-3 text-gray-300">
                    <Truck className="w-4 h-4 text-gray-500 shrink-0" />
                    <span>Dodací lhůta: {detailContact.delivery_days} dní</span>
                  </div>
                )}
                {detailContact.notes && (
                  <div className="mt-3 p-3 rounded-lg bg-gray-800 text-gray-300 text-sm">
                    {detailContact.notes}
                  </div>
                )}
              </div>
            </div>

            <div className="flex justify-end gap-2 px-6 py-4 border-t border-gray-800">
              <button
                onClick={() => {
                  setDetailContact(null);
                  openEdit(detailContact);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium text-gray-300 hover:bg-gray-800 transition-colors"
              >
                <Pencil className="w-3.5 h-3.5" />
                Upravit
              </button>
              <button
                onClick={() => setDetailContact(null)}
                className="px-4 py-1.5 rounded-lg bg-gray-800 text-sm font-medium text-gray-300 hover:bg-gray-700 transition-colors"
              >
                Zavřít
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================ */}
      {/*  Delete Confirmation                                         */}
      {/* ============================================================ */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
          <div className="bg-gray-900 border border-gray-800 rounded-2xl shadow-xl w-full max-w-sm mx-4 p-6 text-center space-y-4">
            <div className="w-12 h-12 rounded-full bg-red-600/15 flex items-center justify-center mx-auto">
              <Trash2 className="w-6 h-6 text-red-500" />
            </div>
            <h3 className="text-lg font-semibold text-white">Smazat kontakt?</h3>
            <p className="text-sm text-gray-400">
              Opravdu chcete smazat <span className="text-white font-medium">{deleteTarget.company_name}</span>?
              Tuto akci nelze vrátit zpět.
            </p>
            <div className="flex justify-center gap-3 pt-2">
              <button
                onClick={() => setDeleteTarget(null)}
                className="px-4 py-2 rounded-lg text-sm font-medium text-gray-300 hover:bg-gray-800 transition-colors"
              >
                Zrušit
              </button>
              <button
                onClick={handleDelete}
                className="px-4 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white text-sm font-medium transition-colors"
              >
                Smazat
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
