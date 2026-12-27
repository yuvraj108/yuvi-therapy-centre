// Hash routes: #name--param--param. Letters, digits and hyphens only, so links survive any host.
import { useSyncExternalStore, type AnchorHTMLAttributes } from 'react'
const read = () => { try { return decodeURIComponent(location.hash.slice(1)) } catch { return '' } }
const sub = (f: () => void) => { addEventListener('hashchange', f); return () => removeEventListener('hashchange', f) }
export const useRoute = () => { const h = useSyncExternalStore(sub, read), [name, ...params] = h.split('--'); return { name, params, hash: h } }
// Status names appear in links as slugs: "Needs attention" becomes needs-attention.
const slug = (s: string) => s.replace(/ /g, '-')
export const unslug = (s?: string) => s?.replace(/-/g, ' ').toLowerCase() ?? ''
export const go = (to: string) => { location.hash = slug(to) }
export const swap = (to: string) => { history.replaceState(null, '', '#' + slug(to)); dispatchEvent(new HashChangeEvent('hashchange')) }
export const back = () => history.back()
export const A = ({ to, ...p }: { to: string } & AnchorHTMLAttributes<HTMLAnchorElement>) => <a href={'#' + slug(to)} {...p} />
