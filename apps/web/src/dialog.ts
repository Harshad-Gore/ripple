import type { PointerEvent } from 'react'

export function onBackdrop(event: PointerEvent<HTMLDialogElement>) {
  if (event.target !== event.currentTarget || event.button !== 0) return false
  const { left, right, top, bottom } = event.currentTarget.getBoundingClientRect()
  return event.clientX < left || event.clientX > right || event.clientY < top || event.clientY > bottom
}
