/** The marketplace homepage offers the complete supported category list, not
 * an invented inventory. Only three featured lanes initially claim existing
 * retailer-search budget; other categories run when deliberately selected. */
export const SHOP_HOME_CATEGORIES=[
 {label:"Prayer mats",query:"prayer mats",group:"Worship"},
 {label:"Qur’an",query:"Quran",group:"Worship"},
 {label:"Hijabs",query:"hijabs",group:"Style"},
 {label:"Qur’an stands",query:"Quran stands",group:"Worship"},
 {label:"Prayer beads",query:"prayer beads",group:"Worship"},
 {label:"Prayer clothing",query:"prayer clothing",group:"Worship"},
 {label:"Islamic books",query:"Islamic books",group:"Learning"},
 {label:"Learning & toys",query:"Islamic learning toys",group:"Learning"},
 {label:"Gifts",query:"Islamic gifts",group:"Home"},
 {label:"Abayas",query:"abayas",group:"Style"},
 {label:"Niqabs",query:"niqabs",group:"Style"},
 {label:"Thobes",query:"thobes",group:"Style"},
 {label:"Kufis",query:"kufis",group:"Style"},
 {label:"Modest fashion",query:"modest fashion",group:"Style"},
 {label:"Islamic decor",query:"Islamic decor",group:"Home"},
 {label:"Palestine",query:"Palestine",group:"Home"},
 {label:"Jerusalem",query:"Jerusalem",group:"Home"}
] as const;
export const SHOP_HOME_FEATURED=SHOP_HOME_CATEGORIES.slice(0,3);
export type ShopHomeCategory=typeof SHOP_HOME_CATEGORIES[number];

/** Standalone shelves are loaded near the viewport. Embedded Home stays compact. */
export const SHOP_STOREFRONT_FEATURED=[0,2,1,9,7,14].map(index=>SHOP_HOME_CATEGORIES[index]);
export const SHOP_STOREFRONT_LAYOUTS=["showcase","grid","rail","grid","rail","grid"] as const;
