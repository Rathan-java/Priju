'use client';

import { useEffect, useState } from 'react';
import {
  fetchProducts,
  requestUploadUrl,
  uploadToPar,
  createProduct,
  deleteProduct,
} from '@/lib/api';

const TOKEN_KEY = 'priju_admin_token';

export default function AdminPage() {
  const [token, setToken] = useState('');
  const [authed, setAuthed] = useState(false);

  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState(null);

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [file, setFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [uploading, setUploading] = useState(false);

  useEffect(() => {
    const t = typeof window !== 'undefined' ? localStorage.getItem(TOKEN_KEY) : '';
    if (t) {
      setToken(t);
      setAuthed(true);
    }
  }, []);

  useEffect(() => {
    if (!authed) return;
    refresh();
  }, [authed]);

  useEffect(() => {
    if (!file) {
      setPreviewUrl('');
      return;
    }
    const url = URL.createObjectURL(file);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  async function refresh() {
    setLoading(true);
    setErr(null);
    try {
      const data = await fetchProducts();
      setProducts(data.products || []);
    } catch (e) {
      setErr(e.message);
    } finally {
      setLoading(false);
    }
  }

  function saveToken(e) {
    e.preventDefault();
    if (!token.trim()) return;
    localStorage.setItem(TOKEN_KEY, token.trim());
    setAuthed(true);
  }

  function logout() {
    localStorage.removeItem(TOKEN_KEY);
    setToken('');
    setAuthed(false);
    setProducts([]);
  }

  async function onSubmit(e) {
    e.preventDefault();
    if (!name.trim() || !file) {
      setErr('Name and image are required');
      return;
    }
    setUploading(true);
    setErr(null);
    try {
      const { uploadUrl, publicUrl, objectKey } = await requestUploadUrl(file.name, token);
      await uploadToPar(uploadUrl, file);
      await createProduct(
        {
          name: name.trim(),
          description: description.trim(),
          image_url: publicUrl,
          image_key: objectKey,
        },
        token,
      );
      setName('');
      setDescription('');
      setFile(null);
      await refresh();
    } catch (e) {
      setErr(e.message);
    } finally {
      setUploading(false);
    }
  }

  async function onDelete(id) {
    if (!confirm('Delete this product?')) return;
    try {
      await deleteProduct(id, token);
      await refresh();
    } catch (e) {
      setErr(e.message);
    }
  }

  if (!authed) {
    return (
      <div className="max-w-md mx-auto bg-white rounded-xl shadow-sm ring-1 ring-priju-100 p-6">
        <h1 className="text-xl font-semibold text-priju-700 mb-4">Admin sign-in</h1>
        <form onSubmit={saveToken} className="space-y-3">
          <label className="block text-sm font-medium text-priju-700">Admin token</label>
          <input
            type="password"
            value={token}
            onChange={(e) => setToken(e.target.value)}
            className="w-full border border-priju-100 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-priju-400"
            placeholder="paste ADMIN_TOKEN"
            autoFocus
          />
          <button
            type="submit"
            className="w-full bg-priju-600 hover:bg-priju-700 text-white font-medium rounded-lg px-4 py-2"
          >
            Continue
          </button>
          <p className="text-xs text-priju-700/60">
            The token is stored in your browser (localStorage). Anyone with this token can
            upload or delete products — keep it private.
          </p>
        </form>
      </div>
    );
  }

  return (
    <div className="space-y-10">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold text-priju-700">Admin</h1>
        <button onClick={logout} className="text-sm text-priju-700 underline">
          Sign out
        </button>
      </div>

      {err && (
        <div className="rounded-lg border border-red-300 bg-red-50 text-red-700 px-4 py-3">
          {err}
        </div>
      )}

      <section className="bg-white rounded-xl shadow-sm ring-1 ring-priju-100 p-6">
        <h2 className="font-semibold text-priju-700 mb-4">Add new arrival</h2>
        <form onSubmit={onSubmit} className="grid gap-4 md:grid-cols-2">
          <div className="space-y-3">
            <div>
              <label className="block text-sm font-medium text-priju-700">Name</label>
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="mt-1 w-full border border-priju-100 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-priju-400"
                placeholder="e.g. Silk Hair Clip"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-priju-700">Description</label>
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                rows={4}
                className="mt-1 w-full border border-priju-100 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-priju-400"
                placeholder="A short description shown under the photo"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-priju-700">Image</label>
              <input
                type="file"
                accept="image/*"
                onChange={(e) => setFile(e.target.files?.[0] || null)}
                className="mt-1 block w-full text-sm"
              />
            </div>
            <button
              type="submit"
              disabled={uploading}
              className="bg-priju-600 hover:bg-priju-700 disabled:opacity-60 text-white font-medium rounded-lg px-4 py-2"
            >
              {uploading ? 'Uploading…' : 'Add product'}
            </button>
          </div>
          <div className="flex items-center justify-center bg-priju-50 rounded-lg border border-dashed border-priju-100 min-h-[200px] p-4">
            {previewUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={previewUrl}
                alt="preview"
                className="max-h-72 object-contain rounded"
              />
            ) : (
              <span className="text-sm text-priju-700/60">Image preview</span>
            )}
          </div>
        </form>
      </section>

      <section>
        <div className="flex items-center justify-between mb-3">
          <h2 className="font-semibold text-priju-700">
            Current products {products.length > 0 && `(${products.length})`}
          </h2>
          <button onClick={refresh} className="text-sm text-priju-700 underline">
            Refresh
          </button>
        </div>
        {loading && <p className="text-sm text-priju-700/70">Loading…</p>}
        {!loading && products.length === 0 && (
          <p className="text-sm text-priju-700/70">No products yet.</p>
        )}
        <ul className="grid gap-4 grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
          {products.map((p) => (
            <li
              key={p.id}
              className="bg-white rounded-lg shadow-sm ring-1 ring-priju-100 overflow-hidden"
            >
              {/* Using <img> here so admin works even if next/image fails on a fresh image */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={p.image_url} alt={p.name} className="w-full aspect-square object-cover" />
              <div className="p-3">
                <div className="text-sm font-medium text-priju-700 truncate">{p.name}</div>
                <div className="text-xs text-priju-700/60">
                  {new Date(p.created_at).toLocaleString()}
                </div>
                <button
                  onClick={() => onDelete(p.id)}
                  className="mt-2 text-xs text-red-600 hover:text-red-700 underline"
                >
                  Delete
                </button>
              </div>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
