// Explicit group-message entity IDs are message IDs, never group IDs.
export function isMessengerMessageId(value: string | null | undefined): value is string {
  return typeof value === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
}

export function groupMessageNotificationHref(entityType: string | null, entityId: string | null): string | null {
  return entityType === "dm_group_message" && isMessengerMessageId(entityId)
    ? "/messages/groups?message=" + encodeURIComponent(entityId)
    : null;
}
