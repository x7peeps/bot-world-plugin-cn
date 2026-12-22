// Minimal Node.js ambient declarations for zero-dependency type checking against .orca/types/tsconfig.json.
declare namespace NodeJS {
  type ProcessEnv = Record<string, string | undefined>;
  interface ErrnoException extends Error {
    errno?: number;
    code?: string;
    path?: string;
    syscall?: string;
  }
}

declare var process: {
  readonly env: NodeJS.ProcessEnv;
  cwd(): string;
  readonly platform:string;
  getuid?():number;
};

declare var Buffer: {
  byteLength(value: string, encoding?: string): number;
  alloc(size:number):Uint8Array & {toString(encoding?:string):string};
  from(value:string,encoding?:string):Uint8Array & {toString(encoding?:string):string};
  concat(chunks:readonly Uint8Array[]):Uint8Array;
};

declare module 'node:child_process' {
  export type ExecFileOptions = {
    shell?: boolean;
    timeout?: number;
    maxBuffer?: number;
    env?: Record<string, string>;
    windowsHide?: boolean;
    signal?: AbortSignal;
  };
  export function execFile(
    file: string,
    args: readonly string[],
    options: ExecFileOptions,
    callback: (error: Error | null, stdout: string, stderr: string) => void
  ): void;
}

declare module 'node:fs' {
  export type Stats = {
    readonly mode: number;
    readonly dev:number;
    readonly ino:number;
    readonly nlink:number;
    readonly uid:number;
    readonly gid:number;
    readonly size:number;
    readonly mtimeMs:number;
    readonly ctimeMs:number;
    isFile(): boolean;
    isDirectory(): boolean;
    isSymbolicLink(): boolean;
  };
  export const constants:{O_RDONLY:number;O_NOFOLLOW:number;O_NONBLOCK:number};
  export function renameSync(from:string,to:string):void;
  export function truncateSync(path:string,len?:number):void;
  export function lstatSync(path: string): Stats;
  export function statSync(path: string): Stats;
  export function realpathSync(path: string): string;
  export function mkdtempSync(prefix: string): string;
  export function mkdirSync(path: string, options?: { recursive?: boolean; mode?: number }): string | undefined;
  export function writeFileSync(path: string, data: string): void;
  export function readFileSync(path: string, encoding: 'utf8'): string;
  export function chmodSync(path: string, mode: number): void;
  export function symlinkSync(target: string, path: string): void;
  export function rmSync(path: string, options?: { recursive?: boolean; force?: boolean }): void;
  export function readdirSync(path: string, options: { withFileTypes: true }): Array<{
    name: string;
    isDirectory(): boolean;
    isFile(): boolean;
  }>;
}

declare module 'node:path' {
  export const delimiter:string;
  export const sep:string;
  export const posix:{join(...parts:string[]):string;dirname(path:string):string};
  export function extname(p:string):string;
  export function isAbsolute(p:string):boolean;
  export function dirname(p: string): string;
  export function join(...paths: string[]): string;
  export function resolve(...paths: string[]): string;
}

declare module 'node:os' {
  export function tmpdir(): string;
  export function homedir(): string;
  export function userInfo(): {homedir:string};
}

declare module 'node:sqlite' {
  export class DatabaseSync {
    constructor(path: string, options?: { readOnly?: boolean });
    exec(sql: string): void;
    prepare(sql: string): { all(...args: (number | string)[]): Record<string, unknown>[] };
    close(): void;
  }
}


declare module 'node:crypto' {
  export function randomUUID():string;
  export function randomBytes(size:number):Uint8Array & {toString(encoding?:string):string};
  export function timingSafeEqual(a:Uint8Array,b:Uint8Array):boolean;
  export function createHash(name:string):{update(data:string|Uint8Array):{digest(encoding:string):string}};
}
declare module 'node:fs/promises' {
  import type {Stats} from 'node:fs';
  export function lstat(path:string):Promise<Stats>;
  export function readFile(path:string):Promise<Uint8Array>;
  export function realpath(path:string):Promise<string>;
  export function open(path:string,flags:number):Promise<{
    stat():Promise<Stats>;
    read(buffer:Uint8Array,offset:number,length:number,position:number):Promise<{bytesRead:number}>;
    close():Promise<void>;
  }>;
  export function opendir(path:string):Promise<{
    read():Promise<{name:string;isDirectory():boolean;isFile():boolean}|null>;
    close():Promise<void>;
  }>;
}

declare module 'node:module' {
  export function stripTypeScriptTypes(source:string,opts?:{mode?:'transform'|'strip'}):string;
}
declare module 'node:url' {
  export function fileURLToPath(url:URL|string):string;
}
declare module 'node:http' {
  export type IncomingMessage={
    method?:string;url?:string;socket:{remoteAddress?:string};
    headers:Record<string,string|string[]|undefined>;
  };
  export type ServerResponse={
    statusCode:number;headersSent:boolean;setHeader(name:string,value:string|number):void;end(body?:Uint8Array):void;destroy():void;
  };
  export type Server={
    maxConnections:number;
    address():{address:string;port:number}|string|null;
    listen(opts:{host:string;port:number;exclusive:boolean}):void;
    close():void;closeAllConnections():void;
    on(name:'clientError',fn:(e:Error,conn:{destroy:()=>void})=>void):void;
    on(name:'error'|'listening',fn:(e:Error)=>void):void;
    once(name:'error'|'listening',fn:(e:Error)=>void):void;
    off(name:'error'|'listening',fn:(e:Error)=>void):void;
  };
  export function createServer(options:{maxHeaderSize:number;requestTimeout:number;headersTimeout:number;keepAliveTimeout:number},
    listener:(request:IncomingMessage,response:ServerResponse)=>void):Server;
}
