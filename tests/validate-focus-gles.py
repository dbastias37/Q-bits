#!/usr/bin/env python3
"""Optional real GLSL/pixel regression check for held-piece focus.

Run from any directory:
    python tests/validate-focus-gles.py [path/to/assets/js/game.js]

Requires Python 3, Node.js for the game geometry fixture, and a system libEGL.so.1 implementation
supporting EGL_EXT_platform_base + surfaceless OpenGL ES (for example Mesa
llvmpipe). No Python/Node packages, app dependencies, network or display server
are needed. Capability failures are errors, never silent passes.

This compiles and links the actual scene/focus shaders, then renders a 64x64
texture fixture on real GLES. It verifies that disabled focus preserves pixels,
held-mask pixels remain sharp, the room softens, and foreground silhouettes do
not bleed into the room. This is not a browser or full-game visual test.
"""
import ctypes as C
import json
import math
import os
import re
import subprocess
import sys
from pathlib import Path
E=C.CDLL('libEGL.so.1')
def egl(name,result,*args):
 f=getattr(E,name);f.restype=result;f.argtypes=list(args);return f
getproc=egl('eglGetProcAddress',C.c_void_p,C.c_char_p)
def gl(name,result,*args):
 p=getproc(name.encode())
 if not p:raise RuntimeError('Missing GL procedure '+name)
 return C.CFUNCTYPE(result,*args)(p)
getDisplay=C.CFUNCTYPE(C.c_void_p,C.c_uint,C.c_void_p,C.POINTER(C.c_int))(getproc(b'eglGetPlatformDisplayEXT'))
d=getDisplay(0x31DD,None,None)
major=C.c_int();minor=C.c_int()
assert egl('eglInitialize',C.c_uint,C.c_void_p,C.POINTER(C.c_int),C.POINTER(C.c_int))(d,C.byref(major),C.byref(minor)), 'eglInitialize failed'
attrs=(C.c_int*13)(0x3033,1,0x3040,4,0x3024,8,0x3023,8,0x3022,8,0x3021,8,0x3038)
config=C.c_void_p();count=C.c_int()
assert egl('eglChooseConfig',C.c_uint,C.c_void_p,C.POINTER(C.c_int),C.POINTER(C.c_void_p),C.c_int,C.POINTER(C.c_int))(d,attrs,C.byref(config),1,C.byref(count)) and count.value
assert egl('eglBindAPI',C.c_uint,C.c_uint)(0x30A0)
pbufferAttrs=(C.c_int*5)(0x3057,16,0x3056,16,0x3038)
surf=egl('eglCreatePbufferSurface',C.c_void_p,C.c_void_p,C.c_void_p,C.POINTER(C.c_int))(d,config,pbufferAttrs)
ctxAttrs=(C.c_int*3)(0x3098,3 if os.environ.get('QBITS_RENDER_BACKEND')=='webgl2' else 2,0x3038)
ctx=egl('eglCreateContext',C.c_void_p,C.c_void_p,C.c_void_p,C.c_void_p,C.POINTER(C.c_int))(d,config,None,ctxAttrs)
assert ctx and surf
assert egl('eglMakeCurrent',C.c_uint,C.c_void_p,C.c_void_p,C.c_void_p,C.c_void_p)(d,surf,surf,ctx)
getString=gl('glGetString',C.c_char_p,C.c_uint)
print(json.dumps({'version':getString(0x1F02).decode(),'renderer':getString(0x1F01).decode()}))
create=gl('glCreateShader',C.c_uint,C.c_uint)
shaderSource=gl('glShaderSource',None,C.c_uint,C.c_int,C.POINTER(C.c_char_p),C.POINTER(C.c_int))
compileShader=gl('glCompileShader',None,C.c_uint)
getShader=gl('glGetShaderiv',None,C.c_uint,C.c_uint,C.POINTER(C.c_int))
getLog=gl('glGetShaderInfoLog',None,C.c_uint,C.c_int,C.POINTER(C.c_int),C.c_char_p)
compiled={}
game_path = Path(sys.argv[1]) if len(sys.argv) > 1 else Path(__file__).resolve().parents[1] / 'assets/js/game.js'
source=game_path.read_text()+'\n'+game_path.with_name('graphics.js').read_text()
def compile_stage(kind,body,name):
 shader=create(kind);text=C.c_char_p(body.encode());shaderSource(shader,1,C.byref(text),None);compileShader(shader)
 status=C.c_int();getShader(shader,0x8B81,C.byref(status));log=C.create_string_buffer(8192);getLog(shader,len(log),None,log)
 print(json.dumps({'shader':name,'compiled':bool(status.value),'log':log.value.decode()}))
 if not status.value:sys.exit(1)
 return shader
for name,body in re.findall(r'(?:const|let)\s+(\w+)\s*=\s*`([\s\S]*?)`',source):
 kind=0x8B31 if 'gl_Position' in body else 0x8B30 if 'gl_FragColor' in body else None
 if kind is None:continue
 if '${' in body:raise RuntimeError('Interpolated shader requires explicit extraction: '+name)
 compiled[name]=compile_stage(kind,body,name)
 if name=='vertexSource':scene_vertex=body
if not compiled:raise RuntimeError('No shader strings found')
createProgram=gl('glCreateProgram',C.c_uint)
attach=gl('glAttachShader',None,C.c_uint,C.c_uint)
link=gl('glLinkProgram',None,C.c_uint)
getProgram=gl('glGetProgramiv',None,C.c_uint,C.c_uint,C.POINTER(C.c_int))
programLog=gl('glGetProgramInfoLog',None,C.c_uint,C.c_int,C.POINTER(C.c_int),C.c_char_p)
pairs=[('vertexSource','fragmentSource'),('focusVertexSource','focusFragmentSource'),('vertex','fragment'),('vertex','blurFragment')]
for a,b in pairs:
 if a not in compiled or b not in compiled:continue
 p=createProgram();attach(p,compiled[a]);attach(p,compiled[b]);link(p);status=C.c_int();getProgram(p,0x8B82,C.byref(status));log=C.create_string_buffer(8192);programLog(p,len(log),None,log)
 print(json.dumps({'program':[a,b],'linked':bool(status.value),'log':log.value.decode()}))
 if not status.value:sys.exit(1)

# Real texture fixture: linear sampling matches the production framebuffer.
W=H=64
getUniform=gl('glGetUniformLocation',C.c_int,C.c_uint,C.c_char_p)
getAttrib=gl('glGetAttribLocation',C.c_int,C.c_uint,C.c_char_p)
use=gl('glUseProgram',None,C.c_uint)
genTextures=gl('glGenTextures',None,C.c_int,C.POINTER(C.c_uint))
bindTexture=gl('glBindTexture',None,C.c_uint,C.c_uint)
parameter=gl('glTexParameteri',None,C.c_uint,C.c_uint,C.c_int)
textureImage=gl('glTexImage2D',None,C.c_uint,C.c_int,C.c_int,C.c_int,C.c_int,C.c_int,C.c_uint,C.c_uint,C.c_void_p)
activeTexture=gl('glActiveTexture',None,C.c_uint)
genFramebuffers=gl('glGenFramebuffers',None,C.c_int,C.POINTER(C.c_uint))
bindFramebuffer=gl('glBindFramebuffer',None,C.c_uint,C.c_uint)
attachTexture=gl('glFramebufferTexture2D',None,C.c_uint,C.c_uint,C.c_uint,C.c_uint,C.c_int)
checkFramebuffer=gl('glCheckFramebufferStatus',C.c_uint,C.c_uint)
viewport=gl('glViewport',None,C.c_int,C.c_int,C.c_int,C.c_int)
genBuffers=gl('glGenBuffers',None,C.c_int,C.POINTER(C.c_uint))
bindBuffer=gl('glBindBuffer',None,C.c_uint,C.c_uint)
bufferData=gl('glBufferData',None,C.c_uint,C.c_ssize_t,C.c_void_p,C.c_uint)
enableAttrib=gl('glEnableVertexAttribArray',None,C.c_uint)
vertexAttribPointer=gl('glVertexAttribPointer',None,C.c_uint,C.c_int,C.c_uint,C.c_uint,C.c_int,C.c_void_p)
uniform1i=gl('glUniform1i',None,C.c_int,C.c_int)
uniform1f=gl('glUniform1f',None,C.c_int,C.c_float)
uniform2f=gl('glUniform2f',None,C.c_int,C.c_float,C.c_float)
draw=gl('glDrawArrays',None,C.c_uint,C.c_int,C.c_int)
read=gl('glReadPixels',None,C.c_int,C.c_int,C.c_int,C.c_int,C.c_uint,C.c_uint,C.c_void_p)
error=gl('glGetError',C.c_uint)

def tex(data=None,width=None,height=None):
 width=W if width is None else width;height=H if height is None else height
 t=C.c_uint();genTextures(1,C.byref(t));bindTexture(0x0DE1,t)
 for key in [0x2801,0x2800]:parameter(0x0DE1,key,0x2601)
 for key in [0x2802,0x2803]:parameter(0x0DE1,key,0x812F)
 a=None if data is None else (C.c_ubyte*len(data))(*data)
 textureImage(0x0DE1,0,0x1908,width,height,0,0x1908,0x1401,a)
 return t.value
out=tex();fb=C.c_uint();genFramebuffers(1,C.byref(fb));bindFramebuffer(0x8D40,fb);attachTexture(0x8D40,0x8CE0,0x0DE1,out,0);assert checkFramebuffer(0x8D40)==0x8CD5
viewport(0,0,W,H)
program=createProgram();attach(program,compiled['focusVertexSource']);attach(program,compiled['focusFragmentSource']);link(program);use(program)
quad=(C.c_float*8)(-1,-1,1,-1,-1,1,1,1);b=C.c_uint();genBuffers(1,C.byref(b));bindBuffer(0x8892,b);bufferData(0x8892,C.sizeof(quad),quad,0x88E4)
attr=getAttrib(program,b'aScreen');enableAttrib(attr);vertexAttribPointer(attr,2,0x1406,0,0,None)

def render(scene,mask,amount):
 st=tex(scene);mt=tex(mask)
 activeTexture(0x84C0);bindTexture(0x0DE1,st);uniform1i(getUniform(program,b'uScene'),0)
 activeTexture(0x84C1);bindTexture(0x0DE1,mt);uniform1i(getUniform(program,b'uMask'),1)
 uniform2f(getUniform(program,b'uStep'),2.8/W,2.8/H);uniform1f(getUniform(program,b'uAmount'),amount)
 draw(0x0005,0,4);data=(C.c_ubyte*(W*H*4))();read(0,0,W,H,0x1908,0x1401,data)
 assert error()==0
 return list(data)

def held(x,y):return 24<=x<40 and 24<=y<40
mask=[];scene=[]
for y in range(H):
 for x in range(W):
  mask.extend([255 if held(x,y) else 0,0,0,255])
  v=255 if (x+y)%2 else 0;scene.extend([v,v,v,255])
original=render(scene,mask,0);focused=render(scene,mask,1)
allError=max(abs(a-b) for a,b in zip(scene,original))
foregroundError=max(abs(focused[(y*W+x)*4+k]-scene[(y*W+x)*4+k]) for y in range(H) for x in range(W) if held(x,y) for k in range(3))
background=[focused[(y*W+x)*4] for y in range(5,20) for x in range(5,20)]
contrast=max(background)-min(background)
assert allError<=1,(allError,'amount=0 must preserve pixels')
assert foregroundError<=1,(foregroundError,'mask must preserve high-frequency foreground')
assert contrast<90,(contrast,'background must soften high-frequency checker')
scene2=[]
for y in range(H):
 for x in range(W):
  v=0 if held(x,y) else 255;scene2.extend([v,v,v,255])
noBleed=render(scene2,mask,1)
backgroundMinimum=min(noBleed[(y*W+x)*4] for y in range(H) for x in range(W) if not held(x,y))
foregroundMaximum=max(noBleed[(y*W+x)*4] for y in range(H) for x in range(W) if held(x,y))
assert backgroundMinimum>=254,(backgroundMinimum,'foreground must not bleed into background')
assert foregroundMaximum<=1,foregroundMaximum
print(json.dumps({'pixel_fixture':'PASS','size':[W,H],'disabled_max_pixel_error':allError,'held_foreground_max_pixel_error':foregroundError,'background_checker_contrast_original':255,'background_checker_contrast_focused':contrast,'white_background_min_after_dark_foreground_exclusion':backgroundMinimum,'black_foreground_max':foregroundMaximum}))

# Verify actual post shaders: unmodified gradients,
# color-only bloom, and an unchanged neutral white room.
post=createProgram();attach(post,compiled['vertex']);attach(post,compiled['fragment']);link(post);use(post)
attr=getAttrib(post,b'aScreen');enableAttrib(attr);vertexAttribPointer(attr,2,0x1406,0,0,None)
blur=createProgram();attach(blur,compiled['vertex']);attach(blur,compiled['blurFragment']);link(blur)
def post_render(scene,bloom=0,aa=0):
 activeTexture(0x84C0);st=tex(scene)
 halo=st
 if bloom:
  use(blur);attr=getAttrib(blur,b'aScreen');enableAttrib(attr);vertexAttribPointer(attr,2,0x1406,0,0,None)
  targets=[tex(None,W//2,H//2),tex(None,W//2,H//2)];viewport(0,0,W//2,H//2)
  for i in range(2):
   attachTexture(0x8D40,0x8CE0,0x0DE1,targets[i],0);assert checkFramebuffer(0x8D40)==0x8CD5
   bindTexture(0x0DE1,st if i==0 else targets[0]);uniform1i(getUniform(blur,b'uImage'),0)
   uniform2f(getUniform(blur,b'uDirection'),2/W if i==0 else 0,2/H if i==1 else 0);uniform1f(getUniform(blur,b'uExtract'),1-i)
   draw(0x0005,0,4);assert error()==0
  halo=targets[1]
 attachTexture(0x8D40,0x8CE0,0x0DE1,out,0);viewport(0,0,W,H);use(post)
 attr=getAttrib(post,b'aScreen');enableAttrib(attr);vertexAttribPointer(attr,2,0x1406,0,0,None)
 activeTexture(0x84C0);bindTexture(0x0DE1,st);uniform1i(getUniform(post,b'uImage'),0)
 activeTexture(0x84C1);bindTexture(0x0DE1,halo);uniform1i(getUniform(post,b'uHalo'),1)
 uniform2f(getUniform(post,b'uPixel'),1/W,1/H)
 for key,value in [(b'uBloom',bloom),(b'uAA',aa)]:uniform1f(getUniform(post,key),value)
 draw(0x0005,0,4);data=(C.c_ubyte*(W*H*4))();read(0,0,W,H,0x1908,0x1401,data);assert error()==0
 return list(data)
neutral=[240,240,240,255]*(W*H)
assert max(abs(a-b) for a,b in zip(post_render(neutral,bloom=1),neutral))<=1,'bloom must not bleach the white room'
gradient=[value for y in range(H) for x in range(W) for value in [x*4,x*4,x*4,255]]
assert max(abs(a-b) for a,b in zip(post_render(gradient),gradient))<=1,'disabled effects preserve the image'
assert len(set(post_render(gradient)[::4]))==W,'each gradient step is preserved'
colored=[value for y in range(H) for x in range(W) for value in ([0,230,160,255] if 28<x<34 and 28<y<34 else [12,12,12,255])]
without=post_render(colored);with_bloom=post_render(colored,bloom=1)
assert sum(with_bloom[1::4])>sum(without[1::4])+100,'bloom spreads colored light'
# A point/line must produce a connected, smoothly decaying halo, not separated
# shifted copies. Luminance is checked outside the source square.
tail=[with_bloom[(31*W+x)*4+1] for x in range(34,48)]
assert all(a>=b for a,b in zip(tail,tail[1:])),('disconnected bloom tail',tail)
assert len(set(tail))>=6,('halo must fade gradually',tail)
slanted=[value for y in range(H) for x in range(W) for value in ([0,230,160,255] if abs(x-(y*.45+13))<1.5 else [12,12,12,255])]
sharp=post_render(slanted);smooth=post_render(slanted,aa=1);bloomed=post_render(slanted,aa=1,bloom=.6)
assert len(set(smooth[1::4]))>len(set(sharp[1::4]))+4,'edge AA must create subpixel coverage'
assert smooth[(0*W+63)*4:(0*W+63)*4+3]==sharp[(0*W+63)*4:(0*W+63)*4+3],'flat areas remain sharp'
# Optional visual evidence uses only standard-library PNG encoding, not mocked pixels.
import os,struct,zlib
capture=os.environ.get('QBITS_GRAPHICS_CAPTURE_DIR')
if capture:
 folder=Path(capture);folder.mkdir(parents=True,exist_ok=True)
 def save_png(name,pixels,width,height):
  def chunk(kind,data):return struct.pack('!I',len(data))+kind+data+struct.pack('!I',zlib.crc32(kind+data)&0xffffffff)
  raw=b''.join(b'\0'+bytes(pixels[y*width*4:(y+1)*width*4]) for y in range(height-1,-1,-1))
  (folder/name).write_bytes(b'\x89PNG\r\n\x1a\n'+chunk(b'IHDR',struct.pack('!IIBBBBB',width,height,8,6,0,0,0))+chunk(b'IDAT',zlib.compress(raw))+chunk(b'IEND',b''))
 sheet=[]
 for y in range(H):
  for pixels in [sharp,smooth,bloomed]:sheet.extend(pixels[y*W*4:(y+1)*W*4])
 save_png('neon-edge-comparison.png',sheet,W*3,H)
 save_png('neon-connected-halo.png',with_bloom,W,H)
print(json.dumps({'graphics_pixel_fixture' :'PASS','gradient_levels':len(set(gradient[::4])),'color_bloom':True,'neutral_room_preserved':True,'connected_halo_tail':tail,'antialias_levels':len(set(smooth[1::4]))}))

# Follow one material point through the actual scene vertex shader. Override
# only its screen projection so the same pixel always records its world XYZ.
probe_vertex=scene_vertex.rstrip().removesuffix('}')+'gl_Position=vec4(0.,0.,0.,1.); gl_PointSize=4.; }'
probe_fragment='precision highp float; varying vec3 vPosition; void main(){ gl_FragColor=vec4(vPosition+vec3(.25,.5,.5),1.); }'
probe=createProgram()
attach(probe,compile_stage(0x8B31,probe_vertex,'torusProbeVertex'))
attach(probe,compile_stage(0x8B30,probe_fragment,'torusProbeFragment'))
link(probe);status=C.c_int();getProgram(probe,0x8B82,C.byref(status));assert status.value,'torus probe must link'
use(probe)
uniform3f=gl('glUniform3f',None,C.c_int,C.c_float,C.c_float,C.c_float)
set_attr=gl('glVertexAttrib3f',None,C.c_uint,C.c_float,C.c_float,C.c_float)
disable_attr=gl('glDisableVertexAttribArray',None,C.c_uint)
for name in (b'aPosition',b'aNormal'):
 loc=getAttrib(probe,name);assert loc>=0
 disable_attr(loc);set_attr(loc,1,0,0)
R,r,h=.293,.228,.265
uniform1f(getUniform(probe,b'uKind'),27)
uniform3f(getUniform(probe,b'uDimensions'),R,h,r)
samples=[]
for phase,(radius,height) in enumerate(((R-r,0),(R,h),(R+r,0),(R,-h),(R-r,0))):
 angle=phase*math.pi/2
 uniform2f(getUniform(probe,b'uTorusPhase'),math.cos(angle),math.sin(angle))
 draw(0x0000,0,1)
 pixel=(C.c_ubyte*4)();read(W//2,H//2,1,1,0x1908,0x1401,pixel);assert error()==0
 x,y,z=pixel[0]/255-.25,pixel[1]/255-.5,pixel[2]/255-.5
 measured=math.hypot(x,z)
 assert abs(measured-radius)<.008 and abs(y-height)<.008,(phase,measured,y)
 assert x>0 and abs(math.atan2(z,x))<.29,'the material must stay on the same meridian'
 samples.append([round(measured,3),round(y,3)])
print(json.dumps({'torus_material_path':'PASS','radius_height':samples}))

# One bevelled vertex starts on a sphere and ends on the crystal's cube.
corner=.44+.06/math.sqrt(3)
set_attr(getAttrib(probe,b'aPosition'),corner,corner,corner)
set_attr(getAttrib(probe,b'aNormal'),*[1/math.sqrt(3)]*3)
uniform3f(getUniform(probe,b'uDimensions'),1,1,1)
uniform1f(getUniform(probe,b'uKind'),26)
samples=[]
for morph in (0,.5,1):
 uniform2f(getUniform(probe,b'uFarmCrystal'),morph,1)
 draw(0x0000,0,1)
 read(W//2,H//2,1,1,0x1908,0x1401,pixel);assert error()==0
 x=pixel[0]/255-.25
 assert abs(x-(.5/math.sqrt(3)*(1-morph)+corner*morph))<.007,(morph,x)
 samples.append(round(x,3))
print(json.dumps({'grain_sphere_to_cube':'PASS','corner_x':samples}))

# Project the actual bed mesh and read back the production floor shader.
# Its station indices, winding and angles come from the same mesh as the game.
bed_data=subprocess.check_output(['node','-e',
 'const a=require(process.argv[1]).geometry().bed;process.stdout.write(Buffer.from(a.buffer,a.byteOffset,a.byteLength))',
 str(game_path.with_name('mineral-farm.js').resolve())])
bed_vertex=scene_vertex.rstrip().removesuffix('}')+'gl_Position=vec4(aPosition.xz,0.,1.); }'
bed=createProgram();attach(bed,compile_stage(0x8B31,bed_vertex,'farmBedFixture'))
attach(bed,compiled['fragmentSource']);link(bed);getProgram(bed,0x8B82,C.byref(status));assert status.value
use(bed)
bed_buffer=C.c_uint();genBuffers(1,C.byref(bed_buffer));bindBuffer(0x8892,bed_buffer)
bufferData(0x8892,len(bed_data),bed_data,0x88E4)
for name,offset in ((b'aPosition',0),(b'aPiecePosition',0),(b'aPieceNormal',12)):
 loc=getAttrib(bed,name);assert loc>=0
 enableAttrib(loc);vertexAttribPointer(loc,3,0x1406,0,24,C.c_void_p(offset))
uniform1f(getUniform(bed,b'uKind'),23)
uniform4f=gl('glUniform4f',None,C.c_int,C.c_float,C.c_float,C.c_float,C.c_float)
uniform4f(getUniform(bed,b'uTint'),.06,.43,.86,1)
clear=gl('glClear',None,C.c_uint)
def bed_row(perimeter,fill,mask):
 clear(0x4000)
 uniform4f(getUniform(bed,b'uFarmBed'),perimeter,fill,0,mask)
 draw(0x0004,0,len(bed_data)//24)
 row=(C.c_ubyte*(W*4))();read(0,H//2,W,1,0x1908,0x1401,row);assert error()==0
 return [tuple(row[i:i+4]) for i in range(0,len(row),4)]
east,west=bed_row(0,0,2),bed_row(0,0,8)
assert east[63][3]>west[63][3]+65 and west[0][3]>east[0][3]+65,'each worker lights its own quarter'
drawing=bed_row(.5,0,15)
assert drawing[63][3]>drawing[0][3]+60 and drawing[32][3]==0,'the activation must run along the rim first'
first,second,full=(bed_row(1,f,15) for f in (.45,.75,1))
assert first[58][3]>140 and first[48][3]==0 and first[32][3]==0,'blue must advance from the outside'
assert second[48][3]>140 and second[32][3]==0,'the centre is the last point to fill'
assert full[32][3]>140 and full[32][:3]==full[63][:3] and full[32][2]>full[32][0]+150,'the finished bed is uniformly blue'
print(json.dumps({'farm_quarters_and_inward_fill':'PASS','centre_rgba':full[32]}))

# Use the same platter that is mounted vertically in the cabinet. Compare the
# light added by its moving particle heads and wakes with an unlit filled disc.
uniform1f(getUniform(bed,b'uKind'),28)
def platter(turn,inward,strength):
 clear(0x4000);uniform4f(getUniform(bed,b'uFarmDisc'),1,turn,inward,strength)
 draw(0x0004,0,len(bed_data)//24)
 data=(C.c_ubyte*(W*H*4))();read(0,0,W,H,0x1908,0x1401,data);assert error()==0
 return list(data[1::4])
base=platter(0,0,0)
def bright_pixels(values):
 return {i for i,(v,b) in enumerate(zip(values,base)) if v>b+40}
def mean_radius(points):
 return sum(math.hypot((p%W+.5)*2/W-1,(p//W+.5)*2/H-1) for p in points)/len(points)
orbit=bright_pixels(platter(0,0,1))
rotated=bright_pixels(platter(.095,0,1))
spiral=bright_pixels(platter(.095,1,1))
assert len(orbit)>20 and len(rotated-orbit)>10 and len(spiral)>5
assert mean_radius(orbit)>.62 and mean_radius(spiral)<.30,'particle trails must converge on the spindle'
print(json.dumps({'cabinet_disc_rotation_and_inward_spiral':'PASS'}))

# Render a mineral face through the production ore shader. A mismatch
# and a successful quartet lose the same fragments, with distinct edges.
ore_vertex=scene_vertex.rstrip().removesuffix('}')+'''
 gl_Position=vec4(aPosition.xy,0.,1.);
 vLocal=vec3(.5*aPosition.xy,.5);
 vLocalNormal=vec3(0.,0.,1.);vNormal=rotate(vLocalNormal,uQuaternion);
 vPosition=rotate(vec3(aPosition.xy,0.)*uDimensions,uQuaternion);
}'''
ore=createProgram();attach(ore,compile_stage(0x8B31,ore_vertex,'trayOreFixture'))
attach(ore,compiled['fragmentSource']);link(ore);getProgram(ore,0x8B82,C.byref(status));assert status.value
use(ore);attr=getAttrib(ore,b'aPosition');bindBuffer(0x8892,b);enableAttrib(attr);vertexAttribPointer(attr,2,0x1406,0,0,None)
uniform3f(getUniform(ore,b'uCamera'),0,0,3)
uniform3f(getUniform(ore,b'uDimensions'),1,1,1)
uniform4f(getUniform(ore,b'uQuaternion'),0,0,0,1)
uniform4f(getUniform(ore,b'uTint'),.72,.51,.33,1)
def ore_pixels(cut,kind=24):
 clear(0x4000);uniform1f(getUniform(ore,b'uKind'),kind);uniform2f(getUniform(ore,b'uTrayEffect'),cut,0)
 draw(0x0005,0,4)
 data=(C.c_ubyte*(W*H*4))();read(0,0,W,H,0x1908,0x1401,data);assert error()==0
 return [tuple(data[i:i+4]) for i in range(0,len(data),4)]
for kind in (24,25):
 whole=ore_pixels(0,kind);matched=ore_pixels(.5,kind);rejected=ore_pixels(-.5,kind);gone=ore_pixels(1,kind)
 kept=sum(bool(p[3]) for p in matched)
 if kind==24:assert all(p[3]==255 for p in whole),'copper, silver and gold are opaque'
 if kind==25:
  assert all(0<p[3]<255 for p in whole),'the three gemstones transmit light'
  centre=(H//2)*W+W//2
  # Both diagonals of the same planar face must interpolate to the same RGBA.
  alternate=(C.c_float*8)(1,-1,1,1,-1,-1,-1,1)
  bufferData(0x8892,C.sizeof(alternate),alternate,0x88E4)
  alternate_pixels=ore_pixels(0,kind)
  bufferData(0x8892,C.sizeof(quad),quad,0x88E4)
  assert max(abs(a-b) for p,q in zip(whole,alternate_pixels) for a,b in zip(p,q))<=1,'triangle seam'
  # Reverse the winding to measure the rear surface at identical local coordinates.
  front_face=gl('glFrontFace',None,C.c_uint)
  front_face(0x0900)
  rear=ore_pixels(0,kind)
  front_face(0x0901)
  assert 0<rear[centre][3]<whole[centre][3]/3,'the far face must transmit more than its front'
  assert rear[W//2][3]>rear[centre][3]+35,'the rear edge must remain visible through the body'
 assert all(p[3] for p in whole) and .25*W*H<kept<.75*W*H and not any(p[3] for p in gone)
 assert [bool(p[3]) for p in matched]==[bool(p[3]) for p in rejected]
 assert sum(m[1]>r[1]+45 and r[0]>m[0]+45 for m,r in zip(matched,rejected))>45,'cyan and amber edges must be distinguishable'
 assert ore_pixels(0,kind)==whole,'an adjacent matching mineral must stay intact'
print(json.dumps({'tray_dissolve':'PASS','visible_at_half':kept,'pixels':W*H}))

# Keep the face fixed in screen space so a camera move measures the material
# independently of changing silhouettes, shadows and antialiased edges.
part_mark=getAttrib(ore,b'aPartMark')
assert part_mark>=0
disable_attr(part_mark)
set_mark=gl('glVertexAttrib1f',None,C.c_uint,C.c_float)
def metal_face(kind,eye_x=0,mark=0,scale=1):
 uniform3f(getUniform(ore,b'uCamera'),eye_x*scale,.25*scale,1.7*scale)
 set_mark(part_mark,mark)
 return ore_pixels(0,kind)

interior=[y*W+x for y in range(6,H-6) for x in range(6,W-6)]
for kind in (1,1.25):  # Q-bit and dark coupler body
 front,oblique=metal_face(kind),metal_face(kind,1.6)
 for face in (front,oblique):
  assert all(p[3]==255 for p in face),'black metal must stay opaque'
  assert sum(max(face[i][:3])<80 for i in interior)>len(interior)/3,'preserve the dark base'
 delta=[oblique[i][1]-front[i][1] for i in interior]
 for direction in (-1,1):
  assert sum(direction*d>25 for d in delta)>len(delta)/20,'the highlight must leave one area and enter another'

# Mixed batches of sleeping pieces identify their material by a vertex tag.
# The body and silver tip must match the two draws of an individual coupler.
body=metal_face(1.25)
assert metal_face(1,mark=-2)==body,'sleep must preserve the coupler finish'
uniform4f(getUniform(ore,b'uTint'),.53,.59,.58,1)
tip=metal_face(5)
assert metal_face(1,mark=-3)==tip,'sleep must preserve the silver tip'
assert sum(tip[i][1]>body[i][1]+25 for i in interior)>len(interior)/2,'the silver tip must remain distinct'

# Rotate a 90 mm face under an active cooler at full scene and accent lighting.
# Sample the bevel too; even overlapping room and equipment reflections stay dark.
uniform3f(getUniform(ore,b'uDimensions'),.045,.045,.045)
uniform1f(getUniform(ore,b'uLighting'),1)
uniform1f(getUniform(ore,b'uGlow'),1)
uniform3f(getUniform(ore,b'uLightPos[0]'),0,.12,.18)
uniform3f(getUniform(ore,b'uLightColor[0]'),.2,.65,.8)
peaks={}
for kind in (1,1.25):
 peak=0
 for tilt in (-50,-25,0,25,50):
  half=math.radians(tilt)/2
  axis=math.sin(half)/math.sqrt(2)
  uniform4f(getUniform(ore,b'uQuaternion'),-axis,axis,0,math.cos(half))
  for eye_x in (0,1.6):
   face=metal_face(kind,eye_x,scale=.045)
   peak=max(peak,max(max(pixel[:3]) for pixel in face))
 peaks[kind]=peak
 assert peak<=110,(kind,peak,'the brightest reflection on the face or bevel must remain dark')
print(json.dumps({'black_metal_view_response_and_batched_materials':'PASS','peak_channel_at_full_light':peaks}))

egl('eglMakeCurrent',C.c_uint,C.c_void_p,C.c_void_p,C.c_void_p,C.c_void_p)(d,None,None,None)
egl('eglDestroyContext',C.c_uint,C.c_void_p,C.c_void_p)(d,ctx)
egl('eglDestroySurface',C.c_uint,C.c_void_p,C.c_void_p)(d,surf)
egl('eglTerminate',C.c_uint,C.c_void_p)(d)
