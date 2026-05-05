// lockCursor.ts
export function applyBigCursor() {
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='60' height='60' viewBox='0 0 60 60'>
    <circle cx='30' cy='30' r='26' fill='none' stroke='#ffff00' stroke-width='6'/>
  </svg>`;
  const url = `data:image/svg+xml,${encodeURIComponent(svg)}`;
  document.documentElement.style.cursor = `url("${url}") 30 30, auto`;
}

export function removeBigCursor() {
  document.documentElement.style.cursor = "";
}
