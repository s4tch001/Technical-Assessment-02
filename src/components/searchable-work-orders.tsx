'use client'

import Link from 'next/link'
import { useMemo, useState } from 'react'
import { LocalScheduleDisplay } from '@/components/schedule-time'

type WorkOrderRow = {
  id: string
  title: string
  status: string
  scheduled_date: string | null
  customers: { name: string } | null
  properties: { address: string } | null
  profiles: { full_name: string } | null
}

export function SearchableWorkOrders({ orders }: { orders: WorkOrderRow[] }) {
  const [query, setQuery] = useState('')
  const filteredOrders = useMemo(() => {
    const needle = query.trim().toLocaleLowerCase()
    if (!needle) return orders
    return orders.filter((order) => {
      const dateTerms = order.scheduled_date
        ? [order.scheduled_date, new Date(order.scheduled_date).toLocaleString(), new Date(order.scheduled_date).toLocaleDateString()]
        : ['unscheduled']
      const searchable = [
        order.title,
        order.customers?.name,
        order.properties?.address,
        order.profiles?.full_name ?? 'Unassigned',
        order.status,
        ...dateTerms,
      ]
        .filter(Boolean)
        .join(' ')
        .toLocaleLowerCase()
      return searchable.includes(needle)
    })
  }, [orders, query])

  return (
    <>
      <label style={{ display: 'block', maxWidth: 520, marginBottom: 16 }}>
        Search work orders
        <input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Title, customer, property, technician, schedule, or status"
          aria-label="Search work orders by title, customer, property, technician, schedule, or status"
        />
      </label>
      <div aria-live="polite" className="muted" style={{ fontSize: 13, marginBottom: 8 }}>
        {query ? `${filteredOrders.length} matching work order${filteredOrders.length === 1 ? '' : 's'}` : `${orders.length} work order${orders.length === 1 ? '' : 's'}`}
      </div>
      {filteredOrders.length ? (
        <div style={{ overflowX: 'auto' }}>
          <table>
            <thead>
              <tr>
                <th>Work order</th>
                <th>Customer / property</th>
                <th>Technician</th>
                <th>Schedule</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {filteredOrders.map((order) => (
                <tr key={order.id}>
                  <td><Link href={`/work-orders/${order.id}`}>{order.title}</Link></td>
                  <td>
                    {order.customers?.name ?? '—'}
                    <div className="muted">{order.properties?.address ?? '—'}</div>
                  </td>
                  <td>{order.profiles?.full_name ?? 'Unassigned'}</td>
                  <td>{order.scheduled_date ? <LocalScheduleDisplay value={order.scheduled_date} /> : 'Unscheduled'}</td>
                  <td>{order.status}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="muted">{query ? 'No work orders match your search.' : 'No work orders found.'}</p>
      )}
    </>
  )
}
