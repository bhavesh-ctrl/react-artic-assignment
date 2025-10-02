import React, { useEffect, useState, useRef } from 'react'
import { DataTable } from 'primereact/datatable'
import { Column } from 'primereact/column'
import { Paginator } from 'primereact/paginator'
import { Checkbox } from 'primereact/checkbox'
import './arttable.css'

type Artwork = {
  id: number
  title: string
  place_of_origin: string
  artist_display?: string
  date_start?: number | string
  date_end?: number | string
}

const PAGE_SIZE = 12

export default function ArtTable() {
  const [rows, setRows] = useState<Artwork[]>([])
  const [page, setPage] = useState(1)
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(false)
  const [selectedIds, setSelectedIds] = useState<Set<number>>(() => {
    try {
      const raw = localStorage.getItem('selectedIds')
      return raw ? new Set(JSON.parse(raw)) : new Set()
    } catch {
      return new Set()
    }
  })
  const [rowInput, setRowInput] = useState<number | null>(null)

  const [popupVisible, setPopupVisible] = useState(false)
  const [popupPosition, setPopupPosition] = useState<{ x: number, y: number } | null>(null)
  const popupRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    fetchPage(page)
  }, [page])

  useEffect(() => {
    localStorage.setItem('selectedIds', JSON.stringify(Array.from(selectedIds)))
  }, [selectedIds])

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (popupRef.current && !popupRef.current.contains(e.target as Node)) {
        setPopupVisible(false)
      }
    }
    document.addEventListener("mousedown", handleClickOutside)
    return () => document.removeEventListener("mousedown", handleClickOutside)
  }, [])

  async function fetchPage(p: number) {
    setLoading(true)
    try {
      const resp = await fetch(`https://api.artic.edu/api/v1/artworks?page=${p}&limit=${PAGE_SIZE}`)
      const data = await resp.json()
      const items = data.data.map((it: any) => ({
        id: it.id,
        title: it.title,
        place_of_origin: it.place_of_origin,
        artist_display: it.artist_display,
        date_start: it.date_start || "N/A",
        date_end: it.date_end || "N/A",
      }))
      setRows(items)
      setTotal(data.pagination?.total || 0)
    } catch (err) {
      console.error(err)
    } finally {
      setLoading(false)
    }
  }

  function toggleRowSelection(id: number, checked?: boolean) {
    setSelectedIds(prev => {
      const next = new Set(prev)
      const isChecked = typeof checked === 'boolean' ? checked : !next.has(id)
      if (isChecked) next.add(id)
      else next.delete(id)
      return next
    })
  }

  async function handlePopupSubmit() {
    if (rowInput && rowInput > 0) {
      const totalToSelect = rowInput;
      const pagesNeeded = Math.ceil(totalToSelect / PAGE_SIZE);
      let allRows: Artwork[] = [];

      for (let p = 1; p <= pagesNeeded; p++) {
        const resp = await fetch(`https://api.artic.edu/api/v1/artworks?page=${p}&limit=${PAGE_SIZE}`);
        const data = await resp.json();
        const items = data.data.map((it: any) => ({
          id: it.id,
          title: it.title,
          place_of_origin: it.place_of_origin,
          artist_display: it.artist_display,
          date_start: it.date_start || "N/A",
          date_end: it.date_end || "N/A",
        }));
        allRows = allRows.concat(items);
      }

      const idsToSelect = allRows.slice(0, totalToSelect).map(r => r.id);

      setSelectedIds(prev => {
        const next = new Set(prev);
        idsToSelect.forEach(id => next.add(id));
        return next;
      });
    }
    setPopupVisible(false);
    setRowInput(null);
  }

  const tickTemplate = () => null;

  return (
    <div className="container" style={{ position: 'relative' }}>
      <div className="table-card">
        <DataTable value={rows} responsiveLayout="scroll" loading={loading} emptyMessage="No artworks">

          <Column
            header={
              <Checkbox
                checked={rows.length > 0 && rows.every(row => selectedIds.has(row.id))}
                onChange={(e) => {
                  const allSelected = rows.every(row => selectedIds.has(row.id))
                  setSelectedIds(prev => {
                    const next = new Set(prev)
                    if (allSelected) {
                      rows.forEach(r => next.delete(r.id))
                    } else {
                      rows.forEach(r => next.add(r.id))
                    }
                    return next
                  })
                }}
              />
            }
            headerStyle={{ width: '3rem', textAlign: 'center' }}
            body={(row: Artwork) => (
              <Checkbox
                checked={selectedIds.has(row.id)}
                onChange={(e) => toggleRowSelection(row.id, e.checked)}
              />
            )}
          />

          <Column
            body={tickTemplate}
            header={
              <span
                style={{ cursor: "pointer", display: "inline-flex", alignItems: "center" }}
                onClick={(e) => {
                  const rect = (e.currentTarget as HTMLElement).getBoundingClientRect()
                  setPopupPosition({ x: rect.left, y: rect.bottom })
                  setPopupVisible(true)
                }}
              >
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  viewBox="0 0 640 640"
                  width="30"
                  height="30"
                >
                  <path d="M297.4 470.6C309.9 483.1 330.2 483.1 342.7 470.6L534.7 278.6C547.2 266.1 547.2 245.8 534.7 233.3C522.2 220.8 501.9 220.8 489.4 233.3L320 402.7L150.6 233.4C138.1 220.9 117.8 220.9 105.3 233.4C92.8 245.9 92.8 266.2 105.3 278.7L297.3 470.7z" />
                </svg>
              </span>
            }
            style={{ width: '5rem', textAlign: "center" }}
          />

          <Column field="title" header="Title" />
          <Column field="place_of_origin" header="Place of Origin" />
          <Column field="artist_display" header="Artist Display" />
          <Column field="date_start" header="Date Start" />
          <Column field="date_end" header="Date End" />

        </DataTable>

        <Paginator
          first={(page - 1) * PAGE_SIZE}
          rows={PAGE_SIZE}
          totalRecords={Math.min(total, PAGE_SIZE * 8)}
          onPageChange={(e) => setPage(e.page + 1)}
          template="FirstPageLink PrevPageLink PageLinks NextPageLink LastPageLink"
        />

        {popupVisible && popupPosition && (
          <div
            ref={popupRef}
            style={{
              position: 'absolute',
              top: popupPosition.y + 1,
              left: popupPosition.x,
              background: 'white',
              border: '2px solid #918c8cff',
              padding: '20px',
              borderRadius: '8px',
              zIndex: 1000,
              display: 'flex',
              flexDirection: 'column',
              gap: '35px'
            }}
          >
            <input
              type="number"
              placeholder="Select rows..."
              onChange={(e) => setRowInput(Number(e.target.value))}
            />
            <button onClick={handlePopupSubmit}>Submit</button>
          </div>
        )}

      </div>
    </div>
  )
}
