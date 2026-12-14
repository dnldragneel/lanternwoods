# Renders the game's original sound effects (physically inspired synthesis).
import numpy as np, subprocess, json, os
from scipy.signal import butter, sosfilt, fftconvolve, lfilter
SR=32000; OUT=os.path.expanduser('~/lw/dist/audio'); rng=np.random.default_rng(7); names=[]
def T(d): return np.arange(int(d*SR))/SR
def noise(d): return rng.uniform(-1,1,int(d*SR))
def bp(x,lo,hi): return sosfilt(butter(2,[lo,hi],'bandpass',fs=SR,output='sos'),x)
def lp(x,f): return sosfilt(butter(2,f,'lowpass',fs=SR,output='sos'),x)
def hp(x,f): return sosfilt(butter(2,f,'highpass',fs=SR,output='sos'),x)
def env(n,a,decay): t=np.arange(n)/SR; return np.minimum(1,t/max(a,1e-4))*np.exp(-np.maximum(0,t-a)/decay)
def mix(d,*parts):
    out=np.zeros(int(d*SR))
    for at,x in parts:
        i=int(at*SR); x=x[:len(out)-i]; out[i:i+len(x)]+=x
    return out
def res(x,f,q):  # resonant body mode
    w=2*np.pi*f/SR; r=np.exp(-w/(2*q)); return lfilter([1-r],[1,-2*r*np.cos(w),r*r],x)
def modes(d,freqs,decays,amps):
    t=T(d); return sum(a*np.sin(2*np.pi*f*t+rng.uniform(0,6))*np.exp(-t/k) for f,k,a in zip(freqs,decays,amps))
def sweep(d,f0,f1,shape='sin'):
    f=np.geomspace(f0,f1,int(d*SR)); ph=2*np.pi*np.cumsum(f)/SR
    return np.sin(ph) if shape=='sin' else 2*((ph/(2*np.pi))%1)-1
def voice(d,f0,f1,formants,rough,breath=.3):  # throat: jittery pulse train through formants
    n=int(d*SR); f=np.linspace(f0,f1,n)*(1+lp(noise(d),30)*rough*6+np.sin(2*np.pi*rng.uniform(4,7)*T(d))*.03)
    ph=np.cumsum(f)/SR; src=(2*(ph%1)-1)*(1+rough*np.sign(np.sin(np.pi*ph)))+noise(d)*breath
    return sum(res(src,fr,q)*g for fr,q,g in formants)*4
def reverb(x,secs=1.4,wet=.3,dark=3500):
    ir=lp(noise(secs),dark)*np.exp(-T(secs)/(secs/5)); y=fftconvolve(x,ir)*.06
    out=np.zeros(len(y)); out[:len(x)]+=x; return out+y*wet*3
def save(name,x,peak=.9,rv=None):
    if rv: x=reverb(x,*rv)
    x=x-np.mean(x); x=x/(np.max(np.abs(x))+1e-9)*peak
    nz=np.nonzero(np.abs(x)>.002)[0]; x=x[:nz[-1]+1] if len(nz) else x
    f=int(.008*SR); x[-f:]*=np.linspace(1,0,f); x[:40]*=np.linspace(0,1,40)
    pcm=(x*32767).astype('<i2').tobytes()
    subprocess.run(['ffmpeg','-y','-loglevel','error','-f','s16le','-ar',str(SR),'-ac','1','-i','-','-b:a','64k',f'{OUT}/{name}.mp3'],input=pcm,check=True)
    names.append(name)
def burst(d,lo,hi,a,dec): x=bp(noise(d),lo,hi); return x*env(len(x),a,dec)
for i in (1,2,3):
    j=1+(i-2)*.08
    save(f'chop_{i}',mix(.5,(0,burst(.1,900,6000,.001,.012)*2),(0,modes(.4,[110*j,233*j,410*j,690*j],[.09,.06,.035,.02],[1,.8,.5,.3])),(.01,burst(.25,300,2500,.002,.05)),(.07,burst(.2,3000,9000,.01,.05)*.25)),rv=(.7,.2))
    save(f'mine_{i}',mix(.6,(0,burst(.05,2000,12000,.0005,.006)*2.5),(0,modes(.5,[1180*j,2630*j,3910*j,5200*j],[.09,.07,.04,.02],[.7,.5,.35,.2])),(.02,burst(.3,400,3000,.005,.07)*.6)),rv=(.9,.25))
    save(f'hit_{i}',mix(.4,(0,sweep(.15,170*j,45)*env(int(.15*SR),.002,.05)*1.4),(0,burst(.12,200,2200,.001,.025)*1.6),(.015,burst(.18,900,4000,.005,.04)*.6)),rv=(.6,.15))
    save(f'step_{i}',mix(.25,(0,burst(.1,80,700*j,.004,.025)),(.02,burst(.14,1500,7000,.008,.03)*.28*(1+.4*rng.random())),(.05,burst(.06,900,3500,.002,.012)*.3)),peak=.5)
    save(f'branch_{i}',mix(.6,*[(k,burst(.06,700+rng.uniform(0,900),7000,.0005,.008)*rng.uniform(.4,1)) for k in np.cumsum(rng.uniform(.01,.09,5))]),peak=.55,rv=(1.6,.5))
tree=[(0,voice(.9,95,55,[(320,12,1),(880,14,.6),(1700,10,.3)],.5,.1)*env(int(.9*SR),.2,.5))]
tree+=[(.3+k*.07+rng.uniform(0,.03),burst(.08,600,6000,.001,.015)*rng.uniform(.5,1)) for k in range(9)]
tree+=[(1.05,sweep(.6,90,28)*env(int(.6*SR),.004,.18)*2),(1.05,burst(.9,80,3000,.005,.2))]
save('fall',mix(2,*tree),rv=(1.2,.25))
save('shot',mix(.5,(0,modes(.3,[180,361,540,905],[.07,.05,.03,.02],[1,.7,.5,.3])),(0,burst(.04,2500,11000,.0005,.008)),(.03,burst(.3,900,5000,.06,.07)*.8)),rv=(.6,.2))
save('hurt',mix(.8,(0,voice(.45,190,105,[(650,8,1),(1150,9,.7),(2600,12,.3)],.35,.5)*env(int(.45*SR),.02,.18)),(0,sweep(.2,130,40)*env(int(.2*SR),.002,.07)*1.5)),rv=(.5,.15))
save('die',mix(1.4,(0,voice(1,330,70,[(700,7,1),(1400,9,.8),(3000,12,.4)],.9,.6)*env(int(1*SR),.02,.45)),(.1,burst(.9,1500,8000,.1,.3)*.4)),rv=(1.6,.45))
save('feed',mix(1.2,(0,burst(1,150,2500,.18,.28)),*[(rng.uniform(.05,.9),burst(.03,2000,10000,.0005,.004)*rng.uniform(.3,1)) for _ in range(22)]),rv=(.8,.2))
save('pick',mix(.45,(0,burst(.2,1800,8000,.01,.035)*.6),(.05,modes(.3,[660,1320],[.06,.03],[.5,.2])),(.13,modes(.3,[880,1760],[.08,.04],[.5,.2]))),peak=.6)
save('eat',mix(.6,*[(k*.16,burst(.1,500,4500,.003,.02)+burst(.1,100,600,.01,.03)) for k in range(3)]),peak=.7)
save('build',mix(.9,*[(k*.18,modes(.3,[140,320,610],[.06,.04,.02],[1,.6,.4])+np.pad(burst(.05,1200,8000,.0005,.008),(0,int(.3*SR)-int(.05*SR)))) for k in range(4)]),rv=(.7,.2))
save('crate',mix(1.6,(0,voice(.6,70,120,[(400,18,1),(1100,22,.8),(2300,18,.4)],.8,.05)*env(int(.6*SR),.1,.3)),(.55,modes(.4,[95,210,430],[.12,.07,.04],[1,.7,.4])),(.55,burst(.2,400,4000,.001,.04)),(.75,modes(.7,[1320,1980,2640],[.2,.15,.1],[.25,.18,.1]))),rv=(1,.3))
save('ambush',mix(1.5,(0,burst(.9,1500,9000,.01,.25)),*[(k,burst(.05,900,7000,.0005,.01)) for k in rng.uniform(0,.6,16)],(.1,voice(1.1,140,330,[(800,9,1),(1900,10,.8),(3300,12,.5)],1,.5)*env(int(1.1*SR),.08,.4))),rv=(1.2,.35))
save('note',mix(.8,*[(k,burst(.14,2500,11000,.02,.035)*rng.uniform(.4,1)) for k in (0,.09,.22,.4)]),peak=.55,rv=(.5,.15))
save('hide',mix(.9,(0,burst(.5,200,2200,.08,.12)),(.2,burst(.4,800,5000,.05,.09)*.5),(.5,voice(.3,210,190,[(500,6,.4),(1500,8,.2)],.1,2.5)*env(int(.3*SR),.1,.08)*.3)),peak=.6)
save('click',mix(.12,(0,burst(.02,1500,11000,.0003,.003)*2),(.035,burst(.02,900,7000,.0003,.004))),peak=.55)
save('wail',mix(4,*[(d,voice(3.3,f,f*.4,[(520,14,1),(980,16,.8),(2500,20,.25)],.35,.25)*env(int(3.3*SR),1.1,1.1)) for d,f in ((0,230),(.12,243),(.5,345))]),rv=(3,.8,2500))
scr=voice(1.2,620,260,[(900,5,1),(2100,6,1),(3600,8,.7)],1.6,.9)*env(int(1.2*SR),.008,.45)
save('scare',np.tanh(mix(1.6,(0,scr*2),(0,sum(sweep(1,f,f*.55,'saw') for f in (466,493,740))*env(int(SR),.005,.3)*.3),(0,sweep(1.3,80,25)*env(int(1.3*SR),.004,.45)*1.5),(0,burst(.5,1000,9000,.001,.1)))*1.6),peak=.97,rv=(1.4,.3))
bell=lambda f,d: modes(d,[f*k for k in (1,2.02,2.76,4.07,5.4)],[d/2.5,d/4,d/5,d/8,d/10],[1,.5,.35,.2,.1])
save('night',mix(5,(0,bell(98,3.5)),(1.3,bell(92.5,3.4)),(2.6,bell(87,3.4)),(0,lp(noise(4.5),140)*env(int(4.5*SR),2,1.5)*3)),rv=(2.6,.6,2500))
for n,fs in (('dawn',(220,277,330,440)),('shrine',(294,370,440,587)),('rescue',(392,494,587,784,988)),('found',(587,784))):
    save(n,mix(3.2,*[(i*.16,bell(f,2.2)*.8+np.sin(2*np.pi*f*T(2.2))*env(int(2.2*SR),.25,.7)*.4) for i,f in enumerate(fs)]),peak=.7,rv=(2,.45,6000))
save('headshot',mix(3.4,(0,modes(.3,[180,361,540],[.07,.05,.03],[1,.7,.5])),(.05,burst(1.1,600,4000,.9,.08)*.7),(1.12,burst(.3,1500,12000,.0005,.035)*2.5),(1.12,sweep(1.6,75,26)*env(int(1.6*SR),.003,.5)*2),
  *[(1.14+rng.uniform(0,.5),modes(.6,[rng.uniform(1500,5500)],[.14],[rng.uniform(.1,.35)])) for _ in range(20)]),peak=.95,rv=(2,.45,7000))
for i in (1,2):
    j=1+(i-1.5)*.2
    g=voice(1.3,72*j,58*j,[(380,7,1),(900,8,.8),(2200,10,.25)],1.4,.35)*env(int(1.3*SR),.3,.5)*(1+.5*np.sin(2*np.pi*24*T(1.3)))
    save(f'hound_{i}',g,rv=(.7,.2))
    save(f'rootling_{i}',mix(.8,*[(k,burst(.04,1600*j,5200,.0005,.006)+modes(.04,[900*j+rng.uniform(0,500)],[.01],[.8])) for k in np.cumsum(rng.uniform(.03,.09,9))]),peak=.7,rv=(.8,.3))
    fl=burst(.7,120,1600,.05,.5)*(np.maximum(0,np.sin(2*np.pi*15*j*T(.7)))**3)
    save(f'moth_{i}',mix(.9,(0,fl*2),(0,sweep(.7,2400*j,3100)*np.maximum(0,np.sin(2*np.pi*31*T(.7)))*env(int(.7*SR),.1,.25)*.08)),peak=.75)
    save(f'hollow_{i}',mix(2,*[(k*.34,voice(.3,118*j-k*9,96*j-k*9,[(450+k*130,9,1),(1300-k*90,11,.6),(2700,14,.2)],.5,1.1)*env(int(.3*SR),.05,.09)) for k in range(4)]),peak=.7,rv=(1.6,.45))
    cl=np.zeros(int(2.4*SR))
    for k in np.cumsum(rng.uniform(.05,.22,9)): a=int(k*SR); b=burst(.03,700,3500,.0005,.005)+modes(.03,[320],[.012],[1]); cl[a:a+len(b)]+=b
    save(f'stilt_{i}',mix(2.6,(0,voice(2.4,46*j,34*j,[(230,9,1),(620,12,.6),(1500,16,.2)],1.1,.2)*env(int(2.4*SR),.9,.9)),(0,cl*.7)),rv=(2,.5,2500))
    save(f'knock_{i}',mix(1.4,*[(k*.38*j,modes(.3,[72,138,260],[.07,.05,.02],[1,.6,.3])+np.pad(burst(.03,500,3000,.0005,.006),(0,int(.3*SR)-int(.03*SR)))) for k in range(3)]),peak=.7,rv=(1.8,.55,2000))
    save(f'cry_{i}',voice(2,520*j,300*j,[(800,10,1),(1700,14,.4)],.15,.15)*env(int(2*SR),.6,.6),peak=.3,rv=(3,1,2500))
    save(f'whisper_{i}',mix(2.2,*[(k*.27+rng.uniform(0,.06),(res(noise(.22),rng.uniform(1400,3200),7)+res(noise(.22),rng.uniform(400,900),5))*env(int(.22*SR),.07,.05)) for k in range(6)]),peak=.35,rv=(1.8,.6))
json.dump(names,open(f'{OUT}/list.json','w'))
print(len(names),'sounds')
