export const AnnotationMode:{DISABLE:number};
export const GlobalWorkerOptions:{workerSrc:string};
export function getDocument(opts:Record<string,unknown>):{
  promise:Promise<{numPages:number;getPage(n:number):Promise<{
    getViewport(options:{scale:number}):{width:number;height:number};
    render(options:Record<string,unknown>):{promise:Promise<void>;cancel():void};
  }> }>;
  destroy():Promise<void>;
};
