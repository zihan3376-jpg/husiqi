import {readFile,writeFile,mkdir,readdir,copyFile} from 'node:fs/promises';
let page=(await readFile('docs/index.html','utf8')).replace(/^\uFEFF/,'');
function change(before,after){
 if(!page.includes(before))throw new Error('Cannot locate expected page content: '+before);
 page=page.replace(before,()=>after);
}
change('https://xiaoqiqi-travel-album.fantasticabbey4.chatgpt.site/manage','/manage');
change('const trips=[','const trips=[...(/*PUBLISHED_TRIPS*/[]),');
change('const imageUrl=',`const escapeText=value=>String(value).replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const imageUrl=`);
change('id.startsWith("assets/")?id:', '(id.startsWith("assets/")||id.startsWith("/photos/"))?id:');
change("+(trip.cover?\"红墙与琉璃瓦\":label)+","+escapeText(trip.cover?\"红墙与琉璃瓦\":label)+");
for(const value of ['trip.title','trip.date','trip.note','day.note','title'])page=page.replaceAll("'+"+value+"+'","'+escapeText("+value+")+'");
change("[day.date,day.place].filter(Boolean).join(\" · \")+'</h2>", "escapeText([day.date,day.place].filter(Boolean).join(\" · \"))+'</h2>");
change('trip.days[0].photos[0][0].startsWith("assets/")','/^(assets\\/|\\/photos\\/)/.test(trip.days[0].photos[0][0])');
const assets={};
for(const name of await readdir('docs/assets',{recursive:true})){
 const relative=name.replaceAll('\\','/');
 if(!/\.(jpg|png)$/.test(relative))continue;
 if(/^travel-map(?:-outline)?\.png$/.test(relative))continue;
 assets['/assets/'+relative]=[relative.endsWith('.png')?'image/png':'image/jpeg',(await readFile('docs/assets/'+relative)).toString('base64')];
}
await mkdir('dist/server',{recursive:true});
await mkdir('dist/.openai',{recursive:true});
await writeFile('dist/server/site-content.js','export const page='+JSON.stringify(page)+';\nexport const assets='+JSON.stringify(assets)+';\n');
await copyFile('worker/index.js','dist/server/index.js');
await copyFile('.openai/hosting.json','dist/.openai/hosting.json');


