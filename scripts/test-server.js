import { spawn } from 'node:child_process'
import { createInterface } from 'node:readline'

const within=(promise,ms,label)=>{
  let timer
  return Promise.race([
    promise,
    new Promise((_,reject)=>{timer=setTimeout(()=>reject(new Error(label+' exceeded '+ms+'ms')),ms)}),
  ]).finally(()=>clearTimeout(timer))
}

// Let the OS choose the port and never touch a developer's live studio.
// Heavy transport runs can request a longer startup budget independently;
// ordinary browser tests still get the original 20s startup deadline.
export async function testServer(database = ':memory:', entry = ['server.js'], {cwd,startupTimeout=20000,shutdownTimeout=10000}={}) {
  const child = spawn(process.execPath, entry, {
    env: { ...process.env, PORT: '0', SPRITEFORGE_DB: database },
    cwd,
    windowsHide: true,
    stdio: ['ignore', 'pipe', 'inherit'],
  })
  let spawnError,closed=false
  child.on('error',err=>{spawnError=err})
  const closing=new Promise(resolve=>child.once('close',(code,signal)=>{closed=true;resolve({code,signal})}))
  const lines = createInterface({ input: child.stdout })
  let stopping
  const stop = () => stopping??=(async()=>{
    if(!closed){
      child.kill()
      try {await within(closing,shutdownTimeout,'Studio graceful shutdown')}
      catch{
        child.kill('SIGKILL')
        // Await close (not just exit) so pipe handles are released before a
        // caller deletes its database on Windows. Failing to reap is a test failure.
        await within(closing,shutdownTimeout,'Studio forced shutdown')
      }
    }
    lines.close()
  })()
  const ready=async()=>{
    for await (const line of lines) {
      const url = line.match(/^Spriteforge running at (http:\/\/127\.0\.0\.1:\d+)$/)?.[1]
      if (url) return {url,stop}
    }
    if(spawnError)throw spawnError
    throw Error('Studio exited before reporting its URL')
  }
  try {
    return await within(ready(),startupTimeout,'Studio startup')
  } catch (error) {
    try{await stop()}catch(cleanup){throw new AggregateError([error,cleanup],'Studio startup and teardown failed')}
    throw error
  }
}
