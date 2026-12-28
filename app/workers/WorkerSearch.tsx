'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { SA_TOWNS } from '@/components/AreaSelect'
import SearchableSelect from '@/components/SearchableSelect'

export default function WorkerSearch({
  initialSkill,
  initialArea,
  initialSort,
  initialName,
  skills,
}: {
  initialSkill: string
  initialArea: string
  initialSort: string
  initialName: string
  skills: string[]
}) {
  const router = useRouter()
  const [skill, setSkill] = useState(initialSkill)
  const [area, setArea] = useState(initialArea)
  const [sort, setSort] = useState(initialSort)
  const [name, setName] = useState(initialName)
  // On phones only skill + area show; the rest sits behind "More filters" so workers are on the first screen.
  const [more, setMore] = useState(Boolean(initialSort || initialName))

  function go(next: { skill?: string; area?: string; sort?: string; name?: string } = {}) {
    const v = { skill, area, sort, name, ...next }
    const params = new URLSearchParams()
    if (v.skill) params.set('skill', v.skill)
    if (v.area) params.set('area', v.area)
    if (v.sort) params.set('sort', v.sort)
    if (v.name.trim()) params.set('name', v.name.trim())
    router.push(`/workers?${params.toString()}`)
  }

  function handleSearch(e: React.FormEvent) {
    e.preventDefault()
    go()
  }

  function handleClear() {
    setSkill('')
    setArea('')
    setSort('')
    setName('')
    router.push('/workers')
  }

  const hasFilters = skill || area || sort || name.trim()

  return (
    <form onSubmit={handleSearch} className="space-y-2.5">
      {/* Row 1: skill + area (+ sort on bigger screens). Picking one searches straight away. */}
      <div className="grid grid-cols-2 sm:flex sm:flex-row gap-2.5">
        <SearchableSelect
          options={skills}
          value={skill}
          onChange={v => { setSkill(v); go({ skill: v }) }}
          placeholder="All skills"
          className="flex-1 min-w-0"
          triggerClassName="w-full px-3 sm:px-4 py-2.5 border border-gray-200 rounded-xl text-sm bg-white focus:outline-none focus:ring-2 focus:ring-green-500"
        />

        <SearchableSelect
          options={SA_TOWNS}
          value={area}
          onChange={v => { setArea(v); go({ area: v }) }}
          placeholder="All areas"
          className="flex-1 min-w-0"
          triggerClassName="w-full px-3 sm:px-4 py-2.5 border border-gray-200 rounded-xl text-sm bg-white focus:outline-none focus:ring-2 focus:ring-green-500"
        />

        <select
          value={sort}
          onChange={e => { setSort(e.target.value); go({ sort: e.target.value }) }}
          className={`${more ? 'block' : 'hidden'} sm:block col-span-2 px-4 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-green-500 bg-white cursor-pointer`}
        >
          <option value="">Sort: Available first</option>
          <option value="rating">Sort: Highest rated</option>
        </select>
      </div>

      {!more && (
        <button type="button" onClick={() => setMore(true)} className="sm:hidden w-full text-xs font-semibold text-gray-500 py-1">
          More filters ▾
        </button>
      )}

      {/* Row 2: name search + buttons */}
      <div className={`${more ? 'flex' : 'hidden'} sm:flex flex-col sm:flex-row gap-3`}>
        <div className="relative flex-1">
          <svg className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>
          <input
            type="text"
            placeholder="Search by name..."
            value={name}
            onChange={e => setName(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-green-500"
          />
        </div>

        <button
          type="submit"
          className="bg-green-600 text-white px-6 py-2.5 rounded-xl text-sm font-semibold hover:bg-green-700 whitespace-nowrap"
        >
          Search
        </button>

        {hasFilters && (
          <button
            type="button"
            onClick={handleClear}
            className="px-4 py-2.5 rounded-xl text-sm font-medium text-gray-500 border border-gray-200 hover:bg-gray-50 whitespace-nowrap"
          >
            Clear all
          </button>
        )}
      </div>
    </form>
  )
}
