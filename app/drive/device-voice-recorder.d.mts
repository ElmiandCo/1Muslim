export const VOICE_MAX_MS:number;
export const VOICE_MAX_BYTES:number;
export function voiceFileExtension(type:string):string|null;
export type VoiceRecorderPhase="idle"|"requesting"|"recording"|"paused"|"finishing"|"ready"|"error";
export type VoiceRecorderState={phase:VoiceRecorderPhase;seconds:number;error:string};
export type VoiceTake={blob:Blob;extension:string;seconds:number};
export type DeviceVoiceController={start:()=>Promise<boolean>;stop:()=>void;pause:()=>void;resume:()=>void;cancel:()=>void;dispose:()=>void};
export function createDeviceVoiceRecorder(options:{
 requestStream:()=>Promise<MediaStream>;makeRecorder:(stream:MediaStream)=>MediaRecorder;
 onState:(state:VoiceRecorderState)=>void;onTake:(take:VoiceTake)=>void;
 now?:()=>number;
 schedule?:(fn:()=>void,ms:number)=>ReturnType<typeof setTimeout>;
 unschedule?:(id:ReturnType<typeof setTimeout>)=>void;
 makeBlob?:(chunks:Blob[],type:string)=>Blob;
}):DeviceVoiceController;

export function canKeepDeviceRecording(existingSizes:readonly number[],nextBytes:number):boolean;
