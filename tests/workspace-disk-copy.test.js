import test from 'node:test'
import assert from 'node:assert/strict'
import { randomBytes, createHash } from 'node:crypto'
import { existsSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { execFileSync } from 'node:child_process'
import { DatabaseSync } from 'node:sqlite'
import { Store } from '../core/store.js'
import { newProject } from '../core/content.js'
import { copyWorkspaceFile } from '../core/workspace-disk-copy.js'
import { downloadWorkspaceBackup, readWorkspaceBackup, workspaceBackupLimit } from '../core/workspace-backup.js'

const hash=data=>createHash('sha256').update(data).digest('hex')
const cli=(args,source)=>JSON.parse(execFileSync(process.execPath,['cli.js',...args],{
  cwd:new URL('../',import.meta.url),env:{...process.env,SPRITEFORGE_DB:source},encoding:'utf8'
})).result
const allRows = db=>Object.fromEntries(['projects','revisions','snapshots','audit'].map(t=>[t,db.prepare('SELECT * FROM '+t+' ORDER BY '+(t==='projects'?'id':t==='snapshots'?'project,name':'n')).all()]))
const blobList = db=>db.prepare('SELECT id,length(data) AS bytes FROM blobs ORDER BY id').all()
const tableCount = db=>db.prepare('SELECT COUNT(*) AS n FROM blobs').get().n

test('CLI makes/restores a real >64 MiB committed workspace with historical pixel blobs, WAL, named snapshot and audit intact', {timeout:120000}, async()=>{
  const dir=mkdtempSync(join(tmpdir(),'sf-large-workspace-')),src=join(dir,'active.sqlite'),bak=join(dir,'backup.sqlite'),restored=join(dir,'working.sqlite')
  const store=new Store(src)
  try{
    const {p}=store.load('woodland')
    const images=[]
    // Native 512×512 RGBA layers in real Store revisions, no zero-padding
    // or artificial unused database pages are needed to exceed 64 MiB.
    const first={w:512,h:512,data:randomBytes(512*512*4)}
    const asset=store.add(p,'Large history fixture','Tests',[{name:'Native pixels',image:first}])
    for(let i=0;i<67;i++){
      const image=i===0?first:{w:512,h:512,data:randomBytes(512*512*4)}
      asset.layers[0].pixels=store.put(image)
      store.save(p,store.row(p.id),'Historical pixels '+i)
      store.record(p.id,{operation:'fixture',i})
      if(i===0 || i===32 || i===66) images.push({rev:store.row(p.id).head,sha:hash(image.data)})
      if(i===32)store.db.prepare('INSERT INTO snapshots VALUES(?,?,?)').run(p.id,'Native mid-history',store.row(p.id).head)
    }
    const latest=store.row(p.id).head
    store.restore({p}, images[1].rev,[latest])
    const expected=allRows(store.db),blobs=blobList(store.db)
    assert.ok(blobs.reduce((sum,x)=>sum+x.bytes,0)>workspaceBackupLimit)
    assert.ok(statSync(src+'-wal').size>0,'real committed WAL pages')
    // No user-facing 64 MiB browser guard was removed.
    await assert.rejects(downloadWorkspaceBackup(store),/64 MiB browser limit/)
    // Leave a genuine uncommitted write open. It must not leak into the copy.
    store.db.exec('BEGIN IMMEDIATE')
    store.db.prepare("UPDATE projects SET redo='[99999]' WHERE id=?").run(p.id)
    const copy=cli(['workspace-backup',bak],src)
    assert.ok(copy.bytes>workspaceBackupLimit)
    assert.ok(copy.standalone && !copy.compacted)
    store.db.exec('ROLLBACK')
    assert.deepEqual(allRows(store.db),expected)
    assert.deepEqual(blobList(store.db),blobs)
    const output=cli(['workspace-restore',bak,restored],src)
    assert.deepEqual(output.counts,copy.counts)
    assert.ok(output.bytes>workspaceBackupLimit)
    const r=new Store(restored)
    try{
      assert.deepEqual(allRows(r.db),expected)
      assert.deepEqual(blobList(r.db),blobs)
      for(const image of images){
        const old=r.load(p.id,image.rev).p.assets[asset.id]
        assert.equal(hash(r.pixels(old,old.layers[0].pixels).data),image.sha)
      }
      assert.equal(r.row(p.id).head,images[1].rev)
      assert.deepEqual(JSON.parse(r.row(p.id).redo),[latest])
      const current=r.load(p.id)
      current.p.assets[asset.id].name='Recovered edit'
      r.save(current.p,current.row,'Recovered edit')
      assert.notEqual(r.row(p.id).head,store.row(p.id).head)
    }finally{r.db.close()}
    const verified=new DatabaseSync(bak,{readOnly:true})
    try{assert.deepEqual(allRows(verified),expected);assert.deepEqual(blobList(verified),blobs)}finally{verified.close()}
    await assert.rejects(copyWorkspaceFile(src,bak),/already exists/)
    await assert.rejects(copyWorkspaceFile(bak,src,{restore:true}),/already exists/)
    await assert.rejects(copyWorkspaceFile(src,join(dir,'bad-restore.sqlite'),{restore:true}),/standalone/)
    console.log('Verified full-workspace bytes:',copy.bytes,'restored:',output.bytes,'historical compressed blobs:',tableCount(store.db))
  }finally{if(store.db.isTransaction)store.db.exec('ROLLBACK');store.db.close();rmSync(dir,{recursive:true,force:true})}
})

test('legacy browser backup recovers a new full editable workspace; compaction only reclaims free pages in copy', async()=>{
  const dir=mkdtempSync(join(tmpdir(),'sf-small-workspace-')),src=join(dir,'active.sqlite'),legacy=join(dir,'legacy.sqlite'),compact=join(dir,'compact.sqlite'),restored=join(dir,'restore.sqlite')
  const store=new Store(src)
  try{
    const {p,row}=store.load('woodland')
    store.save({...p,name:'Committed recovery'},row,'Rename')
    // Simulate previously freed pages without deleting or compacting real history.
    store.db.exec('CREATE TABLE scratch_fixture (data BLOB); INSERT INTO scratch_fixture VALUES(zeroblob(4194304)); DROP TABLE scratch_fixture;')
    const before=allRows(store.db),blobs=blobList(store.db)
    const legacyBytes=await downloadWorkspaceBackup(store)
    writeFileSync(legacy,legacyBytes)
    assert.equal((await readWorkspaceBackup(legacyBytes)).projects[0].name,'Committed recovery')
    const restoredCopy=await copyWorkspaceFile(legacy,restored,{restore:true})
    assert.ok(restoredCopy.standalone)
    const compactCopy=await copyWorkspaceFile(src,compact,{compact:true})
    assert.ok(compactCopy.bytes<legacyBytes.length)
    assert.deepEqual(allRows(store.db),before);assert.deepEqual(blobList(store.db),blobs)
    for(const file of [restored,compact]){
      const db=new DatabaseSync(file,{readOnly:true})
      try{assert.deepEqual(allRows(db),before);assert.deepEqual(blobList(db),blobs)}finally{db.close()}
    }
    const broken=join(dir,'broken.sqlite');writeFileSync(broken,Buffer.from('not SQLite'))
    await assert.rejects(copyWorkspaceFile(broken,join(dir,'invalid-new.sqlite'),{restore:true}),/valid SQLite/)
    const sidecar=join(dir,'destination.sqlite-wal');writeFileSync(sidecar,'preserve')
    await assert.rejects(copyWorkspaceFile(src,join(dir,'destination.sqlite')),/sidecar already exists/)
    assert.equal(readFileSync(sidecar,'utf8'),'preserve')
    const malicious=join(dir,'unexpected-schema.sqlite');writeFileSync(malicious,legacyBytes)
    const db=new DatabaseSync(malicious)
    db.exec('CREATE TRIGGER hidden_mutation AFTER UPDATE ON projects BEGIN DELETE FROM audit; END;')
    db.close()
    await assert.rejects(copyWorkspaceFile(malicious,join(dir,'unsafe.sqlite'),{restore:true}),/supported Spriteforge workspace schema/)
    assert.ok(!existsSync(join(dir,'unsafe.sqlite')))
    assert.ok(!existsSync(join(dir,'invalid-new.sqlite')))
    const missingHead=join(dir,'missing-head.sqlite');writeFileSync(missingHead,legacyBytes)
    const malformed=new DatabaseSync(missingHead)
    malformed.exec('UPDATE projects SET head=9999999;');malformed.close()
    await assert.rejects(copyWorkspaceFile(missingHead,join(dir,'missing-head-new.sqlite'),{restore:true}),/missing project head/)
    assert.ok(!existsSync(join(dir,'missing-head-new.sqlite')))
  }finally{store.db.close();rmSync(dir,{recursive:true,force:true})}
})

test('full restore rejects malformed active or historical JSON and graph without deleting evidence', async()=>{
  const dir=mkdtempSync(join(tmpdir(),'sf-malformed-history-')),src=join(dir,'active.sqlite'),trusted=join(dir,'trusted.sqlite')
  const store=new Store(src)
  try{
    const {p,row}=store.load('woodland'),oldHead=row.head
    store.save({...p,name:'Current'},row,'Rename')
    const head=store.row(p.id).head
    store.record(p.id,{operation:'Fixture'})
    store.save(newProject('another-project','Another project'),null,'Initialize')
    const otherHead=store.row('another-project').head
    store.db.prepare('INSERT INTO snapshots VALUES(?,?,?)').run(p.id,'Old',oldHead)
    await copyWorkspaceFile(src,trusted)
    const bytes=readFileSync(trusted)
    const cases=[
      ['active-json', db=>db.prepare("UPDATE revisions SET doc='not JSON' WHERE n=?").run(head), /malformed revision JSON/],
      ['historical-json', db=>db.prepare("UPDATE revisions SET doc='not JSON' WHERE n=?").run(oldHead), /malformed revision JSON/],
      ['wrong-identity', db=>db.prepare("UPDATE revisions SET doc=json_set(doc,'$.id','other') WHERE n=?").run(oldHead), /invalid revision identity/],
      ['duplicate-identity', db=>{const {doc}=db.prepare('SELECT doc FROM revisions WHERE n=?').get(oldHead);db.prepare('UPDATE revisions SET doc=? WHERE n=?').run(doc.slice(0,-1)+',"id":"other"}',oldHead)}, /ambiguous duplicate/],
      ['broken-shape', db=>db.prepare("UPDATE revisions SET doc=json_remove(doc,'$.assets') WHERE n=?").run(oldHead), /invalid revision identity or document shape/],
      ['missing-parent', db=>db.prepare('UPDATE revisions SET parent=999999 WHERE n=?').run(head), /invalid revision parent/],
      ['cross-project-parent', db=>db.prepare('UPDATE revisions SET parent=? WHERE n=?').run(otherHead,head), /invalid revision parent/],
      ['forward-parent-cycle', db=>db.prepare('UPDATE revisions SET parent=? WHERE n=?').run(head,oldHead), /invalid revision parent/],
      ['missing-revision-project', db=>db.prepare("UPDATE revisions SET project='missing' WHERE n=?").run(oldHead), /snapshot revision or project/],
      ['redo-invalid-json', db=>db.exec("UPDATE projects SET redo='broken'"), /malformed redo JSON/],
      ['redo-object', db=>db.exec("UPDATE projects SET redo='{}'"), /redo history must be an array/],
      ['redo-missing', db=>db.exec("UPDATE projects SET redo='[999999]'"), /invalid redo revision/],
      ['redo-cross-project', db=>db.prepare('UPDATE projects SET redo=? WHERE id=?').run(JSON.stringify([otherHead]),p.id), /invalid redo revision/],
      ['redo-string', db=>db.prepare('UPDATE projects SET redo=?').run(JSON.stringify([String(oldHead)])), /invalid redo revision/],
      ['audit-invalid', db=>db.exec("UPDATE audit SET detail='broken'"), /malformed audit JSON/],
      ['audit-orphan', db=>db.exec("UPDATE audit SET project='missing'"), /missing audit project/],
    ]
    for(const [name,mutate,error] of cases){
      const file=join(dir,name+'.sqlite'),output=join(dir,name+'-restored.sqlite'),snapshot=join(dir,name+'-preserved.sqlite')
      writeFileSync(file,bytes)
      const db=new DatabaseSync(file)
      try{mutate(db);assert.equal(db.prepare('PRAGMA integrity_check').get().integrity_check,'ok')}finally{db.close()}
      const before=readFileSync(file)
      // Structural SQLite backup remains allowed to support offline manual
      // repair without destructive deletion or loss of the original.
      const preserved=await copyWorkspaceFile(file,snapshot)
      assert.ok(preserved.standalone)
      await assert.rejects(copyWorkspaceFile(snapshot,output,{restore:true}),error,name)
      assert.ok(!existsSync(output),name)
      assert.deepEqual(readFileSync(file),before,name+' source changed')
      const a=new DatabaseSync(file,{readOnly:true}), b=new DatabaseSync(snapshot,{readOnly:true})
      try{assert.deepEqual(allRows(a),allRows(b),name+' history lost')}finally{a.close();b.close()}
    }
  }finally{store.db.close();rmSync(dir,{recursive:true,force:true})}
})
