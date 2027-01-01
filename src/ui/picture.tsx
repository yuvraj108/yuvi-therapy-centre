// Choosing a picture: upload one, or take one of the drawn faces. The drawings show nobody real.
import { useState } from 'react'
import { Check, ImagePlus } from 'lucide-react'
import { Avatar, Button, FileDrop, Modal, cx, toast } from './kit'
import { FACES, GROWN, faceOf } from '../lib/faces'

/** `v` is undefined while the temporary picture is in use. */
export function PicturePick({ name, v, set, child }: { name: string; v?: string; set: (v?: string) => void; child?: boolean }) {
  const [all, setAll] = useState(false), list = child ? FACES.slice(GROWN) : [...FACES.slice(0, GROWN), ...FACES.slice(GROWN)], show = all ? list : list.slice(0, 12), now = v ?? faceOf(name)
  return <div className="space-y-4"><div className="flex flex-wrap items-center gap-4"><Avatar name={name} src={now} size={88} /><div className="min-w-0 flex-1 basis-52"><FileDrop compact accept="image/*" label={v ? 'Upload another photo' : 'Upload a photo'} onFile={x => x.data ? set(x.data) : toast('Choose a photo under 400 KB', 'bad')} /><p className="mt-1.5 text-[13px] text-soft">{v ? 'Or choose a drawing below.' : 'This is a temporary drawing. Upload a photo, or choose another drawing.'}</p></div>{v && <Button sm onClick={() => set(undefined)}>Use temporary picture</Button>}</div>
    <div role="radiogroup" aria-label="Drawings" className="flex flex-wrap gap-2.5">{show.map((f, i) => { const on = f === now; return <button key={i} type="button" role="radio" aria-checked={on} aria-label={`Drawing ${i + 1}`} onClick={() => set(f)} className={cx('relative rounded-full', on ? 'ring-3 ring-brand' : 'hover:ring-3 hover:ring-peri')}><img src={f} alt="" className="size-14 rounded-full" />{on && <span className="absolute -right-0.5 -bottom-0.5 grid size-5 place-items-center rounded-full bg-brand text-white"><Check size={12} aria-hidden /></span>}</button> })}{!all && list.length > 12 && <button type="button" onClick={() => setAll(true)} className="grid size-14 place-items-center rounded-full border border-border-input text-[13px] font-medium hover:bg-canvas">+{list.length - 12}<span className="sr-only"> more drawings</span></button>}</div></div>
}
export function PictureModal({ name, v: v0, save, onClose }: { name: string; v?: string; save: (v?: string) => void; onClose: () => void }) {
  const [v, set] = useState(v0)
  return <Modal title="Change picture" onClose={onClose} footer={<><Button onClick={onClose}>Cancel</Button><Button v="primary" icon={ImagePlus} disabled={v === v0} onClick={() => save(v)}>Save picture</Button></>}><PicturePick name={name} v={v} set={set} /></Modal>
}
