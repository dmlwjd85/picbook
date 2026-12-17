import { cp, mkdir, rm } from 'node:fs/promises'
const root = new URL('../dist-store/', import.meta.url)
await rm(root, { recursive: true, force: true })
await mkdir(root)
await cp(new URL('../dist/', import.meta.url), new URL('picbook/', root), { recursive: true })
