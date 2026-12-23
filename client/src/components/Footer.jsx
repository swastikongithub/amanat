import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'

const GROUPS = [
  ['nav.find', [['/pgs', 'foot.all'], ['/compare', 'nav.compare'], ['/pgs/new', 'foot.add']]],
  ['foot.yours', [['/me/start', 'foot.start'], ['/me', 'nav.deposit']]],
  ['foot.owners', [['/how', 'foot.ratings']]],
  ['Amanat', [['/help', 'foot.help'], ['/privacy', 'foot.legal']]],
]

export function Footer() {
  const { t } = useTranslation()
  return (
    <footer className="border-t border-line">
      <div className="w pt-10 pb-8">
        <div className="foot">
          {GROUPS.map(([title, links]) => (
            <div key={title}>
              <h2 className="h">{t(title)}</h2>
              {links.map(([to, key]) => <Link key={key} className="lnk" to={to}>{t(key)}</Link>)}
            </div>
          ))}
        </div>
      </div>
    </footer>
  )
}
