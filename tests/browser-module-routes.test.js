import assert from 'node:assert/strict'
import test from 'node:test'
import { testServer } from '../scripts/test-server.js'

// The browser cannot boot if any statically imported editor module is absent
// from the server allowlist. Walk real HTTP sources, not filesystem existence.
test('every statically imported browser module is served by the production HTTP router', async t=>{
 const server=await testServer()
 t.after(()=>server.stop())
 const index=await fetch(server.url)
 assert.equal(index.status,200)
 const html=await index.text()
 const starts=[...html.matchAll(/<script\b[^>]*\bsrc="([^"]+)"[^>]*>/g)].map(m=>m[1])
 assert.ok(starts.includes('/app.js'))
 const queue=[...starts],seen=new Set()
 while(queue.length){
  const path=queue.shift()
  if(seen.has(path))continue
  seen.add(path)
  const response=await fetch(new URL(path,server.url))
  assert.equal(response.status,200,path)
  assert.match(response.headers.get('content-type'),/javascript/,path)
  const source=await response.text()
  // Only inspect application modules, not minified vendor UMD bundle.
  if(path==='/icons.js')continue
  for(const match of source.matchAll(/(?:^|\n)\s*(?:import|export)\s+(?:[^\n;]*?\s+from\s+)?['"](\.\.?\/[^'"]+\.js)['"]/g)){
   const dependency=new URL(match[1],new URL(path,server.url))
   queue.push(dependency.pathname)
  }
 }
 for(const path of ['/reference-multipart-panel.js','/reference-guided-panel.js','/reference-vision-panel.js','/reference-style-panel.js','/reference-vision-refinement.js','/reference-material-panel.js'])assert.ok(seen.has(path),path)
})
