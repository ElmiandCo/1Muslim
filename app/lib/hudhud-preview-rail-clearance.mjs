/**
 * A fixed media stage uses an absolutely positioned preview strip. The next
 * Command Center is NORMAL FLOW, so leave enough flow clearance for any
 * photos extending beyond the stage boundary. Only the overflowing portion
 * needs spacing; no artificial blank screen and no changes to hero sizing.
 */
export function hudHudPreviewRailClearance(stageBottom,railBottom,gap=18,baseMargin=9){
 if(!Number.isFinite(stageBottom)||!Number.isFinite(railBottom))return 0;
 return Math.max(0,Math.min(480,Math.ceil(railBottom-stageBottom+gap-baseMargin)));
}
