import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {serviceShareText,shortServiceShareText,whatsappShareLink} from '../lib/whatsapp.ts'

const sample={
 customerName:'Kumara Perera',
 customerPhone:'0771234567',
 jobNumber:'CCTV-2026-045',
 place:'Nugegoda',
 reason:'Outdoor CCTV camera service',
 status:'assigned',
 kind:'breakdown',
 priority:'high',
 assignedTechnician:'Kasun, Nimal',
 description:'Long technician instructions that should not appear in the quick message',
 latestNote:'Private internal notes that should not be in the quick message',
 jobId:'785d2fdc-2820-4424-bc12-9ec0886cbb76'
}

test('one tap message is Name/Place/Phone/Reason/Assigned Technicians plus the job link',()=>{
 const short=shortServiceShareText(sample)
 const full=serviceShareText(sample)
 assert.ok(short.length<full.length)
 assert.equal(short,[
  'Name = Kumara Perera',
  'Place = Nugegoda',
  'Phone = 0771234567',
  'Reason = Outdoor CCTV camera service',
  'Assigned Technicians = Kasun, Nimal',
  'https://cctv-manager-pro.vercel.app/jobs/785d2fdc-2820-4424-bc12-9ec0886cbb76'
 ].join('\n'))
 assert.doesNotMatch(short,/Long technician instructions|Private internal notes/)
})

test('one tap opens WhatsApp with text encoded but no preselected customer recipient',()=>{
 const short=shortServiceShareText({...sample,customerName:'සිංහල නම',reason:'කැමරා පරීක්ෂාව'})
 const url=new URL(whatsappShareLink(short))
 assert.equal(url.origin,'https://wa.me')
 assert.equal(url.pathname,'/')
 assert.equal(url.searchParams.get('text'),short)
 assert.match(short,/සිංහල නම/)
 assert.match(short,/කැමරා පරීක්ෂාව/)
})

test('short summary has bounded length even with long customer input',()=>{
 const big='Long value '.repeat(300)
 const short=shortServiceShareText({...sample,customerName:big,place:big,reason:big,assignedTechnician:big,jobId:'invalid'})
 assert.ok(short.length<340,short.length.toString())
 assert.doesNotMatch(short,/cctv-manager-pro\.vercel\.app/)
 assert.doesNotMatch(short,/[\r]/)
 assert.match(short,/\.\.\./)
 assert.match(short,/^Assigned Technicians = Long value/m)
 const withLink=shortServiceShareText({...sample,customerName:big,place:big,reason:big,assignedTechnician:big})
 assert.ok(withLink.length<420,withLink.length.toString())
})

test('missing values stay readable in the same five-line layout',()=>{
 const short=shortServiceShareText({...sample,customerPhone:'  ',assignedTechnician:null,jobId:null})
 assert.equal(short.split('\n').length,5)
 assert.match(short,/^Phone = Not Provided$/m)
 assert.match(short,/^Assigned Technicians = Unassigned$/m)
})

test('job link is the last line and only added for a valid job id',()=>{
 const lines=shortServiceShareText(sample).split('\n')
 assert.equal(lines.length,6)
 assert.equal(lines[5],'https://cctv-manager-pro.vercel.app/jobs/785d2fdc-2820-4424-bc12-9ec0886cbb76')
 assert.equal(shortServiceShareText({...sample,jobId:'not-a-job-id'}).split('\n').length,5)
})

test('cutting a long value never splits an emoji or a Sinhala letter, so the link always builds',()=>{
 const emoji=shortServiceShareText({...sample,customerName:'x'.repeat(36)+'😀'+'yyyy'})
 assert.doesNotThrow(()=>whatsappShareLink(emoji))
 assert.match(emoji,/^Name = x{36}😀\.\.\.$/m)
 const sinhala=shortServiceShareText({...sample,customerName:'a'.repeat(36)+'කැ'+'bbbb'})
 assert.doesNotThrow(()=>whatsappShareLink(sinhala))
 assert.match(sinhala,/^Name = a{36}කැ\.\.\.$/m)
 const fitName='කැමරා '.repeat(7).trim()
 assert.ok(fitName.length>40)
 assert.equal(shortServiceShareText({...sample,customerName:fitName}).split('\n')[0],'Name = '+fitName)
})

test('WhatsApp Team remains one click and the optional editor is not rendered',()=>{
 const dash=readFileSync(new URL('../app/dashboard/page.tsx',import.meta.url),'utf8')
 assert.match(dash,/className="action-link whatsapp-quick-action"/)
 assert.match(dash,/whatsappShareLink\(shortMessage\)/)
 assert.match(dash,/target="_blank" rel="noopener noreferrer"/)
 assert.match(dash,/WhatsApp Team/)
 assert.match(dash,/View full service history/)
 assert.doesNotMatch(dash,/TeamWhatsAppShare/)
 assert.doesNotMatch(dash,/Edit WhatsApp Message \(optional\)/)
 assert.doesNotMatch(dash,/serviceShareText\(shareData\)/)
})
