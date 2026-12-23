import { useTranslation } from 'react-i18next'
import { inr } from '../lib/format.js'
import { Field } from './Field.jsx'

export const AREAS = ['Law Gate', 'Green Valley']
const COSTS = [8000, 9000]

export function Filters({ value, name, onName, onChange }) {
  const { t } = useTranslation()
  const pick = (key) => (e) => onChange({ [key]: e.target.value })
  return (
    <search className="find mt-6 border border-line-2">
      <Field label={t('find.name')} type="search" enterKeyHint="search" maxLength={100} placeholder={t('find.anyName')} value={name} onChange={(e) => onName(e.target.value)} />
      <Field label={t('find.area')} as="select" value={value.area} onChange={pick('area')} options={[['', t('find.bothAreas')], ...AREAS.map((a) => [a, a])]} />
      <Field label={t('find.who')} as="select" value={value.who} onChange={pick('who')} options={[['', t('find.anyone')], ['boys', t('type.boys')], ['girls', t('type.girls')]]} />
      <Field label={t('find.cost')} as="select" value={value.max} onChange={pick('max')} options={[['', t('find.anyCost')], ...COSTS.map((c) => [String(c), t('find.upTo', { amount: inr(c * 100) })])]} />
    </search>
  )
}
