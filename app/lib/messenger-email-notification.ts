// A generic hosted 'message' notification is not necessarily a direct message.
// Only the explicit DM entity contract participates in the feature-enabled webhook.
export function emailNotificationKind(record: {type?: string | null; entity_type?: string | null; entity_id?: string | null}, enabled: boolean) {
 const type=record.type;
 if(type==="message")return enabled && record.entity_type==="dm_message" && record.entity_id ? "dm_message" : null;
 if(type==="dm_message"||type==="dm_reply")return !enabled || (record.entity_type==="dm_message" && record.entity_id) ? type : null;
 if(type==="featured_comment_reply"||type==="featured_comment"||type==="post_comment"||type==="recording_comment"||type==="xp_tier")return type;
 return null;
}
