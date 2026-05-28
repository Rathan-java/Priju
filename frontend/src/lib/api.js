export const API_BASE = process.env.NEXT_PUBLIC_API_BASE_URL || '';

export async function fetchProducts() {
  const res = await fetch(`${API_BASE}/api/products`, { cache: 'no-store' });
  if (!res.ok) throw new Error(`failed to load products: ${res.status}`);
  return res.json();
}

export async function requestUploadUrl(filename, token) {
  const res = await fetch(`${API_BASE}/api/products/upload-url`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ filename }),
  });
  if (!res.ok) throw new Error(`upload-url failed: ${res.status}`);
  return res.json();
}

export async function uploadToPar(uploadUrl, file) {
  const res = await fetch(uploadUrl, {
    method: 'PUT',
    headers: { 'Content-Type': file.type || 'application/octet-stream' },
    body: file,
  });
  if (!res.ok) throw new Error(`object upload failed: ${res.status}`);
}

export async function createProduct({ name, description, image_url, image_key }, token) {
  const res = await fetch(`${API_BASE}/api/products`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ name, description, image_url, image_key }),
  });
  if (!res.ok) {
    const body = await res.text().catch(() => '');
    throw new Error(`create product failed: ${res.status} ${body}`);
  }
  return res.json();
}

export async function deleteProduct(id, token) {
  const res = await fetch(`${API_BASE}/api/products/${id}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) throw new Error(`delete failed: ${res.status}`);
  return res.json();
}
