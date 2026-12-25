// Standalone read/validation acceptance + safe local sample smoke. No credentials,
// real provider requests, product DB, or output image files enter this process.
import {strict as assert} from 'node:assert'
import {mkdirSync,mkdtempSync,rmSync,copyFileSync,writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {resolve,join} from 'node:path'
import {createHash} from 'node:crypto'
import Ajv from 'ajv'
import {Client} from '@modelcontextprotocol/sdk/client/index.js'
import {StdioClientTransport} from '@modelcontextprotocol/sdk/client/stdio.js'
const out=resolve(process.argv[2]??'output/mcp-final-audit');mkdirSync(out,{recursive:true})
const temp=mkdtempSync(join(tmpdir(),'spriteforge-mcp-final-'))
// Only local default and explicitly selected Python. Never allow real external
// provider configuration to leak into child processes, even on developer machines.
const clean={...process.env}
for(const k of Object.keys(clean))if(k==='OPENAI_API_KEY'||k.startsWith('SPRITEFORGE_'))delete clean[k]
Object.assign(clean,{SPRITEFORGE_DB:':memory:',SPRITEFORGE_PLUGINS:'',SPRITEFORGE_PYTHON_ANALYSIS:'0'})
for(const k of Object.keys(process.env))if(k==='OPENAI_API_KEY'||k.startsWith('SPRITEFORGE_'))delete process.env[k]
Object.assign(process.env,clean)
const {Engine,tools,list}=await import('../../core/index.js')
const digest=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex')
const bytes=x=>Buffer.byteLength(JSON.stringify(x))
const started=Date.now()
const ajv=new Ajv({strict:false,validateFormats:false})
const normalize=r=>JSON.parse(JSON.stringify(r))
const outputIssues=(schema,r)=>{const ok=ajv.validate(schema,normalize(r));return ok?[]:ajv.errors.map(e=>({path:e.instancePath,keyword:e.keyword,message:e.message}))}
async function connect(flags,env={}){const c=new Client({name:'mcp-final-audit',version:'1'});await c.connect(new StdioClientTransport({command:process.execPath,args:['mcp.js',...flags],env:{...clean,...env}}));return c}
const clients=[]
const rows=[]
function nativeFailure(r,name){assert.equal(r.isError,true,name);assert.equal(r.structuredContent?.ok,false,name);assert.equal(r.structuredContent?.tool,name);assert.equal(typeof r.structuredContent?.error?.code,'string',name);assert.equal(typeof r.structuredContent?.error?.message,'string',name);const text=r.content.find(x=>x.type==='text');assert.ok(text,name);assert.equal(JSON.parse(text.text).ok,false,name);return r.structuredContent.error.code}
async function call(c,name,args={}){return c.callTool({name,arguments:args})}
let base
try{
  const full=await connect([]),compact=await connect(['--compact','--lean']);clients.push(full,compact)
  const direct=(await full.listTools()).tools,short=(await compact.listTools()).tools
  const registered=list()
  assert.equal(direct.length,registered.length);assert.deepEqual(direct,registered);assert.equal(new Set(direct.map(x=>x.name)).size,direct.length)
  assert.equal(short.length,19);for(const row of short)assert.deepEqual(row,direct.find(x=>x.name===row.name))
  for(const t of direct){assert.ok(ajv.validateSchema(t.inputSchema),t.name);assert.ok(ajv.validateSchema(t.outputSchema),t.name);assert.equal(t.inputSchema.type,'object');assert.equal(t.inputSchema.additionalProperties,false);assert.ok(t.description.trim());assert.ok(t.outputSchema?.type==='object');assert.deepEqual(t.annotations,tools.get(t.name).info.annotations)}
  const pages=[];for(let offset=0;;){const r=await call(compact,'system.search',{query:'',limit:120,offset});assert.equal(r.isError,false);const d=r.structuredContent.result;assert.equal(d.total,direct.length);pages.push(...d.tools.map(x=>x.name));if(d.next===null)break;offset=d.next}
  assert.deepEqual(pages,direct.map(x=>x.name))
  const beforeFull=(await call(full,'workspace.inspect')).structuredContent.version
  const beforeCompact=(await call(compact,'system.invoke',{tool:'workspace.inspect'})).structuredContent.version
  base=new Engine(join(temp,'seed.sqlite'));base.store.db.close();base=null
  const rowNames=[]
  for(const d of direct){
    const t=tools.get(d.name),ex=d.inputSchema.examples[0],parsed=t.schema.safeParse(ex)
    const discover=await call(compact,'system.describe',{tool:d.name});assert.equal(discover.isError,false,d.name)
    const data=discover.structuredContent.result
    assert.deepEqual({name:data.name,description:data.description,inputSchema:data.inputSchema,outputSchema:data.outputSchema,annotations:data.annotations},d,d.name)
    assert.equal(data.effect,t.effect);assert.deepEqual(data.example,ex)
    const exact=await call(compact,'system.search',{query:d.name,limit:1});assert.equal(exact.structuredContent.result.tools[0]?.name,d.name)
    const invalid={__mcp_audit_unrecognized__:true}
    const fullErr=await call(full,d.name,invalid),compactErr=d.name==='system.invoke'?await call(compact,d.name,invalid):await call(compact,'system.invoke',{tool:d.name,args:invalid})
    const fullBad=nativeFailure(fullErr,d.name)
    const compactBad=nativeFailure(compactErr,d.name)
    assert.deepEqual(outputIssues(d.outputSchema,fullErr.structuredContent),[],d.name);assert.deepEqual(outputIssues(d.outputSchema,compactErr.structuredContent),[],d.name)
    assert.equal(compactBad,fullBad,d.name)
    const zodIssues=parsed.success?[]:parsed.error.issues.map(i=>({path:i.path.join('.'),code:i.code,...(i.keys?{keys:i.keys}:{})}))
    const row={name:d.name,effect:t.effect,namespace:d.name.split('.')[0],listedDefault:true,listedCompact:short.some(x=>x.name===d.name),listedDescriptorSha256:digest(d),describeExact:true,exactSearchTop1:true,invalidDirect:fullBad,invalidCompact:compactBad,exampleSchemaValid:parsed.success,exampleSchemaIssues:zodIssues}
    if(['external','external-read'].includes(t.effect))row.exampleRun={status:'NOT_RUN_EXTERNAL_PROVIDER'}
    else if(!parsed.success)row.exampleRun={status:'NOT_RUN_SCHEMA_PLACEHOLDER_OR_STALE'}
    else{
      // A fresh seeded native DB for each operation: no accumulated state, no
      // package project DB. Example calls are smoke, not end-to-end assertions.
      const db=join(temp,'probe.sqlite');copyFileSync(join(temp,'seed.sqlite'),db)
      let e
      try{e=new Engine(db);const before=e.store.load('woodland').row.version
        const r=await e.execute(d.name,structuredClone(ex),'safe-example-audit');const after=e.store.load('woodland').row.version
        row.exampleRun=r.ok?{status:'SUCCESS_RETURN',versionDelta:after-before,outputSchemaIssues:outputIssues(d.outputSchema,r),resultKeys:Object.keys(r.result??{}).sort(),...(typeof r.result?.status==='string'?{resultStatus:r.result.status}:{}),...(typeof r.result?.validated==='boolean'?{validated:r.result.validated}:{}),...(typeof r.result?.available==='boolean'?{available:r.result.available}:{})}:{status:'REJECTED',code:r.error.code,message:String(r.error?.message).slice(0,300),versionDelta:after-before}
      }catch(error){row.exampleRun={status:'UNEXPECTED_THROW',code:error.code??'ERROR',message:String(error.message).slice(0,300)}}finally{e?.store.db.close();for(const suffix of ['','-wal','-shm'])rmSync(db+suffix,{force:true})}
    }
    rows.push(row);rowNames.push(row.name)
    if(rows.length%40===0)console.log(`${rows.length}/${direct.length}`)
  }
  assert.equal((await call(full,'workspace.inspect')).structuredContent.version,beforeFull)
  assert.equal((await call(compact,'system.invoke',{tool:'workspace.inspect'})).structuredContent.version,beforeCompact)
  // Read actual prompts and resources at least once through client.
  const p=(await full.listPrompts()).prompts,r=(await full.listResources()).resources,tpl=(await full.listResourceTemplates()).resourceTemplates
  const promptArgs={subject:'winter ornament',assetId:'cottage',subjects:'foliage'}
  for(const prompt of p){const args=Object.fromEntries(prompt.arguments.filter(x=>x.required).map(x=>[x.name,promptArgs[x.name]]));assert.equal((await full.getPrompt({name:prompt.name,arguments:args})).messages.length,1)}
  for(const resource of r){const actual=await full.readResource({uri:resource.uri});assert.equal(actual.contents[0].uri,resource.uri);assert.equal(actual.contents[0].mimeType,resource.mimeType)}
  // Optional only: actual explicit startup, 3 descriptors, no effect on compact
  // startup and no network. Use named Python executable from invocation if given.
  const python=process.argv[3]??'python3',opts={SPRITEFORGE_PYTHON_ANALYSIS:'1',SPRITEFORGE_PYTHON_EXECUTABLE:python}
  const optFull=await connect([],opts),optCompact=await connect(['--compact','--lean'],opts);clients.push(optFull,optCompact)
  const opt=(await optFull.listTools()).tools,pyNames=['python_analysis.health','python_analysis.inspect','python_analysis.review']
  assert.equal(opt.length,direct.length+3);assert.deepEqual(opt.slice(0,direct.length),direct);assert.deepEqual(opt.slice(direct.length).map(x=>x.name),pyNames);assert.deepEqual((await optCompact.listTools()).tools,short)
  const pyArgs=[{}, {assetId:'cottage'},{assetId:'cottage',options:{mode:'grid',scale:2}}]
  for(const [i,name] of pyNames.entries()){
    const d=opt.find(x=>x.name===name),desc=await call(optCompact,'system.describe',{tool:name});assert.equal(desc.isError,false);assert.deepEqual(desc.structuredContent.result.inputSchema,d.inputSchema)
    const directBad=nativeFailure(await call(optFull,name,{__mcp_audit_unrecognized__:true}),name)
    const compactBad=nativeFailure(await call(optCompact,'system.invoke',{tool:name,args:{__mcp_audit_unrecognized__:true}}),name);assert.equal(directBad,compactBad)
    const args=pyArgs[i],success=await call(optCompact,'system.invoke',{tool:name,args});const byDirect=await call(optFull,name,args)
    assert.equal(success.structuredContent.ok,byDirect.structuredContent.ok,name);if(success.structuredContent.ok)assert.deepEqual(success.structuredContent.result,byDirect.structuredContent.result)
    rows.push({name,effect:'read',namespace:'python_analysis',listedDefault:false,listedOptional:true,listedCompact:false,describeExact:true,invalidDirect:directBad,invalidCompact:compactBad,optionalPythonProbe:{ok:success.structuredContent.ok,resultKeys:Object.keys(success.structuredContent.result??{}),available:success.structuredContent.result?.available,code:success.structuredContent.error?.code}})
  }
  assert.equal((await call(optFull,'workspace.inspect')).structuredContent.version,1);assert.equal((await call(optCompact,'system.invoke',{tool:'workspace.inspect'})).structuredContent.version,1)
  const stats={totalDefault:direct.length,totalOptional:opt.length,compact:short.length,defaultListBytes:bytes(direct),compactListBytes:bytes(short),defaultListSha256:digest(direct),compactListSha256:digest(short),allDescriptionsExact:rows.every(x=>x.describeExact),safeCount:rows.slice(0,direct.length).reduce((a,r)=>(a[r.exampleRun.status]=(a[r.exampleRun.status]??0)+1,a),{}),exampleSchemaInvalid:rows.slice(0,direct.length).filter(x=>!x.exampleSchemaValid).length,exampleOutputSchemaViolations:rows.slice(0,direct.length).filter(x=>x.exampleRun.outputSchemaIssues?.length).map(x=>x.name),promptCount:p.length,resourceCount:r.length,resourceTemplateCount:tpl.length,elapsedMs:Date.now()-started,notes:'Success-return smoke is not an independently asserted feature test. External provider hooks never called with valid inputs.'}
  writeFileSync(join(out,'probe-summary.json'),JSON.stringify(stats,null,2)+'\n');writeFileSync(join(out,'tool-probe-matrix.json'),JSON.stringify(rows,null,2)+'\n');console.log(JSON.stringify(stats,null,2))
}finally{for(const c of clients.reverse())await c.close();base?.store.db.close();rmSync(temp,{recursive:true,force:true,maxRetries:5,retryDelay:100})}
