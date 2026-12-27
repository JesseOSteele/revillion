# Makes shorts/music.wav: an original chiptune loop (so there is no copyright issue). Run: python3 shorts/music.py
import numpy as np, wave
SR=44100; BPM=112; beat=60/BPM; bars=16
def note(f,t,dur,vol=.2,duty=.5):
    n=int(dur*SR); x=np.arange(n)/SR; w=np.where((x*f)%1<duty,1,-1)*vol
    env=np.minimum(1,np.linspace(0,1,n)*40)*np.linspace(1,.05,n)**1.5
    return w*env
def midi(m): return 440*2**((m-69)/12)
out=np.zeros(int(SR*beat*4*bars)+SR)
def put(sig,start):
    i=int(start*SR); out[i:i+len(sig)]+=sig[:len(out)-i]
prog=[(57,60,64),(53,57,60),(48,52,55),(55,59,62)]   # Am F C G
for b in range(bars):
    ch=prog[b%4]
    for s in range(8):   # eighth-note arpeggio
        t=(b*4+s*.5)*beat
        put(note(midi(ch[s%3]+12),t,beat*.5,.13,.25),t)
    put(note(midi(ch[0]-12),b*4*beat,beat*1.8,.22,.5),b*4*beat)
    put(note(midi(ch[0]-12),(b*4+2)*beat,beat*1.8,.22,.5),(b*4+2)*beat)
    if b>=4:   # melody from bar 5
        mel=[ch[2]+12,ch[1]+12,ch[2]+12,ch[0]+19]
        for k,m in enumerate(mel):
            t=(b*4+k)*beat; put(note(midi(m),t,beat*.9,.1,.125),t)
    for s in range(8):   # noise hats + kick
        t=(b*4+s*.5)*beat; n=int(.04*SR)
        put(np.random.RandomState(s+b).uniform(-1,1,n)*.05*np.linspace(1,0,n),t)
    for k in (0,2):
        t=(b*4+k)*beat; n=int(.12*SR); x=np.arange(n)/SR
        put(np.sin(2*np.pi*(120*np.exp(-x*25)+40)*x)*.35*np.linspace(1,0,n),t)
out=out/np.max(np.abs(out))*.8
w=wave.open("shorts/music.wav","wb"); w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((out*32767).astype(np.int16).tobytes()); w.close()
