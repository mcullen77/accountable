// The icon library, used only through this file.
import { createLucideIcon } from 'lucide-react'

export {
  ArrowRight,
  Check,
  ChevronDown,
  ChevronsUpDown,
  CircleAlert,
  Clock,
  Ellipsis,
  GripVertical,
  LayoutDashboard,
  type LucideIcon as Icon,
  Mail,
  Pencil,
  Phone,
  Plus,
  Trash2,
  TriangleAlert,
  X,
} from 'lucide-react'

/** Sizes in pixels, by where the icon goes. */
export const ICON_SIZE = { tiny: 12, badge: 13, note: 14, inline: 15, row: 16, button: 18 } as const

const icon = (name: string, ...paths: string[]) =>
  createLucideIcon(
    name,
    paths.map((d) => ['path', { d, key: d }]),
  )

/** Icons drawn for the chosen mockup, where lucide's own look different. */
export const PipelineIcon = icon('pipeline', 'M4 4h4v16H4z', 'M10 4h4v10h-4z', 'M16 4h4v13h-4z')
export const DealsIcon = icon('deals', 'M12 2v20', 'M17 6H9.5a3 3 0 0 0 0 6h5a3 3 0 0 1 0 6H6')
export const OrganizationsIcon = icon(
  'organizations',
  'M5 21V4h9v17',
  'M14 9h5v12',
  'M3 21h18',
  'M8 8h3',
  'M8 12h3',
  'M8 16h3',
)
export const ContactsIcon = icon(
  'contacts',
  'M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z',
  'M2 21a7 7 0 0 1 14 0',
  'M16 3.5a4 4 0 0 1 0 7',
  'M18 14a7 7 0 0 1 4 7',
)
export const NoteIcon = icon('note', 'M5 3h10l4 4v14H5z', 'M9 11h6', 'M9 15h6')
export const SearchIcon = icon('search', 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14z', 'M21 21l-5-5')
