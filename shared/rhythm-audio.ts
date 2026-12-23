import type {RhythmLevel} from './rhythm-engine.ts';

const patterns={
 breathe:[175,220,262,294,262,220,196],
 quick:[247,330,392,294,330,440,392,330],
 wood:[580,760,460,610,530,820],
 quiet:[131,165,220,196,147,196],
 edge:[185,277,370,466,311,415,220,330],
} as const;
type RhythmTone='cue'|'release'|'hit'|'miss'|'end';
/** Procedural sounds only; opt-in, in memory, no file, network, recording or microphone. */
export class RhythmAudio{
  private context:AudioContext|null=null;
  private output:GainNode|null=null;
  private tones=new Set<OscillatorNode>();
  private generation=0;
  private available=false;
  private make:()=>AudioContext;
  constructor(make:()=>AudioContext=()=>new AudioContext({latencyHint:'interactive'})){this.make=make;}
  get ready(){return this.available&&this.context?.state==='running';}
  async enable(allowed:()=>boolean){
    if(!allowed())return false;
    const generation=++this.generation;
    try{
      if(!this.context||this.context.state==='closed'){
        this.context=this.make();this.output=this.context.createGain();this.output.gain.value=.115;this.output.connect(this.context.destination);
      }
      await this.context.resume();
      if(generation!==this.generation||!allowed()){
        if(generation===this.generation)this.stop();
        return false;
      }
      this.available=this.context.state==='running';return this.available;
    }catch{if(generation===this.generation)this.stop();return false;}
  }
  play(style:RhythmLevel['style'],kind:RhythmTone,index=0){
    if(!this.ready||!this.context||!this.output||this.tones.size>=4)return;
    const context=this.context,notes=patterns[style],note=notes[index%notes.length]??notes[0];
    const wood=style==='wood',t=context.currentTime;
    const oscillator=context.createOscillator(),envelope=context.createGain();
    const length=kind==='end'?.24:wood?.09:kind==='cue'?.13:.10;
    oscillator.type=wood||kind==='release'?'sine':'triangle';
    oscillator.frequency.value=kind==='release'?note*.60:kind==='hit'?note*1.5:kind==='miss'?note*.42:kind==='end'?note*2:note;
    if(wood&&kind==='cue')oscillator.frequency.exponentialRampToValueAtTime(note*.59,t+length*.50);
    envelope.gain.setValueAtTime(.001,t);envelope.gain.exponentialRampToValueAtTime(kind==='release'?.3:.66,t+.009);
    envelope.gain.exponentialRampToValueAtTime(.001,t+length);
    oscillator.connect(envelope);envelope.connect(this.output);
    const done=()=>{this.tones.delete(oscillator);try{oscillator.disconnect();envelope.disconnect();}catch{}};
    oscillator.onended=done;this.tones.add(oscillator);
    try{oscillator.start(t);oscillator.stop(t+length+.015);}catch{done();}
  }
  stop(){
    this.generation++;this.available=false;
    for(const tone of this.tones){try{tone.stop();tone.disconnect();}catch{}}
    this.tones.clear();
    if(this.context?.state==='running')void this.context.suspend().catch(()=>{});
  }
  dispose(){
    this.stop();if(this.context&&this.context.state!=='closed')void this.context.close().catch(()=>{});
    this.context=null;this.output=null;
  }
}
