import { Link } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import { Layout } from '../components/Layout'

export function NotFoundPage() {
  return (
    <Layout>
      <div className="max-w-lg mx-auto px-4 py-24 text-center">
        <p className="text-xs font-semibold uppercase tracking-widest text-[#1F3B2E]">404</p>
        <h1 className="font-serif text-4xl font-semibold text-[#1C1917] mt-2">
          Sayfa Bulunamadı
        </h1>
        <p className="text-sm text-[#6E655E] mt-2">
          Aradığınız sayfa taşınmış veya kaldırılmış olabilir.
        </p>
        <Link
          to="/"
          className="inline-flex items-center gap-2 mt-6 px-6 py-3 rounded-full bg-[#1F3B2E] text-[#FAF8F5] text-sm font-semibold hover:bg-[#172C22]"
        >
          <ArrowLeft className="w-4 h-4" />
          Ana Sayfaya Dön
        </Link>
      </div>
    </Layout>
  )
}
