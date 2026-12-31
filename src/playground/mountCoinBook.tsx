import { createRoot } from 'react-dom/client'
import { CoinBook, type BookProps } from '../components/CoinBook'

export function mountBook() {
  const root = createRoot(document.createElement('div'))
  return {
    update: (props: BookProps) => root.render(<CoinBook {...props} familyLink />),
    remove: () => root.unmount(),
  }
}
