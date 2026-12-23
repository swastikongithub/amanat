import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { useMe } from '../lib/session.js'

// A third value: only while ratings and reviews are switched on.
const GROUPS = [
  ['nav.find', [['/pgs', 'foot.all'], ['/compare', 'nav.compare'], ['/pgs/new', 'foot.add']]],
  ['foot.yours', [['/me/start', 'foot.start'], ['/me', 'nav.deposit'], ['/me/reviews', 'reviews.write', true]]],
  ['foot.owners', [['/owners', 'foot.claim'], ['/how', 'foot.ratings']]],
  ['foot.site', [['/help', 'foot.help'], ['/privacy', 'foot.legal']]],
]

export function Footer() {
  const { t } = useTranslation()
  const { data: me } = useMe()
  return (
    <footer className="border-t border-line">
      <div className="w pt-10 pb-8">
        <div className="foot">
          {GROUPS.map(([title, links]) => (
            <div key={title}>
              <h2 className="h">{t(title)}</h2>
              {links.filter(([, , ratings]) => !ratings || me?.ratings).map(([to, key]) => <Link key={key} className="lnk" to={to}>{t(key)}</Link>)}
            </div>
          ))}
        </div>
      </div>
    </footer>
  )
}
