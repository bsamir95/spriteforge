import test from 'node:test'
import assert from 'node:assert/strict'
import { EventEmitter } from 'node:events'
import { cleanupSceneProof,watchProofServer } from '../scripts/scene-proof-cleanup.js'

test('teardown closes the browser, waits for server stdio, then retries temp removal',async ()=>{
  const calls=[]
  const child=new EventEmitter()
  child.exitCode=child.signalCode=null
  child.kill=()=>{
    calls.push('kill')
    child.signalCode='SIGTERM'
    child.emit('exit',null,'SIGTERM')
    setTimeout(()=>{calls.push('close');child.emit('close')},15)
  }
  const stopServer=watchProofServer(child)
  await cleanupSceneProof({browser:{close:async()=>calls.push('browser')},stopServer,work:'fixture',
    remove:async(path,options)=>{
      calls.push('remove')
      assert.equal(path,'fixture')
      assert.deepEqual(options,{recursive:true,force:true,maxRetries:6,retryDelay:100})
    },
  })
  assert.deepEqual(calls,['browser','kill','close','remove'])
})

test('a browser close error still shuts down the server and removes test files',async ()=>{
  const calls=[]
  const failure=new Error('browser close failed')
  await assert.rejects(cleanupSceneProof({
    browser:{close:async()=>{throw failure}},
    stopServer:async()=>calls.push('server'),
    work:'fixture',remove:async()=>calls.push('remove'),
  }),error=>error instanceof AggregateError&&error.errors[0]===failure)
  assert.deepEqual(calls,['server','remove'])
})
