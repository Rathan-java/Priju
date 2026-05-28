import Image from 'next/image';
import { fetchProducts } from '@/lib/api';

export const revalidate = 30; // refetch at most every 30s on the server

export default async function Home() {
  let products = [];
  let error = null;
  try {
    const data = await fetchProducts();
    products = data.products || [];
  } catch (err) {
    error = err.message;
  }

  return (
    <div>
      <h1 className="text-3xl font-semibold text-priju-700 mb-2">New Arrivals</h1>
      <p className="text-priju-700/70 mb-8">The latest from Priju Fancy.</p>

      {error && (
        <div className="rounded-lg border border-red-300 bg-red-50 text-red-700 px-4 py-3 mb-6">
          Couldn’t load products: {error}
        </div>
      )}

      {!error && products.length === 0 && (
        <div className="rounded-lg border border-priju-100 bg-white px-6 py-10 text-center text-priju-700/70">
          No products yet — check back soon!
        </div>
      )}

      <ul className="grid gap-6 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3">
        {products.map((p) => (
          <li
            key={p.id}
            className="bg-white rounded-xl shadow-sm overflow-hidden ring-1 ring-priju-100"
          >
            <div className="relative aspect-square bg-priju-50">
              <Image
                src={p.image_url}
                alt={p.name}
                fill
                sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                className="object-cover"
              />
            </div>
            <div className="p-4">
              <h2 className="font-semibold text-lg text-priju-700">{p.name}</h2>
              {p.description && (
                <p className="text-sm text-priju-700/80 mt-1 whitespace-pre-line">
                  {p.description}
                </p>
              )}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
