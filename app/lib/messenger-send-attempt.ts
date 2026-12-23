/** Only definitive server permission denials are rejected. Unknown transport
 * failures never imply non-delivery and are never retried automatically. */
export type DirectSendAttempt={id:number;thread:string;body:string;phase:"pending"|"rejected"|"unconfirmed"};
export function directSendFailure(error:unknown):"rejected"|"unconfirmed"{
 return error!==null&&typeof error==="object"&&"code" in error&&error.code==="42501"?"rejected":"unconfirmed";
}
