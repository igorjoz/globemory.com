import sharp from 'sharp'

// Rasterize the existing brand artwork for mail clients without SVG support.
await sharp('public/mark.svg', { density: 180 }).resize(72).png().toFile('public/mail/mark.png')
const globe = await sharp('public/globe.jpg')
  .resize(360)
  .composite([
    {
      input: Buffer.from('<svg width="360" height="360"><circle cx="180" cy="180" r="179"/></svg>'),
      blend: 'dest-in',
    },
  ])
  .png()
  .toBuffer()
const route =
  Buffer.from(`<svg width="1000" height="408" viewBox="0 0 1000 408" xmlns="http://www.w3.org/2000/svg">
<g fill="none" stroke="#ad572e" stroke-width="3">
<circle cx="71" cy="271" r="7"/><path stroke-dasharray="9 10" d="M80 270C230 237 190 111 282 165S393 329 622 244S706 92 772 123C828 148 722 218 770 225Q808 234 889 125"/>
</g>
<path fill="#ad572e" transform="translate(867 94) rotate(-35)" d="M0 25L22 23 10 1 17 1 39 22 59 23Q72 26 59 30L39 31 16 53 10 53 22 32 0 30 -9 39 -13 39 -10 27 -13 16 -9 16Z"/>
</svg>`)
await sharp({ create: { width: 1000, height: 408, channels: 3, background: '#fffefa' } })
  .composite([{ input: globe, top: 24, left: 320 }, { input: route }])
  .jpeg({ quality: 90 })
  .toFile('public/mail/flight.jpg')
