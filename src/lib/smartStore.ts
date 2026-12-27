import pricing from '../../functions/family-plans.json'

// Set only after seller verification, isolated purchase/refund & delivery tests.
export const sale: { start: string; links: Record<number, string> } = { start: '', links: {} }
export const linkFor = (days: number) => {
  const link = sale.links[days]
  return /^https:\/\/smartstore\.naver\.com\/[\w.-]+\/products\/\d+$/.test(link) ? link : ''
}
export const storeReady = () => Date.now() >= Date.parse(sale.start) &&
  pricing.plans.some(p => !!linkFor(p.days))
