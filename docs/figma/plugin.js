// El generador recibe las composiciones del club incluidas al final de este archivo.
async function construir(modelo) {
  const page = figma.currentPage;
  if (page.children.some(n=>n.getPluginData('sakila')==='SIS214')) {
    figma.notify('Ya existe una versión en esta página. Usa una página vacía para generar otra.');
    return;
  }
  const paint = (r,g,b)=>({type:'SOLID',color:{r:r/255,g:g/255,b:b/255}});
  function color(css) {
    if (css.startsWith('#')) return paint(...[1,3,5].map(i=>parseInt(css.slice(i,i+2),16)));
    const vals=css.match(/[\d.]+/g)||['245','241','232']; return paint(+vals[0],+vals[1],+vals[2]);
  }
  const fonts=(await figma.listAvailableFontsAsync()).map(f=>f.fontName);
  function choose(families,bold=false,italic=false){
    for(const family of families){
      const matches=fonts.filter(f=>f.family===family);
      const match=matches.find(f=> (bold?/Bold|Semibold/i.test(f.style):!/bold|black|light|thin|medium/i.test(f.style)) && (italic?/italic/i.test(f.style):!/italic/i.test(f.style)));
      if(match)return match;
    }
    return fonts.find(f=>f.family==='Inter'&&f.style==='Regular')||fonts[0];
  }
  const fontCache=new Map();
  for(const serif of [false,true])for(const bold of [false,true])for(const italic of [false,true]){
    const font=choose(serif?['Georgia','Noto Serif','Inter']:['Segoe UI','Inter'],bold,italic);
    await figma.loadFontAsync(font);fontCache.set([serif,bold,italic].join(),font);
  }
  function frame(parent,name,x,y,w,h,bg){
    const n=figma.createFrame();parent.appendChild(n);n.name=name;n.resize(w,h);n.x=x;n.y=y;n.fills=[color(bg)];return n;
  }
  function rect(parent,name,x,y,w,h,fill){
    const n=figma.createRectangle();parent.appendChild(n);n.name=name;n.resize(Math.max(1,w),Math.max(1,h));n.x=x;n.y=y;n.fills=[color(fill)];return n;
  }
  function label(parent,text,x,y,size,fill,bold=false,serif=false,italic=false){
    const n=figma.createText();parent.appendChild(n);n.fontName=fontCache.get([serif,bold,italic].join());n.fontSize=Math.max(7,size);
    n.characters=text;n.x=x;n.y=y;n.fills=[color(fill)];n.name=text.slice(0,64);return n;
  }
  const root=frame(page,'Sakila · Sistema de diseño',0,0,1100,760,'#101211');
  root.setPluginData('sakila','SIS214');
  label(root,'Sakila · Club de Videos',40,32,40,'#f5f1e8',false,true);
  label(root,'Sistema de diseño   /   vue/css/variables.css',40,96,19,'#d8ad68');
  const collection=figma.variables.createVariableCollection('Sakila · Interfaz');
  const tokens={};
  modelo.colors.forEach(([name,value],i)=>{
    const v=figma.variables.createVariable(name,collection,'COLOR');v.setValueForMode(collection.defaultModeId,color(value).color);
    tokens[value.toLowerCase()]=v;
    const x=40+(i%5)*208,y=157+Math.floor(i/5)*74;
    const chip=rect(root,name,x,y,34,34,value);
    chip.fills=[figma.variables.setBoundVariableForPaint(color(value),'color',v)];
    label(root,name.replace('--color-',''),x+41,y,14,'#f5f1e8',true);
    label(root,value,x+41,y+18,13,'#b6bab1');
  });
  for(const [key,value] of Object.entries({ 'espacio/8':8,'espacio/16':16,'espacio/24':24,'radio/sm':5.6,'radio/md':12,'radio/lg':19.2})){
    const v=figma.variables.createVariable(key,collection,'FLOAT');v.setValueForMode(collection.defaultModeId,value);
  }
  const styles={};
  for(const [name,size,serif] of [['Título',45,true],['Sección',32,true],['Cuerpo',16,false],['Etiqueta',12,false]]){
    const s=figma.createTextStyle();s.name='Sakila/'+name;s.fontName=fontCache.get([serif,false,false].join());s.fontSize=size;styles[name]=s;
  }
  label(root,'Título y secciones',40,407,32,'#f5f1e8',false,true);
  label(root,'Cuerpo de texto · 16 px     Etiqueta · 12 px',40,461,16,'#b6bab1');
  const masters={};const definitions=[['button','Botón',155,44,'#d8ad68'],['input','Entrada',246,44,'#111412'],['article','Tarjeta',242,104,'#181b19']];
  let xpos=40;
  for(const [key,title,w,h,fill] of definitions){
    const c=figma.createComponent();root.appendChild(c);c.name='Sakila/'+title;c.resize(w,h);c.x=xpos;c.y=531;c.cornerRadius=6;
    c.fills=[tokens[fill]?figma.variables.setBoundVariableForPaint(color(fill),'color',tokens[fill]):color(fill)];
    c.strokes=[color('#343a32')];const t=label(c,title,12,12,16,key==='button'?'#191a15':'#f5f1e8',true);
    const titleProp=c.addComponentProperty('Etiqueta','TEXT',title);t.componentPropertyReferences={characters:titleProp};
    masters[key]={c,titleProp};xpos+=w+35;
  }
  label(root,'Abre un flujo en Presentar. Los textos y controles son editables en el inspector.',40,677,16,'#b6bab1');
  const links=[],frames=new Map(),names={inicio:'Inicio',catalogo:'Catálogo',pelicula:'Ficha',carrito:'Carrito','mi-club':'Mi club',favoritos:'Favoritos',ayuda:'Ayuda',cuenta:'Cuenta',admin:'Administración',acceder:'Iniciar sesión',registro:'Crear cuenta',clave:'Cambiar contraseña'};
  let y=0;
  for(const w of [360,768,1280]){
    for(const fidelity of ['Lo-Fi','Hi-Fi']){
      let x=1450;
      for(const s of modelo.screens.filter(s=>s.width===w)){
        const lo=fidelity==='Lo-Fi';
        const fr=frame(page,fidelity+' · '+w+' · '+names[s.route],x,y,w,s.height,lo?'#ffffff':'#101211');
        fr.setPluginData('sakila','SIS214');frames.set([fidelity,w,s.route].join(),fr);
        if(!lo){
          const base=rect(fr,'Composición visual / fotos e iconos',0,0,w,s.height,'#101211');
          const img=figma.createImage(figma.base64Decode(s.image));base.fills=[{type:'IMAGE',imageHash:img.hash,scaleMode:'FILL'}];base.locked=true;
        }
        for(const b of s.blocks){
          if(lo && ['article','header','footer','figure','form','input','button','select','textarea'].includes(b.tag)){
            const n=rect(fr,b.name.slice(0,45),b.x,b.y,b.w,b.h,b.tag==='figure'?'#d0d3d5':'#f0f1f2');
            n.strokes=[color('#999fa3')];n.cornerRadius=2;
          }else if(!lo && ['button','input','select','textarea'].includes(b.tag)){
            const m=masters[b.tag==='button'?'button':'input'];const n=m.c.createInstance();fr.appendChild(n);n.name=b.name;
            n.setProperties({[m.titleProp]:''});n.resize(Math.max(1,b.w),Math.max(1,b.h));n.x=b.x;n.y=b.y;n.cornerRadius=Math.min(b.radius,Math.max(0,b.h/2));
            n.fills=b.color.endsWith(', 0)')?[]:[color(b.color)];n.strokes=[];
          }
        }
        for(const t of s.texts){
          const sz=lo?Math.min(24,t.sz):t.sz;
          const n=label(fr,t.text,t.x,t.y,sz,lo?'#32383b':t.color,t.bold===true,!lo&&t.serif===true,!lo&&t.italic===true);
          if(t.w>0&&n.width>t.w*1.08)n.rescale(Math.max(.55,t.w/n.width));
        }
        for(const b of s.hits){
          if(b.prototype)label(fr,b.name,b.x,b.y,15,lo?'#32383b':'#efc889',true);
          const hit=rect(fr,'Ir a '+names[b.target]+' / '+b.name,b.x,b.y,b.w,b.h,'#ffffff');hit.fills=[{...color('#ffffff'),opacity:.001}];links.push({hit,key:[fidelity,w,b.target].join()});
        }
        x+=w+120;
      }
      y+=2850;
    }
  }
  for(const {hit,key} of links){
    const target=frames.get(key);if(target)await hit.setReactionsAsync([{trigger:{type:'ON_CLICK'},actions:[{type:'NODE',destinationId:target.id,navigation:'NAVIGATE',transition:null,preserveScrollPosition:false}]}]);
  }
  const starts=[360,768,1280].map(w=>({nodeId:frames.get(['Hi-Fi',w,'inicio'].join()).id,name:'Sakila '+w+' px'}));
  page.flowStartingPoints=[...page.flowStartingPoints,...starts];
  figma.viewport.scrollAndZoomIntoView([root]);
}
