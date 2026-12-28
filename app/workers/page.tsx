import type { Metadata } from 'next'
import { supabaseAdmin as supabase } from '@/lib/supabase-admin'
import Link from 'next/link'
import { titleCase, tradePeople } from '@/lib/trade-slugs'
import WorkerSearch from './WorkerSearch'
import SearchTracker from '@/components/SearchTracker'
import Navbar from '@/components/Navbar'
import TradePattern from '@/components/TradePattern'

export const metadata: Metadata = {
  title: 'Find Local Workers Near You',
  description: 'Browse painters, plumbers, electricians, cleaners, gardeners and more in your area. Direct contact, no agency fees. No middlemen.',
  alternates: { canonical: '/workers' },
}

const SKILLS = [
  '4x4 Accessories', 'Air Conditioning', 'Au Pair', 'Baking & Catering', 'Bathroom Renovation', 'Blinds & Curtains', 'Brick Layer',
  'Carpenter', 'CCTV & Intercom', 'Ceiling', 'Cleaner', 'Domestic Worker',
  'Drain Cleaning', 'Electrician', 'Flooring', 'Gardener', 'Handyman',
  'Garage Door Specialist', 'Glass Specialist', 'IT Specialist', 'Kitchen Installer', 'Landscaping', 'LPG Gas Installer', 'Mechanic', 'Moving & Transport', 'Nails & Beauty', 'Painter',
  'Panel Beater', 'Paving', 'Pest Control', 'Photography', 'Plastering', 'Plumber', 'Pool & Spa',
  'Roofing', 'Rubble Removal', 'Security', 'Solar Installation', 'T-Shirt Printing',
  'Tiler', 'Tree Felling', 'Waterproofing', 'Wedding Venues', 'Welding',
]

const RANK = ['Primary', 'Secondary', 'Tertiary']

// When a trade has nobody yet, point people at the closest trades instead of a dead end.
const RELATED: Record<string, string[]> = {
  Landscaping: ['Gardener', 'Tree Felling', 'Paving'],
  Gardener: ['Landscaping', 'Tree Felling', 'Handyman'],
  'Tree Felling': ['Gardener', 'Landscaping'],
  Paving: ['Brick Layer', 'Landscaping', 'Handyman'],
  'Brick Layer': ['Plastering', 'Paving', 'Handyman'],
  Roofing: ['Waterproofing', 'Ceiling', 'Handyman'],
  Ceiling: ['Plastering', 'Handyman', 'Roofing'],
  'Drain Cleaning': ['Plumber', 'Handyman'],
  'Glass Specialist': ['Handyman', 'Kitchen Installer'],
  Welding: ['Handyman', 'Security', 'Garage Door Specialist'],
  'Pest Control': ['Cleaner', 'Domestic Worker'],
  'Rubble Removal': ['Moving & Transport', 'Handyman'],
  '4x4 Accessories': ['Mechanic', 'Panel Beater'],
  'Wedding Venues': ['Baking & Catering', 'Photography'],
  Flooring: ['Tiler', 'Carpenter'],
  Plumber: ['Handyman', 'Drain Cleaning'],
  Electrician: ['Handyman', 'Solar Installation'],
}
const SUPPORT_WA = '27621317657'

async function getSuggestions(skill?: string, area?: string) {
  const out: { label: string; href: string; count: number }[] = []
  const { data } = await supabase.from('workers').select('skills, city, service_areas').eq('is_active', true).not('photo_url', 'is', null)
  const all = (data ?? []) as { skills: string[]; city: string; service_areas: string[] | null }[]
  const inArea = (w: (typeof all)[number]) => !area || (w.city ?? '').toLowerCase().includes(area.toLowerCase()) || (w.service_areas ?? []).includes(area)
  if (skill && area) {
    const n = all.filter(w => w.skills?.includes(skill)).length
    if (n) out.push({ label: `${titleCase(tradePeople(skill))} in other areas`, href: `/workers?skill=${encodeURIComponent(skill)}`, count: n })
  }
  for (const r of skill ? (RELATED[skill] ?? ['Handyman']) : []) {
    const n = all.filter(w => w.skills?.includes(r) && inArea(w)).length
    if (n) out.push({ label: titleCase(tradePeople(r)) + (area ? ` in ${area}` : ''), href: `/workers?skill=${encodeURIComponent(r)}${area ? `&area=${encodeURIComponent(area)}` : ''}`, count: n })
  }
  if (!skill && area) out.push({ label: 'Everyone, all areas', href: '/workers', count: all.length })
  return out.slice(0, 4)
}

type Worker = {
  id: string
  name: string
  bio: string
  skills: string[]
  city: string
  area: string
  photo_url: string | null
  banner_url: string | null
  available_now: boolean
  avg_rating: number
  review_count: number
  languages: string[] | null
  own_transport: boolean
  service_areas: string[] | null
  work_photos: string[] | null
  created_at: string
}

function shuffleArr<T>(arr: T[]): T[] {
  const a = [...arr]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

function completenessScore(w: Worker): number {
  const daysSinceJoined = (Date.now() - new Date(w.created_at).getTime()) / 86400000
  return (
    (w.photo_url ? 3 : 0) +
    (w.bio ? 2 : 0) +
    (w.work_photos?.length ? 2 : 0) +
    (w.review_count > 0 ? 3 : 0) +
    (w.own_transport ? 1 : 0) +
    (daysSinceJoined < 7 ? 5 : 0)
  )
}

async function getWorkers(skill?: string, area?: string, sort?: string, name?: string) {
  function applyFilters(q: any) {
    if (skill) q = q.contains('skills', [skill])
    if (area) q = q.or(`city.ilike.%${area}%,service_areas.cs.{${area}}`)
    if (name) q = q.ilike('name', `%${name}%`)
    return q
  }

  let { data, error } = await applyFilters(
    supabase
      .from('workers')
      .select(`id, name, bio, skills, city, area, photo_url, banner_url, available_now, languages, own_transport, service_areas, work_photos, created_at, reviews(rating)`)
      .eq('is_active', true)
      .not('photo_url', 'is', null)
  )

  if (error || !data) {
    const fallback = await applyFilters(
      supabase
        .from('workers')
        .select(`id, name, bio, skills, city, area, photo_url, banner_url, available_now, created_at, reviews(rating)`)
        .eq('is_active', true)
        .not('photo_url', 'is', null)
    )
    if (fallback.error || !fallback.data) return []
    data = fallback.data
  }

  const workers = data.map((w: any) => ({
    ...w,
    avg_rating: w.reviews?.length
      ? Math.round((w.reviews.reduce((s: number, r: any) => s + r.rating, 0) / w.reviews.length) * 10) / 10
      : 0,
    review_count: w.reviews?.length ?? 0,
  })) as Worker[]

  if (sort === 'rating') return workers.sort((a, b) => b.avg_rating - a.avg_rating)

  const byScore = (a: Worker, b: Worker) => completenessScore(b) - completenessScore(a)
  return shuffleArr(workers.sort(byScore))
}

export default async function WorkersPage({
  searchParams,
}: {
  searchParams: Promise<{ skill?: string; area?: string; sort?: string; name?: string }>
}) {
  const { skill, area, sort, name } = await searchParams
  const workers = await getWorkers(skill, area, sort, name)
  const suggestions = workers.length === 0 ? await getSuggestions(skill, area) : []
  const askText = `Hi We Got Someone, I'm looking for ${skill ? `a ${skill.toLowerCase()}` : 'someone'}${area ? ` in ${area}` : ''}. Can you help?`

  return (
    <div className="relative min-h-screen bg-gray-50">
      <TradePattern />
      <Navbar variant="public" />
      <SearchTracker trade={skill} area={area} results={workers.length} />

      <div className="relative max-w-5xl mx-auto w-full px-4 sm:px-6 py-5 sm:py-10">
        <div className="mb-3 sm:mb-6">
          <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 mb-1">
            {skill && area ? `${titleCase(tradePeople(skill))} in ${area}` : skill ? titleCase(tradePeople(skill)) : area ? `Workers in ${area}` : 'Find a Worker'}
          </h1>
          {workers.length > 0 && (
            <p className="text-gray-500 text-sm">{workers.length} worker{workers.length !== 1 ? 's' : ''} found</p>
          )}
        </div>

        <div className="bg-white rounded-2xl border border-gray-200 p-3 sm:p-4 mb-4 sm:mb-6">
          <WorkerSearch initialSkill={skill ?? ''} initialArea={area ?? ''} initialSort={sort ?? ''} initialName={name ?? ''} skills={SKILLS} />
        </div>

        {workers.length === 0 ? (
          <div className="text-center py-10 sm:py-16">
            <p className="text-lg font-semibold text-gray-800 mb-1">
              {skill ? `No ${tradePeople(skill).toLowerCase()} listed${area ? ` in ${area}` : ''} yet` : 'No workers found'}
            </p>
            <p className="text-gray-500 text-sm mb-6">But we can still help you find someone.</p>
            {suggestions.length > 0 && (
              <div className="max-w-sm mx-auto space-y-2.5 mb-6">
                {suggestions.map(sg => (
                  <Link key={sg.href} href={sg.href} className="flex items-center justify-between bg-white border border-gray-200 rounded-xl px-4 py-3 hover:border-green-400">
                    <span className="font-semibold text-gray-800 text-sm">{sg.label}</span>
                    <span className="text-xs font-bold text-green-600">{sg.count} available →</span>
                  </Link>
                ))}
              </div>
            )}
            <a
              href={`https://wa.me/${SUPPORT_WA}?text=${encodeURIComponent(askText)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 bg-green-600 text-white font-semibold px-5 py-3 rounded-xl hover:bg-green-700"
            >
              WhatsApp us, we&apos;ll find someone
            </a>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {workers.map(worker => {
              const areas = worker.service_areas?.length ? worker.service_areas : [worker.city]
              return (
                <Link
                  key={worker.id}
                  href={`/workers/${worker.id}`}
                  className="bg-white border border-gray-200 rounded-2xl overflow-hidden shadow-sm hover:shadow-md hover:border-green-300 transition-all group flex flex-col"
                >
                  {/* Banner */}
                  {worker.banner_url ? (
                    <div className="w-full h-24 bg-gray-100 overflow-hidden">
                      <img src={worker.banner_url} alt="" className="w-full h-full object-cover" />
                    </div>
                  ) : null}

                  {/* Card top: photo centered */}
                  <div className="relative pt-6 pb-4 px-4 text-center border-b border-gray-100 bg-gray-50">
                    <div className="relative inline-block mb-2">
                      <div className="w-20 h-20 rounded-full bg-gray-200 overflow-hidden shadow-sm mx-auto">
                        {worker.photo_url ? (
                          <img src={worker.photo_url} alt={worker.name} className="w-full h-full object-cover" />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-gray-400 text-2xl font-bold">
                            {worker.name[0]}
                          </div>
                        )}
                      </div>
                    </div>
                    <p className="font-bold text-gray-900 text-base leading-snug mb-0.5">{worker.name}</p>
                    {areas.length > 0 && (
                      <p className="text-xs text-gray-400">
                        {areas.slice(0, 2).join(' · ')}{areas.length > 2 ? ` +${areas.length - 2}` : ''}
                      </p>
                    )}
                  </div>

                  <div className="p-4 flex flex-col flex-1">
                    {/* Skills */}
                    <div className="flex flex-col gap-1.5 mb-3 bg-gray-50 rounded-xl px-3 py-2.5">
                      {worker.skills.slice(0, 3).map((s, i) => (
                        <div key={s} className="flex items-center gap-2">
                          <span className="text-xs font-bold text-green-600 w-16 flex-shrink-0">{RANK[i]}</span>
                          <span className="text-sm font-medium text-gray-800">{s}</span>
                        </div>
                      ))}
                    </div>

                    {/* Languages */}
                    {worker.languages && worker.languages.length > 0 && (
                      <p className="text-xs text-gray-400 mb-3">
                        Speaks: <span className="text-gray-600">{worker.languages.slice(0, 3).join(', ')}{worker.languages.length > 3 ? ` +${worker.languages.length - 3}` : ''}</span>
                      </p>
                    )}

                    {/* Bio */}
                    {worker.bio && (
                      <p className="text-xs text-gray-500 line-clamp-2 leading-relaxed flex-1 mb-3">{worker.bio}</p>
                    )}

                    {/* Footer */}
                    <div className="flex items-center justify-between pt-3 border-t border-gray-100 mt-auto">
                      {worker.avg_rating > 0 ? (
                        <div className="flex items-center gap-1">
                          <span className="text-yellow-400 text-sm">★</span>
                          <span className="text-sm font-bold text-gray-900">{worker.avg_rating}</span>
                          <span className="text-xs text-gray-400">({worker.review_count})</span>
                        </div>
                      ) : (
                        <span className="text-xs text-gray-400">No reviews yet</span>
                      )}
                      <span className="text-xs font-bold text-green-600 group-hover:underline flex items-center gap-1">
                        View profile
                        <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M9 5l7 7-7 7" />
                        </svg>
                      </span>
                    </div>
                  </div>
                </Link>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}
