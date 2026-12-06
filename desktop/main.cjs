const {app,BrowserWindow,protocol,net,session}=require('electron');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
protocol.registerSchemesAsPrivileged([{scheme:'qbits',privileges:{standard:true,secure:true,supportFetchAPI:true,corsEnabled:true,stream:true}}]);
app.whenReady().then(()=>{
 const root=path.resolve(__dirname,'..');
 protocol.handle('qbits',request=>{
  const u=new URL(request.url);
  if(u.hostname!=='game')return new Response('Forbidden',{status:403});
  let file;
  try{file=path.resolve(root,'.'+decodeURIComponent(u.pathname==='/'?'/index.html':u.pathname));}catch{return new Response('Bad request',{status:400});}
  if(!file.startsWith(root+path.sep))return new Response('Forbidden',{status:403});
  return net.fetch(pathToFileURL(file).href);
 });
 session.defaultSession.setPermissionRequestHandler((wc,permission,callback)=>callback(permission==='pointerLock'&&wc.getURL().startsWith('qbits://game/')));
 const win=new BrowserWindow({width:1280,height:800,minWidth:800,minHeight:600,backgroundColor:'#000000',autoHideMenuBar:true,webPreferences:{contextIsolation:true,nodeIntegration:false,sandbox:true}});
 win.removeMenu();
 win.webContents.setWindowOpenHandler(()=>({action:'deny'}));
 win.webContents.on('will-navigate',(e,url)=>{if(!url.startsWith('qbits://game/'))e.preventDefault();});
 win.loadURL('qbits://game/index.html');
});
app.on('window-all-closed',()=>app.quit());
