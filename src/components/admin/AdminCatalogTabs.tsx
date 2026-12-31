import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import { deleteDoc, doc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { Edit2, Plus, Trash2, Upload, X } from 'lucide-react';
import { db, handleFirestoreError, OperationType, uploadImageToStorage } from '../../lib/firebase';
import { ASSET_IMAGES } from '../../lib/seedData';
import {
  bannerSchema,
  categorySchema,
  formatCurrency,
  isSafeImageUrl,
  makeSafeDocId,
  mapFirestoreError,
  productSchema,
  slugify,
} from '../../lib/validation';
import type { Banner, Category, Product } from '../../types';
import { SmartImage } from '../SmartImage';

const STUDIO_GALLERY = [
  { label: 'Watch', url: ASSET_IMAGES.watch },
  { label: 'Lamp', url: ASSET_IMAGES.lamp },
  { label: 'Speaker', url: ASSET_IMAGES.speaker },
  { label: 'Leather Bag', url: ASSET_IMAGES.tote },
  { label: 'Living', url: ASSET_IMAGES.bannerLiving },
  { label: 'Fragrance', url: ASSET_IMAGES.bannerScent },
];

interface ProductsManagerProps {
  products: Product[];
  categories: Category[];
  currencySymbol: string;
  notify: (text: string, tone?: 'neutral' | 'success' | 'error') => void;
}

export function ProductsManager({
  products,
  categories,
  currencySymbol,
  notify,
}: ProductsManagerProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);

  const [name, setName] = useState('');
  const [sku, setSku] = useState('');
  const [description, setDescription] = useState('');
  const [categoryId, setCategoryId] = useState(categories[0]?.id || '');
  const [regularPrice, setRegularPrice] = useState('');
  const [discountPrice, setDiscountPrice] = useState('0');
  const [stock, setStock] = useState('10');
  const [imageInput, setImageInput] = useState('');
  const [images, setImages] = useState<string[]>([]);
  const [isFeatured, setIsFeatured] = useState(false);
  const [isPopular, setIsPopular] = useState(false);
  const [isActive, setIsActive] = useState(true);
  const [creatingCat, setCreatingCat] = useState(false);

  useEffect(() => {
    if (!editingId && !categoryId && categories.length > 0) {
      setCategoryId(categories[0].id);
    }
  }, [categories, categoryId, editingId]);

  const createQuickCategory = async () => {
    setCreatingCat(true);
    try {
      const catId = 'cat-general';
      await setDoc(doc(db, 'categories', catId), {
        name: 'General',
        slug: 'general',
        description: 'General store products.',
        imageUrl: ASSET_IMAGES.watch,
        isActive: true,
        sortOrder: 1,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setCategoryId(catId);
      notify('Default category "General" created!', 'success');
    } catch (err) {
      notify(mapFirestoreError(err, 'Could not create default category.'), 'error');
      handleFirestoreError(err, OperationType.WRITE, 'categories');
    } finally {
      setCreatingCat(false);
    }
  };

  const resetForm = () => {
    setEditingId(null);
    setName('');
    setSku('');
    setDescription('');
    setCategoryId(categories[0]?.id || '');
    setRegularPrice('');
    setDiscountPrice('0');
    setStock('10');
    setImageInput('');
    setImages([]);
    setIsFeatured(false);
    setIsPopular(false);
    setIsActive(true);
  };

  const openEdit = (p: Product) => {
    setEditingId(p.id);
    setName(p.name);
    setSku(p.sku);
    setDescription(p.description);
    setCategoryId(p.categoryId);
    setRegularPrice(String(p.regularPrice));
    setDiscountPrice(String(p.discountPrice));
    setStock(String(p.stock));
    setImageInput('');
    setImages([...p.images]);
    setIsFeatured(p.isFeatured);
    setIsPopular(p.isPopular);
    setIsActive(p.isActive);
    setShowForm(true);
  };

  const handleFileUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (images.length >= 8) {
      notify('Maximum 8 images per product.', 'error');
      return;
    }
    setUploading(true);
    try {
      const url = await uploadImageToStorage(file, 'catalog');
      setImages((prev) => [...prev, url]);
      notify('Image uploaded to Cloudinary', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Image upload failed. Please try again.', 'error');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const addImageUrl = () => {
    const url = imageInput.trim();
    if (!url) return;
    if (!isSafeImageUrl(url)) {
      notify('Please enter a valid HTTPS image URL (or pick from the studio gallery below).', 'error');
      return;
    }
    if (images.length >= 8) {
      notify('Maximum 8 images allowed.', 'error');
      return;
    }
    setImages((prev) => (prev.includes(url) ? prev : [...prev, url]));
    setImageInput('');
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    const pendingUrl = imageInput.trim();
    let finalImages = [...images];
    if (pendingUrl) {
      if (!isSafeImageUrl(pendingUrl)) {
        notify('Invalid image URL. Use an HTTPS URL starting with https://', 'error');
        return;
      }
      if (!finalImages.includes(pendingUrl) && finalImages.length < 8) {
        finalImages = [...finalImages, pendingUrl];
      }
    }

    const effectiveCategoryId = categoryId || categories[0]?.id || '';
    const cat = categories.find((c) => c.id === effectiveCategoryId);
    const parsed = productSchema.safeParse({
      name,
      slug: slugify(name),
      sku: sku.trim().slice(0, 64),
      description,
      categoryId: effectiveCategoryId,
      categoryName: cat?.name || 'General',
      regularPrice: Number(regularPrice),
      discountPrice: Number(discountPrice || 0),
      stock: Number(stock || 0),
      images: finalImages,
      isFeatured,
      isPopular,
      isActive,
    });

    if (!parsed.success) {
      notify(parsed.error.issues[0]?.message || 'Check product fields', 'error');
      return;
    }

    setSaving(true);
    try {
      const id = editingId || makeSafeDocId('prod');
      if (editingId) {
        await updateDoc(doc(db, 'products', id), {
          ...parsed.data,
          updatedAt: serverTimestamp(),
        });
        notify('Product updated', 'success');
      } else {
        await setDoc(doc(db, 'products', id), {
          ...parsed.data,
          soldCount: 0,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        notify('Product published', 'success');
      }
      resetForm();
      setShowForm(false);
    } catch (err) {
      notify(mapFirestoreError(err, 'Could not save product.'), 'error');
      handleFirestoreError(err, OperationType.WRITE, 'products');
    } finally {
      setSaving(false);
    }
  };

  const toggleFlag = async (p: Product, field: 'isActive' | 'isFeatured') => {
    try {
      await updateDoc(doc(db, 'products', p.id), {
        [field]: !p[field],
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      notify(mapFirestoreError(err, 'Update failed.'), 'error');
      handleFirestoreError(err, OperationType.UPDATE, `products/${p.id}`);
    }
  };

  const handleDelete = async (p: Product) => {
    try {
      await deleteDoc(doc(db, 'products', p.id));
      notify(`Deleted ${p.name}`, 'neutral');
    } catch (err) {
      notify(mapFirestoreError(err, 'Delete failed.'), 'error');
      handleFirestoreError(err, OperationType.DELETE, `products/${p.id}`);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-serif text-3xl text-[#0F3A2B]">Products</h2>
          <p className="text-xs text-[#5C7268]">
            {products.length} total items in Firestore
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            resetForm();
            setShowForm((v) => !v);
          }}
          className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#16A34A] text-white text-xs font-bold hover:bg-[#15803D] cursor-pointer whitespace-nowrap transition-colors"
        >
          {showForm ? <X className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
          {showForm ? 'Close Editor' : 'Add Product'}
        </button>
      </div>

      {showForm && (
        <form onSubmit={handleSave} className="bg-white border border-[#E6E6E2] soft-card-shadow p-6 space-y-5">
          <h3 className="font-serif text-xl text-[#0F3A2B]">
            {editingId ? 'Edit Product' : 'New Product'}
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <label className="block space-y-1 md:col-span-2">
              <span className="text-xs font-medium text-[#5C7268]">Product Name</span>
              <input
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full h-10 px-3 bg-[#F7F7F5] border border-[#DCECE4] text-sm focus:outline-none focus:border-[#0F3A2B]"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-medium text-[#5C7268]">SKU</span>
              <input
                value={sku}
                onChange={(e) => setSku(e.target.value)}
                placeholder="MW-001"
                className="w-full h-10 px-3 bg-[#F7F7F5] border border-[#DCECE4] text-sm font-mono focus:outline-none focus:border-[#0F3A2B]"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
            <label className="block space-y-1">
              <span className="text-xs font-medium text-[#5C7268]">Category</span>
              {categories.length === 0 ? (
                <button
                  type="button"
                  disabled={creatingCat}
                  onClick={createQuickCategory}
                  className="w-full h-10 px-3 bg-[#ECFDF3] border border-[#16A34A] text-xs font-bold text-[#15803D] cursor-pointer hover:bg-[#DCFCE7] transition-colors"
                >
                  {creatingCat ? 'Creating...' : '+ Create "General" Category'}
                </button>
              ) : (
                <select
                  required
                  value={categoryId}
                  onChange={(e) => setCategoryId(e.target.value)}
                  className="w-full h-10 px-3 bg-[#F7F7F5] border border-[#DCECE4] text-sm"
                >
                  <option value="">Select category</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              )}
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-medium text-[#5C7268]">Regular Price</span>
              <input
                type="number"
                required
                min={0}
                value={regularPrice}
                onChange={(e) => setRegularPrice(e.target.value)}
                className="w-full h-10 px-3 bg-[#F7F7F5] border border-[#DCECE4] text-sm font-mono tabular-nums"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-medium text-[#5C7268]">Discount Price (0 = none)</span>
              <input
                type="number"
                min={0}
                value={discountPrice}
                onChange={(e) => setDiscountPrice(e.target.value)}
                className="w-full h-10 px-3 bg-[#F7F7F5] border border-[#DCECE4] text-sm font-mono tabular-nums"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-medium text-[#5C7268]">Stock Qty</span>
              <input
                type="number"
                required
                min={0}
                value={stock}
                onChange={(e) => setStock(e.target.value)}
                className="w-full h-10 px-3 bg-[#F7F7F5] border border-[#DCECE4] text-sm font-mono tabular-nums"
              />
            </label>
          </div>

          <label className="block space-y-1">
            <span className="text-xs font-medium text-[#5C7268]">Description</span>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full p-3 bg-[#F7F7F5] border border-[#DCECE4] text-sm focus:outline-none focus:border-[#0F3A2B]"
            />
          </label>

          {/* Image Upload & URLs */}
          <div className="space-y-3">
            <span className="text-xs font-medium text-[#5C7268]">Product Images (up to 8)</span>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                value={imageInput}
                onChange={(e) => setImageInput(e.target.value)}
                placeholder="Paste HTTPS image URL..."
                className="flex-1 h-10 px-3 bg-[#F7F7F5] border border-[#DCECE4] text-xs"
              />
              <button
                type="button"
                onClick={addImageUrl}
                className="px-4 h-10 border border-[#0F3A2B] text-xs font-medium cursor-pointer whitespace-nowrap"
              >
                Add URL
              </button>
              <label className="inline-flex items-center justify-center gap-1.5 px-4 h-10 bg-[#E6F6EE] border border-[#DCECE4] text-xs font-medium cursor-pointer hover:bg-[#DCECE4] whitespace-nowrap">
                <Upload className="w-3.5 h-3.5" />
                {uploading ? 'Uploading...' : 'Upload File'}
                <input type="file" accept="image/*" onChange={handleFileUpload} className="hidden" />
              </label>
            </div>
            <div className="space-y-1.5">
              <p className="text-[11px] text-[#5C7268]">Upload via Cloudinary above, paste an HTTPS URL, or quick pick from studio gallery:</p>
              <div className="flex flex-wrap gap-2">
                {STUDIO_GALLERY.map((item) => (
                  <button
                    key={item.url}
                    type="button"
                    onClick={() => {
                      if (images.length >= 8) {
                        notify('Maximum 8 images allowed.', 'error');
                        return;
                      }
                      setImages((prev) => (prev.includes(item.url) ? prev : [...prev, item.url]));
                    }}
                    className="inline-flex items-center gap-1.5 pr-2.5 pl-1 py-1 border border-[#E6E6E2] bg-[#F7F7F5] hover:border-[#16A34A] text-[11px] text-[#0E241C] cursor-pointer transition-colors"
                  >
                    <SmartImage src={item.url} alt={item.label} className="w-6 h-6 object-cover" />
                    {item.label}
                  </button>
                ))}
              </div>
            </div>
            {images.length > 0 && (
              <div className="flex flex-wrap gap-3 pt-1">
                {images.map((img, i) => (
                  <div key={`${img}-${i}`} className="relative w-20 h-20 border border-[#DCECE4] bg-[#E6F6EE]">
                    <SmartImage src={img} alt="" className="w-full h-full object-cover" />
                    <button
                      type="button"
                      onClick={() => setImages((prev) => prev.filter((_, idx) => idx !== i))}
                      aria-label="Remove image"
                      className="absolute -top-2 -right-2 w-5 h-5 bg-[#0F3A2B] text-white flex items-center justify-center cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="flex flex-wrap gap-6 text-xs text-[#0F3A2B]">
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={isActive} onChange={(e) => setIsActive(e.target.checked)} />
              Active on storefront
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={isFeatured} onChange={(e) => setIsFeatured(e.target.checked)} />
              Featured on homepage
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={isPopular} onChange={(e) => setIsPopular(e.target.checked)} />
              Popular pick
            </label>
          </div>

          <div className="flex gap-3 pt-2">
            <button
              type="submit"
              disabled={saving}
              className="px-6 py-2.5 bg-[#16A34A] hover:bg-[#15803D] text-white text-xs font-bold uppercase tracking-[0.06em] cursor-pointer disabled:opacity-50 transition-colors"
            >
              {saving ? 'Saving...' : editingId ? 'Save Changes' : 'Publish Product'}
            </button>
            <button
              type="button"
              onClick={() => {
                resetForm();
                setShowForm(false);
              }}
              className="px-5 py-2.5 border border-[#DCECE4] text-xs font-medium cursor-pointer"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      <div className="bg-white border border-[#E6E6E2] soft-card-shadow overflow-x-auto">
        <table className="w-full text-left border-collapse min-w-[680px]">
          <thead>
            <tr className="border-b border-[#DCECE4] text-[11px] uppercase tracking-[0.06em] text-[#5C7268]">
              <th className="py-3 px-4 font-medium">Product</th>
              <th className="py-3 px-4 font-medium">Category</th>
              <th className="py-3 px-4 font-medium text-right">Price</th>
              <th className="py-3 px-4 font-medium text-right">Stock</th>
              <th className="py-3 px-4 font-medium">Visibility</th>
              <th className="py-3 px-4 font-medium text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#DCECE4] text-sm">
            {products.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-10 text-center text-xs text-[#5C7268]">
                  No products yet. Add your first item or initialize the starter catalog on Dashboard.
                </td>
              </tr>
            ) : (
              products.map((p) => (
                <tr key={p.id} className="hover:bg-[#F7F7F5]">
                  <td className="py-3 px-4">
                    <div className="flex items-center gap-3">
                      <SmartImage src={p.images[0]} alt={p.name} className="w-10 h-10 object-cover bg-[#E6F6EE] shrink-0" />
                      <div className="min-w-0">
                        <p className="font-medium text-[#0F3A2B] truncate max-w-[220px]">{p.name}</p>
                        <p className="text-[11px] text-[#5C7268] font-mono">{p.sku || p.id}</p>
                      </div>
                    </div>
                  </td>
                  <td className="py-3 px-4 text-xs text-[#5C7268]">{p.categoryName}</td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-xs">
                    <span className="text-[#0F3A2B]">
                      {formatCurrency(p.discountPrice > 0 ? p.discountPrice : p.regularPrice, currencySymbol)}
                    </span>
                    {p.discountPrice > 0 && (
                      <span className="block text-[10px] text-[#5C7268] line-through">
                        {formatCurrency(p.regularPrice, currencySymbol)}
                      </span>
                    )}
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-xs">
                    <span className={p.stock <= 3 ? 'text-[#9F3A2F] font-semibold' : 'text-[#0F3A2B]'}>
                      {p.stock}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-xs">
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => toggleFlag(p, 'isActive')}
                        className={`underline-offset-2 hover:underline cursor-pointer ${
                          p.isActive ? 'text-[#0F3A2B] font-medium' : 'text-[#5C7268]'
                        }`}
                      >
                        {p.isActive ? 'Active' : 'Hidden'}
                      </button>
                      <span className="text-[#DCECE4]">·</span>
                      <button
                        type="button"
                        onClick={() => toggleFlag(p, 'isFeatured')}
                        className={`underline-offset-2 hover:underline cursor-pointer ${
                          p.isFeatured ? 'text-[#1E8E5E] font-medium' : 'text-[#5C7268]'
                        }`}
                      >
                        {p.isFeatured ? 'Featured' : 'Standard'}
                      </button>
                    </div>
                  </td>
                  <td className="py-3 px-4 text-right">
                    <div className="inline-flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => openEdit(p)}
                        aria-label={`Edit ${p.name}`}
                        className="p-1.5 text-[#5C7268] hover:text-[#0F3A2B] cursor-pointer"
                      >
                        <Edit2 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(p)}
                        aria-label={`Delete ${p.name}`}
                        className="p-1.5 text-[#5C7268] hover:text-[#9F3A2F] cursor-pointer"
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
  );
}

interface CategoriesManagerProps {
  categories: Category[];
  notify: (text: string, tone?: 'neutral' | 'success' | 'error') => void;
}

export function CategoriesManager({ categories, notify }: CategoriesManagerProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [sortOrder, setSortOrder] = useState('1');
  const [isActive, setIsActive] = useState(true);
  const [uploading, setUploading] = useState(false);

  const reset = () => {
    setEditingId(null);
    setName('');
    setDescription('');
    setImageUrl('');
    setSortOrder('1');
    setIsActive(true);
  };

  const handleUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const url = await uploadImageToStorage(file, 'categories');
      setImageUrl(url);
      notify('Category image uploaded to Cloudinary', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Upload failed', 'error');
    } finally {
      setUploading(false);
    }
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    const parsed = categorySchema.safeParse({
      name,
      slug: slugify(name),
      description,
      imageUrl,
      sortOrder: Number(sortOrder || 0),
      isActive,
    });
    if (!parsed.success) {
      notify(parsed.error.issues[0]?.message || 'Invalid category data', 'error');
      return;
    }
    try {
      const id = editingId || makeSafeDocId('cat');
      if (editingId) {
        await updateDoc(doc(db, 'categories', id), { ...parsed.data, updatedAt: serverTimestamp() });
        notify('Category updated', 'success');
      } else {
        await setDoc(doc(db, 'categories', id), {
          ...parsed.data,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        notify('Category created', 'success');
      }
      reset();
    } catch (err) {
      notify(mapFirestoreError(err, 'Failed to save category.'), 'error');
      handleFirestoreError(err, OperationType.WRITE, 'categories');
    }
  };

  return (
    <div className="space-y-6">
      <h2 className="font-serif text-3xl text-[#0F3A2B]">Categories</h2>

      <form onSubmit={handleSave} className="bg-white border border-[#E6E6E2] soft-card-shadow p-6 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <input
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Category name"
            className="h-10 px-3 bg-[#F7F7F5] border border-[#DCECE4] text-sm"
          />
          <input
            type="number"
            min={0}
            value={sortOrder}
            onChange={(e) => setSortOrder(e.target.value)}
            placeholder="Sort order"
            className="h-10 px-3 bg-[#F7F7F5] border border-[#DCECE4] text-sm font-mono"
          />
          <label className="inline-flex items-center gap-2 text-xs text-[#0F3A2B] px-2">
            <input type="checkbox" checked={isActive} onChange={(e) => setIsActive(e.target.checked)} />
            Active
          </label>
        </div>
        <input
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Short description"
          className="w-full h-10 px-3 bg-[#F7F7F5] border border-[#DCECE4] text-sm"
        />
        <div className="flex flex-col sm:flex-row gap-2">
          <input
            value={imageUrl}
            onChange={(e) => setImageUrl(e.target.value)}
            placeholder="Image HTTPS URL or upload below"
            className="flex-1 h-10 px-3 bg-[#F7F7F5] border border-[#DCECE4] text-xs"
          />
          <label className="inline-flex items-center justify-center gap-1.5 px-4 h-10 bg-[#E6F6EE] border border-[#DCECE4] text-xs font-medium cursor-pointer">
            <Upload className="w-3.5 h-3.5" />
            {uploading ? 'Uploading...' : 'Upload'}
            <input type="file" accept="image/*" onChange={handleUpload} className="hidden" />
          </label>
        </div>
        <div className="flex gap-3">
          <button
            type="submit"
            className="px-5 py-2.5 bg-[#16A34A] hover:bg-[#15803D] text-white text-xs font-bold uppercase tracking-[0.05em] cursor-pointer transition-colors"
          >
            {editingId ? 'Update Category' : 'Add Category'}
          </button>
          {editingId && (
            <button type="button" onClick={reset} className="px-4 py-2.5 border border-[#DCECE4] text-xs cursor-pointer">
              Cancel
            </button>
          )}
        </div>
      </form>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {categories.map((cat) => (
          <div key={cat.id} className="bg-white border border-[#E6E6E2] soft-card-shadow overflow-hidden flex flex-col">
            <SmartImage src={cat.imageUrl} alt={cat.name} className="aspect-[16/9] w-full object-cover bg-[#E6F6EE]" />
            <div className="p-4 flex items-start justify-between gap-2">
              <div>
                <p className="text-sm font-semibold text-[#0F3A2B]">{cat.name}</p>
                <p className="text-xs text-[#5C7268]">
                  Order {cat.sortOrder} · {cat.isActive ? 'Active' : 'Hidden'}
                </p>
              </div>
              <div className="flex gap-1">
                <button
                  type="button"
                  onClick={() => {
                    setEditingId(cat.id);
                    setName(cat.name);
                    setDescription(cat.description);
                    setImageUrl(cat.imageUrl);
                    setSortOrder(String(cat.sortOrder));
                    setIsActive(cat.isActive);
                  }}
                  className="p-1.5 text-[#5C7268] hover:text-[#0F3A2B] cursor-pointer"
                >
                  <Edit2 className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      await deleteDoc(doc(db, 'categories', cat.id));
                      notify(`Deleted ${cat.name}`);
                    } catch (err) {
                      notify(mapFirestoreError(err, 'Could not delete category.'), 'error');
                      handleFirestoreError(err, OperationType.DELETE, `categories/${cat.id}`);
                    }
                  }}
                  className="p-1.5 text-[#5C7268] hover:text-[#9F3A2F] cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

interface BannersManagerProps {
  banners: Banner[];
  notify: (text: string, tone?: 'neutral' | 'success' | 'error') => void;
}

export function BannersManager({ banners, notify }: BannersManagerProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [subtitle, setSubtitle] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [ctaLabel, setCtaLabel] = useState('Explore Collection');
  const [destinationUrl, setDestinationUrl] = useState('/products');
  const [theme, setTheme] = useState<'dark' | 'light' | 'editorial'>('dark');
  const [sortOrder, setSortOrder] = useState('1');
  const [isActive, setIsActive] = useState(true);
  const [uploading, setUploading] = useState(false);

  const reset = () => {
    setEditingId(null);
    setTitle('');
    setSubtitle('');
    setImageUrl('');
    setCtaLabel('Explore Collection');
    setDestinationUrl('/products');
    setTheme('dark');
    setSortOrder('1');
    setIsActive(true);
  };

  const handleUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const url = await uploadImageToStorage(file, 'banners');
      setImageUrl(url);
      notify('Banner uploaded to Cloudinary', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Upload failed', 'error');
    } finally {
      setUploading(false);
    }
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    const parsed = bannerSchema.safeParse({
      title,
      subtitle,
      imageUrl,
      ctaLabel,
      destinationUrl,
      theme,
      sortOrder: Number(sortOrder || 0),
      isActive,
    });
    if (!parsed.success) {
      notify(parsed.error.issues[0]?.message || 'Invalid banner fields', 'error');
      return;
    }
    try {
      const id = editingId || makeSafeDocId('banner');
      if (editingId) {
        await updateDoc(doc(db, 'banners', id), { ...parsed.data, updatedAt: serverTimestamp() });
        notify('Banner updated', 'success');
      } else {
        await setDoc(doc(db, 'banners', id), {
          ...parsed.data,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        notify('Banner published', 'success');
      }
      reset();
    } catch (err) {
      notify(mapFirestoreError(err, 'Failed to save banner.'), 'error');
      handleFirestoreError(err, OperationType.WRITE, 'banners');
    }
  };

  return (
    <div className="space-y-6">
      <h2 className="font-serif text-3xl text-[#0F3A2B]">Promotional Banners</h2>

      <form onSubmit={handleSave} className="bg-white border border-[#E6E6E2] soft-card-shadow p-6 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <input
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Banner headline"
            className="h-10 px-3 bg-[#F7F7F5] border border-[#DCECE4] text-sm"
          />
          <input
            value={ctaLabel}
            onChange={(e) => setCtaLabel(e.target.value)}
            placeholder="Button label"
            className="h-10 px-3 bg-[#F7F7F5] border border-[#DCECE4] text-sm"
          />
        </div>
        <input
          value={subtitle}
          onChange={(e) => setSubtitle(e.target.value)}
          placeholder="Supporting subtitle"
          className="w-full h-10 px-3 bg-[#F7F7F5] border border-[#DCECE4] text-sm"
        />
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
          <input
            value={destinationUrl}
            onChange={(e) => setDestinationUrl(e.target.value)}
            placeholder="/products or https://..."
            className="h-10 px-3 bg-[#F7F7F5] border border-[#DCECE4] text-xs font-mono sm:col-span-2"
          />
          <select
            value={theme}
            onChange={(e) => setTheme(e.target.value as 'dark' | 'light' | 'editorial')}
            className="h-10 px-3 bg-[#F7F7F5] border border-[#DCECE4] text-xs"
          >
            <option value="dark">Photo Dark Scrim</option>
            <option value="editorial">Editorial Solid</option>
            <option value="light">Photo Light</option>
          </select>
          <input
            type="number"
            min={0}
            value={sortOrder}
            onChange={(e) => setSortOrder(e.target.value)}
            placeholder="Order"
            className="h-10 px-3 bg-[#F7F7F5] border border-[#DCECE4] text-xs font-mono"
          />
        </div>
        <div className="flex flex-col sm:flex-row gap-2">
          <input
            value={imageUrl}
            onChange={(e) => setImageUrl(e.target.value)}
            placeholder="Banner HTTPS image URL (leave blank for editorial theme)"
            className="flex-1 h-10 px-3 bg-[#F7F7F5] border border-[#DCECE4] text-xs"
          />
          <label className="inline-flex items-center justify-center gap-1.5 px-4 h-10 bg-[#E6F6EE] border border-[#DCECE4] text-xs font-medium cursor-pointer">
            <Upload className="w-3.5 h-3.5" />
            {uploading ? 'Uploading...' : 'Upload'}
            <input type="file" accept="image/*" onChange={handleUpload} className="hidden" />
          </label>
          <label className="inline-flex items-center gap-2 text-xs px-2">
            <input type="checkbox" checked={isActive} onChange={(e) => setIsActive(e.target.checked)} />
            Active
          </label>
        </div>
        <div className="flex gap-3">
          <button type="submit" className="px-5 py-2.5 bg-[#16A34A] hover:bg-[#15803D] text-white text-xs font-bold uppercase tracking-[0.05em] cursor-pointer transition-colors">
            {editingId ? 'Save Banner' : 'Add Banner'}
          </button>
          {editingId && (
            <button type="button" onClick={reset} className="px-4 py-2.5 border border-[#DCECE4] text-xs cursor-pointer">
              Cancel
            </button>
          )}
        </div>
      </form>

      <div className="space-y-4">
        {banners.map((b) => (
          <div key={b.id} className="bg-white border border-[#E6E6E2] soft-card-shadow p-4 flex flex-col sm:flex-row sm:items-center gap-4">
            <SmartImage
              src={b.imageUrl}
              alt={b.title}
              darkFallback
              className="w-full sm:w-44 h-24 object-cover bg-[#0F3A2B] shrink-0"
            />
            <div className="flex-1 min-w-0 space-y-1">
              <p className="text-sm font-semibold text-[#0F3A2B] truncate">{b.title}</p>
              <p className="text-xs text-[#5C7268] line-clamp-1">{b.subtitle}</p>
              <p className="text-[11px] font-mono text-[#5C7268]">
                Order {b.sortOrder} · {b.isActive ? 'Active' : 'Inactive'} · {b.destinationUrl}
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setEditingId(b.id);
                  setTitle(b.title);
                  setSubtitle(b.subtitle);
                  setImageUrl(b.imageUrl);
                  setCtaLabel(b.ctaLabel);
                  setDestinationUrl(b.destinationUrl);
                  setTheme(b.theme);
                  setSortOrder(String(b.sortOrder));
                  setIsActive(b.isActive);
                }}
                className="p-2 border border-[#DCECE4] hover:border-[#0F3A2B] cursor-pointer"
              >
                <Edit2 className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={async () => {
                  try {
                    await deleteDoc(doc(db, 'banners', b.id));
                    notify('Banner removed');
                  } catch (err) {
                    notify(mapFirestoreError(err, 'Could not delete banner.'), 'error');
                    handleFirestoreError(err, OperationType.DELETE, `banners/${b.id}`);
                  }
                }}
                className="p-2 border border-[#DCECE4] hover:border-[#9F3A2F] hover:text-[#9F3A2F] cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
