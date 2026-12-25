import { useTranslation } from 'react-i18next'
import logo from './google-g.png'
import { Button } from './Button.jsx'

// The logo comes before the step that shows it.
new Image().src = logo

// Google decides how this button looks: these words, its own logo on white, white, a line of its grey inside, and nothing stretched.
// developers.google.com/identity/branding-guidelines, read on 25 December 2026. The logo is cut out of its official files and not changed.
export function GoogleButton(button) {
  const { t } = useTranslation()
  return <Button className="btn google" {...button}><img src={logo} alt="" width="24" height="24" />{t('signin.google')}</Button>
}
