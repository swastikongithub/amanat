import { useTranslation } from 'react-i18next'
import { addDays, todayInIndia } from '../lib/days.js'
import { showDate } from '../lib/format.js'

// The year stands only with a day of another year. The longest day of this year keeps the place, so that nothing gets wider when one is chosen.
const DAY = { day: 'numeric', month: 'long' }
const LONGEST = '09-30'

// A date that is often today or yesterday: <Field as={Days} ... />. The third choice is the browser's own date field, with our words on it.
export function Days({ id, className, value, onChange, min, max, ...input }) {
  const { t } = useTranslation()
  const today = todayInIndia()
  const quick = [['today', today], ['yesterday', addDays(today, -1)]].filter(([, day]) => (!min || day >= min) && (!max || day <= max))
  const other = value && !quick.some(([, day]) => day === value)
  const year = today.slice(0, 4)
  return (
    <div className="choices" role="group" aria-labelledby={`${id}-label`}>
      {quick.map(([key, day]) => <button key={key} type="button" className="chip" aria-pressed={day === value} onClick={() => onChange({ target: { value: day } })}><span data-text={t(`common.${key}`)}>{t(`common.${key}`)}</span></button>)}
      <span className={other ? 'chip day on' : 'chip day'}>
        <span aria-hidden="true" data-text={showDate(`${year}-${LONGEST}`, DAY)}>{other ? showDate(value, value.startsWith(year) ? DAY : undefined) : t('common.otherDay')}</span>
        {/* A tap opens the calendar of a phone by itself. A mouse would have to find the small sign. */}
        <input id={id} type="date" min={min} max={max} value={value} onChange={onChange} onClick={(e) => e.nativeEvent.pointerType === 'mouse' && e.currentTarget.showPicker?.()} {...input} />
      </span>
    </div>
  )
}
