from pathlib import Path
import base64, cv2, numpy as np
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from pydantic import BaseModel
from ultralytics import YOLO
ROOT=Path(__file__).resolve().parent
model=None; sam=None
try:
 if (ROOT/'models'/'best.pt').exists(): model=YOLO(str(ROOT/'models'/'best.pt'))
except Exception as e: print('YOLO load error:',e)
try:
 if (ROOT/'models'/'mobile_sam.pt').exists():
  from ultralytics import SAM
  sam=SAM(str(ROOT/'models'/'mobile_sam.pt'))
except Exception as e: print('SAM load error:',e)
app=FastAPI(title='Smart Pill Counter')
app.add_middleware(CORSMiddleware,allow_origins=['*'],allow_methods=['*'],allow_headers=['*'])
class Payload(BaseModel):
 image:str
 mode:str='live'
def decode(s):
 raw=base64.b64decode(s.split(',',1)[-1]); im=cv2.imdecode(np.frombuffer(raw,np.uint8),cv2.IMREAD_COLOR)
 if im is None: raise ValueError('Invalid image data')
 return im
def enc(im):
 ok,b=cv2.imencode('.jpg',im,[int(cv2.IMWRITE_JPEG_QUALITY),88])
 return 'data:image/jpeg;base64,'+base64.b64encode(b).decode() if ok else None
@app.get('/')
def home(): return FileResponse(ROOT.parent/'index.html')
@app.get('/health')
def health(): return {'yolo_loaded':model is not None,'mobile_sam_loaded':sam is not None}
@app.post('/predict')
def predict(p:Payload):
 if model is None: raise HTTPException(503,'Missing trained YOLO weights: put best.pt in backend/models/')
 try:
  im=decode(p.image); result=model.predict(im,conf=.25,verbose=False)[0]; found=[]
  if result.boxes is not None:
   for b in result.boxes:
    x1,y1,x2,y2=b.xyxy[0].cpu().numpy().astype(int).tolist()
    found.append((x1,y1,x2,y2,float(b.conf[0]),int(b.cls[0])))
  masks=[]
  if result.masks is not None:
   for m in result.masks.data.cpu().numpy():
    masks.append(cv2.resize(m.astype(np.uint8),(im.shape[1],im.shape[0]),interpolation=cv2.INTER_NEAREST))
  if p.mode=='capture' and sam is not None and found:
   refined=[]
   try:
    for b in found:
     sres=sam.predict(im,bboxes=[[b[0],b[1],b[2],b[3]]],verbose=False)
     if sres and sres[0].masks is not None:
      m=sres[0].masks.data[0].cpu().numpy()
      refined.append(cv2.resize(m.astype(np.uint8),(im.shape[1],im.shape[0]),interpolation=cv2.INTER_NEAREST))
    if len(refined)==len(found): masks=refined
   except Exception as e: print('SAM fallback:',e)
  out=im.copy()
  if masks:
   overlay=out.copy()
   for m in masks: overlay[m>0]=(40,210,80)
   out=cv2.addWeighted(overlay,.35,out,.65,0)
  for i,b in enumerate(found,1):
   x1,y1,x2,y2,conf,cls=b; cv2.rectangle(out,(x1,y1),(x2,y2),(30,190,40),2)
   label=f'Pill {i} {conf:.2f}'; (w,h),_=cv2.getTextSize(label,cv2.FONT_HERSHEY_SIMPLEX,.55,2)
   yy=max(y1,h+8); cv2.rectangle(out,(x1,yy-h-8),(x1+w+8,yy),(30,190,40),-1)
   cv2.putText(out,label,(x1+4,yy-5),cv2.FONT_HERSHEY_SIMPLEX,.55,(255,255,255),2,cv2.LINE_AA)
  cv2.putText(out,f'Count: {len(found)}',(12,32),cv2.FONT_HERSHEY_SIMPLEX,.9,(0,170,255),3)
  return {'count':len(found),'annotated_image':enc(out),'sam_used':p.mode=='capture' and sam is not None}
 except HTTPException: raise
 except Exception as e: raise HTTPException(500,str(e))
