// Synthetic fixtures only: random in-memory test capability. Never reads or
// writes the user's keyring, settings, running service or capture credentials.
import {randomBytes} from 'node:crypto';
export function fixtureCaptureKeys(){
 let key=null,plan=null;
 return {
  async loadOrCreate(){return key??=randomBytes(24).toString('hex');},
  async readResume(){return plan;},
  async rememberRunning(value,rehearsal){if(value!==key)return false;plan={key,rehearsal};return true;},
  async rememberStopped(){plan=null;return true;},
  async rotate(){plan=null;return key=randomBytes(24).toString('hex');},
  async importOnce(value){if(key)return false;key=value;return true;},
  async canImport(){return key===null;}
 };
}
