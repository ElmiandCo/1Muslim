/** Only definitive server permission denials are rejected. Unknown transport
 * failures never imply non-delivery and are never retried automatically. */
export type DirectSendAttempt={id:number;thread:string;body:string;phase:"pending"|"rejected"|"unconfirmed"};
export function directSendFailure(error:unknown):"rejected"|"unconfirmed"{
 return error!==null&&typeof error==="object"&&"code" in error&&error.code==="42501"?"rejected":"unconfirmed";
}

/** Keep an uncertain attempt scoped to its original thread, with no draft body.
 * This is an in-memory warning only; it never authorizes or retries a send. */
export function preserveDirectSendUncertainty(previous:Record<string,DirectSendAttempt>,attempt:Pick<DirectSendAttempt,"id"|"thread">|null):Record<string,DirectSendAttempt>{
 if(!attempt)return previous;
 return {...previous,[attempt.thread]:{id:attempt.id,thread:attempt.thread,body:"",phase:"unconfirmed"}};
}
