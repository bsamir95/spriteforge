import { rm } from 'node:fs/promises'

// Register immediately after spawn. ChildProcess "exit" can precede "close",
// which is when the stdio handles have closed (important on Windows).
export function watchProofServer(child) {
  const closed=new Promise(resolve=>child.once('close',resolve))
  return async ()=>{
    if(child.exitCode===null && child.signalCode===null) child.kill()
    let timer
    try {
      await Promise.race([
        closed,
        new Promise((_,reject)=>{
          timer=setTimeout(()=>reject(new Error('Preview server did not close within 5 seconds')),5000)
          timer.unref()
        }),
      ])
    } finally { clearTimeout(timer) }
  }
}

export async function cleanupSceneProof({browser,stopServer,work,remove=rm}) {
  const failures=[]
  for(const dispose of [
    ()=>browser?.close(),
    ()=>stopServer?.(),
    ()=>remove(work,{recursive:true,force:true,maxRetries:6,retryDelay:100}),
  ]) {
    try { await dispose() }
    catch(error) { failures.push(error) }
  }
  if(failures.length)throw new AggregateError(failures,'Scene proof cleanup failed')
}
