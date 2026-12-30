/** Official Amazon wordmark from Amazon’s published brand assets. Do not recolor or crop. */
export const AMAZON_LOGO_SRC="/assets/amazon/amazon-logo.png";
export const AMAZON_TRADEMARK_NOTICE="Amazon and the Amazon logo are trademarks of Amazon.com, Inc. or its affiliates.";

export default function AmazonBuyNow(){
 return <span className="oneShopAmazonBuyNow">
  <img src={AMAZON_LOGO_SRC} alt="Amazon" width={78} height={24} decoding="async"/>
  <span>Buy now</span>
 </span>;
}
