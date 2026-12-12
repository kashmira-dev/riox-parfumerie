import { useEffect, useState } from 'react';
import {
  Star,
  Plus,
  Pencil,
  Trash2,
  Camera,
  X,
  Search,
  ShieldCheck,
  Loader2,
} from 'lucide-react';
import {
  subscribeToFeedbacks,
  createFeedback,
  editFeedback,
  removeFeedback,
  type ReviewItem,
} from '@/services/feedbackService';
import { uploadImage } from '@/services/dataService';

export type { ReviewItem };

export default function FeedbackTab() {
  const [reviews, setReviews] = useState<ReviewItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<ReviewItem | null>(null);

  // Form State
  const [name, setName] = useState('');
  const [city, setCity] = useState('');
  const [fragrance, setFragrance] = useState('');
  const [rating, setRating] = useState(5);
  const [text, setText] = useState('');
  const [avatar, setAvatar] = useState('');

  useEffect(() => {
    const unsubscribe = subscribeToFeedbacks((items) => {
      setReviews(items);
      setLoading(false);
    });
    return () => unsubscribe();
  }, []);

  const openCreateModal = () => {
    setEditingItem(null);
    setName('');
    setCity('');
    setFragrance('');
    setRating(5);
    setText('');
    setAvatar('');
    setErrorMsg('');
    setUploadingPhoto(false);
    setModalOpen(true);
  };

  const openEditModal = (item: ReviewItem) => {
    setEditingItem(item);
    setName(item.name);
    setCity(item.city);
    setFragrance(item.fragrance || '');
    setRating(item.rating);
    setText(item.text);
    setAvatar(item.avatar && !item.avatar.startsWith('data:') ? item.avatar : '');
    setErrorMsg('');
    setUploadingPhoto(false);
    setModalOpen(true);
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setUploadingPhoto(true);
    setErrorMsg('');
    try {
      const url = await uploadImage(file, 'feedbacks');
      setAvatar(url);
    } catch (err) {
      console.error(err);
      setErrorMsg('Photo upload failed. Check Cloudinary/Firebase Storage config and try again.');
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !text.trim() || saving || uploadingPhoto) return;

    setSaving(true);
    setErrorMsg('');
    const payload = {
      name: name.trim(),
      city: city.trim() || 'Dubai & Colombo',
      fragrance: fragrance.trim() || 'RIOX Extrait',
      rating,
      text: text.trim(),
      avatar: avatar && !avatar.startsWith('data:') ? avatar : null,
    };

    try {
      if (editingItem) {
        await editFeedback(editingItem.id, payload);
      } else {
        await createFeedback(payload);
      }
      setModalOpen(false);
    } catch (err) {
      console.error(err);
      setErrorMsg('Failed to save to Firestore. Check database rules or connection.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm('Delete this customer impression from Firestore and the storefront?')) return;
    try {
      await removeFeedback(id);
    } catch (err) {
      console.error(err);
      alert('Could not delete from Firestore.');
    }
  };

  const filtered = reviews.filter((r) => {
    const q = search.toLowerCase();
    return (
      r.name.toLowerCase().includes(q) ||
      r.city.toLowerCase().includes(q) ||
      (r.fragrance ?? '').toLowerCase().includes(q) ||
      r.text.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6">
      {/* Header & Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-[10px] uppercase tracking-[0.3em] text-[#D4AF37]">
            Maison Guestbook · Cloud Firestore Live
          </p>
          <h2 className="mt-1 font-serif text-2xl sm:text-3xl text-[#F9F6F0]">
            Customer Impressions ({reviews.length})
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="relative">
            <Search
              size={14}
              className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#F9F6F0]/40"
            />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, city, comment..."
              className="w-56 sm:w-64 rounded-full bg-white/[0.04] border border-[#D4AF37]/25 focus:border-[#D4AF37] pl-9 pr-4 py-2 text-xs text-[#F9F6F0] placeholder:text-[#F9F6F0]/35 outline-none"
            />
          </div>

          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-[#F7E7CE] via-[#E6D0A1] to-[#C8A252] text-[#080706] px-5 py-2 text-xs font-semibold uppercase tracking-wider hover:brightness-110 transition-all shadow-[0_6px_20px_rgba(212,175,55,0.25)]"
          >
            <Plus size={14} /> Add Feedback
          </button>
        </div>
      </div>

      {/* Feedback List Table */}
      <div className="overflow-x-auto rounded-2xl border border-[#D4AF37]/20 bg-[#12100E]/80 backdrop-blur-md">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-[#D4AF37]/20 bg-black/40 text-[10px] uppercase tracking-[0.22em] text-[#E6D0A1]">
              <th className="py-3.5 px-4">Customer</th>
              <th className="py-3.5 px-4">Fragrance</th>
              <th className="py-3.5 px-4">Rating</th>
              <th className="py-3.5 px-4">Comment</th>
              <th className="py-3.5 px-4 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/[0.06] text-xs text-[#F9F6F0]/85">
            {loading ? (
              <tr>
                <td colSpan={5} className="py-12 text-center text-[#F9F6F0]/45">
                  Loading customer impressions from Firestore...
                </td>
              </tr>
            ) : filtered.length === 0 ? (
              <tr>
                <td colSpan={5} className="py-12 text-center text-[#F9F6F0]/45">
                  No customer feedback records in Firestore yet.
                </td>
              </tr>
            ) : (
              filtered.map((item) => (
                <tr
                  key={item.id}
                  className="hover:bg-white/[0.03] transition-colors align-top"
                >
                  <td className="py-4 px-4 whitespace-nowrap">
                    <div className="flex items-center gap-3">
                      <div className="h-10 w-10 shrink-0 rounded-full p-0.5 bg-gradient-to-tr from-[#B5945B] to-[#F7E7CE]">
                        {item.avatar ? (
                          <img
                            src={item.avatar}
                            alt={item.name}
                            className="h-full w-full rounded-full object-cover bg-black"
                          />
                        ) : (
                          <div className="h-full w-full rounded-full bg-black text-[#F7E7CE] flex items-center justify-center font-serif text-sm">
                            {item.name.charAt(0).toUpperCase()}
                          </div>
                        )}
                      </div>
                      <div>
                        <p className="font-serif text-base text-[#F9F6F0] leading-tight">
                          {item.name}
                        </p>
                        <p className="mt-0.5 text-[10px] uppercase tracking-wider text-[#E6D0A1]/80 flex items-center gap-1">
                          <ShieldCheck size={11} /> {item.city}
                        </p>
                      </div>
                    </div>
                  </td>

                  <td className="py-4 px-4 whitespace-nowrap">
                    <span className="inline-block rounded-full border border-[#D4AF37]/30 bg-[#D4AF37]/10 px-3 py-1 text-[10px] uppercase tracking-wider text-[#F7E7CE]">
                      {item.fragrance || 'RIOX Extrait'}
                    </span>
                  </td>

                  <td className="py-4 px-4 whitespace-nowrap">
                    <div className="flex gap-0.5">
                      {Array.from({ length: item.rating }, (_, idx) => (
                        <Star
                          key={idx}
                          size={12}
                          className="fill-[#D4AF37] text-[#D4AF37]"
                        />
                      ))}
                    </div>
                  </td>

                  <td className="py-4 px-4 max-w-md">
                    <p className="font-serif italic text-sm text-[#F9F6F0]/90 leading-relaxed">
                      “{item.text}”
                    </p>
                  </td>

                  <td className="py-4 px-4 whitespace-nowrap text-right">
                    <div className="inline-flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => openEditModal(item)}
                        aria-label="Edit feedback"
                        className="inline-flex items-center gap-1 rounded-lg border border-[#D4AF37]/35 bg-[#D4AF37]/10 px-3 py-1.5 text-[11px] text-[#F7E7CE] hover:bg-[#D4AF37] hover:text-black transition-colors"
                      >
                        <Pencil size={12} /> Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(item.id)}
                        aria-label="Delete feedback"
                        className="inline-flex items-center gap-1 rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-1.5 text-[11px] text-red-300 hover:bg-red-500 hover:text-white transition-colors"
                      >
                        <Trash2 size={12} /> Delete
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Add / Edit Feedback Modal */}
      {modalOpen && (
        <div
          onClick={() => setModalOpen(false)}
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-md rounded-2xl bg-[#0D0B09] border border-[#D4AF37]/50 text-[#F9F6F0] p-6 shadow-2xl"
          >
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              aria-label="Close modal"
              className="absolute top-4 right-4 flex h-8 w-8 items-center justify-center rounded-full border border-white/15 text-white/70 hover:border-[#D4AF37] hover:text-white"
            >
              <X size={15} />
            </button>

            <p className="text-[9.5px] uppercase tracking-[0.34em] text-[#E6D0A1]">
              {editingItem ? 'Edit Client Impression' : 'New Client Impression'}
            </p>
            <h3 className="mt-1 font-serif text-2xl text-white">
              {editingItem ? 'Update Feedback' : 'Add Customer Feedback'}
            </h3>

            {errorMsg && (
              <p className="mt-3 rounded-lg bg-red-500/15 border border-red-500/40 px-3 py-2 text-xs text-red-300">
                {errorMsg}
              </p>
            )}

            <form onSubmit={handleSave} className="mt-5 space-y-4">
              <div className="flex items-center gap-4">
                <label className="relative flex h-14 w-14 shrink-0 cursor-pointer items-center justify-center rounded-full border border-dashed border-[#D4AF37]/70 bg-white/[0.04] hover:bg-[#D4AF37]/10 overflow-hidden">
                  {uploadingPhoto ? (
                    <Loader2 size={18} className="animate-spin text-[#E6D0A1]" />
                  ) : avatar ? (
                    <img src={avatar} alt="Preview" className="h-full w-full object-cover" />
                  ) : (
                    <Camera size={18} className="text-[#E6D0A1]" />
                  )}
                  <input
                    type="file"
                    accept="image/*"
                    disabled={uploadingPhoto}
                    onChange={handlePhotoUpload}
                    className="hidden"
                  />
                </label>
                <div className="text-xs">
                  <p className="font-medium text-[#F9F6F0]">Customer Photo</p>
                  {uploadingPhoto ? (
                    <p className="text-[11px] text-[#E6D0A1] mt-0.5">Uploading to storage...</p>
                  ) : avatar ? (
                    <button
                      type="button"
                      onClick={() => setAvatar('')}
                      className="text-[11px] text-red-400 hover:underline mt-0.5"
                    >
                      Remove photo
                    </button>
                  ) : (
                    <p className="text-[11px] text-white/50 mt-0.5">
                      Click circle to upload image
                    </p>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[10px] uppercase tracking-wider text-[#E6D0A1] mb-1">
                    Customer Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Latifa Al-Mansoor"
                    className="w-full rounded-lg bg-white/[0.05] border border-white/15 focus:border-[#D4AF37] px-3 py-2 text-xs text-white outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[10px] uppercase tracking-wider text-[#E6D0A1] mb-1">
                    City
                  </label>
                  <input
                    type="text"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    placeholder="Dubai / Colombo"
                    className="w-full rounded-lg bg-white/[0.05] border border-white/15 focus:border-[#D4AF37] px-3 py-2 text-xs text-white outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 items-center">
                <div>
                  <label className="block text-[10px] uppercase tracking-wider text-[#E6D0A1] mb-1">
                    Fragrance
                  </label>
                  <input
                    type="text"
                    value={fragrance}
                    onChange={(e) => setFragrance(e.target.value)}
                    placeholder="Noir Oud Royale"
                    className="w-full rounded-lg bg-white/[0.05] border border-white/15 focus:border-[#D4AF37] px-3 py-2 text-xs text-white outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[10px] uppercase tracking-wider text-[#E6D0A1] mb-1">
                    Rating
                  </label>
                  <div className="flex gap-1 py-1.5">
                    {[1, 2, 3, 4, 5].map((s) => (
                      <button
                        key={s}
                        type="button"
                        onClick={() => setRating(s)}
                        className="p-0.5"
                      >
                        <Star
                          size={15}
                          className={
                            s <= rating
                              ? 'fill-[#D4AF37] text-[#D4AF37]'
                              : 'text-white/25'
                          }
                        />
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-[10px] uppercase tracking-wider text-[#E6D0A1] mb-1">
                  Comment *
                </label>
                <textarea
                  required
                  rows={3}
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  placeholder="Write customer comment..."
                  className="w-full rounded-lg bg-white/[0.05] border border-white/15 focus:border-[#D4AF37] px-3 py-2 text-xs text-white outline-none resize-none"
                />
              </div>

              <button
                type="submit"
                disabled={saving || uploadingPhoto}
                className="w-full rounded-full bg-gradient-to-r from-[#F7E7CE] via-[#E6D0A1] to-[#C8A252] text-[#080706] py-2.5 text-[10.5px] font-semibold uppercase tracking-[0.22em] hover:brightness-110 transition-all disabled:opacity-50"
              >
                {saving ? 'Saving to Firestore...' : editingItem ? 'Save Changes' : 'Add Feedback'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}