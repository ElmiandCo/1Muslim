import type {ReactNode} from "react";
import {ShopSavedProvider} from "./ShopSavedLists";
import "./shop.css";
export default function ShopLayout({children}:{children:ReactNode}){
 return <ShopSavedProvider>{children}</ShopSavedProvider>
}
