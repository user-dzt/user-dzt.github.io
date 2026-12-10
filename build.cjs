/* Optional, dependency-free rebuild after editing publication records.
   主页编辑器.html generates the same output in the browser; keep the two in step. */
const fs=require('node:fs');
const path=require('node:path');
global.window={};
require(path.join(__dirname,'content.js'));
const data=window.HOMEPAGE;
const escape=value=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
// Author names are "Surname Initials" (Dong Z.); commas only separate people.
const isOwner=a=>a.replace(/,/g,'').replace(/\s+/g,' ').trim()==='Dong Z.';
function authors(p){
  return p.authors.map((a,i)=>(isOwner(a)?'<strong>'+escape(a)+'</strong>':escape(a))+((p.corresponding||[]).includes(i)?'<sup>†</sup>':'')).join(', ');
}
// Papers without a DOI may give a plain url instead.
const paperLink=p=>p.doi?'https://doi.org/'+p.doi:(p.url||'');
const hasTextCover=p=>Array.isArray(p.coverLines)&&p.coverLines.length>0;
function cover(p){
  const lines=p.coverLines.map((line,i)=>'<text x="27" y="'+(92+i*34)+'" font-family="Arial,sans-serif" font-size="25" fill="#34485f">'+escape(line)+'</text>').join('');
  return '<svg xmlns="http://www.w3.org/2000/svg" width="400" height="240" viewBox="0 0 400 240"><title>Typographic cover: '+escape(p.title)+'</title><rect width="400" height="240" fill="#fff"/><rect x="0.5" y="0.5" width="399" height="239" fill="none" stroke="#d9e1e8"/><path d="M27 52h346" stroke="#c5ced8"/>'+lines+'<text x="27" y="213" font-family="Arial,sans-serif" font-size="12" fill="#7c8794">'+escape(p.short+' · '+p.year+' · Zhentao Dong')+'</text></svg>';
}
// Journal metrics after a published paper: JCR quartile and impact factor, or EI for Chinese EI journals.
function indexing(p){
  const parts=[];
  if(p.jcr)parts.push('JCR '+p.jcr);
  if(p.impactFactor)parts.push('IF '+p.impactFactor);
  if(p.ei)parts.push('EI Indexed');
  return parts.length?' <span class="pub-index">'+escape(parts.join(' · '))+'</span>':'';
}
function selected(p){
  const link=paperLink(p);
  return '<article class="paper-box"><div class="paper-image"><div><div class="badge">'+escape(p.short+' '+p.year)+'</div><img src="'+escape(p.cover)+'" alt="'+(hasTextCover(p)?'Typographic cover: ':'Figure: ')+escape(p.title)+'" width="280" height="168" loading="lazy"></div></div><div class="paper-text"><ul><li class="authors">'+authors(p)+'</li><li>'+escape(p.title)+' (<em>'+escape(p.journal)+'</em>, '+escape(p.year)+')'+indexing(p)+'</li>'+(link?'<li><a href="'+escape(link)+'" target="_blank" rel="noopener noreferrer">[paper]</a></li>':'')+'</ul></div></article>';
}
function listed(p){
  const link=paperLink(p);
  const title=link?'<a href="'+escape(link)+'" target="_blank" rel="noopener noreferrer">'+escape(p.title)+'</a>':escape(p.title);
  return '<li>'+authors(p)+', '+title+' <em>'+escape(p.journal)+'</em>, '+(p.details?escape(p.details)+', ':'')+escape(p.year)+(p.chinese?' [In Chinese]':'')+'.'+indexing(p)+'</li>';
}
const selectedHTML=data.publications.filter(p=>p.selected).map(p=>{if(hasTextCover(p))fs.writeFileSync(path.join(__dirname,p.cover),cover(p),'utf8');return selected(p)}).join('\n');
const years=[...new Set(data.publications.map(p=>p.year))].sort().reverse();
const allHTML=years.map(year=>'<section class="publication-year"><h4>🎯 '+escape(year)+'</h4><ul>'+data.publications.filter(p=>p.year===year).map(listed).join('')+'</ul></section>').join('\n');
let html=fs.readFileSync(path.join(__dirname,'index.html'),'utf8');
function replaceBlock(name,value){
  const start='<!-- '+name+' -->',end='<!-- END_'+name+' -->';
  const from=html.indexOf(start);
  if(from<0)throw Error('Missing marker '+name);
  const endAt=html.indexOf(end,from);
  const to=endAt<0?from+start.length:endAt+end.length;
  html=html.slice(0,from)+start+'\n'+value+'\n'+end+html.slice(to);
}
replaceBlock('SELECTED_PUBLICATIONS',selectedHTML);
replaceBlock('COMPLETE_PUBLICATIONS',allHTML);
// underReview holds every unpublished manuscript; status 'minor' / 'submitted' / 'preparation' moves one to
// the Accept after Minor Revision / Submitted / In Preparation list, no status means Under Review.
const manuscript=label=>p=>'<li><div>'+escape(p.title)+'</div><div class="authors">'+authors(p)+' · <em>'+label+'</em></div></li>';
const statusOf=p=>['minor','submitted','preparation'].includes(p.status)?p.status:'review';
const manuscripts=(status,label)=>(data.underReview||[]).filter(p=>statusOf(p)===status).map(manuscript(label)).join('\n');
// The editor adds this section on its first save; until then the marker may be missing if no paper needs it.
const minor=manuscripts('minor','Accept after Minor Revision');
if(minor||html.includes('<!-- ACCEPT_MINOR -->'))replaceBlock('ACCEPT_MINOR',minor);
replaceBlock('UNDER_REVIEW',manuscripts('review','Under Review'));
replaceBlock('SUBMITTED',manuscripts('submitted','Submitted'));
replaceBlock('IN_PREPARATION',manuscripts('preparation','In Preparation'));
// Each data-t wrapper has no nested element of its own tag type.
// Keep the default English HTML in sync with the bilingual content file.
html=html.replace(/<([a-z][\w-]*)(\s[^>]*\bdata-t="([^"]+)"[^>]*)>[\s\S]*?<\/\1>/g,(match,tag,attrs,key)=>{
  const value=data.translations.en[key];
  if(value===undefined)throw Error('Missing English text: '+key);
  return '<'+tag+attrs+'>'+value+'</'+tag+'>';
});
fs.writeFileSync(path.join(__dirname,'index.html'),html,'utf8');
console.log('Built '+data.publications.filter(p=>p.selected).length+' selected papers, '+data.publications.length+' published records, '+(data.underReview||[]).length+' under-review records, and publication title covers.');
