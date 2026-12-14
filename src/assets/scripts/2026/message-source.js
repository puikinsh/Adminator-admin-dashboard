// Store only stable message references. Derive a local URL when the record opens.
const validId = id => typeof id === 'string' && /^[a-zA-Z0-9-]{1,120}$/.test(id);

export function validSource(source) {
  return (source?.kind === 'mail' || source?.kind === 'chat') &&
    validId(source.threadId) && validId(source.messageId);
}

export function sameSource(left, right) {
  return validSource(left) && left.kind === right?.kind &&
    left.threadId === right.threadId && left.messageId === right.messageId;
}

export function sourceHref(source) {
  if (!validSource(source)) return '';
  const page = source.kind === 'mail' ? 'email' : 'chat';
  const params = new URLSearchParams({ thread: source.threadId, message: source.messageId });
  return `${page}.html?${params}`;
}
