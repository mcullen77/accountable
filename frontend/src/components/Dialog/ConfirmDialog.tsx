import { useState } from 'react'

import { messageOf } from '@/api/client'
import { Button } from '@/components/Button/Button'
import { Dialog, DialogButtons, Problem } from './Dialog'

interface Props {
  title: string
  description: string
  action: string
  /** False while the description is still being worked out */
  ready?: boolean
  onConfirm: () => Promise<unknown>
  onClose: () => void
}

/** Asks before deleting. Cancel comes first, so it has the focus. */
export function ConfirmDialog({ title, description, action, ready = true, onConfirm, onClose }: Props) {
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState('')
  const confirm = async () => {
    setBusy(true)
    setProblem('')
    try {
      await onConfirm()
      onClose()
    } catch (error) {
      setProblem(messageOf(error))
      setBusy(false)
    }
  }
  return (
    <Dialog title={title} description={description} onClose={onClose}>
      {problem && <Problem>{problem}</Problem>}
      <DialogButtons>
        <Button onClick={onClose}>Cancel</Button>
        <Button look="danger" disabled={!ready || busy} onClick={() => void confirm()}>
          {action}
        </Button>
      </DialogButtons>
    </Dialog>
  )
}
