'use client'

import { deleteWorkOrder } from '@/app/actions'

export function DeleteWorkOrder({ id }: { id: string }) {
  return (
    <form
      action={deleteWorkOrder}
      onSubmit={(event) => {
        if (!window.confirm('Delete this work order? This action cannot be undone.')) event.preventDefault()
      }}
    >
      <input type="hidden" name="id" value={id} />
      <button type="submit" style={{ background: '#b42318' }}>Delete work order</button>
    </form>
  )
}
