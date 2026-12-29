// Sol menu simgeleri: Microsoft Fluent System Icons (20 px, dolu) - MIT lisansi,
// (c) Microsoft Corporation, https://github.com/microsoft/fluentui-system-icons
// Her modulun simgesi digerlerinden FARKLI olmalidir.
import type { SVGProps } from "react";

function Dolu(props: SVGProps<SVGSVGElement>) {
  return <svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" {...props} />;
}

export function AnaSayfaIkonu(props: SVGProps<SVGSVGElement>) {
  return (
    <Dolu {...props}>
      <path d="M11 2.39a1.5 1.5 0 0 0-2 0L3.5 7.33c-.32.28-.5.69-.5 1.12v7.05c0 .83.67 1.5 1.5 1.5h2c.83 0 1.5-.67 1.5-1.5v-4c0-.28.22-.5.5-.5h3c.28 0 .5.22.5.5v4c0 .83.67 1.5 1.5 1.5h2c.83 0 1.5-.67 1.5-1.5V8.45c0-.43-.18-.84-.5-1.12z" />
    </Dolu>
  );
}

export function TakvimIkonu(props: SVGProps<SVGSVGElement>) {
  return (
    <Dolu {...props}>
      <path d="M5.5 3A2.5 2.5 0 0 0 3 5.5V6h14v-.5A2.5 2.5 0 0 0 14.5 3zM17 7H3v7.5A2.5 2.5 0 0 0 5.5 17h9a2.5 2.5 0 0 0 2.5-2.5zm-9 3a1 1 0 1 1-2 0 1 1 0 0 1 2 0m-1 4a1 1 0 1 1 0-2 1 1 0 0 1 0 2m4-4a1 1 0 1 1-2 0 1 1 0 0 1 2 0m-1 4a1 1 0 1 1 0-2 1 1 0 0 1 0 2m4-4a1 1 0 1 1-2 0 1 1 0 0 1 2 0" />
    </Dolu>
  );
}

// "Takvim" basligi: altindaki Buro Takvimi simgesinden ayirt edilsin diye saatli takvim.
export function TakvimGrubuIkonu(props: SVGProps<SVGSVGElement>) {
  return (
    <Dolu {...props}>
      <path d="M5.5 3A2.5 2.5 0 0 0 3 5.5V6h14v-.5A2.5 2.5 0 0 0 14.5 3zM3 7h14v2.3A5.5 5.5 0 0 0 9.6 17H5.5A2.5 2.5 0 0 1 3 14.5z" />
      <path d="M14.5 10a4.5 4.5 0 1 1 0 9 4.5 4.5 0 0 1 0-9m0 2a.6.6 0 0 0-.6.6v2.15c0 .16.06.31.18.42l1.3 1.3a.6.6 0 0 0 .85-.85l-1.13-1.12v-1.9a.6.6 0 0 0-.6-.6" />
    </Dolu>
  );
}

export function DurusmaListesiIkonu(props: SVGProps<SVGSVGElement>) {
  return (
    <Dolu {...props}>
      <path d="M3 5a1.5 1.5 0 1 1 3 0 1.5 1.5 0 0 1-3 0m5 0a1 1 0 0 1 1-1h7a1 1 0 1 1 0 2H9a1 1 0 0 1-1-1m-5 5a1.5 1.5 0 1 1 3 0 1.5 1.5 0 0 1-3 0m5 0a1 1 0 0 1 1-1h7a1 1 0 1 1 0 2H9a1 1 0 0 1-1-1m-5 5a1.5 1.5 0 1 1 3 0 1.5 1.5 0 0 1-3 0m5 0a1 1 0 0 1 1-1h7a1 1 0 1 1 0 2H9a1 1 0 0 1-1-1" />
    </Dolu>
  );
}

export function GorevlerIkonu(props: SVGProps<SVGSVGElement>) {
  return (
    <Dolu {...props}>
      <path d="M3 6a3 3 0 0 1 3-3h8a3 3 0 0 1 3 3v8a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3zm6.35 1.1a.5.5 0 0 0-.7-.7L7.23 7.8l-.4-.35a.5.5 0 0 0-.67.73l.75.69c.2.18.5.17.7-.02zm0 4.3a.5.5 0 0 0-.7 0l-1.42 1.4-.4-.35a.5.5 0 0 0-.67.73l.75.69c.2.18.5.17.7-.02l1.74-1.75a.5.5 0 0 0 0-.7M11 12a.5.5 0 0 0 0 1h2.5a.5.5 0 0 0 0-1zm-.5-4.5c0 .28.22.5.5.5h2.5a.5.5 0 0 0 0-1H11a.5.5 0 0 0-.5.5" />
    </Dolu>
  );
}

export function ReceteIkonu(props: SVGProps<SVGSVGElement>) {
  return (
    <Dolu {...props}>
      <path d="M6 2a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2V4a2 2 0 0 0-2-2zm1.85 4.35a.5.5 0 0 0-.7-.7L5.9 6.9l-.4-.4a.5.5 0 0 0-.7.7l.75.75c.2.2.5.2.7 0zM9.5 6h4a.5.5 0 0 1 0 1h-4a.5.5 0 0 1 0-1m-1.65 4.35a.5.5 0 0 0-.7-.7L5.9 10.9l-.4-.4a.5.5 0 0 0-.7.7l.75.75c.2.2.5.2.7 0zM9.5 10h4a.5.5 0 0 1 0 1h-4a.5.5 0 0 1 0-1m0 4h4a.5.5 0 0 1 0 1h-4a.5.5 0 0 1 0-1" />
    </Dolu>
  );
}

// SMM Hesapla: makbuz sayfasi uzerinde yuzde isareti.
export function SmmIkonu(props: SVGProps<SVGSVGElement>) {
  return (
    <Dolu {...props}>
      <path d="M6 2a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2V4a2 2 0 0 0-2-2zm1.2 3.4a1.1 1.1 0 1 1 0 2.2 1.1 1.1 0 0 1 0-2.2m5.6 0 .7.7-6.3 6.5-.7-.7zm0 4.9a1.1 1.1 0 1 1 0 2.2 1.1 1.1 0 0 1 0-2.2" />
    </Dolu>
  );
}

// Otopilot: yukle, kontrol et, otomatik gir (yukari ok + tik).
export function OtopilotIkonu(props: SVGProps<SVGSVGElement>) {
  return (
    <Dolu {...props}>
      <path d="M10 2a.75.75 0 0 1 .53.22l3.5 3.5a.75.75 0 1 1-1.06 1.06L10.75 4.56V12a.75.75 0 0 1-1.5 0V4.56L7.03 6.78a.75.75 0 0 1-1.06-1.06l3.5-3.5A.75.75 0 0 1 10 2M4 13.25a.75.75 0 0 1 .75.75v1.25c0 .14.11.25.25.25h10a.25.25 0 0 0 .25-.25V14a.75.75 0 0 1 1.5 0v1.25A1.75 1.75 0 0 1 15 17H5a1.75 1.75 0 0 1-1.75-1.75V14a.75.75 0 0 1 .75-.75" />
    </Dolu>
  );
}

// Masraf Foyu Teslimi: fis/foy (kagit + cizgiler).
export function MasrafFoyuIkonu(props: SVGProps<SVGSVGElement>) {
  return (
    <Dolu {...props}>
      <path d="M5 2a2 2 0 0 0-2 2v13.2a.8.8 0 0 0 1.25.66L5.5 17l1.25.86a.75.75 0 0 0 .85 0L8.85 17l1.25.86a.75.75 0 0 0 .85 0l1.25-.86 1.25.86a.75.75 0 0 0 .85 0L15.5 17l1.25.86A.8.8 0 0 0 18 17.2V4a2 2 0 0 0-2-2zm1.75 4h6.5a.75.75 0 0 1 0 1.5h-6.5a.75.75 0 0 1 0-1.5m0 3.25h6.5a.75.75 0 0 1 0 1.5h-6.5a.75.75 0 0 1 0-1.5m0 3.25h3.5a.75.75 0 0 1 0 1.5h-3.5a.75.75 0 0 1 0-1.5" />
    </Dolu>
  );
}

export function HizliGirisIkonu(props: SVGProps<SVGSVGElement>) {
  return (
    <Dolu {...props}>
      <path d="M7.21 2c-.47 0-.89.31-1.02.77l-2.25 7.87c-.2.68.32 1.36 1.02 1.36h1.27l-1.17 4.68c-.26 1.05 1.04 1.78 1.8 1l8.67-8.86c.65-.68.19-1.82-.76-1.82H12.2l1.26-3.6c.23-.69-.28-1.4-1-1.4z" />
    </Dolu>
  );
}

export function MuvekkillerIkonu(props: SVGProps<SVGSVGElement>) {
  return (
    <Dolu {...props}>
      <path d="M6.75 10a3.25 3.25 0 1 0 0-6.5 3.25 3.25 0 0 0 0 6.5m5.69 5.14q.78.35 2.06.36c4 0 4-3 4-3 0-.83-.67-1.5-1.5-1.5h-4.63q.62.74.63 1.75v.36l-.02.25a5 5 0 0 1-.54 1.78M17 7.5a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0M1.5 13c0-1.1.9-2 2-2H10a2 2 0 0 1 2 2s0 4-5.25 4-5.25-4-5.25-4m11.5.1v.07Z" />
    </Dolu>
  );
}

export function DosyalarIkonu(props: SVGProps<SVGSVGElement>) {
  return (
    <Dolu {...props}>
      <path d="M2 5.5A2.5 2.5 0 0 1 4.5 3h2.48c.47 0 .91.18 1.24.51L9.5 4.8 7.44 6.85a.5.5 0 0 1-.35.15H2zM2 8v6.5A2.5 2.5 0 0 0 4.5 17h11a2.5 2.5 0 0 0 2.5-2.5v-7A2.5 2.5 0 0 0 15.5 5h-4.8L8.16 7.56A1.5 1.5 0 0 1 7.09 8z" />
    </Dolu>
  );
}

export function YargiDosyalariIkonu(props: SVGProps<SVGSVGElement>) {
  return (
    <Dolu {...props}>
      <path d="M6.67 7.59a1.5 1.5 0 0 1-.23-2.3l2.84-2.85a1.5 1.5 0 0 1 2.28.19l.47.65L7.3 8.01zm1.48 1 4.47-4.49 1.33 1.84.1.11 1.85 1.33-4.48 4.47-1.26-1.87-.14-.14zm3.84 4.11 4.73-4.73.65.47c.75.54.84 1.63.19 2.28l-2.84 2.84a1.5 1.5 0 0 1-2.31-.23zm-3.8-2.89L2.4 15.6a1.41 1.41 0 1 0 2 2l5.78-5.78-.8-1.2zM12 16.5c0-.28.22-.5.5-.5h3a.5.5 0 0 1 0 1h2a.5.5 0 0 1 0 1h-7a.5.5 0 1 1 0-1h2a.5.5 0 0 1-.5-.5" />
    </Dolu>
  );
}

export function CezaDosyalariIkonu(props: SVGProps<SVGSVGElement>) {
  return (
    <Dolu {...props}>
      <path d="M10.28 2.08a.5.5 0 0 0-.56 0 15 15 0 0 1-6.3 2.43A.5.5 0 0 0 3 5v4.5q.02 5.86 6.82 8.47a.5.5 0 0 0 .36 0C14.69 16.23 17 13.39 17 9.5V5a.5.5 0 0 0-.43-.5 15 15 0 0 1-6.3-2.42m3.57 5.77-4 4a.5.5 0 0 1-.7 0l-2-2a.5.5 0 1 1 .7-.7l1.65 1.64 3.65-3.64a.5.5 0 0 1 .7.7" />
    </Dolu>
  );
}

export function FinansIkonu(props: SVGProps<SVGSVGElement>) {
  return (
    <Dolu {...props}>
      <path d="M3.5 4C2.67 4 2 4.67 2 5.5v7c0 .83.67 1.5 1.5 1.5h11c.83 0 1.5-.67 1.5-1.5v-7c0-.83-.67-1.5-1.5-1.5zM6 5v1a2 2 0 0 1-2 2H3V7h1a1 1 0 0 0 1-1V5zm3 5.75a1.75 1.75 0 1 1 0-3.5 1.75 1.75 0 0 1 0 3.5M3 11v-1h1a2 2 0 0 1 2 2v1H5v-1a1 1 0 0 0-1-1zm11 0a1 1 0 0 0-1 1v1h-1v-1c0-1.1.9-2 2-2h1v1zm0-4h1v1h-1a2 2 0 0 1-2-2V5h1v1a1 1 0 0 0 1 1m3 5.5a2.5 2.5 0 0 1-2.5 2.5H4.09c.2.58.76 1 1.41 1h9a3.5 3.5 0 0 0 3.5-3.5v-5c0-.65-.42-1.2-1-1.41z" />
    </Dolu>
  );
}

export function AvukatIkonu(props: SVGProps<SVGSVGElement>) {
  return (
    <Dolu {...props}>
      <path d="M18 14a3 3 0 0 1-3 3H5a3 3 0 0 1-3-3v-3.36c.73.83 1.8 1.36 3 1.36h4v.5c0 .28.22.5.5.5h1a.5.5 0 0 0 .5-.5V12h4c1.2 0 2.27-.53 3-1.36zM11.25 2c.97 0 1.75.78 1.75 1.75V5h2a3 3 0 1 1 0 6h-4v-.5a.5.5 0 0 0-.5-.5h-1a.5.5 0 0 0-.5.5v.5H5a3 3 0 0 1 0-6h2V3.75C7 2.78 7.78 2 8.75 2zm-2.5 1a.75.75 0 0 0-.75.75V5h4V3.75a.75.75 0 0 0-.75-.75z" />
    </Dolu>
  );
}

export function OnerilerIkonu(props: SVGProps<SVGSVGElement>) {
  return (
    <Dolu {...props}>
      <path d="m13.07 15-.38 1.6a1.8 1.8 0 0 1-1.67 1.4H9.13c-.82 0-1.54-.52-1.78-1.26l-.04-.14-.38-1.6zM10 2c3.31 0 6 2.6 6 5.8q-.01 2.53-2.2 4.6a1 1 0 0 0-.15.2l-.02.09L13.3 14H6.7l-.31-1.31a.6.6 0 0 0-.17-.3A6.3 6.3 0 0 1 4 8.04L4 7.8v-.2A5.9 5.9 0 0 1 10 2" />
    </Dolu>
  );
}

export function GelistirmelerIkonu(props: SVGProps<SVGSVGElement>) {
  return (
    <Dolu {...props}>
      <path d="M11.78 1.53a.75.75 0 0 1 1.44.44l-5 16.5a.75.75 0 0 1-1.44-.44zM4.95 5a.75.75 0 1 1 1.1 1L2.57 9.83a.25.25 0 0 0 0 .34l3.48 3.82A.75.75 0 0 1 4.95 15l-3.49-3.82c-.6-.67-.6-1.7 0-2.36zm9.14-.06a.75.75 0 0 1 1.06.06l3.4 3.84c.6.66.6 1.66 0 2.32L15.16 15a.75.75 0 0 1-1.12-1l3.4-3.83a.25.25 0 0 0 0-.34L14.04 6a.75.75 0 0 1 .06-1.06" />
    </Dolu>
  );
}

export function AyarlarIkonu(props: SVGProps<SVGSVGElement>) {
  return (
    <Dolu {...props}>
      <path d="M1.91 7.38A8.5 8.5 0 0 1 3.7 4.3a.5.5 0 0 1 .54-.13l1.92.68a1 1 0 0 0 1.32-.76l.36-2a.5.5 0 0 1 .4-.4 9 9 0 0 1 3.55 0q.32.08.38.4l.37 2a1 1 0 0 0 1.32.76l1.92-.68a.5.5 0 0 1 .54.13 8.5 8.5 0 0 1 1.78 3.08q.08.31-.15.54l-1.56 1.32a1 1 0 0 0 0 1.52l1.56 1.32a.5.5 0 0 1 .15.54 8.5 8.5 0 0 1-1.78 3.08.5.5 0 0 1-.54.13l-1.92-.68a1 1 0 0 0-1.32.76l-.37 2a.5.5 0 0 1-.38.4 8.5 8.5 0 0 1-3.56 0 .5.5 0 0 1-.39-.4l-.36-2a1 1 0 0 0-1.32-.76l-1.92.68a.5.5 0 0 1-.54-.13 8.5 8.5 0 0 1-1.78-3.08.5.5 0 0 1 .15-.54l1.56-1.32a1 1 0 0 0 0-1.52L2.06 7.92a.5.5 0 0 1-.15-.54M8 10a2 2 0 1 0 4 0 2 2 0 0 0-4 0" />
    </Dolu>
  );
}

export function OkKirilimIkonu(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>
      <path d="M7.5 5.5 12 10l-4.5 4.5" />
    </svg>
  );
}

// Fluent "Chat" (dolu konusma balonu)
export function MesajlarIkonu(props: SVGProps<SVGSVGElement>) {
  return (
    <Dolu {...props}>
      <path d="M10 2a8 8 0 1 1-3.6 15.14l-3.2.85a.75.75 0 0 1-.92-.92l.85-3.2A8 8 0 0 1 10 2m-3 6.5a.75.75 0 0 0 0 1.5h6a.75.75 0 0 0 0-1.5zm0 3a.75.75 0 0 0 0 1.5h3.5a.75.75 0 0 0 0-1.5z" />
    </Dolu>
  );
}

export function PersonelIzinIkonu(props: SVGProps<SVGSVGElement>) {
  return (
    <Dolu {...props}>
      <path d="M6 2a.75.75 0 0 1 .75.75V4h6.5V2.75a.75.75 0 0 1 1.5 0V4H15a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h.25V2.75A.75.75 0 0 1 6 2m-1 6.5V15a.5.5 0 0 0 .5.5h9a.5.5 0 0 0 .5-.5V8.5zm6.4 1.6a.75.75 0 0 1 .1 1.06l-2.1 2.5a.75.75 0 0 1-1.1.05l-1-1a.75.75 0 1 1 1.06-1.06l.43.43 1.58-1.9a.75.75 0 0 1 1.03-.08" />
    </Dolu>
  );
}

// Infaz Hesaplama: terazi (adalet).
export function InfazHesaplamaIkonu(props: SVGProps<SVGSVGElement>) {
  return (
    <Dolu {...props}>
      <path d="M10 2a.75.75 0 0 1 .75.75v.6l4.1.82a.75.75 0 1 1-.3 1.47L10.75 4.9v10.35h2.5a.75.75 0 0 1 0 1.5h-6.5a.75.75 0 0 1 0-1.5h2.5V4.9L5.45 5.64a.75.75 0 0 1-.3-1.47l4.1-.82v-.6A.75.75 0 0 1 10 2M4.6 8.2a.75.75 0 0 1 .7.45l1.9 4.3a.75.75 0 0 1-.2.88A3.4 3.4 0 0 1 4.6 14a3.4 3.4 0 0 1-2.4-1.07.75.75 0 0 1-.2-.88l1.9-4.3a.75.75 0 0 1 .7-.45m10.8 0a.75.75 0 0 1 .7.45l1.9 4.3a.75.75 0 0 1-.2.88A3.4 3.4 0 0 1 15.4 14a3.4 3.4 0 0 1-2.4-1.07.75.75 0 0 1-.2-.88l1.9-4.3a.75.75 0 0 1 .7-.45" />
    </Dolu>
  );
}

// Çizelgeler: ızgara (satır/sütun) ve işaret.
export function CizelgeIkonu(props: SVGProps<SVGSVGElement>) {
  return (
    <Dolu {...props}>
      <path d="M5 3a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V5a2 2 0 0 0-2-2zm0 1h10a1 1 0 0 1 1 1v2H4V5a1 1 0 0 1 1-1M4 8h4v3H4zm5 0h7v3H9zm-5 4h4v3H5a1 1 0 0 1-1-1zm5 0h7v2a1 1 0 0 1-1 1H9z" />
    </Dolu>
  );
}
