import { Toaster, toast } from 'sonner'

const LOOK = { background: '#073b4c', color: '#fff', border: 0, font: 'inherit' }

/** Short messages at the foot of the screen. */
export const notify = {
  success: (message: string) => void toast.success(message),
  error: (message: string) => void toast.error(message),
}

/** Where the messages appear. Goes once, around the whole app. */
export const Notifications = () => <Toaster position="bottom-center" toastOptions={{ style: LOOK }} />
