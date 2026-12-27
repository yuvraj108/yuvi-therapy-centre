// Password hashing for the prototype. Only salted hashes are kept, never the passwords themselves.
export interface Cred { salt: string; hash: string; temp?: boolean }
const enc = new TextEncoder()
export async function hashPassword(password: string, salt: string) {
  if (!salt) return 'none'
  const key = await crypto.subtle.importKey('raw', enc.encode(password.normalize('NFKC')), 'PBKDF2', false, ['deriveBits'])
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode(salt), iterations: 210_000 }, key, 256)
  return [...new Uint8Array(bits)].map(b => b.toString(16).padStart(2, '0')).join('')
}
const WORDS = 'amber apple arrow autumn badge bamboo basket beach berry bridge bright brook button candle canoe carrot castle cedar cherry circle cloud clover cobalt coral cotton cricket dahlia daisy desert dolphin ember fabric falcon feather fern flute forest garden ginger globe golden grape guitar hazel honey iris island ivory jasmine jungle kettle kite ladder lagoon lantern lemon lily lotus mango maple marble meadow mint mirror monsoon mosaic nectar oasis ocean olive orchid paddle palm paper pebble pepper piano planet plum pocket pollen prism quartz rabbit rain raven ribbon river robin rocket saffron sail sandal silver spice spruce star stone summer sunset teapot temple tiger topaz tulip turtle velvet violet walnut water willow window winter yellow zebra'.split(' ')
/** Four random words and a number: long enough to be strong, easy to read out and type once. */
export function tempPassword() { const r = crypto.getRandomValues(new Uint32Array(5)); return [...r.slice(0, 4)].map(n => WORDS[n % WORDS.length]).join('-') + '-' + (10 + r[4] % 90) }
export const SEED_CREDS: Record<string, Cred> = {
  U01: { salt: '4adfdbf0-2479-46a2-b8ff-6a1eeabedb13', hash: 'dead3cc8777c94ac7982ee3dd3607f88613c3199c64e827c5369c881ebb5ad37' },
  U02: { salt: '4769b5f5-5dca-46f2-baa9-05d0561b03d1', hash: 'a1b915e5ee37a281bb303c6252c58ffc7645680a9c9d221335f3aded8796312b' },
  U03: { salt: '643f681b-71d0-43cd-b7a4-3920acec171a', hash: '554971b059bbb1ddbb9102c1b4fc839a45216ef5bac20b942c9984a7e183e4f3' },
  U04: { salt: '892e583c-591f-489a-9ad0-578e6826762e', hash: 'd00ea26b084b9ca6f8068d3af9696323de265045fcdda0dbeb7a20132f7905a7' },
  U05: { salt: '4c0e9624-beef-4817-82ee-e2a27c39871b', hash: 'e69f8ac691686dd5c02953d0888b012dc8dcb83fc0d5600c1c518699599680f7' },
  U06: { salt: '5be074ad-f003-46e9-9bf7-f956fed64fc6', hash: '2202857973254e78678adb991e0c49c8563b07812dede278c5326821511f4076' },
  U07: { salt: '679ed370-e960-4296-aee1-f0ff51b2b330', hash: 'dac5471b1c83decce87ca57e074f98c2cd82346e7cbba21d0b4360aec6e409d4' },
  U08: { salt: 'ee3deaea-3a36-4d0a-b489-bbbf94966810', hash: '2357b41c357d5c1838addabc83e421be4f8138442684e4e67a9f3645d772b10c' },
  U09: { salt: '7ba82dbb-f571-4c97-8a63-e1037baec9be', hash: 'bdc868755fd72187e303e756a6a5187bbe015fba81e0f57a7863491e67942a7d' },
  U10: { salt: '6f0f0075-f13e-4618-9e85-e966e472dad8', hash: 'bfe88db08d20102f9a7dea95021612ce74d0db574b395913ac8313b81afeac1c' },
  U11: { salt: 'ec315e26-2a83-40f7-9744-bc1e4aa2733a', hash: 'aa0d27a8f176f7ba1e0fde7325335de89d0fd1eb86d50b963e3a19bc7c932131' },
  U12: { salt: 'd198e957-a9fe-497a-adbd-57aeb4574e72', hash: '5a2e7cddfa0187d7404819a2a7f51d7abb63038c932f0a83ee28455c11c2339a' },
  U13: { salt: '83f16580-0c56-4fd4-972f-cdecc9ad66e6', hash: '96adb79418a4741cd140e40607605441f738f258ca5a5b619ac2560691947fff' },
  U14: { salt: '9c658dfc-c999-47fe-ac14-5092f3e7d03c', hash: '9b5ff95bc5a0a1bbaa015c5ec623de1313fcdb34c72ba74545d0181a201722ed' },
}
