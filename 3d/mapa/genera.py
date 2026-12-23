# genera.py <cond.png> <salida.npz> <semilla> <pasos> [guia] : latentes de TripoSG en CPU (bf16)
import sys,os,time,torch,numpy as np
sys.path.insert(0,'TripoSG'); from PIL import Image
from triposg.models.transformers import TripoSGDiTModel
from triposg.schedulers import RectifiedFlowScheduler
from transformers import Dinov2Model, BitImageProcessor
img,out,sem,pasos=sys.argv[1],sys.argv[2],int(sys.argv[3]),int(sys.argv[4]); g=float(sys.argv[5]) if len(sys.argv)>5 else 7.0
torch.set_num_threads(int(os.environ.get('HILOS','4'))); D=torch.bfloat16; t0=time.time()
with torch.no_grad():
    fe=BitImageProcessor.from_pretrained('modelo/feature_extractor_dinov2'); en=Dinov2Model.from_pretrained('modelo/image_encoder_dinov2').eval()
    e=en(fe(Image.open(img).convert('RGB'),return_tensors='pt').pixel_values).last_hidden_state; del en
    tr=TripoSGDiTModel.from_pretrained('modelo/transformer',torch_dtype=D).eval(); sch=RectifiedFlowScheduler.from_pretrained('modelo/scheduler')
    print('cargado',round(time.time()-t0,1),flush=True)
    e=torch.cat([torch.zeros_like(e),e]).to(D); sch.set_timesteps(pasos)
    x=torch.randn((1,int(os.environ.get('FICHAS','2048')),tr.config.in_channels),generator=torch.Generator().manual_seed(sem))
    for i,t in enumerate(sch.timesteps):
        n=tr(torch.cat([x,x]).to(D),t.expand(2),encoder_hidden_states=e,return_dict=False)[0].float(); u,c=n.chunk(2)
        x=sch.step(u+g*(c-u),t,x,return_dict=False)[0].float()
        if i%5==0 or i==pasos-1: print(i,round(time.time()-t0,1),flush=True)
    np.savez(out,x=x.numpy())
