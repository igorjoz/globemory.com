declare module 'libheif-js/libheif-wasm/libheif-bundle.mjs' {
  interface HeifImage {
    get_width(): number
    get_height(): number
    is_primary(): boolean
    display(data: ImageData, callback: (data: ImageData | null) => void): void
  }
  export default function createDecoder(): Promise<{
    HeifDecoder: new () => { decode(data: Uint8Array): HeifImage[] }
  }>
}
