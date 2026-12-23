import {MOVIE_POSTER_H,MOVIE_POSTER_W,encodeMoviePosterPixels,moviePosterContain} from './movie-poster-store.ts';

const MAX_RAW=4*1024*1024;
const validMimes=new Set(['image/jpeg','image/png','image/webp']);
/** Parse a small raster header before asking the local browser to decode it. No path or URL accepted. */
export function movieRasterDimensions(bytes:Uint8Array,mime:string):readonly [number,number]|null{
  if(!validMimes.has(mime)||bytes.length<24||bytes.length>MAX_RAW)return null;
  const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  const str=(i:number,n:number)=>String.fromCharCode(...bytes.subarray(i,i+n));
  let width=0,height=0;
  if(mime==='image/png'){
    if(bytes[0]!==0x89||str(1,3)!=='PNG'||bytes[4]!==13||bytes[5]!==10||bytes[6]!==26||bytes[7]!==10||str(12,4)!=='IHDR'||view.getUint32(8)!==13)return null;
    width=view.getUint32(16);height=view.getUint32(20);
    // An animated PNG is not a single still poster.
    for(let off=8;off+12<=bytes.length;){const len=view.getUint32(off),kind=str(off+4,4);if(kind==='acTL')return null;if(kind==='IDAT'||kind==='IEND')break;off+=len+12;}
  }else if(mime==='image/jpeg'){
    if(bytes[0]!==0xff||bytes[1]!==0xd8)return null;
    const sof=new Set([0xc0,0xc1,0xc2,0xc3,0xc5,0xc6,0xc7,0xc9,0xca,0xcb,0xcd,0xce,0xcf]);
    for(let i=2;i+4<bytes.length;){
      if(bytes[i++]!==0xff)return null;while(i<bytes.length&&bytes[i]===0xff)i++;
      if(i>=bytes.length)return null;const marker=bytes[i++];if(marker===0xda||marker===0xd9)return null;
      if(marker===0x01||(marker>=0xd0&&marker<=0xd7))continue;
      if(i+2>bytes.length)return null;const len=view.getUint16(i);if(len<2||i+len>bytes.length)return null;
      if(sof.has(marker)){if(len<8)return null;height=view.getUint16(i+3);width=view.getUint16(i+5);break;}
      i+=len;
    }
  }else{
    if(str(0,4)!=='RIFF'||str(8,4)!=='WEBP')return null;
    const kind=str(12,4);
    if(kind==='VP8X'){
      if(bytes.length<30||(bytes[20]&2))return null;
      width=1+bytes[24]+(bytes[25]<<8)+(bytes[26]<<16);
      height=1+bytes[27]+(bytes[28]<<8)+(bytes[29]<<16);
    }else if(kind==='VP8L'){
      if(bytes.length<25||bytes[20]!==0x2f)return null;
      width=1+bytes[21]+((bytes[22]&0x3f)<<8);
      height=1+(bytes[22]>>6)+(bytes[23]<<2)+((bytes[24]&0xf)<<10);
    }else if(kind==='VP8 '){
      if(bytes.length<30||bytes[23]!==0x9d||bytes[24]!==0x01||bytes[25]!==0x2a)return null;
      width=view.getUint16(26,true)&0x3fff;height=view.getUint16(28,true)&0x3fff;
    }else return null;
  }
  return moviePosterContain(width,height)?[width,height]:null;
}
/** Decode only a bounded, local, explicitly chosen still, releasing its URL before returning. */
export async function withLocalStillImage<T>(file:Blob,use:(img:HTMLImageElement)=>T|null):Promise<T|null>{
  if(!validMimes.has(file.type)||file.size<24||file.size>MAX_RAW||typeof document==='undefined')return null;
  try{
    const header=await file.arrayBuffer();
    if(!movieRasterDimensions(new Uint8Array(header),file.type))return null;
    const source=URL.createObjectURL(file);
    try{
      const img=await new Promise<HTMLImageElement>((resolve,reject)=>{
        const img=new Image();img.onload=()=>resolve(img);img.onerror=()=>reject(Error('Invalid local image'));img.src=source;
      });
      return moviePosterContain(img.naturalWidth,img.naturalHeight)?use(img):null;
    }finally{URL.revokeObjectURL(source);}
  }catch{return null;}
}
/** Store only bounded RGB565 pixels, not the chosen file. */
export async function importLocalMoviePoster(file:Blob):Promise<string|null>{
  return withLocalStillImage(file,img=>{
    const w=img.naturalWidth,h=img.naturalHeight,rect=moviePosterContain(w,h);if(!rect)return null;
    const canvas=document.createElement('canvas');canvas.width=MOVIE_POSTER_W;canvas.height=MOVIE_POSTER_H;
    const ctx=canvas.getContext('2d');if(!ctx)return null;
    ctx.fillStyle='#211d2c';ctx.fillRect(0,0,canvas.width,canvas.height);
    ctx.imageSmoothingEnabled=true;ctx.drawImage(img,0,0,w,h,...rect);
    return encodeMoviePosterPixels(ctx.getImageData(0,0,canvas.width,canvas.height).data);
  });
}
