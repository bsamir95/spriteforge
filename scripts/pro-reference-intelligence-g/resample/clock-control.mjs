// Authored original high-resolution vector test fixture, not an AI model or copied art.
// Thin hands/tick marks, pendulum aperture, carved wood trim and transparent feet.
import {Resvg} from '@resvg/resvg-js'
import {writeFileSync} from 'node:fs'
const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="420" height="500" viewBox="0 0 420 500">
<g transform="translate(34 15)">
 <path d="M55 104Q176 8 298 104L298 434L55 434Z" fill="#51332f" stroke="#302b2b" stroke-width="11"/>
 <path d="M68 107Q176 24 284 107L284 410L68 410Z" fill="#a36c49"/>
 <path d="M72 108Q176 38 276 108L276 122L72 122Z" fill="#e2b765"/>
 <path d="M69 127L82 132L82 411L68 412Z" fill="#d2a36a"/>
 <path d="M273 127L287 123L287 416L273 416Z" fill="#794441"/>
 <circle cx="176" cy="173" r="91" fill="#302b2b"/>
 <circle cx="176" cy="173" r="81" fill="#ae774a" stroke="#e2b765" stroke-width="7"/>
 <circle cx="176" cy="173" r="69" fill="#f1cba0"/>
 ${Array.from({length:12},(_,i)=>{const a=i*Math.PI/6,xc=176+58*Math.sin(a),yc=173-58*Math.cos(a),xb=176+50*Math.sin(a),yb=173-50*Math.cos(a);return `<path d="M${xc} ${yc}L${xb} ${yb}" stroke="#51332f" stroke-width="4" stroke-linecap="round"/>`}).join('')}
 <path d="M176 173L146 142M176 173L214 143" stroke="#232932" stroke-width="5" stroke-linecap="round"/><circle cx="176" cy="173" r="7" fill="#232932"/>
 <path d="M110 283Q176 243 243 283L243 394L110 394Z" fill="#51332f" stroke="#302b2b" stroke-width="8"/>
 <path d="M119 288Q176 258 234 288L234 384L119 384Z" fill="#47777c"/>
 <path d="M123 293L230 358L230 367L123 303Z" fill="#a4c7b8" opacity=".7"/>
 <path d="M176 276L176 349" stroke="#e2b765" stroke-width="5"/>
 <circle cx="176" cy="351" r="20" fill="#9c543b" stroke="#e2b765" stroke-width="5"/><path d="M167 343L182 339" stroke="#f1cba0" stroke-width="5" stroke-linecap="round"/>
 <path d="M53 411L301 411L308 434L45 434Z" fill="#d2a36a" stroke="#302b2b" stroke-width="6"/>
 <path d="M59 431L296 431L296 449L59 449Z" fill="#794441"/>
 <path d="M62 440L81 440L81 466L55 466ZM271 440L290 440L298 466L271 466Z" fill="#51332f" stroke="#302b2b" stroke-width="6"/>
</g>
</svg>`
writeFileSync(process.argv[2],new Resvg(svg).render().asPng())
