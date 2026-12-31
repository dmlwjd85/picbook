import { senseAttrs } from '../school/rarity'
import { createPortal } from 'react-dom'
import { palette } from '../malbitFeed'
import type { Discovery } from '../lib/discoveries'

export function DiscoveryNotice({ items, dialog }: { items: Discovery[]; dialog?: HTMLDialogElement }) {
  const groups = [9, 10].map(grade => ({ grade, sounds: items.filter(item => item.grade === grade) }))
  const flash = (
    <div className="discovery-notice" role="status" key={items.map(i => i.key).join()}>
      <span style={{ color: palette[items[0].grade - 1] }}>
        {groups.map(({ grade, sounds }) => sounds.length > 0 && (
          <strong key={grade} style={{ color: palette[grade - 1] }}>
            {grade === 10 ? '금빛' : '은빛'} {sounds.map((item, index) =>
              <span key={item.key}>{index ? '·' : ''}<span {...senseAttrs(item.key, item.grade)}>{item.ch}</span></span>
            )}{' '}
          </strong>
        ))}
        발견!
      </span>
    </div>
  )
  return dialog?.open ? createPortal(flash, dialog) : flash
}
