/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_MEDIA_ORIGIN?: string
  readonly VITE_PAGES_CUTOVER?: string
  readonly VITE_STORE_ORIGIN?: string
}

declare module '*.md?raw' {
  const content: string
  export default content
}
