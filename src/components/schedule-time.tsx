'use client'

import { useEffect, useState } from 'react'

function toLocalInputValue(iso: string) {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  const pad = (value: number) => String(value).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`
}

export function ScheduleTimeField({ initialValue = '' }: { initialValue?: string }) {
  const [localValue, setLocalValue] = useState('')
  const [utcValue, setUtcValue] = useState('')

  useEffect(() => {
    if (!initialValue) return
    const local = toLocalInputValue(initialValue)
    setLocalValue(local)
    setUtcValue(new Date(local).toISOString())
  }, [initialValue])

  function update(value: string) {
    setLocalValue(value)
    setUtcValue(value ? new Date(value).toISOString() : '')
  }

  return (
    <>
      <input
        type="datetime-local"
        value={localValue}
        onChange={(event) => update(event.target.value)}
      />
      <input type="hidden" name="scheduled_date" value={utcValue} />
    </>
  )
}

export function LocalScheduleDisplay({ value }: { value: string | null }) {
  const [display, setDisplay] = useState('—')
  useEffect(() => {
    if (!value) {
      setDisplay('Unscheduled')
      return
    }
    const date = new Date(value)
    setDisplay(Number.isNaN(date.getTime()) ? '—' : date.toLocaleString())
  }, [value])
  return <>{display}</>
}

export function LocalDateTimeDisplay({ value }: { value: string }) {
  const [display, setDisplay] = useState('')
  useEffect(() => {
    const date = new Date(value)
    setDisplay(Number.isNaN(date.getTime()) ? '—' : date.toLocaleString())
  }, [value])
  return <time dateTime={value}>{display}</time>
}
