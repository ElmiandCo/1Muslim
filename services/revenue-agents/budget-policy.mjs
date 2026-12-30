// Owner-authorized Dec 26: $5 TOTAL combined, nonrenewing, for five revenue roles.
// Initial $1 each; sharing allowed; combined spend never above $5.
// Separate $5 for 1Muslim development is excluded and never transferable.
// Offline reference values only; not provider settings or live spend controls.
export const TOTAL_MICROS=5_000_000;
export const RESERVABLE_MICROS=5_000_000;
export const PILOT_BUDGET_CENTS=TOTAL_MICROS/10_000;
export const ROLE_INITIAL_MICROS=1_000_000;
export const ROLE_IDS=Object.freeze(["scout","content","storefront","traffic","analyst"]);
export const ONEMUSLIM_DEVELOPMENT_MICROS=5_000_000;
export const ONEMUSLIM_DEVELOPMENT_TRANSFERABLE=false;
