export type RetakeMode = "dating" | "friends";
export type RetakeOutcome = {error: string | null; uncertain?: boolean};
export type RetakeSnapshot = {kind: "idle" | "pending" | "saved" | "failed" | "uncertain"; error?: string; retryAt?: number};
const idle: RetakeSnapshot = {kind:"idle"};
export class RetakeOwner {
  private state = idle;
  private flight: Promise<RetakeSnapshot> | null = null;
  private listeners = new Set<()=>void>();
  snapshot = () => this.state;
  serverSnapshot = () => idle;
  subscribe = (listener: ()=>void) => {this.listeners.add(listener);return ()=>{this.listeners.delete(listener);};};
  private publish(state: RetakeSnapshot) {this.state=state;for(const listener of this.listeners)listener();return state;}
  reset() {
    if(this.flight || (this.state.kind==="uncertain" && Date.now()<(this.state.retryAt??0)))return false;
    this.publish(idle);return true;
  }
  submit(action: ()=>Promise<RetakeOutcome>): Promise<RetakeSnapshot> {
    if(this.flight)return this.flight;
    if(this.state.kind==="saved" || (this.state.kind==="uncertain" && Date.now()<(this.state.retryAt??0)))return Promise.resolve(this.state);
    this.publish({kind:"pending"});
    this.flight=Promise.resolve().then(action).then(result=>this.publish(!result.error?{kind:"saved"}:result.uncertain?{kind:"uncertain",error:result.error,retryAt:Date.now()+185000}:{kind:"failed",error:result.error}),()=>this.publish({kind:"uncertain",error:"The update could not be confirmed.",retryAt:Date.now()+185000})).finally(()=>{this.flight=null;});
    return this.flight;
  }
}
let generation = -1;
const owners = new Map<string,RetakeOwner>();
export function retakeOwner(subject: string, authGeneration: number, mode: RetakeMode) {
  if(typeof window==="undefined")return new RetakeOwner();
  if(generation!==authGeneration){owners.clear();generation=authGeneration;}
  const key=`${subject}:${mode}`;
  let owner=owners.get(key);if(!owner){owner=new RetakeOwner();owners.set(key,owner);}return owner;
}
