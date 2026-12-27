import { useMemo } from 'react'
import type { PicbookCatalogItem } from '../data/picbookCatalog'
import { readerKey } from '../lib/familyProfile'
import { loadCatalogPack } from '../lib/loadCatalogPack'
import { readingPlace } from '../lib/readingPlace'
import { useUserAccountStore } from '../state/userAccountStore'

export function useReaderKey() {
  return useUserAccountStore(s => readerKey(s.getActiveAccount()?.uid ?? 'guest'))
}

export function useReadingPlace(book: PicbookCatalogItem, open: boolean) {
  const reader = useReaderKey()
  return useMemo(() => {
    if (!open || book.comingSoon) return 0
    return readingPlace(reader, {
      id: book.id,
      contentVersion: book.contentVersion,
      // Opening the bookshelf should not load every book.
      get sentences() { return loadCatalogPack(book).sentences },
    })
  }, [reader, book, open])
}
