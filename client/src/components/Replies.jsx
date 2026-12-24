import { useTranslation } from 'react-i18next'
import { inr, showDate, showDay } from '../lib/format.js'

// What an owner answered about a case, for the owner, the student and the checkers.
export function Replies({ replies, children }) {
  const { t } = useTranslation()
  return (
    <ul className="grid gap-3">
      {replies.map((r, i) => (
        <li key={i} className="note">
          <p className="font-semibold">{r.kind === 'returned' ? t('replies.returned', { amount: inr(r.amount), date: showDate(r.on) }) : t(`replies.${r.kind}`)}</p>
          {r.text && <p className="mt-1 whitespace-pre-line wrap-anywhere">{r.text}</p>}
          <p className="s mt-1">{showDay(r.at)}{r.appeal && `. ${t('replies.appeal')}`}{r.file && `. ${t('replies.file')}`}</p>
          {children?.(r)}
        </li>
      ))}
    </ul>
  )
}
