import { useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { QrCode, Printer } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { useLanguage } from '@/contexts/LanguageContext';
export default function QrLabel({ path, name }: { path: string; name: string }) {
  const [open, setOpen] = useState(false); const { lang } = useLanguage(); const zh = lang === 'zh';
  const url = new URL(`${import.meta.env.BASE_URL}${path.replace(/^\/+/, '')}`, window.location.origin).toString();
  const print = () => {
    const svg = document.getElementById('qr-label-image')?.outerHTML;
    if (!svg) return;
    const win = window.open('', '_blank', 'width=600,height=600');
    if (!win) return;
    const label = win.document.createElement('p'); label.textContent = name;
    win.document.body.appendChild(label);
    const wrapper = win.document.createElement('div'); wrapper.innerHTML = svg; win.document.body.appendChild(wrapper);
    win.document.title = name; win.focus(); win.print();
  };
  return <><Button type="button" size="sm" variant="outline" title={zh ? 'QR 標籤' : 'QR label'} onClick={() => setOpen(true)}><QrCode className="h-4 w-4" />{zh ? '標籤' : 'Label'}</Button>
    <Dialog open={open} onOpenChange={setOpen}><DialogContent className="sm:max-w-sm"><DialogHeader><DialogTitle>{name}</DialogTitle></DialogHeader>
      <div className="flex justify-center bg-card p-4"><QRCodeSVG id="qr-label-image" value={url} size={200} level="M" /></div>
      <Button onClick={print}><Printer className="mr-2 h-4 w-4" />{zh ? '列印' : 'Print'}</Button>
    </DialogContent></Dialog></>;
}