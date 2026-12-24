import type { ReactElement } from 'react'

import type { StageId } from '@/api/types'
import { STAGE_IDS, STAGE_NAMES } from '@/lib/rules'
import { Menu } from './Menu'
import styles from './MoveMenu.module.css'

interface Props {
  trigger: ReactElement
  stage: StageId
  onMove: (stage: StageId) => void
}

/** The other stages a deal can move to. */
export const MoveMenu = ({ trigger, stage, onMove }: Props) => (
  <Menu
    trigger={trigger}
    items={STAGE_IDS.filter((id) => id !== stage).map((id) => ({
      key: id,
      label: <StageName stage={id} />,
      onSelect: () => onMove(id),
    }))}
  />
)

const StageName = ({ stage }: { stage: StageId }) => (
  <>
    <span className={styles.dot} data-stage={stage} />
    {STAGE_NAMES[stage]}
  </>
)
