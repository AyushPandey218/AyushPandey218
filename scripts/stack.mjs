// Small inline vector marks, each in a 36 by 36 view.
const label=(name,color,size=20,y=25)=>`<text x="18" y="${y}" font-family="Arial,sans-serif" font-size="${size}" font-weight="bold" text-anchor="middle" fill="${color}">${name}</text>`
const ring='<ellipse rx="16" ry="6"/>'
const hex='<path d="M18 1L33 9V27L18 35L3 27V9Z"/>'
const python='<path d="M9 10V6Q9 1 18 1T27 6V14Q27 17 23 17H14Q8 17 8 24V26H6Q1 26 1 18T6 11H19V10Z"/><circle cx="14" cy="6" r="1.5" fill="white"/>'
export const stack=[
['TypeScript','<rect width="35" height="35" rx="2" fill="#3178c6"/>'+label('TS','white',19,30)],
['React','<g transform="translate(18 18)" stroke="#61dafb" fill="none" stroke-width="1.6">'+ring+'<g transform="rotate(60)">'+ring+'</g><g transform="rotate(120)">'+ring+'</g><circle r="3" fill="#61dafb"/></g>'],
['Next.js','<circle cx="18" cy="18" r="17" fill="white"/><path d="M11 26V10L28 32M24 10V22" stroke="#111" stroke-width="2.4" fill="none"/>'],
['Node.js','<g stroke="#78c674" stroke-width="2" fill="none">'+hex+'</g>'+label('JS','#78c674',16,24)],
['Python','<g fill="#4486bb">'+python+'</g><g transform="rotate(180 18 18)" fill="#ffda4e">'+python+'</g>'],
['Rust','<circle cx="18" cy="18" r="14" fill="none" stroke="#efefef" stroke-width="3"/><circle cx="18" cy="18" r="16" fill="none" stroke="#eee" stroke-width="3" stroke-dasharray="2 3"/>'+label('R','white',23,26)],
['MongoDB','<path d="M18 0Q1 23 18 33Q35 22 18 0" fill="#47a248"/><path stroke="#94c986" d="M18 12V36"/>'],
['Git','<path fill="#f05133" d="M18 0L36 18L18 36L0 18Z"/><path stroke="white" stroke-width="2" d="M10 8L26 24M17 15V26"/><g fill="white"><circle cx="17" cy="15" r="3"/><circle cx="17" cy="26" r="3"/><circle cx="26" cy="24" r="3"/></g>'],
]
