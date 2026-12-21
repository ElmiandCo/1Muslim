/** Canonical owner-approved 1News mark, vector-traced from the Dec 20 artwork.
 * Keep its white paper, original proportions and accessible name on every surface.
 * Only the 1News publication uses this asset, never the Qibla compass or 1Muslim root.
 */
export const ONE_NEWS_LOGO_SRC="/assets/1news-logo.svg";
export default function NewsLogo({size=160,square=false,decorative=false}:{size?:number;square?:boolean;decorative?:boolean}){
 return <img src={ONE_NEWS_LOGO_SRC} alt={decorative?"":"1News"} aria-hidden={decorative||undefined} width={size} height={square?size:Math.round(size*425/1100)} decoding="async"
  data-one-news-logo={square?"tile":"wordmark"} style={{display:"inline-block",verticalAlign:"middle",width:size,maxWidth:"100%",height:"auto",aspectRatio:square?"1":"1100 / 425",objectFit:"contain",background:"#fff",borderRadius:square?"18%":4,flexShrink:0}}/>;
}
